# Changelog

## 1.0.3 - 2027-01-02

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.
- The panel opens faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 50 KB instead of 160 KB

## 1.0.2 - 2026-12-27

### Fixes
- **Header**: the car of the picture is a new, more detailed green one.

## 1.0.1 - 2026-12-24

### Fixes

- A property or the integration removed while its lock does not answer leaves a repair that names the lock and the slots to empty by hand; the code was forgotten without a word
- A Matter lock that did not say where it put a code no longer stops the panel: the code is told as still in the lock
- Every stay that overlaps a longer one is told, not only the next one

### Performance

- Nothing is written to the disk while nothing changes; it was written every minute

## 1.0.0 - 2026-12-24

### Features

- First version: a sidebar panel for holiday lets, one or several properties
- Stays read from the calendars of the booking sites; stays and dates kept free added in the panel
- A code of the lock for each stay (Z-Wave, ZHA, Matter, Schlage, Zigbee2MQTT or a script), permanent codes, a message ready to copy
- Cleaning after each departure: tasks, supplies, messages to the person who cleans and to you
- Heating between two stays, lights, water and open windows after a departure; all off until switched on
- One illustrated header per tab, by day and by night, tall or normal on phones; badge in the sidebar
- Status, next arrival and next departure sensors, and a cleaning button, for each property
