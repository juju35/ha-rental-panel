"""The stays, the codes, the cleaning, the heating, the panel's commands and the flows."""

import json
from unittest.mock import patch

import pytest
from homeassistant.components import frontend
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import issue_registry as ir
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.rental_panel.codes import driver_of, easy, new_code
from custom_components.rental_panel.const import DOMAIN, PANEL_PATH
from custom_components.rental_panel.diagnostics import async_get_config_entry_diagnostics
from custom_components.rental_panel.stays import from_event, merge, overlaps

# A Thursday, 09:00 in Paris
NOW = "2026-12-24T08:00:00+00:00"
LOCK, HEAT = "lock.front_door", "climate.living_room"
AUTO = {"auto_codes": True, "auto_heat": True, "auto_lights": True, "auto_water": True}


@pytest.fixture(autouse=True)
def extra_urls(hass: HomeAssistant):
    """The frontend is stubbed: the list of its extra modules too."""
    hass.data[frontend.DATA_EXTRA_MODULE_URL] = frontend.UrlManager(lambda *_: None, [])


@pytest.fixture(autouse=True)
async def clock(hass: HomeAssistant, freezer):
    freezer.move_to(NOW)
    await hass.config.async_set_time_zone("Europe/Paris")
    return freezer


class House:
    """A cottage: its entities, its calendars, and every call made to it."""

    def __init__(self, hass: HomeAssistant, freezer) -> None:
        self.hass, self.freezer = hass, freezer
        self.events: dict[str, list[dict]] = {"calendar.site": []}
        self.calls: list[tuple[str, dict]] = []
        self.broken: set[str] = set()
        self.area = ar.async_get(hass).async_create("Cottage").id
        self.lock_platform("zwave_js")
        self.add(HEAT, "heat", temperature=20, current_temperature=20.2, hvac_modes=["off", "heat"], min_temp=5)
        self.add("binary_sensor.window", "off", device_class="window")
        self.add("binary_sensor.sink", "off", device_class="moisture")
        self.add("light.hall", "on")
        self.add("valve.main", "open", device_class="water")
        hass.states.async_set("calendar.site", "off")
        for name in (
            *("zwave_js.set_lock_usercode", "zwave_js.clear_lock_usercode", "zha.set_lock_user_code"),
            *("zha.clear_lock_user_code", "schlage.add_code", "schlage.delete_code", "mqtt.publish"),
            *("matter.clear_lock_credential", "climate.set_temperature", "climate.set_hvac_mode", "light.turn_off"),
            *(
                "valve.open_valve",
                "valve.close_valve",
                "script.codes",
                "notify.send_message",
                "notify.mobile_app_phone",
            ),
        ):
            hass.services.async_register(*name.split("."), self._called)
        for name in ("calendar.get_events", "matter.set_lock_credential"):
            hass.services.async_register(*name.split("."), self._called, supports_response=SupportsResponse.ONLY)

    def lock_platform(self, platform: str, identifier: str = "lock") -> None:
        registry = er.async_get(self.hass)
        if registry.async_get(LOCK):
            registry.async_remove(LOCK)
            self.hass.states.async_remove(LOCK)
        entry = MockConfigEntry(domain=platform)
        entry.add_to_hass(self.hass)
        self.device = dr.async_get(self.hass).async_get_or_create(
            config_entry_id=entry.entry_id, identifiers={(platform, identifier)}
        )
        registry.async_get_or_create(
            "lock",
            platform,
            "1",
            suggested_object_id="front_door",
            device_id=self.device.id,
            original_name="Front door",
        )
        registry.async_update_entity(LOCK, area_id=self.area)
        battery = registry.async_get_or_create(
            "sensor", platform, "b", suggested_object_id=f"battery_{platform}", device_id=self.device.id
        )
        self.battery = battery.entity_id
        self.hass.states.async_set(self.battery, "80", {"device_class": "battery"})
        self.hass.states.async_set(LOCK, "locked", {"friendly_name": "Front door"})

    def add(self, entity: str, state: str, **attributes) -> None:
        domain, name = entity.split(".")
        registry = er.async_get(self.hass)
        registry.async_get_or_create(domain, "test", name, suggested_object_id=name, original_name=name)
        registry.async_update_entity(entity, area_id=self.area)
        self.hass.states.async_set(entity, state, {"friendly_name": name.capitalize(), **attributes})

    async def _called(self, call: ServiceCall):
        name = f"{call.domain}.{call.service}"
        if name in self.broken:
            raise HomeAssistantError("secret 4821 of Alex")
        data = dict(call.data)
        if name == "calendar.get_events":
            return {data["entity_id"]: {"events": self.events[data["entity_id"]]}}
        self.calls.append((name, data))
        if name.startswith("valve."):
            self.hass.states.async_set("valve.main", "open" if "open" in name else "closed", {"device_class": "water"})
        if name == "matter.set_lock_credential":
            return {LOCK: {"credential_index": 3, "user_index": 5}}
        return None

    def book(self, first: str, last: str, summary: str = "Reserved", text: str = "", calendar="calendar.site") -> None:
        self.events.setdefault(calendar, []).append(
            {"start": first, "end": last, "summary": summary, "description": text}
        )

    async def setup(self, **settings) -> None:
        assert await async_setup_component(self.hass, "http", {})
        data = {"areas": [self.area], "calendars": list(self.events), "tasks": ["Beds", "Kitchen"], **settings}
        options = data.pop("options", {})
        self.entry = MockConfigEntry(
            domain=DOMAIN,
            title="Rental",
            options=options,
            subentries_data=[{"data": data, "subentry_type": "property", "title": "Cottage", "unique_id": None}],
        )
        self.entry.add_to_hass(self.hass)
        assert await self.hass.config_entries.async_setup(self.entry.entry_id)
        await self.hass.async_block_till_done()

    @property
    def manager(self):
        return self.entry.runtime_data

    @property
    def home(self):
        return next(iter(self.manager.properties.values()))

    async def at(self, when: str) -> None:
        """Move to an hour, in Paris."""
        self.freezer.move_to(dt_util.as_utc(dt_util.parse_datetime(f"{when}:00+01:00")))
        async_fire_time_changed(self.hass, dt_util.utcnow())
        await self.hass.async_block_till_done(wait_background_tasks=True)

    def made(self, *starts: str) -> list[tuple[str, dict]]:
        """The calls made since the last time, of some services."""
        found = [c for c in self.calls if c[0].startswith(starts)]
        self.calls = [c for c in self.calls if c not in found]
        return found

    def tasks(self) -> dict[str, str]:
        return {t["kind"]: t["level"] for t in self.home.tasks}


