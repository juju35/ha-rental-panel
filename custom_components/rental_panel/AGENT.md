# Rental, for agents

- `stays.py`: pure functions. Events of the calendars → stays (`from_event`), copies merged (`merge`), double bookings, a booking whose dates moved. The calendars give no id: a stay is known by its days.
- `codes.py`: how each integration takes a code (`driver_of`, `async_put`, `async_take_back`), and which codes are too easy.
- `discovery.py`: the entities picked for a property, else those of its areas.
- `property.py`: one property. `async_evaluate` runs each minute and at each change: departure → codes (taken back first, then written) → heating → water → tasks. `_async_try` keeps what failed and tries again after `RETRY`.
- `manager.py`: the store (private), the clock, the notifications, the listeners. `async_forget` takes the codes back when the integration is removed.
- `panel.py`: `rental_panel/inventory`, `clean` (every user the panel is open to), `act` and `update_settings` (administrators). A new action goes in `ACTIONS` with its schema.
- A property is a config subentry; its settings are in the same data, with the defaults of `SETTINGS`.
- During a stay the heating is never set again: the guests choose.
- A stay that has begun, and one of a calendar that does not answer, are never removed by a calendar.
- A new task needs `task_<kind>` in `RN_EN` and every `frontend/i18n/*.json`, and its icon in `RN_TASK_ICONS`.
