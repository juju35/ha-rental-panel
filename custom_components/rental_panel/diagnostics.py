"""Diagnostics: what is set up and counts. No name, no code, no date of a stay, no entity id (it may hold a name)."""

from __future__ import annotations

from collections import Counter
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import VERSION
from .manager import RentalManager

_PRIVATE = ("message", "cleaner", "cleaner_notify", "tasks", "supplies")


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """The properties, without their guests."""
    manager: RentalManager = entry.runtime_data
    now = dt_util.utcnow()
    return {
        "version": VERSION,
        "settings": {**manager.settings, "notify": len(manager.settings["notify"])},
        "properties": [
            {
                "settings": {k: bool(v) if k in _PRIVATE else v for k, v in p.settings.items()},
                "roles": {k: len(v) if isinstance(v, list) else bool(v) for k, v in p.roles.items()},
                "driver": p.driver,
                "status": p.status(now),
                "stays": dict(Counter(s["kind"] for s in p.stays)),
                "codes": dict(Counter(c["state"] for c in p.data["codes"].values())),
                "heat": p.data["heat"],
                "retry": sorted(k.split("_")[0] for k in p.data["retry"]),
                "silent_calendars": len(p.silent),
                "tasks": [{"kind": t["kind"], "level": t["level"]} for t in p.tasks],
            }
            for p in manager.properties.values()
        ],
    }