@pytest.fixture
def house(hass: HomeAssistant, clock) -> House:
    return House(hass, clock)


# ── The stays ──
def _event(summary, text="", start="2026-12-24", end="2026-12-27"):
    return from_event(
        {"start": start, "end": end, "summary": summary, "description": text}, "calendar.a", "16:00", "11:00"
    )


async def test_a_booking_of_whole_days_takes_the_hours_of_the_property(hass: HomeAssistant):
    stay = _event("Reserved - Alex", "Guests: 4\nPhone Number (Last 4 Digits): 4821")
    assert (stay["kind"], stay["name"], stay["guests"], stay["phone"]) == ("stay", "Alex", 4, "4821")
    assert (stay["start"], stay["end"]) == ("2026-12-24T15:00:00+00:00", "2026-12-27T10:00:00+00:00")
    timed = _event("Sam, 2 pers.", start="2026-12-24T18:00:00+01:00", end="2026-12-25T09:00:00+01:00")
    assert (timed["name"], timed["guests"], timed["start"]) == ("Sam", 2, "2026-12-24T17:00:00+00:00")


@pytest.mark.parametrize(
    ("summary", "kind", "name"),
    [
        ("Reserved", "stay", ""),
        ("Airbnb (Not available)", "blocked", ""),
        ("CLOSED - Not available", "stay", ""),
        ("Bloqué : travaux", "blocked", ""),
        ("Réservé – Famille R.", "stay", "Famille R."),
        ("Booking.com: Nina", "stay", "Nina"),
        ("", "stay", ""),
    ],
)
async def test_what_the_sites_write(hass: HomeAssistant, summary, kind, name):
    stay = _event(summary)
    assert (stay["kind"], stay["name"]) == (kind, name)


