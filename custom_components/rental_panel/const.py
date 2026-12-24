"""Constants for the Rental integration."""

from typing import Any, Final

DOMAIN: Final = "rental_panel"
VERSION: Final = "1.0.0"

# Files served by the integration, and the sidebar panel (its own path, not /rental_panel, so the frontend's panel
# route never shadows the files)
URL_BASE: Final = f"/{DOMAIN}"
PANEL_URL: Final = f"{URL_BASE}/rental-panel.js"
BADGE_URL: Final = f"{URL_BASE}/rental-badge.js"
I18N_URL: Final = f"{URL_BASE}/i18n"
PANEL_PATH: Final = "rental"
PANEL_TITLE: Final = "Rental"
PANEL_ICON: Final = "mdi:home-city-outline"

SUBENTRY_PROPERTY: Final = "property"

# What a property is made of: picked in Home Assistant, the areas filling what is left empty
CONF_AREAS: Final = "areas"
CONF_CALENDARS: Final = "calendars"
CONF_LOCK: Final = "lock"
CONF_CODE_SCRIPT: Final = "code_script"
CONF_CLIMATES: Final = "climates"
CONF_OPENINGS: Final = "openings"
CONF_LEAKS: Final = "leaks"
CONF_LIGHTS: Final = "lights"
CONF_WATER: Final = "water"

# occupied: a stay is going on; cleaning: they left, it is not done yet; blocked: dates kept free; ready: the rest
OCCUPIED, CLEANING, BLOCKED, READY = "occupied", "cleaning", "blocked", "ready"
STATUSES: Final = [OCCUPIED, CLEANING, BLOCKED, READY]

LOOKS: Final = ("house", "barn", "flat")
THEMES: Final = ("auto", "day", "night")
HEADERS: Final = ("normal", "tall")
CODE_FROM: Final = ("random", "phone")

# The settings of the panel, shared by the properties
GLOBALS: Final[dict[str, Any]] = {
    "admin_only": True,
    "badge": True,
    "illustration_theme": "auto",
    "phone_header": "normal",
    "notify": [],
}

# The settings of a property, edited in the panel. What is done by itself is off until it is switched on.
SETTINGS: Final[dict[str, Any]] = {
    "look": "house",
    "arrival": "16:00",
    "departure": "11:00",
    "auto_codes": False,
    "code_before": 30,
    "code_days": 1,
    "code_length": 4,
    "code_from": "random",
    "first_slot": 11,
    "slots": 10,
    "message": "",
    "cleaner": "",
    "cleaner_notify": "",
    "tasks": [],
    "supplies": [],
    "auto_heat": False,
    "heat_before": 2,
    "occupied": 20.0,
    "empty": 16.0,
    "frost": 8.0,
    "frost_days": 7,
    "auto_lights": False,
    "auto_water": False,
    "water_after": 24,
    "warn_windows": True,
    "windows_after": 30,
}
