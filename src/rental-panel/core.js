/*
 * Rental panel for Home Assistant
 * https://github.com/juju35/ha-rental-panel
 *
 * A sidebar panel for holiday lets: the day of each property, its bookings, the codes of its lock, its cleaning and its
 * heating. The integration's own command (rental_panel/inventory) holds the stays, the codes and the settings; the
 * states of the thermostats, the lock and the sensors are read in the browser.
 * English is built in; the other languages are loaded on demand from /rental_panel/i18n/<lang>.json.
 */

export const RENTAL_VERSION = "1.0.1";
export const RN_TABS = ["today", "bookings", "codes", "cleaning", "heating", "settings"];
export const RN_ACCENT = "#1e88e5";

// English strings; the other languages are in custom_components/rental_panel/frontend/i18n/*.json (same keys).
export const RN_EN = {
  tab_today: "Today",
  tab_bookings: "Bookings",
  tab_codes: "Codes",
  tab_cleaning: "Cleaning",
  tab_heating: "Heating",
  tab_settings: "Settings",
  rentals: "Rentals",
  refresh: "Refresh",
  failed: "That did not work. Check the logs of Home Assistant.",
  code_taken: "Someone else has this code.",
  bad_dates: "It must end after it starts.",
  confirm: "Confirm?",
  all_properties: "All the properties",
  property: "Property",
  no_property: "No property yet. Add one in the settings of the integration.",
  all_good: "All good",
  alerts_n: "Alerts: {n}",
  st_occupied: "Occupied",
  st_cleaning: "To clean",
  st_blocked: "Kept free",
  st_ready: "Ready",
  guest: "Guest",
  guests_n: "Guests: {n}",
  nights_n: "Nights: {n}",
  arrives: "{name} arrives {day}",
  until_day: "{name}, until {day}",
  free_until: "Free until {day}",
  free: "No booking to come",
  arrivals_n: "Arrivals to come: {n}",
  arrivals_today_n: "Arrivals today: {n}",
  occupied_n: "Occupied: {n} of {total}",
  arrival_of: "Arrival of {name}",
  departure_of: "Departure of {name}",
  done: "Done",
  planned: "Planned",
  ongoing: "Under way",
  failed_state: "Failed",
  left: "Left",
  left_early: "They have left",
  arrived: "Arrived",
  day_empty: "Nothing today.",
  after: "The next days",
  ev_heat_down: "Heating down to {t}",
  ev_heat_up: "Heating up to {t}",
  ev_heat_text: "Warm for {time}",
  ev_code_on: "The code of {name} works",
  ev_code_off: "The code of {name} stops",
  until_only: "Until {day}",
  cleaning: "Cleaning",
  cleaned_at: "Finished at {time}",
  before_time: "Before {time}",
  tasks_of: "{n} tasks of {total}",
  code_of: "The code of {name}",
  show_code: "Show the codes",
  hide_code: "Hide the codes",
  no_code_yet: "Made {day}",
  all_closed: "All closed",
  open_n: "Open: {n}",
  doors_windows: "Doors and windows",
  no_leak: "No leak",
  leak: "Leak",
  water_open: "Water on",
  water_shut: "Water off",
  leak_sensors: "Leak sensors",
  lights_off: "Lights off",
  lights_on_n: "Lights on: {n}",
  lights: "Lights",
  to_do: "To see to",
  nothing_to_do: "Nothing to see to.",
  comings: "Arrivals and departures",
  clean_since: "Clean since {day}",
  task_leak: "Water leak: {name}",
  task_code_failed: "The code of {name} is not in the lock",
  task_code_stuck: "The code of {name} is still in the lock",
  task_overlap: "Two bookings for the same nights: {name} and {other}",
  task_cleaning: "The cleaning has to be done before {at}",
  task_heat_failed: "A thermostat did not answer",
  task_water_failed: "The water valve did not answer, or a leak sensor is wet",
  task_lights_failed: "The lights did not go off",
  task_cold: "Only {t} °C, the pipes may freeze",
  task_lock_silent: "The lock does not answer",
  task_battery: "The battery of the lock is at {n} %",
  task_opening: "{name} is open",
  task_calendar: "{name} does not answer",
  task_supply: "Buy again: {name}",
  say_clean: "The guests have left, the cleaning can start.",
  say_clean_before: "The guests have left, the cleaning can start. The next ones come at {at}.",
  say_cleaned: "The cleaning is done.",
  booked_pct: "{n} % booked",
  nights_booked: "Nights booked",
  occupancy: "Occupancy",
  cleanings: "Cleanings to plan",
  previous: "Earlier",
  next: "Later",
  now_there: "There now",
  next_one: "Next",
  arrival: "Arrival",
  departure: "Departure",
  code: "Code",
  calendars_n: "Calendars followed: {n}",
  read_at: "Read at {time}",
  no_calendar: "No calendar. Pick those of the booking sites in the settings of the integration.",
  block: "Keep dates free",
  add_stay: "Add a stay",
  kind: "Kind",
  stay: "Stay",
  blocked: "Kept free",
  name: "Name",
  guests: "Guests",
  from: "From",
  to: "To",
  save: "Save",
  cancel: "Cancel",
  delete: "Delete",
  change: "Change",
  as_calendar: "As in the calendar",
  only_here: "Known here only: the booking sites are not told.",
  no_stay: "No stay.",
  past: "Over",
  active_n: "Active: {n}",
  from_day: "{name} from {day}",
  travellers: "Guests",
  people: "Permanent codes",
  people_text: "The people with a code of their own: you, the one who cleans.",
  always: "Always",
  when_cleaning: "During the cleaning",
  c_planned: "Planned",
  c_active: "Active",
  c_failed: "Failed",
  c_stuck: "Still in it",
  c_later: "Later",
  c_over: "Stopped",
  c_hand: "By hand",
  from_to: "{from} to {to}",
  new_code: "Another code",
  add_person: "Add a code",
  code_empty: "Empty: a code is made",
  when: "When",
  forget: "I took it back by hand",
  lock: "Lock",
  no_lock: "No lock",
  no_lock_text: "Pick one in the settings of the integration, or type the codes of this page yourself.",
  hand_text: "Home Assistant cannot write codes in this lock: type them yourself, or give a script that does.",
  codes_off: "The codes are made but not sent: switch it on in the settings.",
  locked: "Locked",
  unlocked: "Unlocked",
  silent: "No answer",
  since: "since {day}",
  battery: "Battery",
  codes_used: "Codes in it",
  message_for: "Message for {name}",
  message_default: "Hello {name}, your code is {code}. It works from {from} to {until}. Have a good stay!",
  copy: "Copy",
  copied: "Copied",
  sent: "Sent",
  not_sent: "Not sent yet",
  mark_sent: "Mark as sent",
  mark_unsent: "Mark as not sent",
  last_passes: "Last entries",
  with_code: "With a code",
  no_name: "Someone",
  came_in: "Unlocked",
  went_out: "Locked",
  no_pass: "Nobody yet.",
  count_of: "{n} of {total}",
  clean_now: "Cleaning under way",
  clean_done: "It is clean",
  clean_none: "No cleaning under way",
  clean_next: "The next one is {day}",
  since_time: "since {time}",
  finish: "It is done",
  no_task: "No task in the list. Write them in the settings.",
  next_cleanings: "Next cleanings",
  hours_before: "{n} h before the next guests",
  days_free: "Free days after: {n}",
  nobody_after: "Nobody after",
  to_entrust: "To entrust",
  supplies: "Supplies",
  left_n: "Left: {n}",
  bought: "Bought",
  less: "Less",
  more: "More",
  when_done: "When it is done",
  when_done_text: "You are told, and the property is ready.",
  h_occupied: "Comfort",
  h_empty: "Lowered",
  h_frost: "Frost protection",
  h_hand: "By hand",
  h_now: "{t} now",
  heats_from: "Heats from {day}",
  measured: "Measured, then expected",
  setpoint: "Setting",
  nobody: "Nobody",
  no_climate: "No thermostat. Pick them in the settings of the integration.",
  no_history: "No history yet.",
  set_to: "Set to {t}",
  heating_off: "Off",
  settings_temp: "Settings of the heating",
  m_occupied: "Occupied",
  m_occupied_text: "During a stay",
  m_empty: "Empty",
  m_empty_text: "Between two stays",
  m_frost: "Frost protection",
  m_frost_text: "No booking for {n} days",
  after_departure: "After a departure",
  auto_heat: "Lower the heating",
  auto_heat_text: "And warm the place before the next arrival",
  auto_lights: "Turn the lights off",
  auto_lights_text: "Those of the property",
  auto_water: "Close the water",
  auto_water_text: "After {n} h, and open it before the next arrival",
  warn_windows: "Tell what stays open",
  warn_windows_text: "After {n} min",
  properties_n: "Properties: {n}",
  set_property: "Property",
  look: "Drawing",
  look_house: "House",
  look_barn: "Barn",
  look_flat: "Flat in town",
  set_entities: "Entities and calendars",
  set_calendars: "Booking calendars",
  read_only: "Only read, nothing is written in them",
  set_codes: "Access codes",
  auto_codes: "Write the codes in the lock by itself",
  code_before: "Works before the arrival by",
  code_days: "Made before the arrival by",
  code_length: "Digits",
  code_from: "Which code",
  from_random: "At random for each stay",
  from_phone: "The end of the phone number, if the calendar gives it",
  first_slot: "First slot",
  slots: "Number of slots",
  slots_text: "The panel never touches the other slots of the lock.",
  message: "Message",
  message_help: "{name}, {code}, {from}, {until} and {property} are filled in. Empty: the usual message.",
  set_cleaning: "Cleaning",
  person: "Person",
  tell_by: "Tell by",
  nobody_told: "Nobody",
  tasks_list: "The tasks, one a line",
  supplies_list: "The supplies, one a line: name; low; full",
  supplies_help: "For example: Toilet paper; 4; 12",
  set_heating: "Heating",
  heat_before: "Start before the arrival by",
  frost_after: "Frost protection without a booking for",
  water_after: "Close the water after",
  windows_after: "Tell what stays open after",
  set_look: "Look",
  theme: "Scenes",
  theme_auto: "Like the theme",
  theme_day: "Day",
  theme_night: "Night",
  phone_header: "Header on phones",
  header_normal: "Normal",
  header_tall: "Tall",
  set_panel: "The panel",
  notify: "Tell me on",
  no_phone: "No phone with the Home Assistant app.",
  badge: "Count in the sidebar",
  admin_only: "Administrators only",
  admin_only_text: "Otherwise the others see the stays and tick the cleaning, never a code.",
  codes_admin: "Only the administrators see the codes.",
  settings_admin: "Only the administrators change the settings.",
  days_n: "Days: {n}",
};

