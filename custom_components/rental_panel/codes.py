"""The codes of the locks: which ones to give, and how each integration takes them.

A code is written where the integration of the lock lets Home Assistant write it. A lock without any gets a script, or
the code is typed by hand: the panel shows it.
"""

from __future__ import annotations

import json
import re
import secrets
from datetime import datetime
from itertools import pairwise
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

# The integrations with numbered slots: the services, the name of the code
_SLOTS = {
    "zwave_js": ("set_lock_usercode", "clear_lock_usercode", "usercode"),
    "zha": ("set_lock_user_code", "clear_lock_user_code", "user_code"),
}
_ZIGBEE2MQTT = re.compile(r"zigbee2mqtt_(0x[0-9a-f]{16})$", re.IGNORECASE)


@callback
def topic_of(hass: HomeAssistant, lock: str) -> str | None:
    """Where Zigbee2MQTT listens for this lock, by its address."""
    entry = er.async_get(hass).async_get(lock)
    device = dr.async_get(hass).async_get(entry.device_id) if entry and entry.device_id else None
    for _, name in device.identifiers if device else ():
        if found := _ZIGBEE2MQTT.search(str(name)):
            return f"zigbee2mqtt/{found[1]}/set"
    return None


@callback
def driver_of(hass: HomeAssistant, lock: str | None, script: str | None) -> str | None:
    """How the codes get to this lock; none: by hand."""
    if script:
        return "script"
    entry = er.async_get(hass).async_get(lock) if lock else None
    if entry is None or lock is None:
        return None
    if entry.platform in (*_SLOTS, "matter", "schlage"):
        return entry.platform
    return "zigbee2mqtt" if entry.platform == "mqtt" and topic_of(hass, lock) else None


def new_code(length: int, taken: set[str], phone: str | None = None) -> str:
    """A code nobody has: from the phone of the guest when asked and possible, else at random."""
    if phone and len(phone) == length and phone not in taken and not easy(phone):
        return phone
    while True:
        code = "".join(secrets.choice("0123456789") for _ in range(length))
        if code not in taken and not easy(code):
            return code


def easy(code: str) -> bool:
    """1111, 1234, 9876: the first ones anyone tries. A leading 0 is lost by some locks."""
    steps = {int(b) - int(a) for a, b in pairwise(code)}
    return code[0] == "0" or len(set(code)) < 2 or steps in ({1}, {-1})


def free_slot(taken: set[int], first: int, count: int) -> int:
    """The first slot left between those given to the panel."""
    for slot in range(first, first + count):
        if slot not in taken:
            return slot
    raise HomeAssistantError("no slot left")


async def _async_call(hass: HomeAssistant, domain: str, service: str, data: dict[str, Any], **more: Any) -> Any:
    if not hass.services.has_service(domain, service):
        raise HomeAssistantError(f"{domain}.{service} does not exist")
    return await hass.services.async_call(domain, service, data, blocking=True, **more)


async def async_put(
    hass: HomeAssistant, where: dict[str, Any], code: str, name: str, start: datetime | None, end: datetime | None
) -> dict[str, Any]:
    """Write a code in a lock; what is needed to take it back is added to ``where``."""
    driver, lock, slot = where["driver"], where["lock"], where["slot"]
    if driver == "script":
        await _async_script(hass, where, "set", code=code, name=name, start=start, end=end)
    elif driver in _SLOTS:
        service, _, field = _SLOTS[driver]
        await _async_call(hass, driver, service, {"entity_id": lock, "code_slot": slot, field: code})
    elif driver == "matter":
        data = {"entity_id": lock, "credential_type": "pin", "credential_data": code}
        answer = await _async_call(hass, "matter", "set_lock_credential", data, return_response=True)
        given = (answer or {}).get(lock) or {}
        if given.get("credential_index") is None:
            raise HomeAssistantError("the lock did not say where it put the code")
        return {**where, "credential": given["credential_index"], "user": given.get("user_index")}
    elif driver == "schlage":
        # Its name has to be the only one: a slot, never the name of a guest
        await _async_call(hass, "schlage", "add_code", {"entity_id": lock, "name": f"Rental {slot}", "code": code})
    elif driver == "zigbee2mqtt":
        await _async_mqtt(hass, lock, slot, code)
    return where


async def async_take_back(hass: HomeAssistant, where: dict[str, Any]) -> None:
    """Remove a code from the lock it was written in, whatever the lock of the property is now."""
    driver, lock, slot = where["driver"], where["lock"], where["slot"]
    if driver == "script":
        await _async_script(hass, where, "clear", code="", name="", start=None, end=None)
    elif driver in _SLOTS:
        await _async_call(hass, driver, _SLOTS[driver][1], {"entity_id": lock, "code_slot": slot})
    elif driver == "matter":
        if where.get("credential") is None:
            raise HomeAssistantError("the lock never said where it put the code")
        data = {"entity_id": lock, "credential_type": "pin", "credential_index": where["credential"]}
        await _async_call(hass, "matter", "clear_lock_credential", data)
    elif driver == "schlage":
        await _async_call(hass, "schlage", "delete_code", {"entity_id": lock, "name": f"Rental {slot}"})
    elif driver == "zigbee2mqtt":
        await _async_mqtt(hass, lock, slot, None)


@callback
def places_of(hass: HomeAssistant, wheres: list[dict[str, Any]]) -> dict[str, str]:
    """Where codes were written, for the owner to look: the locks and the slots, never the codes."""
    locks, slots = [], []
    for where in wheres:
        lock = where["lock"] or where["script"] or ""
        state = hass.states.get(lock)
        locks.append(state.name if state else lock)
        slot = where.get("credential", "?") if where["driver"] == "matter" else where["slot"]
        slots.append(f"Rental {slot}" if where["driver"] == "schlage" else str(slot))
    return {"lock": ", ".join(dict.fromkeys(locks)), "slots": ", ".join(slots)}


async def _async_script(hass: HomeAssistant, where: dict[str, Any], action: str, **values: Any) -> None:
    variables = {
        **{k: v.isoformat() if isinstance(v, datetime) else v or "" for k, v in values.items()},
        "action": action,
        "slot": where["slot"],
        "lock": where["lock"] or "",
    }
    domain, name = where["script"].split(".", 1)
    # Called by its own service: what it raises comes back
    await _async_call(hass, domain, name, variables)


async def _async_mqtt(hass: HomeAssistant, lock: str, slot: int, code: str | None) -> None:
    topic = topic_of(hass, lock)
    if topic is None:
        raise HomeAssistantError("the lock is not in Zigbee2MQTT any more")
    pin = {"user": slot, "user_type": "unrestricted", "user_enabled": code is not None}
    payload = {"pin_code": {**pin, "pin_code": int(code) if code else None}}
    await _async_call(hass, "mqtt", "publish", {"topic": topic, "payload": json.dumps(payload)})
