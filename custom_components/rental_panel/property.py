"""One property: its stays, its codes, its cleaning, its heating, and what is done between two stays.

What acts on the house by itself is off until it is switched on. Each thing is done once; what fails is said, and tried
again a little later. Everything that must survive a restart is stored: a code written in a lock is always known, so
that it can be taken back.
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any
from uuid import uuid4

import voluptuous as vol
from homeassistant.config_entries import ConfigSubentry
from homeassistant.const import STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, State, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util import dt as dt_util

from .codes import async_put, async_take_back, driver_of, free_slot, new_code, places_of
from .const import (
    BLOCKED,
    CLEANING,
    CONF_CALENDARS,
    CONF_CLIMATES,
    CONF_CODE_SCRIPT,
    CONF_LEAKS,
    CONF_LIGHTS,
    CONF_LOCK,
    CONF_OPENINGS,
    CONF_WATER,
    DOMAIN,
    OCCUPIED,
    READY,
    SETTINGS,
)
from .discovery import async_find
from .stays import Stay, at, from_event, merge, moment, moved, overlaps

if TYPE_CHECKING:
    from .manager import RentalManager

_LOGGER = logging.getLogger(__name__)

AHEAD = timedelta(days=365)
BEHIND = timedelta(days=31)
# The name, the code and the passes of a guest are forgotten this long after the departure
KEEP = timedelta(days=7)
RETRY = timedelta(minutes=5)
PASSES = 30
# What a departure asks for is still done this long after it, if Home Assistant was stopped meanwhile
LATE = timedelta(hours=12)
LOW_BATTERY = 20
FREEZING = 5.0
NO_STATE = (None, STATE_UNAVAILABLE, STATE_UNKNOWN)
ERRORS = (HomeAssistantError, KeyError, ValueError, TypeError, vol.Invalid)

EMPTY: dict[str, Any] = {
    "calendar": [],
    "manual": [],
    "edits": {},
    "over": {},
    "codes": {},
    "people": [],
    "current": None,
    "cleaning": None,
    "clean_since": None,
    "heat": None,
    "water_closed": None,
    "retry": {},
    "supplies": {},
    "passes": [],
    "sent": [],
    "arrived": {},
}


class Property:
    """A property and what is known of it."""

    def __init__(self, manager: RentalManager, subentry: ConfigSubentry, data: dict[str, Any]) -> None:
        self.manager = manager
        self.hass: HomeAssistant = manager.hass
        self.id = subentry.subentry_id
        self.data = data
        for key, value in EMPTY.items():
            data.setdefault(key, value.copy() if isinstance(value, (dict, list)) else value)
        self.roles: dict[str, Any] = {}
        self.driver: str | None = None
        self.tasks: list[dict[str, Any]] = []
        self.silent: list[str] = []
        self.read_at: datetime | None = None
        self._untrack: list[Callable[[], None]] = []
        self.async_configure(subentry)

    # ── What it is made of ──
    @callback
    def async_configure(self, subentry: ConfigSubentry) -> None:
        """Its name, its settings, its entities: read again when they change."""
        self.name = subentry.title
        self.settings = {key: subentry.data.get(key, default) for key, default in SETTINGS.items()}
        self.roles = async_find(self.hass, dict(subentry.data))
        self.driver = driver_of(self.hass, self.roles[CONF_LOCK], self.roles[CONF_CODE_SCRIPT])
        self.async_stop()
        watched = {self.roles[CONF_LOCK], self.roles["battery"], self.roles[CONF_WATER]}
        watched.update(*(self.roles[r] for r in (CONF_OPENINGS, CONF_LEAKS, CONF_CALENDARS)))
        watched -= {None}
        self._untrack.append(async_track_state_change_event(self.hass, watched, self._changed))
        for event in ("zwave_js_notification", "zha_event"):
            self._untrack.append(self.hass.bus.async_listen(event, self._keypad))

    @callback
    def async_stop(self) -> None:
        """Stop following the states."""
        while self._untrack:
            self._untrack.pop()()

    # ── The stays ──
    @property
    def stays(self) -> list[Stay]:
        """The stays and the dates kept free, from the calendars and from the panel, with what was changed by hand."""
        rows = []
        for row in [*self.data["calendar"], *self.data["manual"]]:
            stay = {**row, **self.data["edits"].get(row["id"], {})}
            if (left := self.data["over"].get(row["id"])) and left < stay["end"]:
                stay["end"] = left
            rows.append(stay)
        return sorted(rows, key=lambda s: (s["start"], s["end"]))

    def booked(self) -> list[Stay]:
        """The stays alone."""
        return [s for s in self.stays if s["kind"] == "stay"]

    def around(self, now: datetime) -> tuple[Stay | None, Stay | None]:
        """The stay going on, and the next one."""
        booked = [(moment(s["start"]), moment(s["end"]), s) for s in self.booked()]
        current = next((s for start, end, s in booked if start and end and start <= now < end), None)
        return current, next((s for start, _, s in booked if start and start > now), None)

    def status(self, now: datetime) -> str:
        """Occupied, to clean, kept free or ready."""
        if self.around(now)[0]:
            return OCCUPIED
        if self.data["cleaning"] and not self.data["cleaning"]["done"]:
            return CLEANING
        kept = (s for s in self.stays if s["kind"] == "blocked")
        if any(s["start"] <= now.isoformat() < s["end"] for s in kept):
            return BLOCKED
        return READY

    async def async_read(self, now: datetime) -> None:
        """Ask the calendars for their events."""
        rows: list[Stay] = []
        silent = []
        for calendar in self.roles[CONF_CALENDARS]:
            events = await self._async_events(calendar, now)
            if events is None:
                # What was known of it stays: an error is no cancellation
                silent.append(calendar)
                rows += [s for s in self.data["calendar"] if s["from"] == calendar]
                continue
            for event in events:
                if stay := from_event(event, calendar, self.settings["arrival"], self.settings["departure"]):
                    rows.append(stay)
        self.silent, self.read_at = silent, now
        self._take(merge(rows), now)

    async def _async_events(self, calendar: str, now: datetime) -> list[dict[str, Any]] | None:
        state = self.hass.states.get(calendar)
        if state is None or state.state == STATE_UNAVAILABLE:
            return None
        try:
            answer = await self.hass.services.async_call(
                "calendar",
                "get_events",
                {
                    "entity_id": calendar,
                    "start_date_time": (now - BEHIND).isoformat(),
                    "end_date_time": (now + AHEAD).isoformat(),
                },
                blocking=True,
                return_response=True,
            )
        except ERRORS as err:
            _LOGGER.debug("No event from a calendar: %s", type(err).__name__)
            return None
        return ((answer or {}).get(calendar) or {}).get("events", [])  # type: ignore[union-attr, return-value]

    @callback
    def _take(self, rows: list[Stay], now: datetime) -> None:
        """The new list; a stay with other dates keeps its code, one that has begun is never cut by a calendar."""
        known = {s["id"] for s in self.data["calendar"]}
        fresh = {s["id"] for s in rows}
        for old in self.data["calendar"]:
            if old["id"] in fresh:
                continue
            start, end = moment(old["start"]), moment(old["end"])
            new = moved(old, rows, known) if end and end > now else None
            if new:
                self._carry(old["id"], new["id"])
            elif start and end and start <= now and end > now - KEEP:
                # Some calendars only give what is to come
                rows.append(old)
        self.data["calendar"] = sorted(rows, key=lambda s: (s["start"], s["end"]))

    @callback
    def _carry(self, old: str, new: str) -> None:
        for key in ("codes", "arrived", "edits"):
            if old in self.data[key]:
                value = self.data[key].pop(old)
                if key == "edits":
                    # The dates given by hand were those of the former booking
                    value = {k: v for k, v in value.items() if k not in ("start", "end")}
                self.data[key][new] = value
        self.data["sent"] = [new if s == old else s for s in self.data["sent"]]
        if self.data["current"] == old:
            self.data["current"] = new

    # ── Each minute, and at each change ──
    async def async_evaluate(self, now: datetime) -> None:
        """Do what is due, then say what is left to see to."""
        self._forget(now)
        current, following = self.around(now)
        last = self.data["current"]
        if last and (current is None or current["id"] != last):
            await self._async_departed(last, now)
        self.data["current"] = current["id"] if current else None
        await self._async_codes(now)
        self._forget(now)
        await self._async_heating(now, current, following)
        await self._async_water(now, current, following)
        self.tasks = self._tasks(now, current, following)

    @callback
    def _forget(self, now: datetime) -> None:
        """The guests of the past: nothing is kept of them for long."""
        limit = (now - KEEP).isoformat()
        data = self.data
        old = {s["id"] for s in self.stays if s["end"] < limit}
        data["calendar"] = [s for s in data["calendar"] if s["id"] not in old]
        data["manual"] = [s for s in data["manual"] if s["id"] not in old]
        ids = {s["id"] for s in self.stays}
        for key in ("over", "edits", "arrived"):
            data[key] = {k: v for k, v in data[key].items() if k in ids}
        data["sent"] = [s for s in data["sent"] if s in ids]
        data["passes"] = [p for p in data["passes"] if p["at"] >= limit][-PASSES:]
        # A code still in a lock is kept whatever happens, to be taken back; one of a stay gone from a calendar until
        # its last day, in case the stay comes back
        data["codes"] = {k: c for k, c in data["codes"].items() if c["where"] or c["until"] > now.isoformat()}

    async def _async_departed(self, stay: str, now: datetime) -> None:
        """A stay is over: the cleaning begins, the lights go off."""
        gone = next((s for s in self.stays if s["id"] == stay), None)
        end = moment(gone["end"]) if gone else now
        left = min(end or now, now)
        self.data["cleaning"] = {
            "stay": stay,
            "name": gone["name"] if gone else "",
            "opened": left.isoformat(),
            "tasks": {},
            "done": None,
        }
        self.data["clean_since"] = None
        if now - left > LATE:
            return
        if self.settings["auto_lights"] and self.roles[CONF_LIGHTS]:
            await self._async_try("lights", now, self._async_lights_off)
        _, following = self.around(now)
        await self.manager.async_tell(
            [self.settings["cleaner_notify"]],
            self,
            "say_clean_before" if following else "say_clean",
            at=following["start"] if following else None,
        )

    # ── The codes ──
    def _keys(self, now: datetime) -> dict[str, tuple[str, datetime | None, datetime | None]]:
        """Who must be able to come in now: their name and the bounds of their code."""
        before = timedelta(minutes=self.settings["code_before"])
        wanted: dict[str, tuple[str, datetime | None, datetime | None]] = {}
        for stay in self.booked():
            start, end = moment(stay["start"]), moment(stay["end"])
            if start and end and start - before <= now < end:
                wanted[stay["id"]] = (stay["name"], start - before, end)
        cleaning = self.data["cleaning"]
        for person in self.data["people"]:
            if person["when"] == "always":
                wanted[person["id"]] = (person["name"], None, None)
            elif cleaning and not self.around(now)[0] and (not cleaning["done"] or now < self.clean_by(cleaning)):
                wanted[person["id"]] = (person["name"], moment(cleaning["opened"]), self.clean_by(cleaning))
        return wanted

    def clean_by(self, cleaning: dict[str, Any]) -> datetime:
        """The hour the cleaning has to be over: the next arrival, else the usual hour of that day."""
        opened: datetime = moment(cleaning["opened"])  # type: ignore[assignment]
        usual = at(dt_util.as_local(opened).date(), self.settings["arrival"])
        if usual <= opened:
            usual += timedelta(days=1)
        starts = [moment(s["start"]) for s in self.booked() if s["start"] > cleaning["opened"]]
        first = min((s for s in starts if s), default=None)
        return min(first, usual) if first and first > opened else usual

    def _new_code(self, phone: str | None = None) -> str:
        taken = {c["code"] for c in self.data["codes"].values()} | {p["code"] for p in self.data["people"]}
        return new_code(self.settings["code_length"], taken, phone if self.settings["code_from"] == "phone" else None)

    @callback
    def _prepare(self, now: datetime) -> None:
        """A code for each stay that comes, a few days ahead: it can be sent before it works."""
        ahead = timedelta(days=self.settings["code_days"])
        for stay in self.booked():
            start, end = moment(stay["start"]), moment(stay["end"])
            if not start or not end or end <= now or start - ahead > now:
                continue
            code = self.data["codes"].get(stay["id"])
            if code is None:
                fresh = self._new_code(stay["phone"])
                self.data["codes"][stay["id"]] = {"code": fresh, "where": None, "state": "planned", "until": ""}
                code = self.data["codes"][stay["id"]]
            code["until"] = stay["end"]
        for person in self.data["people"]:
            code = self.data["codes"].setdefault(person["id"], {"where": None, "state": "planned", "code": ""})
            # The code of someone is the one that was typed
            code |= {"code": person["code"], "until": "9999"}

    async def _async_codes(self, now: datetime) -> None:
        """Take back the codes that must not work any more, then write those that must."""
        self._prepare(now)
        wanted = self._keys(now)
        for key, code in list(self.data["codes"].items()):
            stale = key not in wanted or code.get("written") not in (None, code["code"])
            if not code["where"] or not stale or self._waits(f"code_{key}", now):
                continue
            await self._async_take_back(key, now)
        if not self.settings["auto_codes"] or not self.driver:
            return
        for key, (name, start, end) in wanted.items():
            code = self.data["codes"].get(key)
            if code is None or code["state"] == "active" or self._waits(f"code_{key}", now):
                continue
            await self._async_write(key, name, start, end, now)

    async def _async_write(
        self, key: str, name: str, start: datetime | None, end: datetime | None, now: datetime
    ) -> None:
        code = self.data["codes"][key]
        taken = {c["where"]["slot"] for c in self.data["codes"].values() if c["where"]}

        async def write() -> None:
            where = code["where"] or {
                "driver": self.driver,
                "lock": self.roles[CONF_LOCK],
                "script": self.roles[CONF_CODE_SCRIPT],
                "slot": free_slot(taken, self.settings["first_slot"], self.settings["slots"]),
            }
            # Known before it is written: whatever happens next, it will be taken back
            code.update(where=where, written=code["code"])
            await self.manager.async_flush()
            code["where"] = await async_put(self.hass, where, code["code"], name, start, end)

        code["state"] = "active" if await self._async_try(f"code_{key}", now, write) else "failed"

    async def _async_take_back(self, key: str, now: datetime) -> None:
        code = self.data["codes"][key]

        async def take_back() -> None:
            await async_take_back(self.hass, code["where"])

        if await self._async_try(f"code_{key}", now, take_back):
            code.update(where=None, written=None, state="planned")
        else:
            code["state"] = "stuck"

    async def async_take_all_back(self) -> None:
        """The property goes: no code stays behind it, and one that its lock keeps is told in the repairs."""
        for key, code in self.data["codes"].items():
            if code["where"]:
                await self._async_take_back(key, dt_util.utcnow())
        if left := [code["where"] for code in self.data["codes"].values() if code["where"]]:
            ir.async_create_issue(
                self.hass,
                DOMAIN,
                f"code_left_{self.id}",
                is_fixable=False,
                # Nothing else remembers it: it has to outlive a restart
                is_persistent=True,
                severity=ir.IssueSeverity.WARNING,
                translation_key="code_left",
                translation_placeholders={"property": self.name, **places_of(self.hass, left)},
            )

    # ── What is done to the house ──
    def _waits(self, what: str, now: datetime) -> bool:
        again = moment(self.data["retry"].get(what))
        return again is not None and now < again

    async def _async_try(self, what: str, now: datetime, act: Callable[[], Any]) -> bool:
        """Do one thing; what fails is kept, to be said and tried again."""
        try:
            await act()
        except ERRORS as err:
            # Its text may hold a code or a name: only its type is told
            _LOGGER.warning("A step of the rental failed (%s): %s", what.split("_")[0], type(err).__name__)
            self.data["retry"][what] = (now + RETRY).isoformat()
            return False
        self.data["retry"].pop(what, None)
        return True

    async def _async_lights_off(self) -> None:
        await self.hass.services.async_call("light", "turn_off", {"entity_id": self.roles[CONF_LIGHTS]}, blocking=True)

    def heating_mode(self, now: datetime, current: Stay | None, following: Stay | None) -> str:
        """The setting the heating should have now."""
        if current:
            return "occupied"
        start = moment(following["start"]) if following else None
        if start and start - timedelta(hours=self.settings["heat_before"]) <= now:
            return "occupied"
        cleaning = self.data["cleaning"]
        if cleaning and not cleaning["done"]:
            return "empty"
        far = start is None or start - now > timedelta(days=self.settings["frost_days"])
        return "frost" if far else "empty"

    async def _async_heating(self, now: datetime, current: Stay | None, following: Stay | None) -> None:
        if not self.settings["auto_heat"] or not self.roles[CONF_CLIMATES]:
            self.data["heat"] = None
            return
        mode = self.heating_mode(now, current, following)
        want = [mode, self.settings[mode]]
        had = self.data["heat"]
        if had == want or self._waits("heat", now):
            return
        if current and (had is None or had[0] == mode):
            # Once there, the guests choose
            self.data["heat"] = want
        elif await self._async_try("heat", now, lambda: self._async_temperature(want[1])):
            self.data["heat"] = want

    async def _async_temperature(self, target: float) -> None:
        """Set every thermostat: one that fails does not hold the others back, and is said at the end."""
        failed = 0
        for entity in self.roles[CONF_CLIMATES]:
            state = self.hass.states.get(entity)
            if state is None or state.state in NO_STATE:
                failed += 1
                continue
            try:
                if state.state == "off" and "heat" in (state.attributes.get("hvac_modes") or []):
                    data = {"entity_id": entity, "hvac_mode": "heat"}
                    await self.hass.services.async_call("climate", "set_hvac_mode", data, blocking=True)
                wished = round(self.hass.config.units.temperature(target, "°C"), 1)
                data = {"entity_id": entity, "temperature": max(state.attributes.get("min_temp", wished), wished)}
                await self.hass.services.async_call("climate", "set_temperature", data, blocking=True)
            except ERRORS:
                failed += 1
        if failed:
            raise HomeAssistantError(f"{failed} thermostats")

    async def _async_water(self, now: datetime, current: Stay | None, following: Stay | None) -> None:
        """Close the water some time after a departure, open it before the next stay: only what was closed here."""
        valve = self.roles[CONF_WATER]
        if not valve or self._waits("water", now):
            return
        start = moment(following["start"]) if following else None
        soon = start is not None and start - timedelta(hours=self.settings["heat_before"]) <= now
        if self.data["water_closed"]:
            if (current or soon) and await self._async_try("water", now, lambda: self._async_turn_water(True)):
                self.data["water_closed"] = None
            return
        cleaning = self.data["cleaning"]
        if not self.settings["auto_water"] or current or soon or not cleaning or not cleaning["done"]:
            return
        opened = moment(cleaning["opened"])
        due = opened and now - opened >= timedelta(hours=self.settings["water_after"])
        if due and not cleaning.get("water") and await self._async_try("water", now, self._async_close_water):
            cleaning["water"] = True

    async def _async_close_water(self) -> None:
        state = self.hass.states.get(self.roles[CONF_WATER])
        if state and state.state in ("open", STATE_ON):
            await self._async_turn_water(False)
            self.data["water_closed"] = dt_util.utcnow().isoformat()

    async def _async_turn_water(self, on: bool) -> None:
        valve = self.roles[CONF_WATER]
        if on and self._on(CONF_LEAKS):
            raise HomeAssistantError("a leak sensor is wet")
        domain = valve.split(".")[0]
        services = {"valve": ("close_valve", "open_valve")}.get(domain, ("turn_off", "turn_on"))
        await self.hass.services.async_call(domain, services[on], {"entity_id": valve}, blocking=True)

    # ── What there is to see to ──
    def _on(self, role: str) -> list[State]:
        states = (self.hass.states.get(e) for e in self.roles[role])
        return [s for s in states if s and s.state == STATE_ON]

    def _tasks(self, now: datetime, current: Stay | None, following: Stay | None) -> list[dict[str, Any]]:
        tasks: list[dict[str, Any]] = []

        def add(kind: str, level: str, key: str = "", **values: Any) -> None:
            tasks.append({"kind": kind, "level": level, "key": f"{self.id}:{kind}:{key}", **values})

        start = moment(following["start"]) if following else None
        soon = start is not None and start - now < timedelta(days=2)
        for state in self._on(CONF_LEAKS):
            add("leak", "alert", state.entity_id, name=state.name)
        names = {s["id"]: s["name"] for s in self.booked()} | {p["id"]: p["name"] for p in self.data["people"]}
        for key, code in self.data["codes"].items():
            if code["state"] in ("failed", "stuck"):
                add(f"code_{code['state']}", "alert", key, name=names.get(key, ""), code=key)
        for first, second in overlaps(self.stays):
            if second["end"] > now.isoformat():
                add("overlap", "alert", second["id"], name=first["name"], other=second["name"], at=second["start"])
        cleaning = self.data["cleaning"]
        if cleaning and not cleaning["done"] and not current:
            late = start is not None and start - now < timedelta(hours=1)
            add("cleaning", "alert" if late else "warn", cleaning["stay"], at=self.clean_by(cleaning).isoformat())
        for what in ("heat", "water", "lights"):
            if what in self.data["retry"]:
                add(f"{what}_failed", "alert" if what != "lights" else "warn")
        cold = [t for e in self.roles[CONF_CLIMATES] if (t := self._measured(e)) is not None and t < FREEZING]
        if cold:
            add("cold", "alert", t=round(min(cold), 1))
        lock = self.hass.states.get(self.roles[CONF_LOCK]) if self.roles[CONF_LOCK] else None
        if self.roles[CONF_LOCK] and (lock is None or lock.state in NO_STATE):
            add("lock_silent", "alert" if soon or current else "warn")
        level = self.hass.states.get(self.roles["battery"]) if self.roles["battery"] else None
        if level and _number(level.state) is not None and _number(level.state) <= LOW_BATTERY:  # type: ignore[operator]
            add("battery", "alert" if soon or current else "warn", n=round(_number(level.state) or 0))
        if self.settings["warn_windows"] and not current:
            wait = timedelta(minutes=self.settings["windows_after"])
            for state in self._on(CONF_OPENINGS):
                if now - state.last_changed >= wait:
                    add("opening", "warn", state.entity_id, name=state.name)
        for calendar in self.silent:
            state = self.hass.states.get(calendar)
            add("calendar", "warn", calendar, name=state.name if state else calendar)
        for item in self.settings["supplies"]:
            left = self.data["supplies"].get(item["name"], item["full"])
            if left <= item["low"]:
                add("supply", "info", item["name"], name=item["name"], n=left)
        return tasks

    def _measured(self, entity: str) -> float | None:
        state = self.hass.states.get(entity)
        value = state.attributes.get("current_temperature") if state else None
        if not isinstance(value, (int, float)):
            return None
        return float(value) if self.hass.config.units.temperature_unit == "°C" else (value - 32) * 5 / 9

    # ── Who comes in ──
    @callback
    def _changed(self, event: Event) -> None:
        old, new = event.data["old_state"], event.data["new_state"]
        if event.data["entity_id"] in self.roles[CONF_CALENDARS]:
            self.read_at = None  # asked again at once
        if old and new and new.entity_id == self.roles[CONF_LOCK] and old.state != new.state:
            entry = er.async_get(self.hass).async_get(new.entity_id)
            # Those whose keypad says which slot was used are told by their events
            told = entry is not None and entry.platform in ("zwave_js", "zha")
            if not told and new.state in ("locked", "unlocked") and old.state not in NO_STATE:
                self._pass(new.state == "unlocked", new.attributes.get("changed_by"))
        self.manager.async_soon()

    @callback
    def _keypad(self, event: Event) -> None:
        """A code typed on a Z-Wave or a Zigbee lock."""
        lock = er.async_get(self.hass).async_get(self.roles[CONF_LOCK]) if self.roles[CONF_LOCK] else None
        if lock is None or lock.device_id is None or event.data.get("device_id") != lock.device_id:
            return
        if event.event_type == "zwave_js_notification":
            # Access control: 5, locked by the keypad; 6, unlocked by it
            if event.data.get("type") != 6 or event.data.get("event") not in (5, 6):
                return
            entered, slot = event.data["event"] == 6, (event.data.get("parameters") or {}).get("userId")
        else:
            args = event.data.get("args")
            if event.data.get("command") != "operation_event_notification" or not isinstance(args, dict):
                return
            if str(args.get("source")).lower() != "keypad":
                return
            entered, slot = str(args.get("operation")).lower() == "unlock", args.get("code_slot")
        self._pass(entered, None, slot)
        self.manager.async_soon()

    @callback
    def _pass(self, entered: bool, name: str | None, slot: int | None = None) -> None:
        now = dt_util.utcnow()
        key = next(
            (k for k, c in self.data["codes"].items() if slot and c["where"] and c["where"]["slot"] == slot), None
        )
        known = {s["id"]: s["name"] for s in self.booked()} | {p["id"]: p["name"] for p in self.data["people"]}
        self.data["passes"].append(
            {
                "at": now.isoformat(),
                "in": entered,
                "name": known.get(key, "") if key else str(name or "")[:60],
                "code": slot is not None,
            }
        )
        if entered and key and any(s["id"] == key for s in self.booked()):
            self.data["arrived"].setdefault(key, now.isoformat())
        self.data["passes"] = self.data["passes"][-PASSES:]

    # ── What the panel asks for ──
    @callback
    def async_check(self, task: str, done: bool) -> None:
        """A task of the cleaning."""
        cleaning = self.data["cleaning"]
        if not cleaning or cleaning["done"]:
            return
        if done:
            cleaning["tasks"][task] = dt_util.utcnow().isoformat()
        else:
            cleaning["tasks"].pop(task, None)

    async def async_cleaned(self) -> None:
        """The cleaning is over: the property is ready."""
        cleaning = self.data["cleaning"]
        if not cleaning or cleaning["done"]:
            return
        cleaning["done"] = self.data["clean_since"] = dt_util.utcnow().isoformat()
        await self.manager.async_tell(self.manager.settings["notify"], self, "say_cleaned")

    @callback
    def async_supply(self, name: str, left: int) -> None:
        """What is left of something."""
        if any(item["name"] == name for item in self.settings["supplies"]):
            self.data["supplies"][name] = left

    @callback
    def async_save_stay(self, stay: Stay) -> None:
        """Add a stay or dates kept free, or change one; one of a calendar is changed here only."""
        key = stay.pop("id", None)
        self.data["over"].pop(key, None)
        if key and any(s["id"] == key for s in self.data["calendar"]):
            self.data["edits"][key] = stay
            return
        kept = [s for s in self.data["manual"] if s["id"] != key]
        self.data["manual"] = [*kept, {"phone": None, "from": "panel", **stay, "id": key or uuid4().hex[:12]}]

    @callback
    def async_remove_stay(self, key: str) -> None:
        """Forget a stay of the panel; one of a calendar is as the calendar says again."""
        self.data["manual"] = [s for s in self.data["manual"] if s["id"] != key]
        self.data["edits"].pop(key, None)

    @callback
    def async_left(self) -> None:
        """They left before the hour."""
        if self.data["current"]:
            self.data["over"][self.data["current"]] = dt_util.utcnow().isoformat()

    @callback
    def async_save_person(self, person: dict[str, Any]) -> None:
        """Someone with a code of their own."""
        key = person.get("id") or f"p{uuid4().hex[:11]}"
        code = person.get("code") or self._new_code()
        others = {c["code"] for k, c in self.data["codes"].items() if k != key}
        others |= {p["code"] for p in self.data["people"] if p["id"] != key}
        if code in others:
            raise ValueError("code_taken")
        kept = [p for p in self.data["people"] if p["id"] != key]
        self.data["people"] = [*kept, {**person, "id": key, "code": code}]
        self.data["retry"].pop(f"code_{key}", None)

    @callback
    def async_remove_person(self, key: str) -> None:
        """They do not come any more: their code goes at once."""
        self.data["people"] = [p for p in self.data["people"] if p["id"] != key]
        if code := self.data["codes"].get(key):
            code["until"] = ""
        self.data["retry"].pop(f"code_{key}", None)

    @callback
    def async_new_code(self, key: str) -> None:
        """Another code for a stay."""
        if (code := self.data["codes"].get(key)) and not any(p["id"] == key for p in self.data["people"]):
            code["code"] = self._new_code()
            if code["where"]:
                code["state"] = "planned"
            self.data["sent"] = [s for s in self.data["sent"] if s != key]
            self.data["retry"].pop(f"code_{key}", None)

    @callback
    def async_forget_code(self, key: str) -> None:
        """A code taken back by hand from a lock that does not answer."""
        if (code := self.data["codes"].get(key)) and code["state"] == "stuck":
            code.update(where=None, written=None, state="planned")
            self.data["retry"].pop(f"code_{key}", None)

    @callback
    def async_sent(self, key: str, sent: bool) -> None:
        """The message of a stay was sent."""
        self.data["sent"] = [*(s for s in self.data["sent"] if s != key), *([key] if sent else [])]

    @callback
    def async_snapshot(self, now: datetime, admin: bool) -> dict[str, Any]:
        """What the panel shows; the codes and who came in, for the administrators only."""
        current, following = self.around(now)
        cleaning = self.data["cleaning"]
        shown: dict[str, Any] = {
            "id": self.id,
            "name": self.name,
            "settings": self.settings,
            "roles": self.roles,
            "driver": self.driver,
            "status": self.status(now),
            "current": current["id"] if current else None,
            "next": following["id"] if following else None,
            "stays": [{k: v for k, v in s.items() if k != "phone"} for s in self.stays],
            "over": self.data["over"],
            "arrived": self.data["arrived"],
            "cleaning": {**cleaning, "by": self.clean_by(cleaning).isoformat()} if cleaning else None,
            "clean_since": self.data["clean_since"],
            "heat": self.data["heat"],
            "mode": self.heating_mode(now, current, following),
            "water_closed": self.data["water_closed"],
            "supplies": self.data["supplies"],
            "read_at": self.read_at.isoformat() if self.read_at else None,
            "tasks": self.tasks,
        }
        if admin:
            shown |= {
                "codes": {k: {"code": c["code"], "state": c["state"]} for k, c in self.data["codes"].items()},
                "people": self.data["people"],
                "passes": self.data["passes"],
                "sent": self.data["sent"],
            }
        return shown


def _number(value: str) -> float | None:
    try:
        return float(value)
    except ValueError:
        return None
