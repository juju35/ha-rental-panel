# ha-rental-panel

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-rental-panel/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-rental-panel/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-rental-panel/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-rental-panel/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-rental-panel/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-rental-panel/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-rental-panel)](https://github.com/juju35/ha-rental-panel/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-rental-panel/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/custom_components/rental_panel/brand/icon.png" alt="Rental" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-rental-panel">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

Home Assistant integration that adds a panel for your **holiday lets** to the sidebar: who arrives and who leaves, read from the calendars of the booking sites, a **code of the lock for each stay**, the **cleaning** and the **heating** between two guests. Everything stays at home: no account, no service of its own.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-rental-panel&category=integration)

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-today-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-today.png" alt="The day of a property" width="840"></picture>

## Features

### Today

- **The day of a property, hour by hour**: the departure, the heating that goes down, the cleaning, the heating that comes back, the code that begins to work, the arrival; what is done and what is planned
- **All the properties together**: the status of each, its next two weeks, what there is to see to, the next arrivals and departures
- The doors and windows, the leaks, the lights and the temperature of the place at a glance

### Bookings

- **The calendars of the booking sites**, as many as you have; whole-day events get the arrival and departure hours of the property. The same booking seen in two calendars counts once
- **Two bookings for the same nights** are reported
- Add a stay or keep dates free in the panel, or complete one of a calendar (a name, a number of guests, other hours): it is known in Home Assistant only, the booking sites are not told
- A booking whose dates change keeps its code; a calendar that fails cancels nothing; a stay that has begun is never cut by a calendar

### Codes

- **A code for each stay**, at random or from the end of the guest's phone number, written in the lock shortly before the arrival and **taken back at the departure**
- **Permanent codes**: always, or only during the cleaning
- **The message for the guest**, ready to copy, with the text you want
- Who came in with which code, and the battery of the lock
- A code that could not be written or taken back is reported, and tried again every 5 minutes

### Cleaning

- It begins when the guests leave: **the person who cleans is told**, with the hour of the next arrival
- Your list of tasks, ticked from a phone, and the supplies that run low
- When it is done you are told, and the property is *Ready*. A button entity does the same from an NFC tag or a wall button

### Heating

- Three settings: during a stay, between two stays, and frost protection when nobody comes for days. The place is warm when the guests arrive, and the setting is then theirs
- After a departure: the lights off, the water closed after some hours, a warning when a window stays open

### The panel

- **One illustrated header per tab**, by day and by night with a dark theme; tall or normal on phones
- Folds into a small bar on scroll; a badge in the sidebar counts what there is to see to
- English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek

> [!IMPORTANT]
> **Nothing is done by itself until you switch it on**: writing the codes, the heating, the lights and the water each have their own switch. Try a code yourself before you rely on it, and keep another way in: a lock can miss an order, and batteries die.

## Supported integrations

The bookings come from any `calendar` entity:

- [Remote Calendar](https://www.home-assistant.io/integrations/remote_calendar/): the iCal address each booking site gives
- [Local Calendar](https://www.home-assistant.io/integrations/local_calendar/), [Google Calendar](https://www.home-assistant.io/integrations/google/), [CalDAV](https://www.home-assistant.io/integrations/caldav/)…: your direct bookings

The codes are written in the locks of:

| Integration | How |
|---|---|
| [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/) | `zwave_js.set_lock_usercode`, in the slots you give |
| [ZHA](https://www.home-assistant.io/integrations/zha/) | `zha.set_lock_user_code`, in the slots you give |
| [Matter](https://www.home-assistant.io/integrations/matter/) | `matter.set_lock_credential` |
| [Schlage](https://www.home-assistant.io/integrations/schlage/) | `schlage.add_code`, named *Rental 11*, *Rental 12*… never after a guest |
| [Zigbee2MQTT](https://www.zigbee2mqtt.io/) | `pin_code`, with the default `zigbee2mqtt` base topic |
| Any other | [your own script](#another-lock); without one, the panel shows the codes and you type them |

The heating works with any `climate` entity, the lights with `light`, the water with a `valve` or a `switch`.

## Prerequisites

- Home Assistant 2025.8 or later
- A calendar of your bookings
- A lock with a keypad, for the codes

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-rental-panel&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-rental-panel` — Type: **Integration**
3. Open **Rental** and click **Install**
4. Restart Home Assistant

### Manual

1. Download `rental_panel.zip` from the [latest release](https://github.com/juju35/ha-rental-panel/releases/latest)
2. Extract it to `/config/custom_components/rental_panel/`
3. Restart Home Assistant
<!-- ha-marketplace:exclude-end -->

## Configuration

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=rental_panel)

1. For each booking site, add its iCal address with the **Remote Calendar** integration.
2. **Settings → Devices & services → Add integration → Rental**: the name of the property and its areas. The lock, the thermostats, the doors, the windows, the leak sensors, the lights and the water valve are found in the areas; pick a field only to change what was found.
3. **Add a property** on the integration's page for each other one. **Change the entities** there too.
4. The rest is in the **Settings tab** of the panel.

| Setting | Default | Description |
|---|---|---|
| Arrival, Departure | 16:00, 11:00 | The hours of a booking that only gives days |
| Write the codes in the lock by itself | off | Off, the codes are made and shown, not written |
| Works before the arrival by | 30 min | The code stops at the hour of the departure |
| Made before the arrival by | 1 day | To send the message earlier |
| Digits | 4 | 4 to 8. Easy codes (1111, 1234…) and those that begin with 0 are never given |
| First slot, Number of slots | 11, 10 | Z-Wave, ZHA, Zigbee2MQTT: the panel never touches the others. **Leave your own codes below** |
| Message | the usual one | `{name}`, `{code}`, `{from}`, `{until}` and `{property}` are filled in |
| Person, Tell by | nobody | A phone with the app, or any `notify` entity |
| The tasks, The supplies | none | One a line; a supply is `name; low; full` |
| Start before the arrival by | 2 h | The heating, and the water if it was closed |
| Frost protection without a booking for | 7 days | |
| Close the water after | 24 h | Once the cleaning is done; opened again before the next arrival, unless a leak sensor is wet |
| Administrators only | on | Off, every user sees the stays and ticks the cleaning, never a code, a message or who came in |

What a calendar says is often short: *Reserved*, without a name. « Not available » dates are kept free, except *CLOSED - Not available*, which is also how a site names its bookings: it counts as a stay. **Change** in the Bookings tab makes it dates kept free, or gives it a name.

### Another lock

Give a script to the property (**Script that writes the codes**). It is called with `action` (`set` or `clear`), `slot`, `code`, `name`, `start`, `end` and `lock`:

```yaml
script:
  rental_codes:
    fields:
      action: {}
      slot: {}
      code: {}
    sequence:
      - action: mqtt.publish
        data:
          topic: my_lock/pin/{{ slot }}
          payload: "{{ code if action == 'set' else '' }}"
```

A script that fails is called again 5 minutes later: make it do the same thing twice without harm.

### Entities

In English; the ids follow the language of Home Assistant. None holds a name or a code.

| Entity | What it gives |
|---|---|
| `sensor.<property>_status` | `occupied`, `cleaning`, `blocked` (dates kept free) or `ready` |
| `sensor.<property>_next_arrival`, `_next_departure` | Date and hour |
| `button.<property>_cleaning_done` | Ends the cleaning |
| `sensor.rental_to_see_to` | How many things there are to see to; `alerts`: the urgent ones |

For example, a lamp that says the cleaning is still to be done:

```yaml
automation:
  - alias: Cleaning to do
    triggers:
      - trigger: state
        entity_id: sensor.harbour_cottage_status
        to: cleaning
    actions:
      - action: light.turn_on
        target:
          entity_id: light.entrance
```

### Privacy

The names and the codes are in Home Assistant's own storage, in a file its owner alone can read, and in the panel. They are never in a sensor, the log or the diagnostics. A code is forgotten when it is taken back, the name and the entries of a guest a week after the departure. Removing a property or the integration first takes its codes back from the lock; if the lock does not answer, a repair names the lock and the slots to empty by hand.

### Diagnostics

**Settings → Devices & services → Rental → ⋮ → Download diagnostics** gives what is set up and counts, without a name, a date, a code or an entity id: the file can be attached to an issue.

## Screenshots

### All the properties

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-properties.png" alt="All the properties" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-properties-dark.png" alt="All the properties, dark theme" width="420"> |

### Today

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-today.png" alt="Today" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-today-dark.png" alt="Today, dark theme" width="420"> |

### Bookings

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-bookings.png" alt="Bookings" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-bookings-dark.png" alt="Bookings, dark theme" width="420"> |

### Codes

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-codes.png" alt="Codes" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-codes-dark.png" alt="Codes, dark theme" width="420"> |

### Cleaning

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-cleaning.png" alt="Cleaning" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-cleaning-dark.png" alt="Cleaning, dark theme" width="420"> |

### Heating

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-heating.png" alt="Heating" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-heating-dark.png" alt="Heating, dark theme" width="420"> |

### Settings

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-settings.png" alt="Settings" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-settings-dark.png" alt="Settings, dark theme" width="420"> |

### Phone

The tall header, then the normal one (**Settings → Header on phones**):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-phone.png" alt="the cleaning on a phone" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-phone-dark.png" alt="the cleaning on a phone, dark theme" width="300"> |

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-phone-normal.png" alt="the codes on a phone, normal header" width="300"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/panel-phone-normal-dark.png" alt="the codes on a phone, normal header, dark theme" width="300"> |

### Headers

A 6-second loop each. With `prefers-reduced-motion`, everything stays still.

All the properties:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-properties.gif" alt="header of All the properties" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-properties-dark.gif" alt="header of All the properties, dark theme" width="420"> |

Today:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-today.gif" alt="header of Today" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-today-dark.gif" alt="header of Today, dark theme" width="420"> |

Bookings:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-bookings.gif" alt="header of Bookings" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-bookings-dark.gif" alt="header of Bookings, dark theme" width="420"> |

Codes:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-codes.gif" alt="header of Codes" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-codes-dark.gif" alt="header of Codes, dark theme" width="420"> |

Cleaning:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-cleaning.gif" alt="header of Cleaning" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-cleaning-dark.gif" alt="header of Cleaning, dark theme" width="420"> |

Heating:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-heating.gif" alt="header of Heating" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-heating-dark.gif" alt="header of Heating, dark theme" width="420"> |

Settings:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-settings.gif" alt="header of Settings" width="420"> | <img src="https://raw.githubusercontent.com/juju35/ha-rental-panel/main/screenshots/header-settings-dark.gif" alt="header of Settings, dark theme" width="420"> |

## How it works

- **The stays** come from the calendars, which give no identifier: a stay is known by its days. The same booking in two calendars is merged into one.
- **Each property is looked at every minute** and at each change, in this order: the departure, the codes (taken back first, then written), the heating, the water, the tasks. What failed is tried again after 5 minutes.
- **A stay that has begun is never removed by a calendar**, nor are those of a calendar that does not answer.
- **During a stay**, the heating is never set again: the guests choose.

To debug:

```yaml
logger:
  default: warning
  logs:
    custom_components.rental_panel: debug
```

## Development

```bash
npm ci
npm run build          # assembles src/ into custom_components/rental_panel/frontend/
npm test               # node --test test/*.test.mjs
npm run screenshots    # renders screenshots/ with the mock data of scripts/mock-states.mjs
pip install -r requirements_test.txt && pytest
```

The panel is made of ES modules in `src/rental-panel/` (the drawings of the headers are in `custom_components/rental_panel/frontend/scenes/`), the sidebar's badge in `src/rental-badge/`; both are assembled at build time and not committed. The Screenshots workflow renders the captures on the pull requests.

### Releasing

1. Set the version in `custom_components/rental_panel/manifest.json`, `custom_components/rental_panel/const.py`, `src/rental-panel/core.js` (`RENTAL_VERSION`), `package.json` and `package-lock.json` (`npm install`)
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-rental-panel/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds `rental_panel.zip`, creates the tag and the GitHub release with the changelog sections as notes

## Translations

The panel, its options and its notifications follow the language of Home Assistant.

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Regional variants fall back to the base language (`it-IT` → `it`, `nl-BE` → `nl`); Brazilian Portuguese (`pt-BR`) uses the European Portuguese translation.

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-rental-panel/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