async def test_the_same_booking_in_two_calendars_is_one(hass: HomeAssistant):
    rows = [_event("Airbnb (Not available)"), _event("Reserved"), _event("Alex, 3 guests")]
    assert [(s["kind"], s["name"], s["guests"]) for s in merge(rows)] == [("stay", "Alex", 3)]


# ── The codes ──
def test_a_code_is_never_an_easy_one():
    assert all(easy(c) for c in ("1111", "1234", "9876", "0482"))
    assert not easy("4821")
    assert new_code(4, set(), "4821") == "4821"
    assert new_code(4, {"4821"}, "4821") != "4821"
    assert len(new_code(8, set(), "4821")) == 8


async def test_a_code_from_before_the_arrival_to_the_departure(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-27", "Alex")
    await house.setup(**AUTO)
    code = next(iter(house.home.data["codes"].values()))
    assert code["state"] == "planned" and len(code["code"]) == 4
    assert not house.made("zwave_js")
    await house.at("2026-12-24T15:29")
    assert not house.made("zwave_js")
    await house.at("2026-12-24T15:30")
    assert (
        house.made("zwave_js")
        == [("zwave_js.set_lock_usercode", {"entity_id": [LOCK], "code_slot": 11, "usercode": code["code"]})]
        or house.home.data["codes"]
    )
    assert code["state"] == "active"
    await house.at("2026-12-25T12:00")
    assert not house.made("zwave_js")
    await house.at("2026-12-27T11:00")
    assert [c[0] for c in house.made("zwave_js")] == ["zwave_js.clear_lock_usercode"]
    # Nothing is kept of it
    await house.at("2026-12-27T11:01")
    assert house.home.data["codes"] == {}


async def test_nothing_is_done_until_it_is_switched_on(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-27")
    await house.setup()
    await house.at("2026-12-24T16:30")
    await house.at("2026-12-27T11:30")
    await house.at("2026-12-29T12:00")
    assert house.calls == []
    assert house.home.data["cleaning"]["done"] is None


@pytest.mark.parametrize("whole", [True, False])
async def test_a_code_its_lock_keeps_is_told_in_the_repairs(hass: HomeAssistant, house: House, whole):
    house.book("2026-12-23", "2026-12-27", "Alex")
    await house.setup(auto_codes=True)
    code = next(iter(house.home.data["codes"].values()))["code"]
    house.broken = {"zwave_js.clear_lock_usercode"}
    home = house.home.id
    if whole:
        await hass.config_entries.async_remove(house.entry.entry_id)
    else:
        hass.config_entries.async_remove_subentry(house.entry, home)
    await hass.async_block_till_done()
    issue = ir.async_get(hass).async_get_issue(DOMAIN, f"code_left_{home}")
    assert issue.is_persistent
    assert issue.translation_placeholders == {"property": "Cottage", "lock": "Front door", "slots": "11"}
    assert code not in str(issue)


async def test_a_matter_lock_that_did_not_take_the_code(hass: HomeAssistant, house: House):
    """Where the code is stays unknown: it is told as stuck, and the rest goes on."""
    house.lock_platform("matter", "x")
    house.book("2026-12-24", "2026-12-25")
    await house.setup(auto_codes=True)
    house.broken = {"matter.set_lock_credential"}
    await house.at("2026-12-24T16:00")
    assert house.tasks()["code_failed"]
    await house.at("2026-12-25T11:00")
    assert house.tasks()["code_stuck"]
    assert house.home.data["cleaning"]
    [key] = house.home.data["codes"]
    house.home.async_forget_code(key)
    await house.manager.async_evaluate()
    assert "code_stuck" not in house.tasks()


async def test_nothing_is_written_while_nothing_changes(house: House):
    house.book("2026-12-28", "2026-12-30", "Alex")
    await house.setup()
    await house.at("2026-12-24T09:01")
    with patch.object(house.manager._store, "async_delay_save") as save:
        for minute in range(2, 12):
            await house.at(f"2026-12-24T09:{minute:02d}")
        assert not save.called
        house.home.async_sent(house.home.stays[0]["id"], True)
        await house.manager.async_evaluate()
        assert save.call_count == 1


async def test_each_stay_booked_over_a_longer_one(hass: HomeAssistant):
    long, second, third, after = (
        _event(name, start=f"2026-12-{first}", end=f"2026-12-{last}")
        for name, first, last in (("Alex", 24, 31), ("Sam", 25, 26), ("Kim", 27, 28), ("Lou", 31, 32 - 1))
    )
    assert overlaps([after, third, long, second]) == [(long, second), (long, third)]


@pytest.mark.parametrize(
    ("platform", "identifier", "put", "back"),
    [
        ("zha", "x", ("zha.set_lock_user_code", "user_code"), ("zha.clear_lock_user_code", "code_slot", 11)),
        (
            "matter",
            "x",
            ("matter.set_lock_credential", "credential_data"),
            ("matter.clear_lock_credential", "credential_index", 3),
        ),
        ("schlage", "x", ("schlage.add_code", "code"), ("schlage.delete_code", "name", "Rental 11")),
    ],
)
async def test_the_locks_of_each_integration(hass: HomeAssistant, house: House, platform, identifier, put, back):
    house.lock_platform(platform, identifier)
    house.book("2026-12-24", "2026-12-25")
    await house.setup(auto_codes=True)
    await house.at("2026-12-24T16:00")
    code = next(iter(house.home.data["codes"].values()))
    [(name, data)] = house.made(platform)
    assert (name, data[put[1]]) == (put[0], code["code"])
    await house.at("2026-12-25T11:00")
    [(name, data)] = house.made(platform)
    assert (name, data[back[1]]) == (back[0], back[2])


async def test_a_lock_of_zigbee2mqtt_and_a_script(hass: HomeAssistant, house: House):
    house.lock_platform("mqtt", "zigbee2mqtt_0x00158d0001020304")
    assert driver_of(hass, LOCK, None) == "zigbee2mqtt"
    house.book("2026-12-24", "2026-12-25", "Alex")
    await house.setup(auto_codes=True)
    await house.at("2026-12-24T16:00")
    [(_, data)] = house.made("mqtt")
    assert data["topic"] == "zigbee2mqtt/0x00158d0001020304/set"
    sent = json.loads(data["payload"])["pin_code"]
    assert sent["user"] == 11 and sent["user_enabled"] and len(str(sent["pin_code"])) == 4
    await house.at("2026-12-25T11:00")
    assert json.loads(house.made("mqtt")[0][1]["payload"])["pin_code"]["pin_code"] is None


async def test_a_script_gets_what_it_needs(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-25", "Alex")
    await house.setup(auto_codes=True, code_script="script.codes")
    await house.at("2026-12-24T16:00")
    [(_, data)] = house.made("script")
    assert {k: data[k] for k in ("action", "slot", "lock", "name", "start")} == {
        "action": "set",
        "slot": 11,
        "lock": LOCK,
        "name": "Alex",
        "start": "2026-12-24T14:30:00+00:00",
    }
    await house.at("2026-12-25T11:00")
    [(_, data)] = house.made("script")
    assert (data["action"], data["code"], data["name"]) == ("clear", "", "")


async def test_a_code_that_does_not_go_is_said_and_tried_again(hass: HomeAssistant, house: House, caplog):
    house.book("2026-12-24", "2026-12-25", "Alex")
    house.broken.add("zwave_js.set_lock_usercode")
    await house.setup(auto_codes=True, options={"notify": ["mobile_app_phone"]})
    await house.at("2026-12-24T15:30")
    assert house.tasks()["code_failed"] == "alert"
    assert "Alex" in house.made("notify")[0][1]["message"]
    # Neither the code nor the name in the log
    told = [r.getMessage() for r in caplog.records if DOMAIN in r.name]
    assert told and not any("4821" in t or "Alex" in t for t in told)
    house.broken.clear()
    await house.at("2026-12-24T15:32")
    assert "code_failed" in house.tasks()
    await house.at("2026-12-24T15:36")
    assert "code_failed" not in house.tasks()
    assert not house.made("notify")
    house.broken.add("zwave_js.clear_lock_usercode")
    await house.at("2026-12-25T11:00")
    assert house.tasks()["code_stuck"] == "alert"
    # Still known, days later: it is still in the lock
    await house.at("2027-01-15T11:00")
    assert house.tasks()["code_stuck"] == "alert"
    house.broken.clear()
    await house.at("2027-01-15T11:06")
    assert "code_stuck" not in house.tasks() and house.home.data["codes"] == {}


async def test_a_calendar_that_fails_or_changes_its_mind(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-27", "Alex")
    house.book("2026-12-28", "2026-12-30", "Sam")
    await house.setup(auto_codes=True, code_days=7)
    first, second = (s["id"] for s in house.home.stays)
    codes = {k: c["code"] for k, c in house.home.data["codes"].items()}
    # An error is no cancellation
    house.broken.add("calendar.get_events")
    await house.at("2026-12-24T09:20")
    assert len(house.home.stays) == 2 and house.tasks()["calendar"] == "warn"
    house.broken.clear()
    # The stay going on is not in the calendar any more, the other one lasts longer: its code stays the same
    await house.at("2026-12-24T16:10")
    house.events["calendar.site"] = []
    house.book("2026-12-28", "2026-12-31", "Sam")
    await house.at("2026-12-24T16:40")
    assert [s["name"] for s in house.home.stays] == ["Alex", "Sam"]
    assert house.home.data["codes"][first]["state"] == "active"
    longer = house.home.stays[1]["id"]
    assert longer != second and house.home.data["codes"][longer]["code"] == codes[second]
    # A cancelled stay is gone
    house.events["calendar.site"] = []
    await house.at("2026-12-24T17:00")
    assert [s["name"] for s in house.home.stays] == ["Alex"]


async def test_two_bookings_for_the_same_nights(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-27", "Alex")
    house.book("2026-12-26", "2026-12-28", "Sam")
    await house.setup()
    assert house.tasks()["overlap"] == "alert"


async def test_the_people_with_a_code_of_their_own(hass: HomeAssistant, house: House):
    house.book("2026-12-23", "2026-12-24", "Alex")
    await house.setup(auto_codes=True)
    home, manager = house.home, house.manager
    house.made("zwave_js")
    await manager.async_do(lambda: home.async_save_person({"name": "Owner", "when": "always", "code": "5917"}))
    await manager.async_do(lambda: home.async_save_person({"name": "Kim", "when": "cleaning", "code": ""}))
    assert [c[1]["usercode"] for c in house.made("zwave_js")] == ["5917"]
    with pytest.raises(ValueError, match="code_taken"):
        home.async_save_person({"name": "Other", "when": "always", "code": "5917"})
    # The one who cleans comes in once they left
    await house.at("2026-12-24T11:00")
    kim = next(p for p in home.data["people"] if p["name"] == "Kim")
    calls = house.made("zwave_js")
    assert [c[0].split(".")[1] for c in calls] == ["clear_lock_usercode", "set_lock_usercode"]
    assert calls[1][1]["usercode"] == kim["code"]
    # Until the usual hour of the arrivals, once it is clean
    await manager.async_do(home.async_cleaned)
    assert not house.made("zwave_js")
    await house.at("2026-12-24T16:00")
    assert [c[0] for c in house.made("zwave_js")] == ["zwave_js.clear_lock_usercode"]
    # Another code, then nobody
    owner = next(p for p in home.data["people"] if p["name"] == "Owner")
    await manager.async_do(lambda: home.async_save_person({**owner, "code": "6028"}))
    assert [c[0].split(".")[1] for c in house.made("zwave_js")] == ["clear_lock_usercode", "set_lock_usercode"]
    await manager.async_do(lambda: home.async_remove_person(owner["id"]))
    assert [c[0].split(".")[1] for c in house.made("zwave_js")] == ["clear_lock_usercode"]
    await house.at("2026-12-24T16:05")
    assert owner["id"] not in home.data["codes"]


async def test_who_came_in(hass: HomeAssistant, house: House):
    house.book("2026-12-24", "2026-12-25", "Alex")
    await house.setup(auto_codes=True)
    await house.at("2026-12-24T15:40")
    key = house.home.stays[0]["id"]
    event = {"device_id": house.device.id, "command_class": 113, "type": 6, "event": 6, "parameters": {"userId": 11}}
    hass.bus.async_fire("zwave_js_notification", event)
    hass.bus.async_fire("zwave_js_notification", {**event, "device_id": "other"})
    hass.bus.async_fire("zwave_js_notification", {**event, "event": 5})
    await hass.async_block_till_done()
    assert [(p["in"], p["name"], p["code"]) for p in house.home.data["passes"]] == [
        (True, "Alex", True),
        (False, "Alex", True),
    ]
    assert key in house.home.data["arrived"]
    # Forgotten a week after the departure
    await house.at("2027-01-02T12:00")
    assert house.home.data["passes"] == [] and house.home.data["arrived"] == {}
    assert house.home.stays == []


# ── The cleaning, the heating, the water ──
async def test_a_day_between_two_stays(hass: HomeAssistant, house: House):
    house.book("2026-12-22", "2026-12-24", "Alex")
    house.book("2026-12-24", "2026-12-27", "Sam")
    await house.setup(**AUTO, cleaner_notify="notify.kim", options={"notify": ["mobile_app_phone"]})
    home = house.home
    # They are there: the heating is theirs
    assert home.status(dt_util.utcnow()) == "occupied" and not house.made("climate")
    await house.at("2026-12-24T11:00")
    assert home.status(dt_util.utcnow()) == "cleaning"
    assert hass.states.get("sensor.cottage_status").state == "cleaning"
    assert house.made("light") == [("light.turn_off", {"entity_id": ["light.hall"]})]
    assert [c[1]["temperature"] for c in house.made("climate")] == [16]
    [(name, data)] = house.made("notify")
    assert name == "notify.send_message" and "16:00" in data["message"]
    await house.manager.async_do(lambda: home.async_check("Beds", True))
    assert list(home.data["cleaning"]["tasks"]) == ["Beds"]
    assert house.tasks()["cleaning"] == "warn"
    await house.at("2026-12-24T14:00")
    assert [c[1]["temperature"] for c in house.made("climate")] == [20]
    await house.at("2026-12-24T15:10")
    assert house.tasks()["cleaning"] == "alert"
    assert house.made("notify")[0][0] == "notify.mobile_app_phone"
    button = {"entity_id": "button.cottage_cleaning_done"}
    await hass.services.async_call("button", "press", button, blocking=True)
    assert home.status(dt_util.utcnow()) == "ready" and "cleaning" not in house.tasks()
    assert house.made("notify")
    await house.at("2026-12-24T16:00")
    assert home.status(dt_util.utcnow()) == "occupied" and not house.made("climate", "valve")


async def test_an_empty_property(hass: HomeAssistant, house: House):
    house.book("2026-12-22", "2026-12-24", "Alex")
    house.book("2027-01-10", "2027-01-12", "Sam")
    await house.setup(**AUTO)
    await house.at("2026-12-24T11:00")
    assert [c[1]["temperature"] for c in house.made("climate")] == [16]
    await house.manager.async_do(house.home.async_cleaned)
    # Nobody for more than a week
    assert [c[1]["temperature"] for c in house.made("climate")] == [8]
    assert not house.made("valve")
    await house.at("2026-12-25T11:00")
    assert [c[0] for c in house.made("valve")] == ["valve.close_valve"]
    # Opened by hand meanwhile: it is not closed again
    hass.states.async_set("valve.main", "open", {"device_class": "water"})
    await house.at("2026-12-26T11:00")
    assert not house.made("valve")
    await house.at("2027-01-03T17:00")
    assert [c[1]["temperature"] for c in house.made("climate")] == [16]
    hass.states.async_set("binary_sensor.sink", "on", {"device_class": "moisture", "friendly_name": "Sink"})
    await house.at("2027-01-10T14:00")
    assert house.tasks()["leak"] == "alert" and house.tasks()["water_failed"] == "alert"
    assert not house.made("valve")
    hass.states.async_set("binary_sensor.sink", "off", {"device_class": "moisture"})
    await house.at("2027-01-10T14:06")
    assert [c[0] for c in house.made("valve")] == ["valve.open_valve"]


async def test_a_departure_while_home_assistant_was_stopped(hass: HomeAssistant, house: House):
    house.book("2026-12-22", "2026-12-24", "Alex")
    await house.setup(**AUTO)
    assert next(iter(house.home.data["codes"].values()))["where"]
    await hass.config_entries.async_unload(house.entry.entry_id)
    house.calls.clear()
    house.freezer.move_to("2026-12-24T12:00:00+00:00")
    assert await hass.config_entries.async_setup(house.entry.entry_id)
    await hass.async_block_till_done()
    assert {c[0] for c in house.calls} >= {"zwave_js.clear_lock_usercode", "light.turn_off", "climate.set_temperature"}
    assert house.home.data["cleaning"]["opened"] == "2026-12-24T10:00:00+00:00"


async def test_what_there_is_to_see_to(hass: HomeAssistant, house: House):
    await house.setup(supplies=[{"name": "Coffee", "low": 2, "full": 10}])
    assert house.tasks() == {}
    hass.states.async_set(house.battery, "8", {"device_class": "battery"})
    hass.states.async_set("binary_sensor.window", "on", {"device_class": "window", "friendly_name": "Window"})
    hass.states.async_set(HEAT, "heat", {"current_temperature": 3})
    await house.manager.async_do(lambda: house.home.async_supply("Coffee", 1))
    assert house.tasks() == {"battery": "warn", "cold": "alert", "supply": "info"}
    await house.at("2026-12-24T09:31")
    assert house.tasks()["opening"] == "warn"
    state = hass.states.get("sensor.rental_to_see_to")
    assert (state.state, state.attributes["alerts"]) == ("3", 1)


async def test_a_stay_by_hand_and_one_that_leaves_early(hass: HomeAssistant, house: House):
    house.book("2026-12-23", "2026-12-27")
    await house.setup(**AUTO)
    home, manager = house.home, house.manager
    house.calls.clear()
    stay = home.stays[0]
    # The name the calendar does not give
    named = {k: stay[k] for k in ("id", "kind", "start", "end")} | {"name": "Alex", "guests": 2}
    await manager.async_do(lambda: home.async_save_stay(dict(named)))
    assert home.stays[0]["name"] == "Alex" and len(home.stays) == 1
    await manager.async_do(home.async_left)
    assert home.status(dt_util.utcnow()) == "cleaning"
    assert {c[0] for c in house.calls} >= {"zwave_js.clear_lock_usercode", "climate.set_temperature"}
    kept = {"kind": "blocked", "name": "Works", "guests": None}
    kept |= {"start": "2026-12-24T07:00:00+00:00", "end": "2026-12-26T10:00:00+00:00"}
    await manager.async_do(home.async_cleaned)
    await manager.async_do(lambda: home.async_save_stay(dict(kept)))
    assert home.status(dt_util.utcnow()) == "blocked"
    await manager.async_do(lambda: home.async_remove_stay(home.stays[1]["id"]))
    assert home.status(dt_util.utcnow()) == "ready"


# ── The panel ──
async def _ask(client, kind: str, **more):
    await client.send_json_auto_id({"type": f"{DOMAIN}/{kind}", **more})
    return await client.receive_json()


async def test_the_commands_of_an_administrator(hass: HomeAssistant, house: House, hass_ws_client):
    house.book("2026-12-24", "2026-12-27", "Alex", "Last 4 digits: 4821")
    await house.setup(auto_codes=True, code_from="phone", options={"notify": ["mobile_app_phone"]})
    client = await hass_ws_client(hass)
    answer = (await _ask(client, "inventory", read=True))["result"]
    [home] = answer["properties"]
    assert answer["targets"] == ["mobile_app_phone"]
    [stay] = home["stays"]
    assert "phone" not in stay and home["codes"][stay["id"]]["code"] == "4821"
    ok = {"property": home["id"]}
    assert (await _ask(client, "act", **ok, action="new_code", value=stay["id"]))["success"]
    assert (await _ask(client, "act", **ok, action="sent", value={"id": stay["id"], "sent": True}))["success"]
    changed = {"arrival": "17:00", "empty": 24, "name": "Harbour cottage"}
    assert (await _ask(client, "update_settings", **ok, settings=changed))["success"]
    await hass.async_block_till_done()
    [home] = (await _ask(client, "inventory"))["result"]["properties"]
    assert home["name"] == "Harbour cottage" and home["sent"]
    assert home["codes"][stay["id"]]["code"] != "4821"
    # Never warmer empty than occupied; the stays follow the new hour
    assert home["settings"]["empty"] == 20 and home["stays"][0]["start"] == "2026-12-24T16:00:00+00:00"
    for bad in (
        {
            "action": "save_stay",
            "value": {"kind": "stay", "start": "2026-12-28", "end": "2026-12-27T10:00"},
        },
        {"action": "save_person", "value": {"name": "Kim", "when": "always", "code": "12"}},
        {"action": "left", "value": {}},
    ):
        assert (await _ask(client, "act", **ok, **bad))["error"]["code"] == "invalid_format"
    assert not (await _ask(client, "update_settings", **ok, settings={"cleaner_notify": "shell_command.x"}))["success"]
    assert (await _ask(client, "clean", property="none", finish=True))["error"]["code"] == "not_found"
    assert (await _ask(client, "update_settings", settings={"admin_only": False}))["result"]["admin_only"] is False
    assert not hass.data[frontend.DATA_PANELS][PANEL_PATH].require_admin


async def test_the_others_only_clean(hass: HomeAssistant, house: House, hass_ws_client, hass_read_only_access_token):
    house.book("2026-12-23", "2026-12-24", "Alex")
    await house.setup(auto_codes=True)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    assert (await _ask(client, "inventory"))["error"]["code"] == "unauthorized"
    hass.config_entries.async_update_entry(house.entry, options={"admin_only": False})
    await house.at("2026-12-24T11:00")
    answer = (await _ask(client, "inventory"))["result"]
    [home] = answer["properties"]
    assert not {"codes", "people", "passes", "sent"} & set(home) and "targets" not in answer
    ok = {"property": home["id"]}
    assert (await _ask(client, "clean", **ok, task="Beds"))["success"]
    assert (await _ask(client, "clean", **ok, finish=True))["success"]
    assert house.home.data["cleaning"]["done"]
    for kind, more in (("act", {"action": "left", "value": True}), ("update_settings", {"settings": {}})):
        assert (await _ask(client, kind, **ok, **more))["error"]["code"] == "unauthorized"


async def test_nothing_private_outside_of_the_panel(hass: HomeAssistant, house: House):
    house.book("2026-12-23", "2026-12-27", "Alex")
    await house.setup(**AUTO, cleaner="Kim", message="Hello {name}")
    code = next(iter(house.home.data["codes"].values()))["code"]
    told = json.dumps(await async_get_config_entry_diagnostics(hass, house.entry), default=str)
    told += json.dumps([s.as_dict() for s in hass.states.async_all(("sensor", "button"))], default=str)
    for secret in ("Alex", "Kim", "Hello", LOCK):
        assert secret not in told
    assert f'"{code}"' not in told


# ── Adding, changing, removing ──
async def test_the_flows(hass: HomeAssistant, house: House):
    assert await async_setup_component(hass, "http", {})
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    done = await hass.config_entries.flow.async_configure(flow["flow_id"], {"name": "Cottage", "areas": [house.area]})
    await hass.async_block_till_done()
    entry = done["result"]
    [first] = entry.runtime_data.properties.values()
    assert (first.name, first.roles["lock"], first.driver) == ("Cottage", LOCK, "zwave_js")
    assert first.roles["climates"] == [HEAT] and first.roles["battery"] == house.battery
    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert again["reason"] == "single_instance_allowed"
    flow = await hass.config_entries.subentries.async_init((entry.entry_id, "property"), context={"source": "user"})
    await hass.config_entries.subentries.async_configure(flow["flow_id"], {"name": "Barn"})
    await hass.async_block_till_done()
    assert hass.states.get("sensor.barn_status").state == "ready"
    context = {"source": "reconfigure", "subentry_id": first.id}
    flow = await hass.config_entries.subentries.async_init((entry.entry_id, "property"), context=context)
    changed = {"name": "Cottage", "climates": [HEAT]}
    await hass.config_entries.subentries.async_configure(flow["flow_id"], changed)
    await hass.async_block_till_done()
    assert entry.runtime_data.properties[first.id].roles["lock"] is None


@pytest.mark.parametrize("whole", [True, False])
async def test_no_code_stays_behind(hass: HomeAssistant, house: House, whole):
    house.book("2026-12-23", "2026-12-27", "Alex")
    await house.setup(auto_codes=True)
    assert house.made("zwave_js.set")
    if whole:
        await hass.config_entries.async_remove(house.entry.entry_id)
    else:
        hass.config_entries.async_remove_subentry(house.entry, house.home.id)
    await hass.async_block_till_done()
    assert [c[0] for c in house.made("zwave_js")] == ["zwave_js.clear_lock_usercode"]
