"""The sensors: what needs attention; the status, the next arrival and the next departure of each property.

Every user of Home Assistant can read a sensor: none holds a name, a code or a message.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import STATUSES
from .entity import RentalEntity
from .manager import RentalManager
from .property import Property
from .stays import moment


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the sensors."""
    manager: RentalManager = entry.runtime_data
    async_add_entities([AttentionSensor(manager)])
    for known in manager.properties.values():
        async_add_entities(
            [StatusSensor(manager, known), ArrivalSensor(manager, known), DepartureSensor(manager, known)],
            config_subentry_id=known.id,
        )


class AttentionSensor(RentalEntity, SensorEntity):
    """The number of things to see to; ``alerts`` counts the urgent ones."""

    _attr_state_class = SensorStateClass.MEASUREMENT
    _unrecorded_attributes = frozenset({"revision"})

    def __init__(self, manager: RentalManager) -> None:
        super().__init__(manager, "attention")

    async def async_added_to_hass(self) -> None:
        """The panel and the badge read this one."""
        self._manager.sensor_id = self.entity_id
        await super().async_added_to_hass()

    @property
    def native_value(self) -> int:
        """How many, what is only good to know left out."""
        return sum(t["level"] != "info" for t in self._manager.tasks)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """What the sidebar's badge and the panel read."""
        return {
            "alerts": sum(t["level"] == "alert" for t in self._manager.tasks),
            "badge": self._manager.settings["badge"],
            # The panel asks for the rest again when it changes
            "revision": self._manager.revision,
        }


class _PropertySensor(RentalEntity, SensorEntity):
    _key: str
    _property: Property

    def __init__(self, manager: RentalManager, known: Property) -> None:
        super().__init__(manager, self._key, known)


class StatusSensor(_PropertySensor):
    """Occupied, to clean, kept free or ready."""

    _key = "status"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = STATUSES

    @property
    def native_value(self) -> str:
        """The status now."""
        return self._property.status(dt_util.utcnow())


class ArrivalSensor(_PropertySensor):
    """When the next guests come."""

    _key = "next_arrival"
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    @property
    def native_value(self) -> datetime | None:
        """The start of the next stay."""
        following = self._property.around(dt_util.utcnow())[1]
        return moment(following["start"]) if following else None


class DepartureSensor(_PropertySensor):
    """When the guests of now, else the next ones, leave."""

    _key = "next_departure"
    _attr_device_class = SensorDeviceClass.TIMESTAMP

    @property
    def native_value(self) -> datetime | None:
        """The end of the stay."""
        current, following = self._property.around(dt_util.utcnow())
        stay = current or following
        return moment(stay["end"]) if stay else None
