// Mock data of the screenshots and the tests: three invented properties on a winter day, five past one, in Paris.
export const NOW = new Date("2026-12-24T13:05:00+01:00");
const at = (day, hour = "16:00", month = 12) => new Date(`${month === 1 ? 2027 : 2026}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${hour}:00+01:00`).toISOString();
const stay = (id, name, guests, start, end, more = {}) => ({ id, kind: "stay", name, guests, start, end, from: "calendar.booking_site", ...more });

const TASKS = ["Beds made", "Bathroom", "Kitchen", "Floors", "Fridge emptied", "Rooms aired", "Towels", "Bins", "Terrace"];
const SETTINGS = {
  look: "house", arrival: "16:00", departure: "11:00",
  auto_codes: true, code_before: 30, code_days: 7, code_length: 4, code_from: "random", first_slot: 11, slots: 20, message: "",
  cleaner: "Jamie", cleaner_notify: "mobile_app_jamie_phone", tasks: TASKS,
  supplies: [{ name: "Toilet paper", low: 4, full: 12 }, { name: "Coffee", low: 3, full: 20 }, { name: "Clean sheets", low: 1, full: 3 }],
  auto_heat: true, heat_before: 2, occupied: 20, empty: 16, frost: 8, frost_days: 7,
  auto_lights: true, auto_water: false, water_after: 24, warn_windows: true, windows_after: 30,
};
const roles = (key, rooms, more = {}) => ({
  calendars: ["calendar.booking_site", "calendar.direct"], lock: `lock.${key}`, code_script: null, climates: rooms.map((r) => `climate.${key}_${r}`),
  openings: [`binary_sensor.${key}_door`, `binary_sensor.${key}_window`], leaks: [`binary_sensor.${key}_leak`], lights: [`light.${key}`], water: `valve.${key}`, battery: `sensor.${key}_battery`, ...more,
});
const code = (value, state) => ({ code: value, state });

const cottage = {
  id: "cottage", name: "Harbour cottage", settings: SETTINGS, roles: roles("cottage", ["living", "bedroom_1", "bedroom_2", "bathroom"]), driver: "zwave_js",
  status: "cleaning", current: null, next: "alex",
  stays: [
    stay("morgan", "Morgan", 2, at(21), at(24, "11:00")),
    stay("alex", "Alex", 4, at(24), at(27, "11:00")),
    stay("robin", "Robin", 5, at(28), at(1, "11:00", 1)),
    stay("sam", "Sam", 2, at(2, "16:00", 1), at(4, "11:00", 1)),
    stay("family", "The Parkers", 6, at(6, "16:00", 1), at(13, "11:00", 1)),
    { id: "works", kind: "blocked", name: "Works", guests: null, start: at(15, "12:00", 1), end: at(17, "12:00", 1), from: "panel" },
  ],
  over: {}, arrived: { morgan: at(21, "17:20") },
  codes: { alex: code("8351", "planned"), robin: code("2946", "planned"), p1: code("5074", "active"), p2: code("1629", "active") },
  people: [{ id: "p1", name: "Jamie", when: "cleaning", code: "5074" }, { id: "p2", name: "Owner", when: "always", code: "1629" }],
  passes: [
    { at: at(23, "19:40"), in: true, name: "Morgan", code: true },
    { at: at(24, "10:12"), in: false, name: "Morgan", code: true },
    { at: at(24, "11:31"), in: true, name: "Jamie", code: true },
  ],
  sent: [],
  cleaning: { stay: "morgan", name: "Morgan", opened: at(24, "11:00"), done: null, by: at(24), tasks: Object.fromEntries(TASKS.slice(0, 6).map((t, i) => [t, at(24, ["11:42", "12:05", "12:21", "12:40", "12:48", "12:58"][i])])) },
  clean_since: null, heat: ["empty", 16], mode: "empty", water_closed: null, supplies: { "Toilet paper": 2, Coffee: 14, "Clean sheets": 2 }, read_at: at(24, "12:53"),
  tasks: [{ kind: "cleaning", level: "warn", key: "c1", at: at(24) }, { kind: "supply", level: "info", key: "c2", name: "Toilet paper", n: 2 }],
};
const barn = {
  ...cottage, id: "barn", name: "The barn", settings: { ...SETTINGS, look: "barn" }, roles: roles("barn", ["living", "loft"]), status: "occupied", current: "kit", next: "ash",
  stays: [stay("kit", "Kit", 6, at(22), at(26, "11:00")), stay("ash", "Ash", 4, at(26), at(2, "11:00", 1)), stay("lee", "Lee", 2, at(4, "16:00", 1), at(9, "11:00", 1))],
  codes: { kit: code("7402", "active"), ash: code("3958", "planned") }, people: [], passes: [], arrived: { kit: at(22, "16:35") }, cleaning: null, heat: ["occupied", 20], mode: "occupied", supplies: {}, tasks: [],
};
const studio = {
  ...cottage, id: "studio", name: "The studio", settings: { ...SETTINGS, look: "flat" }, roles: roles("studio", ["living"]), status: "ready", current: null, next: "noa",
  stays: [stay("noa", "Noa", 2, at(30), at(1, "11:00", 1)), stay("quinn", "Quinn", 1, at(3, "16:00", 1), at(6, "11:00", 1))],
  codes: { noa: code("6183", "planned") }, people: [], passes: [], arrived: {}, cleaning: null, clean_since: at(22, "15:00"), heat: ["empty", 16], supplies: {},
  tasks: [{ kind: "battery", level: "alert", key: "s1", n: 8 }, { kind: "opening", level: "warn", key: "s2", name: "Bathroom window" }],
};
export const inventory = {
  properties: [cottage, barn, studio],
  settings: { admin_only: true, badge: true, illustration_theme: "auto", phone_header: "tall", notify: ["mobile_app_owner_phone"] },
  sensor: "sensor.rental_to_see_to",
  targets: ["mobile_app_jamie_phone", "mobile_app_owner_phone"],
  entry: "entry",
};
/** What a user who is no administrator gets. */
export const cleanerInventory = {
  ...inventory,
  properties: inventory.properties.map(({ codes, people, passes, sent, ...p }) => p),
  settings: { ...inventory.settings, admin_only: false },
  targets: undefined,
};