/** HTML-escaped text, for every value written into the panel. */
export const rnEsc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The language strings, English until the user's language is loaded
let RN_STRINGS = RN_EN;
const RN_LOADED = new Map();
export const rnLang = (hass) => String(hass?.locale?.language || hass?.language || "en");
/** Loads the strings of the user's language (once), falling back on English for missing keys. */
export const rnLoadStrings = async (hass) => {
  const lang = rnLang(hass);
  const base = lang === "sr-Latn" ? lang : lang.split("-")[0];
  if (base === "en") {
    RN_STRINGS = RN_EN;
    return;
  }
  if (!RN_LOADED.has(base)) {
    const file = fetch(`/rental_panel/i18n/${base}.json?v=${RENTAL_VERSION}`).then((r) => (r.ok ? r.json() : {}));
    RN_LOADED.set(
      base,
      file.catch(() => {
        RN_LOADED.delete(base); // asked again next time
        return {};
      }),
    );
  }
  RN_STRINGS = { ...RN_EN, ...(await RN_LOADED.get(base)) };
};
/** A string of the current language, its {placeholders} filled. */
export const rnT = (key, vars = {}) =>
  String(RN_STRINGS[key] ?? RN_EN[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k] ?? "") : m));
/** "Label: value", with French's space before the colon. */
export const rnPair = (hass, label, value) => `${label}${rnLang(hass).startsWith("fr") ? "\u00a0" : ""}: ${value}`;
/** A string escaped for HTML. */
export const rnTe = (key, vars) => rnEsc(rnT(key, vars));

