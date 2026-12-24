"""What the entities share."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity import Entity

from .const import DOMAIN
from .manager import RentalManager
from .property import Property


class RentalEntity(Entity):
    """An entity of the panel, or of a property."""

    _attr_should_poll = False
    _attr_has_entity_name = True

    def __init__(self, manager: RentalManager, key: str, known: Property | None = None) -> None:
        self._manager = manager
        self._property = known
        self._attr_translation_key = key
        owner = known.id if known else manager.entry.entry_id
        self._attr_unique_id = f"{owner}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, owner)},
            name=known.name if known else "Rental",
            entry_type=DeviceEntryType.SERVICE,
        )

    async def async_added_to_hass(self) -> None:
        """Follow what changes."""
        self.async_on_remove(self._manager.async_listen(self.async_write_ha_state))
