import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { cleanerInventory, inventory, mockWS, NOW, states } from "../scripts/mock-states.mjs";
import { defined, rn } from "./load.mjs";

// The hours of the mock data are those of Paris
process.env.TZ = "Europe/Paris";
const { RN_EN, RN_TABS } = rn;
Date.now = () => NOW.getTime();
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async (t) => kept.set("copied", t) } }, configurable: true });
beforeEach(() => kept.clear());

const clone = (x) => JSON.parse(JSON.stringify(x));
const makeHass = ({ inv = inventory, ...extra } = {}) => ({
  states,
  locale: { language: "en", time_format: "24" },
  user: { is_admin: true },
  themes: { darkMode: false },
  sent: [],
  async callWS(msg) {
    return mockWS(msg, inv, this.sent);
  },
  ...extra,
});
const open = async (tab, which = "cottage", hass = makeHass()) => {
  kept.set("rental-panel-property", which);
  const el = new (defined.get("rental-panel"))();
  el.route = { path: `/${tab}` };
  el.hass = hass;
  await new Promise((r) => setTimeout(r, 10));
  // The stand-in DOM has no blocks to fill: drawn whole, with what was fetched
  el._render(true);
  return el;
};
const click = (el, dataset) => el._onClick({ composedPath: () => [Object.assign(Object.create(Element.prototype), { dataset, classList: { add() {}, contains: () => false } })] });
const html = (el) => el.shadowRoot.innerHTML.replace(/<style>[\s\S]*?<\/style>/, "");
/** What the panel says, its markup and its pictures left out. */
const words = (el) =>
  html(el)
    .replace(/<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ");
const has = (el, all) => {
  const said = words(el);
  for (const s of all) assert.ok(said.includes(s), `« ${s} » in ${said}`);
};
const bad = /undefined|NaN|\[object|Infinity|null/;

test("every tab of every property draws, by day and by night, with nothing at all too", async () => {
  const bare = clone(inventory);
  for (const p of bare.properties) {
    Object.assign(p, { stays: [], current: null, next: null, codes: {}, people: [], passes: [], cleaning: null, heat: null, tasks: [], driver: null, read_at: null, clean_since: null });
    p.roles = { calendars: [], lock: null, code_script: null, climates: [], openings: [], leaks: [], lights: [], water: null, battery: null };
    p.settings = { ...p.settings, tasks: [], supplies: [], cleaner: "", cleaner_notify: "" };
  }
  for (const inv of [inventory, bare, cleanerInventory, { ...inventory, properties: [] }])
    for (const tab of RN_TABS)
      for (const which of ["all", "cottage", "barn", "studio"])
        for (const darkMode of [false, true]) {
          const el = await open(tab, which, makeHass({ inv, themes: { darkMode }, user: { is_admin: inv !== cleanerInventory } }));
          assert.doesNotMatch(html(el), bad, `${tab} ${which}`);
        }
});

test("the day, hour by hour", async () => {
  const p = inventory.properties[0];
  const day = rn.rnDayOf(makeHass(), p, NOW.getTime(), true).map((r) => `${new Date(r.at).getHours()} ${r.name} ${r.state}`);
  assert.deepEqual(day, ["11 Departure of Morgan Left", "11 Heating down to 16° Done", "11 Cleaning Under way", "14 Heating up to 20° Planned", "15 The code of Alex works Planned", "16 Arrival of Alex Planned"]);
  // Nothing of the codes for the others
  assert.ok(!rn.rnDayOf(makeHass(), p, NOW.getTime(), false).some((r) => /code/i.test(r.name + r.sub)));
  has(await open("today"), ["Harbour cottage To clean Alex arrives today 16:00", "Jamie · 6 tasks of 9", "18.5 °C", "All closed", "No leak"]);
});

test("the properties together, then one", async () => {
  const el = await open("today", "all");
  has(el, ["Rentals Alerts: 1 Occupied: 1 of 3", "The barn Kit, until Saturday 11:00 Occupied", "The battery of the lock is at 8 %", "Clean since Tuesday"]);
  await click(el, { action: "property", p: "studio" });
  has(el, ["The studio Alerts: 1"]);
  // The other tabs are those of one property
  assert.match(html(await open("cleaning", "all")), /Harbour cottage ·/);
});

test("the codes are hidden until they are asked for", async () => {
  const el = await open("codes");
  assert.doesNotMatch(html(el), /8351|8 3 5 1/);
  has(el, ["Alex Today 15:30 to Sunday 11:00".replace("Today", "today"), "Front door", "82 %", "2 of 20", "Not sent yet"]);
  await click(el, { action: "eye" });
  has(el, ["8 3 5 1", "your code is 8351. It works from Thursday, December 24, 15:30 to Sunday, December 27, 11:00."]);
  await click(el, { action: "copy", id: "alex" });
  assert.match(kept.get("copied"), /^Hello Alex, your code is 8351\./);
  el.disconnectedCallback();
  assert.equal(el._eye, false);
});

test("the message of the settings is filled in, without a name too", () => {
  const p = clone(inventory.properties[0]);
  p.settings.message = "Hi {name}, {property}: {code} {other}";
  assert.equal(rn.rnMessage(makeHass(), p, p.stays[1], "8351"), "Hi Alex, Harbour cottage: 8351 {other}");
  assert.equal(rn.rnMessage(makeHass(), p, { ...p.stays[1], name: "" }, "8351"), "Hi, Harbour cottage: 8351 {other}");
});

test("the bookings: the nights, the cleanings to come", () => {
  const p = inventory.properties[0];
  assert.deepEqual(rn.rnOccupancy(p, new Date("2026-12-21T00:00:00+01:00").getTime(), 28), { nights: 19, days: 28, pct: 68 });
  assert.deepEqual(rn.rnCleanings(p, NOW.getTime(), 9).map((c) => [c.stay.id, c.next?.id]), [["alex", "robin"], ["robin", "sam"], ["sam", "family"], ["family", undefined]]);
});

test("what is asked of the integration", async () => {
  const el = await open("cleaning");
  const { sent } = el.hass;
  const last = () => sent.filter((m) => !/inventory|history/.test(m.type)).at(-1);
  await click(el, { action: "clean", task: "Towels", done: "1", p: "cottage" });
  assert.deepEqual(last(), { type: "rental_panel/clean", property: "cottage", task: "Towels", done: true });
  await click(el, { action: "supply", name: "Coffee", left: "13", p: "cottage" });
  assert.deepEqual(last(), { type: "rental_panel/clean", property: "cottage", supply: "Coffee", left: 13 });
  // Six tasks of nine: asked once more
  const count = sent.length;
  await click(el, { action: "clean", finish: "1", p: "cottage", ask: "1" });
  assert.equal(sent.length, count);
  await click(el, { action: "clean", finish: "1", p: "cottage", ask: "1" });
  assert.deepEqual(last(), { type: "rental_panel/clean", property: "cottage", finish: true });
  await click(el, { action: "act", act: "sent", value: '{"id":"alex","sent":true}', p: "cottage" });
  assert.deepEqual(last(), { type: "rental_panel/act", property: "cottage", action: "sent", value: { id: "alex", sent: true } });
  await click(el, { action: "set", key: "empty", by: "-1", unit: "0.5" });
  assert.deepEqual(last(), { type: "rental_panel/update_settings", property: "cottage", settings: { empty: 15.5 } });
  await click(el, { action: "global", key: "phone_header", value: "normal" });
  assert.deepEqual(last(), { type: "rental_panel/update_settings", settings: { phone_header: "normal" } });
});

test("the form of the settings", async () => {
  const el = await open("settings");
  const s = inventory.properties[0].settings;
  const values = { name: "Harbour", arrival: "17:00", auto_codes: true, code_before: "60", tasks: "Beds\n\n Beds \nFloors", supplies: "Soap; 2; 6\nTea\n; 1; 2" };
  el.shadowRoot.querySelector = (sel) =>
    sel === '[data-form="settings"]' ? { querySelectorAll: () => Object.entries(values).map(([name, v]) => (typeof v === "boolean" ? { name, type: "checkbox", checked: v } : { name, type: "text", value: v })) } : null;
  await click(el, { action: "save_settings" });
  const asked = el.hass.sent.find((m) => m.type === "rental_panel/update_settings");
  assert.deepEqual(asked.settings, { ...values, code_before: 60, tasks: ["Beds", "Floors"], supplies: [{ name: "Soap", low: 2, full: 6 }, { name: "Tea", low: 0, full: 1 }] });
  assert.ok(s.tasks.every((t) => html(el).includes(t)));
});

test("a form being filled is not drawn again", async () => {
  const el = await open("settings");
  el._dirty = true;
  const before = el.shadowRoot.innerHTML;
  el.hass = { ...el.hass, states: { ...states, "lock.cottage": { ...states["lock.cottage"], last_updated: "later" } } };
  assert.equal(el.shadowRoot.innerHTML, before);
  await click(el, { action: "reset" });
  assert.equal(el._dirty, false);
});

test("the others see the cleaning, neither the codes nor the settings", async () => {
  const hass = makeHass({ inv: cleanerInventory, user: { is_admin: false } });
  const el = await open("cleaning", "cottage", hass);
  assert.doesNotMatch(html(el), /data-tab="(codes|settings)"/);
  has(el, ["Cleaning under way"]);
  assert.doesNotMatch(html(await open("bookings", "cottage", hass)), /data-action="form"/);
  has(await open("codes", "cottage", hass), [RN_EN.codes_admin]);
});

test("what comes from a calendar or from a sensor is escaped", async () => {
  const inv = clone(inventory);
  const evil = '<img src=x onerror="alert(1)">';
  for (const p of inv.properties) {
    p.name = p.settings.cleaner = p.settings.message = evil;
    p.settings.tasks = [evil];
    p.settings.supplies = [{ name: evil, low: 1, full: 2 }];
    for (const s of p.stays) s.name = evil;
    for (const x of [...p.people, ...p.passes, ...p.tasks]) x.name = evil;
  }
  const named = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { ...s, attributes: { ...s.attributes, friendly_name: evil } }]));
  for (const tab of RN_TABS) for (const which of ["all", "cottage"]) assert.doesNotMatch(html(await open(tab, which, makeHass({ inv, states: named }))), /<img/, tab);
});

