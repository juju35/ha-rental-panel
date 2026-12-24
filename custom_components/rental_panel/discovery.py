"""What a property is made of: the entities picked in its settings, else those of its areas."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.const import ATTR_DEVICE_CLASS
from homeassistant.core import HomeAssistant, State, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import (
    CONF_AREAS,
    CONF_CALENDARS,
    CONF_CLIMATES,
    CONF_CODE_SCRIPT,
    CONF_LEAKS,
    CONF_LIGHTS,
    CONF_LOCK,
    CONF_OPENINGS,
    CONF_WATER,
)


def _binary(*classes: str) -> Callable[[str, State], bool]:
    return lambda domain, state: domain == "binary_sensor" and state.attributes.get(ATTR_DEVICE_CLASS) in classes


# Each role: what is taken from the areas when nothing is picked, and whether there may be several
_FOUND: dict[str, tuple[Callable[[str, State], bool], bool]] = {
    CONF_LOCK: (lambda domain, _: domain == "lock", False),
    CONF_CLIMATES: (lambda domain, _: domain == "climate", True),
    CONF_OPENINGS: (_binary("door", "window", "opening", "garage_door"), True),
    CONF_LEAKS: (_binary("moisture"), True),
    CONF_LIGHTS: (lambda domain, _: domain == "light", True),
    CONF_WATER: (
        lambda domain, state: domain == "valve" and state.attributes.get(ATTR_DEVICE_CLASS) == "water",
        False,
    ),
}


@callback
def async_find(hass: HomeAssistant, data: dict[str, Any]) -> dict[str, Any]:
    """The entities of a property, by role."""
    entities, devices = er.async_get(hass), dr.async_get(hass)
    areas = set(data.get(CONF_AREAS) or [])
    mine: list[tuple[str, State]] = []
    if areas:
        for entry in entities.entities.values():
            if entry.disabled_by or entry.hidden_by or entry.entity_category:
                continue
            device = devices.async_get(entry.device_id) if entry.device_id else None
            if (entry.area_id or (device.area_id if device else None)) not in areas:
                continue
            if state := hass.states.get(entry.entity_id):
                mine.append((entry.domain, state))
        mine.sort(key=lambda item: item[1].entity_id)
    found: dict[str, Any] = {
        CONF_CALENDARS: list(data.get(CONF_CALENDARS) or []),
        CONF_CODE_SCRIPT: data.get(CONF_CODE_SCRIPT) or None,
    }
    for role, (match, several) in _FOUND.items():
        picked = data.get(role) or [state.entity_id for domain, state in mine if match(domain, state)]
        found[role] = picked if several else (picked if isinstance(picked, str) else next(iter(picked), None)) or None
    found["battery"] = _battery(hass, entities, found[CONF_LOCK])
    return found


def _battery(hass: HomeAssistant, entities: er.EntityRegistry, lock: str | None) -> str | None:
    """The battery of the lock: a sensor of the same device."""
    entry = entities.async_get(lock) if lock else None
    if entry is None or entry.device_id is None:
        return None
    for other in er.async_entries_for_device(entities, entry.device_id):
        state = hass.states.get(other.entity_id)
        if other.domain == "sensor" and state and state.attributes.get(ATTR_DEVICE_CLASS) == "battery":
            return other.entity_id
    return None
