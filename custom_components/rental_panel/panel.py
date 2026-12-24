"""Sidebar panel and its WebSocket commands.

The panel (``frontend/rental-panel.js``) reads the states of the thermostats, the lock and the sensors itself, and asks:

- ``rental_panel/inventory``: the properties, their stays, codes, cleaning, and the settings;
- ``rental_panel/clean``: a task of the cleaning, its end, what is left of the supplies;
- ``rental_panel/act``: the stays, the codes, the people (administrators only);
- ``rental_panel/update_settings``: the settings (administrators only).

Only the administrators open the panel, unless the setting is off: the others then see the stays and the cleaning, and
tick it; never a code, nor who came in.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.util import dt as dt_util

from .const import (
    CODE_FROM,
    DOMAIN,
    GLOBALS,
    HEADERS,
    LOOKS,
    PANEL_ICON,
    PANEL_PATH,
    PANEL_TITLE,
    PANEL_URL,
    SETTINGS,
    THEMES,
    VERSION,
)
from .manager import RentalManager, settings_of
from .property import Property

NAME = vol.All(str, vol.Strip, vol.Length(max=60))
TARGET = vol.All(str, vol.Match(r"^(mobile_app_\w+|notify\.\w+)$"))
HOUR = vol.All(str, vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$"))


def _between(low: float, high: float, kind: type = int) -> vol.All:
    return vol.All(vol.Coerce(kind), vol.Clamp(min=low, max=high))


GLOBAL_SCHEMA = vol.Schema(
    {
        vol.Optional("admin_only"): bool,
        vol.Optional("badge"): bool,
        vol.Optional("illustration_theme"): vol.In(THEMES),
        vol.Optional("phone_header"): vol.In(HEADERS),
        vol.Optional("notify"): [TARGET],
    }
)
PROPERTY_SCHEMA = vol.Schema(
    {
        vol.Optional("name"): vol.All(NAME, vol.Length(min=1)),
        vol.Optional("look"): vol.In(LOOKS),
        vol.Optional("arrival"): HOUR,
        vol.Optional("departure"): HOUR,
        vol.Optional("code_before"): _between(0, 720),
        vol.Optional("code_days"): _between(1, 60),
        vol.Optional("code_length"): _between(4, 8),
        vol.Optional("code_from"): vol.In(CODE_FROM),
        vol.Optional("first_slot"): _between(1, 250),
        vol.Optional("slots"): _between(1, 50),
        vol.Optional("message"): vol.All(str, vol.Length(max=1000)),
        vol.Optional("cleaner"): NAME,
        vol.Optional("cleaner_notify"): vol.Any("", TARGET),
        vol.Optional("tasks"): vol.All([vol.All(NAME, vol.Length(min=1))], vol.Length(max=50), vol.Unique()),
        vol.Optional("supplies"): vol.All(
            [
                {
                    vol.Required("name"): vol.All(NAME, vol.Length(min=1)),
                    vol.Required("low"): _between(0, 999),
                    vol.Required("full"): _between(1, 999),
                }
            ],
            vol.Length(max=30),
        ),
        vol.Optional("heat_before"): _between(1, 48),
        vol.Optional("occupied"): _between(12, 28, float),
        vol.Optional("empty"): _between(5, 25, float),
        vol.Optional("frost"): _between(5, 16, float),
        vol.Optional("frost_days"): _between(1, 60),
        vol.Optional("water_after"): _between(0, 240),
        vol.Optional("windows_after"): _between(5, 720),
        **{vol.Optional(k): bool for k in ("auto_codes", "auto_heat", "auto_lights", "auto_water", "warn_windows")},
    }
)


def _manager(hass: HomeAssistant) -> RentalManager | None:
    entries = hass.config_entries.async_entries(DOMAIN)
    return entries[0].runtime_data if entries and entries[0].state is ConfigEntryState.LOADED else None


async def async_register_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Add the panel to the sidebar, of the administrators unless the setting opens it."""
    if PANEL_PATH in hass.data.get(frontend.DATA_PANELS, {}):
        frontend.async_remove_panel(hass, PANEL_PATH)
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="rental-panel",
        sidebar_title=PANEL_TITLE,
        sidebar_icon=PANEL_ICON,
        module_url=f"{PANEL_URL}?v={VERSION}",
        require_admin=settings_of(entry)["admin_only"],
        config={"version": VERSION},
    )


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """The panel's WebSocket commands."""
    for command in (_ws_inventory, _ws_clean, _ws_act, _ws_update_settings):
        websocket_api.async_register_command(hass, command)


def _found(connection: websocket_api.ActiveConnection, msg: dict, manager: RentalManager | None) -> bool:
    """The panel is set up, and the user may see it: hiding the panel alone would leave its data readable."""
    if manager is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Rental is not set up")
        return False
    if manager.settings["admin_only"] and not connection.user.is_admin:
        connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "For administrators only")
        return False
    return True


