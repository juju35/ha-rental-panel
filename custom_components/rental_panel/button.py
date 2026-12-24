"""A button for each property: the cleaning is done (for an NFC tag, a wall button, a voice assistant)."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .entity import RentalEntity
from .manager import RentalManager


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add the buttons."""
    manager: RentalManager = entry.runtime_data
    for known in manager.properties.values():
        async_add_entities([CleanedButton(manager, "cleaned", known)], config_subentry_id=known.id)


class CleanedButton(RentalEntity, ButtonEntity):
    """The property is clean."""

    async def async_press(self) -> None:
        """Close the cleaning."""
        assert self._property is not None
        await self._manager.async_do(self._property.async_cleaned)