// ── States ──
const RN_NONE = new Set(["unknown", "unavailable", "", undefined, null]);
export const rnValid = (s) => !!s && !RN_NONE.has(s.state);
/** The number of a state, else null. */
export const rnNum = (s) => {
  if (!rnValid(s)) return null;
  const n = Number(s.state);
  return Number.isFinite(n) ? n : null;
};
export const rnUnit = (s) => String(s?.attributes?.unit_of_measurement ?? "").trim();
/** Is it on: a switch, a valve or a cover open, a mower at work, a power above 20 W? */
export const rnOn = (domain, state, unit = "") => {
  if (RN_NONE.has(state)) return false;
  if (domain === "sensor") return Number(state) > (unit === "kW" ? 0.02 : 20);
  if (domain === "lock") return state === "unlocked" || state === "open";
  if (domain === "climate" || domain === "water_heater") return state !== "off";
  return ["on", "open", "opening", "mowing", "cleaning", "closing"].includes(state);
};
export const rnIsOn = (hass, id) => {
  const s = hass.states[id];
  return !!s && rnOn(id.split(".")[0], s.state, rnUnit(s));
};

/** A temperature in °C: a sensor's, or the one a thermostat measures. */
export const rnCelsius = (hass, id) => {
  const s = hass.states[id];
  if (!rnValid(s)) return null;
  const climate = id.startsWith("climate.");
  const v = climate ? s.attributes.current_temperature : Number(s.state);
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return (climate ? rnFahrenheit(hass) : rnUnit(s) === "°F") ? ((v - 32) * 5) / 9 : v;
};
export const rnFahrenheit = (hass) => hass.config?.unit_system?.temperature === "°F";
/** A temperature given in °C, in the unit of this Home Assistant. */
export const rnDegrees = (hass, c, digits = 1) => (c === null || c === undefined ? "–" : `${rnFmt(hass, rnFahrenheit(hass) ? (c * 9) / 5 + 32 : c, digits)} ${rnFahrenheit(hass) ? "°F" : "°C"}`);

