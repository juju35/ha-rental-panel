"""The properties together: what is stored, the clock, the messages, and those who listen."""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, GLOBALS, PANEL_PATH, SUBENTRY_PROPERTY
from .property import Property

_LOGGER = logging.getLogger(__name__)
INTERVAL = timedelta(minutes=1)
CALENDARS_EVERY = timedelta(minutes=15)


def settings_of(entry: ConfigEntry) -> dict[str, Any]:
    """The settings of the panel, defaults filled in."""
    return {key: entry.options.get(key, default) for key, default in GLOBALS.items()}


def _texts(language: str) -> dict[str, str]:
    """The panel's strings, for the notifications: the language's over the English ones."""
    base = Path(__file__).parent / "frontend" / "i18n"
    out: dict[str, str] = {}
    for name in ("en", language.split("-")[0], language):
        path = base / f"{name}.json"
        if path.is_file():
            out.update(json.loads(path.read_text(encoding="utf-8")))
    return out


class RentalManager:
    """Every property of the panel."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.properties: dict[str, Property] = {}
        self.sensor_id: str | None = None
        self.revision = 0
        self._shown = ""
        self._saved = ""
        # Codes are in it: readable by the owner of the files alone
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.{entry.entry_id}", private=True)
        self._data: dict[str, Any] = {"properties": {}, "notified": []}
        self._listeners: list[Callable[[], None]] = []
        self._lock = asyncio.Lock()
        self._check = Debouncer(hass, _LOGGER, cooldown=2, immediate=False, function=self.async_evaluate)

    @property
    def settings(self) -> dict[str, Any]:
        """The settings of the panel."""
        return settings_of(self.entry)

    @property
    def tasks(self) -> list[dict[str, Any]]:
        """What there is to see to in every property, the urgent first."""
        order = {"alert": 0, "warn": 1, "info": 2}
        tasks = [{**t, "property": p.id} for p in self.properties.values() for t in p.tasks]
        return sorted(tasks, key=lambda t: order[t["level"]])

    # ── Start and stop ──
    async def async_start(self) -> None:
        """Read what is stored, then follow the clock and the states."""
        self._data |= await self._store.async_load() or {}
        await self._async_properties()
        await self.async_evaluate()
        on_unload = self.entry.async_on_unload
        on_unload(async_track_time_interval(self.hass, self._tick, INTERVAL))
        if self.hass.state is not CoreState.running:
            # The integrations loaded after this one bring their entities
            on_unload(self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, self._started))
        on_unload(self._stop)

    async def _async_properties(self) -> None:
        """The properties as they are set up now; one that went leaves no code behind."""
        stored = self._data["properties"]
        here = {k: s for k, s in self.entry.subentries.items() if s.subentry_type == SUBENTRY_PROPERTY}
        for key in [k for k in self.properties if k not in here]:
            gone = self.properties.pop(key)
            gone.async_stop()
            await gone.async_take_all_back()
        for key, subentry in here.items():
            if known := self.properties.get(key):
                known.async_configure(subentry)
                known.read_at = None
            else:
                self.properties[key] = Property(self, subentry, stored.setdefault(key, {}))
        self._data["properties"] = {k: v for k, v in stored.items() if k in here}

    @callback
    def _stop(self) -> None:
        self._check.async_shutdown()
        for known in self.properties.values():
            known.async_stop()

    async def _started(self, _: Any) -> None:
        await self.async_options_updated()

    def _digest(self) -> str:
        return json.dumps(self._data, sort_keys=True, default=str)

    async def async_flush(self) -> None:
        """Write what is known now."""
        self._saved = self._digest()
        await self._store.async_save(self._data)

    @callback
    def async_soon(self) -> None:
        """A state changed: look again."""
        self._check.async_schedule_call()

    async def _tick(self, _: datetime) -> None:
        await self.async_evaluate()

    async def async_options_updated(self) -> None:
        """A setting, an entity or a property changed."""
        async with self._lock:
            await self._async_properties()
        await self.async_evaluate()

    # ── The rules ──
    async def async_evaluate(self) -> None:
        """Do what is due in each property; tell the panel, the sensors and the phones what changed."""
        async with self._lock:
            now = dt_util.utcnow()
            for known in self.properties.values():
                if known.read_at is None or now - known.read_at >= CALENDARS_EVERY:
                    await known.async_read(now)
                await known.async_evaluate(now)
            await self._async_notify()
            if (digest := self._digest()) != self._saved:
                self._saved = digest
                self._store.async_delay_save(lambda: self._data, 5)
            self._update(now)

    async def async_do(self, act: Callable[[], Any]) -> None:
        """Something asked by the panel: one thing at a time."""
        async with self._lock:
            result = act()
            if asyncio.iscoroutine(result):
                await result
        await self.async_evaluate()

    # ── The messages ──
    async def async_tell(self, targets: list[str], known: Property, text: str, **values: Any) -> None:
        """Send a message about a property to phones or to notify entities."""
        targets = [t for t in targets if t]
        if not targets:
            return
        texts = await self.hass.async_add_executor_job(_texts, self.hass.config.language)
        if isinstance(values.get("at"), str) and (when := dt_util.parse_datetime(values["at"])):
            values["at"] = f"{dt_util.as_local(when):%H:%M}"
        message = texts.get(text, text)
        for key, value in values.items():
            message = message.replace(f"{{{key}}}", str(value or ""))
        if "t" in values and self.hass.config.units.temperature_unit == "°F":
            message = message.replace(f"{values['t']} °C", f"{round(values['t'] * 9 / 5 + 32)} °F")
        for target in targets:
            try:
                if target.startswith("notify."):
                    data = {"entity_id": target, "title": known.name, "message": message}
                    await self.hass.services.async_call("notify", "send_message", data, blocking=True)
                elif self.hass.services.has_service("notify", target):
                    more = {"tag": f"{DOMAIN}_{known.id}_{text}", "url": f"/{PANEL_PATH}"}
                    data = {"title": known.name, "message": message, "data": more}
                    await self.hass.services.async_call("notify", target, data, blocking=False)
            except (HomeAssistantError, ValueError) as err:
                _LOGGER.warning("A message was not sent: %s", type(err).__name__)

    async def _async_notify(self) -> None:
        """Say each new alert once; said again only after it is over."""
        alerts = {t["key"]: t for t in self.tasks if t["level"] == "alert"}
        new = [t for key, t in alerts.items() if key not in self._data["notified"]]
        self._data["notified"] = list(alerts)
        for task in new:
            values = {k: v for k, v in task.items() if k in ("name", "other", "at", "t", "n")}
            await self.async_tell(
                self.settings["notify"], self.properties[task["property"]], f"task_{task['kind']}", **values
            )

    # ── Those who listen ──
    @callback
    def async_listen(self, update: Callable[[], None]) -> Callable[[], None]:
        """Call ``update`` when something changes."""
        self._listeners.append(update)
        return lambda: self._listeners.remove(update)

    @callback
    def async_snapshot(self, admin: bool) -> dict[str, Any]:
        """What the panel shows."""
        now = dt_util.utcnow()
        return {
            "properties": [p.async_snapshot(now, admin) for p in self.properties.values()],
            "settings": self.settings,
            "sensor": self.sensor_id,
        }

    @callback
    def _update(self, now: datetime) -> None:
        shown = [{**p.async_snapshot(now, True), "read_at": None} for p in self.properties.values()]
        digest = json.dumps([shown, self.settings], sort_keys=True, default=str)
        if digest == self._shown:
            return
        self._shown = digest
        self.revision += 1
        for update in list(self._listeners):
            update()


async def async_forget(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """The integration is removed: the codes it wrote are taken back, then everything is forgotten."""
    manager = RentalManager(hass, entry)
    stored = await manager._store.async_load() or {}
    for key, data in stored.get("properties", {}).items():
        if subentry := entry.subentries.get(key):
            known = Property(manager, subentry, data)
            known.async_stop()
            await known.async_take_all_back()
    await manager._store.async_remove()