def _property(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict
) -> tuple[RentalManager, Property] | None:
    manager = _manager(hass)
    if not _found(connection, msg, manager) or manager is None:
        return None
    if (known := manager.properties.get(msg["property"])) is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "No such property")
        return None
    return manager, known


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/inventory", vol.Optional("read", default=False): bool}
)
@websocket_api.async_response
async def _ws_inventory(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if not _found(connection, msg, manager) or manager is None:
        return
    if msg["read"]:
        for known in manager.properties.values():
            known.read_at = None
        await manager.async_evaluate()
    answer = manager.async_snapshot(connection.user.is_admin)
    if connection.user.is_admin:
        phones = [s for s in hass.services.async_services_for_domain("notify") if s.startswith("mobile_app_")]
        entities = [s.entity_id for s in hass.states.async_all("notify")]
        answer["targets"] = [*sorted(phones), *sorted(entities)]
        answer["entry"] = manager.entry.entry_id
    connection.send_result(msg["id"], answer)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/clean",
        vol.Required("property"): str,
        vol.Exclusive("task", "what"): NAME,
        vol.Exclusive("supply", "what"): NAME,
        vol.Exclusive("finish", "what"): True,
        vol.Optional("done", default=True): bool,
        vol.Optional("left", default=0): _between(0, 999),
    }
)
@websocket_api.async_response
async def _ws_clean(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    if not (found := _property(hass, connection, msg)):
        return
    manager, known = found
    if "task" in msg:
        await manager.async_do(lambda: known.async_check(msg["task"], msg["done"]))
    elif "supply" in msg:
        await manager.async_do(lambda: known.async_supply(msg["supply"], msg["left"]))
    elif "finish" in msg:
        await manager.async_do(known.async_cleaned)
    connection.send_result(msg["id"])


STAY = vol.Schema(
    {
        vol.Optional("id"): vol.All(str, vol.Length(max=40)),
        vol.Required("kind"): vol.In(("stay", "blocked")),
        vol.Optional("name", default=""): NAME,
        vol.Optional("guests", default=None): vol.Any(None, _between(1, 99)),
        vol.Required("start"): cv.datetime,
        vol.Required("end"): cv.datetime,
    }
)
PERSON = vol.Schema(
    {
        vol.Optional("id"): vol.All(str, vol.Length(max=40)),
        vol.Required("name"): vol.All(NAME, vol.Length(min=1)),
        vol.Optional("code", default=""): vol.All(str, vol.Match(r"^(\d{4,8})?$")),
        vol.Required("when"): vol.In(("always", "cleaning")),
    }
)
KEY = vol.All(str, vol.Length(max=40))
# Each thing the panel may ask for: its value, and what does it
ACTIONS: dict[str, tuple[Any, Callable[[Property, Any], Any]]] = {
    "save_stay": (STAY, lambda p, v: p.async_save_stay(v)),
    "remove_stay": (KEY, lambda p, v: p.async_remove_stay(v)),
    "left": (True, lambda p, v: p.async_left()),
    "save_person": (PERSON, lambda p, v: p.async_save_person(v)),
    "remove_person": (KEY, lambda p, v: p.async_remove_person(v)),
    "new_code": (KEY, lambda p, v: p.async_new_code(v)),
    "forget_code": (KEY, lambda p, v: p.async_forget_code(v)),
    "sent": ({vol.Required("id"): KEY, vol.Required("sent"): bool}, lambda p, v: p.async_sent(v["id"], v["sent"])),
}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/act",
        vol.Required("property"): str,
        vol.Required("action"): vol.In(ACTIONS),
        vol.Required("value"): object,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def _ws_act(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    if not (found := _property(hass, connection, msg)):
        return
    manager, known = found
    schema, act = ACTIONS[msg["action"]]
    try:
        value = vol.Schema(schema)(msg["value"])
        if msg["action"] == "save_stay":
            value["start"], value["end"] = (dt_util.as_utc(value[k]).isoformat() for k in ("start", "end"))
            if value["end"] <= value["start"]:
                raise vol.Invalid("It ends before it starts")
        await manager.async_do(lambda: act(known, value))
    except (vol.Invalid, ValueError) as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/update_settings", vol.Optional("property"): str, vol.Required("settings"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
async def _ws_update_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager = _manager(hass)
    if not _found(connection, msg, manager) or manager is None:
        return
    entry = manager.entry
    try:
        if "property" not in msg:
            changes = GLOBAL_SCHEMA(msg["settings"])
        elif not _property(hass, connection, msg):
            return
        else:
            changes = PROPERTY_SCHEMA(msg["settings"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], websocket_api.ERR_INVALID_FORMAT, str(err))
        return
    if "property" not in msg:
        hass.config_entries.async_update_entry(entry, options={**entry.options, **changes})
        if "admin_only" in changes:
            await async_register_panel(hass, entry)
    else:
        subentry = entry.subentries[msg["property"]]
        title = changes.pop("name", subentry.title)
        known = {**{k: subentry.data.get(k, d) for k, d in SETTINGS.items()}, **changes}
        # Colder and colder: occupied, empty, away from the frost
        changes["empty"] = min(known["empty"], known["occupied"])
        changes["frost"] = min(known["frost"], changes["empty"])
        hass.config_entries.async_update_subentry(entry, subentry, title=title, data={**subentry.data, **changes})
    connection.send_result(msg["id"], {k: settings_of(entry)[k] for k in GLOBALS})