// ── Numbers and dates, in the user's language ──
const RN_INTL = new Map();
/** The formats, made once per language and options: making one costs far more than using it. */
export const rnIntl = (Kind, lang, opts) => {
  const key = `${Kind.name}|${lang}|${JSON.stringify(opts)}`;
  if (!RN_INTL.has(key)) RN_INTL.set(key, new Kind(lang, opts));
  return RN_INTL.get(key);
};
export const rnFmt = (hass, v, digits = 1) => (v === null || v === undefined ? "–" : rnIntl(Intl.NumberFormat, rnLang(hass), { maximumFractionDigits: digits }).format(v));
/** A state's value with its unit. */
export const rnVal = (hass, s, digits = 1) => {
  const n = rnNum(s);
  if (n === null) return "–";
  const u = rnUnit(s);
  return `${rnFmt(hass, n, digits)}${u ? ` ${u}` : ""}`;
};
// The hours are those of the home when the profile says so, else the browser's
const rnZone = (hass) => (hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : undefined);
export const rnTime = (hass, t) => {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return "–";
  const f = hass?.locale?.time_format;
  const hour12 = f === "12" ? true : f === "24" ? false : undefined;
  return rnIntl(Intl.DateTimeFormat, rnLang(hass), { hour: hour12 ? "numeric" : "2-digit", minute: "2-digit", hour12, timeZone: rnZone(hass) }).format(d);
};
export const rnDay = (hass, t, opts = { weekday: "long" }) => rnIntl(Intl.DateTimeFormat, rnLang(hass), { ...opts, timeZone: rnZone(hass) }).format(new Date(t));
/** A length of time from minutes: "1 h 10" or "45 min". */
export const rnMinutes = (m) => {
  const v = Math.max(0, Math.round(m));
  return v >= 60 ? `${Math.floor(v / 60)} h${v % 60 ? ` ${String(v % 60).padStart(2, "0")}` : ""}` : `${v} min`;
};
export const rnMidnight = (now) => new Date(now).setHours(0, 0, 0, 0);
/** A moment near today: "today at 14:00", "Friday at 18:30", "3 Jan at 17:00". */
export const rnWhen = (hass, t, now) => {
  const days = Math.round((rnMidnight(t) - rnMidnight(now)) / 864e5);
  const day =
    Math.abs(days) < 2
      ? rnIntl(Intl.RelativeTimeFormat, rnLang(hass), { numeric: "auto" }).format(days, "day")
      : rnDay(hass, t, days > 0 && days < 7 ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return `${day} ${rnTime(hass, t)}`;
};