test("the drawings: their parts, no word, nothing that runs", () => {
  const dir = new URL("../custom_components/rental_panel/frontend/scenes/", import.meta.url);
  const files = readdirSync(dir);
  assert.deepEqual(files.sort(), ["booking.svg", "cleaning.svg", "codes.svg", "heating.svg", "setup.svg", "today.svg", "village.svg"]);
  for (const f of files) {
    const svg = readFileSync(new URL(f, dir), "utf8");
    const parts = rn.rnParts(svg);
    for (const k of ["defs", "back", "front", "ground"]) assert.ok(parts[k], `${f} ${k}`);
    assert.doesNotMatch(svg, /<script|onload|href|NaN|undefined/);
    for (const [, text] of svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)) assert.match(text, /^(\{\{\w+\}\}|[\d:• ]+)$/, f);
    const ids = new Set([...parts.defs.matchAll(/id="(\w+)"/g)].map((m) => m[1]));
    for (const [, id] of svg.matchAll(/url\(#(\w+)\)/g)) assert.ok(ids.has(id), `${f} ${id}`);
  }
});

test("every string the panel asks for exists", () => {
  const dir = new URL("../src/rental-panel/", import.meta.url);
  const source = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), "utf8")).join("\n");
  for (const [, key] of source.matchAll(/rnTe?\("(\w+)"/g)) assert.ok(key in RN_EN, key);
  for (const [, icon] of source.matchAll(/rnIcon\("(\w+)"/g)) assert.ok(icon in rn.RN_PATHS, icon);
});