const name = (text, more = {}) => ({ friendly_name: text, ...more });
const climate = (text, t, set, action) => ["heat", name(text, { current_temperature: t, temperature: set, hvac_action: action, min_temp: 5 })];
const table = {
  "sensor.rental_to_see_to": ["3", { alerts: 1, badge: true, revision: 4 }],
  "calendar.booking_site": ["off", name("Booking site")],
  "calendar.direct": ["off", name("Direct bookings")],
  "climate.cottage_living": climate("Living room", 18.6, 16, "idle"),
  "climate.cottage_bedroom_1": climate("Bedroom 1", 18.1, 16, "idle"),
  "climate.cottage_bedroom_2": climate("Bedroom 2", 17.9, 16, "idle"),
  "climate.cottage_bathroom": climate("Bathroom", 19.2, 17, "idle"),
  "climate.barn_living": climate("Living room", 21.1, 21, "heating"),
  "climate.barn_loft": climate("Loft", 20.6, 21, "idle"),
  "climate.studio_living": climate("Studio", 16.2, 16, "idle"),
  "lock.cottage": ["locked", name("Front door")],
  "lock.barn": ["locked", name("Barn door")],
  "lock.studio": ["locked", name("Studio door")],
  "sensor.cottage_battery": ["82", { device_class: "battery" }],
  "sensor.barn_battery": ["67", { device_class: "battery" }],
  "sensor.studio_battery": ["8", { device_class: "battery" }],
  ...Object.fromEntries(
    ["cottage", "barn", "studio"].flatMap((k) => [
      [`binary_sensor.${k}_door`, ["off", name("Door")]],
      [`binary_sensor.${k}_window`, [k === "studio" ? "on" : "off", name("Bathroom window")]],
      [`binary_sensor.${k}_leak`, ["off", name("Under the sink")]],
      [`light.${k}`, [k === "barn" ? "on" : "off", name("Lights")]],
      [`valve.${k}`, ["open", name("Water")]],
    ]),
  ),
};
export const states = Object.fromEntries(Object.entries(table).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes, last_updated: at(24, "11:34"), last_changed: at(24, "11:34") }]));

/** The history of a thermostat: warm until the departure, then slowly down. */
const history = (id) => {
  const shift = { "climate.cottage_bedroom_1": -0.5, "climate.cottage_bedroom_2": -0.7, "climate.cottage_bathroom": 0.6 }[id] || 0;
  const from = Date.parse("2026-12-24T00:00:00+01:00");
  return Array.from({ length: 53 }, (_, i) => {
    const h = i / 4;
    const t = h < 11 ? 19.7 + 0.35 * Math.sin(h / 1.7) : 19.9 - (h - 11) * 0.62;
    return { s: "heat", a: { current_temperature: Math.round((t + shift) * 10) / 10 }, lu: (from + h * 36e5) / 1000 };
  });
};
/** The answers of Home Assistant; `calls` keeps what was asked. */
export const mockWS = (msg, inv = inventory, calls = []) => {
  calls.push(msg);
  switch (msg.type) {
    case "rental_panel/inventory":
      return Promise.resolve(structuredClone(inv));
    case "history/history_during_period":
      return Promise.resolve(Object.fromEntries(msg.entity_ids.map((id) => [id, history(id)])));
    case "rental_panel/act":
      return msg.value?.name === "Taken" ? Promise.reject(new Error("code_taken")) : Promise.resolve(null);
    default:
      return Promise.resolve(null);
  }
};
