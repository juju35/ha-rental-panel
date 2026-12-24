"""Config flow: the first property; then one subentry for each. Their settings are in the panel."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryData,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    AreaSelector,
    AreaSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    TextSelector,
)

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
    DOMAIN,
    GLOBALS,
    SUBENTRY_PROPERTY,
)

# What may be picked for each role: the domains, and whether several may be
PICKED: dict[str, tuple[list[str], bool]] = {
    CONF_CALENDARS: (["calendar"], True),
    CONF_LOCK: (["lock"], False),
    CONF_CODE_SCRIPT: (["script"], False),
    CONF_CLIMATES: (["climate"], True),
    CONF_OPENINGS: (["binary_sensor"], True),
    CONF_LEAKS: (["binary_sensor"], True),
    CONF_LIGHTS: (["light"], True),
    CONF_WATER: (["valve", "switch"], False),
}
SCHEMA = vol.Schema(
    {
        vol.Required(CONF_NAME): TextSelector(),
        vol.Optional(CONF_AREAS): AreaSelector(AreaSelectorConfig(multiple=True)),
        **{
            vol.Optional(role): EntitySelector(EntitySelectorConfig(domain=domains, multiple=several))
            for role, (domains, several) in PICKED.items()
        },
    }
)


def _clean(user_input: Mapping[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in user_input.items() if k != CONF_NAME and v}


class RentalConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add the panel, with its first property."""

    VERSION = 1

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        """The properties."""
        return {SUBENTRY_PROPERTY: PropertyFlow}

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """The first property."""
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=SCHEMA)
        first = ConfigSubentryData(
            data=_clean(user_input), subentry_type=SUBENTRY_PROPERTY, title=user_input[CONF_NAME], unique_id=None
        )
        return self.async_create_entry(title="Rental", data={}, options=dict(GLOBALS), subentries=[first])


class PropertyFlow(ConfigSubentryFlow):
    """Add a property, or change what it is made of."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """A property more."""
        if user_input is None:
            return self.async_show_form(step_id="user", data_schema=SCHEMA)
        return self.async_create_entry(title=user_input[CONF_NAME], data=_clean(user_input))

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """Its entities; its settings stay."""
        subentry = self._get_reconfigure_subentry()
        if user_input is None:
            shown = {CONF_NAME: subentry.title, **subentry.data}
            return self.async_show_form(
                step_id="reconfigure", data_schema=self.add_suggested_values_to_schema(SCHEMA, shown)
            )
        kept = {k: v for k, v in subentry.data.items() if k != CONF_AREAS and k not in PICKED}
        return self.async_update_and_abort(
            self._get_entry(), subentry, title=user_input[CONF_NAME], data={**kept, **_clean(user_input)}
        )
