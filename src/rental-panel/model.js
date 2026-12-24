// ── What the panel reads in a property ──
import { rnCelsius, rnDay, rnIntl, rnLang, rnMidnight, rnT, rnTime, rnWhen } from "./core.js";

export const rnTs = (iso) => (iso ? Date.parse(iso) : null);
export const rnName = (stay) => stay?.name || rnT(stay?.kind === "blocked" ? "blocked" : "guest");
export const rnFind = (p, id) => p.stays.find((s) => s.id === id) || null;
export const rnBooked = (p) => p.stays.filter((s) => s.kind === "stay");
export const rnComing = (p, now) => rnBooked(p).filter((s) => rnTs(s.start) > now);
export const rnNights = (s) => Math.max(1, Math.round((rnMidnight(rnTs(s.end)) - rnMidnight(rnTs(s.start))) / 864e5));
/** Guests and nights of a stay, on a line. */
export const rnFacts = (s) => [s.guests && rnT("guests_n", { n: s.guests }), rnT("nights_n", { n: rnNights(s) })].filter(Boolean).join(" · ");
/** Each stay keeps its colour from a tab to the other. */
const RN_COLOURS = ["#43a047", "#8e44ad", "#1e88e5", "#00897b", "#c2528b"];
export const rnColour = (s) => (s.kind === "blocked" ? "#7b8794" : RN_COLOURS[Math.floor(rnTs(s.start) / 864e5) % RN_COLOURS.length]);
/** From an hour to another, the second one short when it is the same day. */
export const rnSpan = (hass, start, end, now) => rnT("from_to", { from: rnWhen(hass, start, now), to: rnMidnight(start) === rnMidnight(end) ? rnTime(hass, end) : rnWhen(hass, end, now) });
export const rnShort = (hass, t, now) => (rnMidnight(t) === rnMidnight(now) ? rnTime(hass, t) : rnWhen(hass, t, now));

export const rnOnes = (hass, ids) => ids.map((id) => hass.states[id]).filter((s) => s && s.state === "on");
/** The mean of what the thermostats measure, in °C. */
export const rnWarm = (hass, p) => {
  const t = p.roles.climates.map((id) => rnCelsius(hass, id)).filter((v) => v !== null);
  return t.length ? t.reduce((a, b) => a + b, 0) / t.length : null;
};
/** When the code of a stay begins to work, and when the heating starts for it. */
export const rnCodeFrom = (p, stay) => rnTs(stay.start) - p.settings.code_before * 6e4;
export const rnHeatFrom = (p, stay) => rnTs(stay.start) - p.settings.heat_before * 36e5;
export const rnCurrent = (p) => rnFind(p, p.current);
export const rnNext = (p) => rnFind(p, p.next);
export const rnCleaning = (p) => (p.cleaning && !p.cleaning.done && !p.current ? p.cleaning : null);
export const rnTicked = (p) => p.settings.tasks.filter((t) => p.cleaning?.tasks[t]).length;

export const RN_TONES = { occupied: "good", cleaning: "warn", blocked: "idle", ready: "info" };
/** The pill of a property: what is wrong first, else its status. */
export const rnState = (p) => {
  const alerts = p.tasks.filter((t) => t.level === "alert").length;
  return alerts ? { tone: "bad", text: rnT("alerts_n", { n: alerts }) } : { tone: RN_TONES[p.status], text: rnT(`st_${p.status}`) };
};
/** What a property says of itself in a line. */
export const rnSays = (hass, p, now) => {
  const [here, next] = [rnCurrent(p), rnNext(p)];
  if (here) return rnT("until_day", { name: rnName(here), day: rnWhen(hass, rnTs(here.end), now) });
  if (!next) return rnT("free");
  const start = rnTs(next.start);
  return start - now < 2 * 864e5 ? rnT("arrives", { name: rnName(next), day: rnWhen(hass, start, now) }) : rnT("free_until", { day: rnDay(hass, start, { weekday: "short", day: "numeric", month: "long" }) });
};
/** The text of a task. */
export const rnTask = (hass, t, now) =>
  rnT(`task_${t.kind}`, {
    ...t,
    name: t.name || rnT("guest"),
    other: t.other || rnT("guest"),
    ...(t.at ? { at: rnWhen(hass, rnTs(t.at), now) } : {}),
  });
export const RN_TASK_ICONS = { leak: "leak", code_failed: "codes", code_stuck: "codes", overlap: "calAlert", cleaning: "cleaning", heat_failed: "thermostat", water_failed: "waterOff", lights_failed: "light", cold: "cold", lock_silent: "lockOff", battery: "battery", opening: "window", calendar: "calAlert", supply: "cart" };

/** The day of a property, hour by hour: what was done, what is planned. */
export const rnDayOf = (hass, p, now, admin) => {
  const [from, to] = [rnMidnight(now), rnMidnight(now) + 864e5];
  const today = (t) => t >= from && t < to;
  const rows = [];
  const add = (at, icon, name, sub, tone, state, more = {}) => rows.push({ at, order: at, icon, name, sub, tone, state, ...more });
  const s = p.settings;
  const stays = rnBooked(p);
  const degrees = (v) => `${rnIntl(Intl.NumberFormat, rnLang(hass), { maximumFractionDigits: 1 }).format(hass.config?.unit_system?.temperature === "°F" ? (v * 9) / 5 + 32 : v)}°`;
  const auto = (at) => (at <= now ? ["good", rnT("done")] : ["info", rnT("planned")]);
  for (const stay of stays) {
    const [start, end] = [rnTs(stay.start), rnTs(stay.end)];
    const name = rnName(stay);
    if (today(end)) {
      add(end, "luggage", rnT("departure_of", { name }), admin && s.auto_codes && p.driver ? rnT("ev_code_off", { name }) : "", ...(end <= now ? ["good", rnT("left")] : ["info", rnT("planned")]));
      const soon = stays.some((o) => rnTs(o.start) > end && rnHeatFrom(p, o) <= end);
      if (s.auto_heat && p.roles.climates.length && !soon) add(end, "thermostat", rnT("ev_heat_down", { t: degrees(s.empty) }), "", ...auto(end), { order: end + 1 });
    }
    if (!today(start)) continue;
    if (s.auto_heat && p.roles.climates.length && today(rnHeatFrom(p, stay))) add(rnHeatFrom(p, stay), "thermostat", rnT("ev_heat_up", { t: degrees(s.occupied) }), rnT("ev_heat_text", { time: rnTime(hass, start) }), ...auto(rnHeatFrom(p, stay)));
    if (admin && s.auto_codes && p.driver && today(rnCodeFrom(p, stay))) add(rnCodeFrom(p, stay), "codes", rnT("ev_code_on", { name }), rnT("until_only", { day: rnWhen(hass, end, now) }), ...(p.codes?.[stay.id]?.state === "failed" ? ["bad", rnT("failed_state")] : auto(rnCodeFrom(p, stay))));
    const came = rnTs(p.arrived[stay.id]);
    add(start, "car", rnT("arrival_of", { name }), rnFacts(stay), ...(came ? ["good", rnT("arrived")] : start <= now ? ["good", rnT("done")] : ["info", rnT("planned")]));
  }
  const c = p.cleaning;
  if (c && today(rnTs(c.opened))) {
    const total = s.tasks.length;
    const open = !c.done && !p.current;
    const sub = c.done ? rnT("cleaned_at", { time: rnTime(hass, c.done) }) : [s.cleaner, total ? rnT("tasks_of", { n: rnTicked(p), total }) : rnT("before_time", { time: rnTime(hass, c.by) })].filter(Boolean).join(" · ");
    add(rnTs(c.opened), "cleaning", rnT("cleaning"), sub, open ? "warn" : "good", rnT(open ? "ongoing" : "done"), { hot: open, order: rnTs(c.opened) + 2 });
  } else {
    const leaving = stays.find((x) => today(rnTs(x.end)) && rnTs(x.end) > now);
    if (leaving) add(rnTs(leaving.end), "cleaning", rnT("cleaning"), s.cleaner, "info", rnT("planned"), { order: rnTs(leaving.end) + 2 });
  }
  return rows.sort((a, b) => a.order - b.order);
};

/** The arrivals and the departures to come, soonest first. */
export const rnMoves = (list, now, count, after = now) =>
  list
    .flatMap((p) => rnBooked(p).flatMap((s) => [{ at: rnTs(s.start), stay: s, p, comes: true }, { at: rnTs(s.end), stay: s, p, comes: false }]))
    .filter((m) => m.at > after)
    .sort((a, b) => a.at - b.at)
    .slice(0, count);
/** The cleanings to come: one after each departure, and how long there is before the next guests. */
export const rnCleanings = (p, now, count) =>
  rnBooked(p)
    .filter((s) => rnTs(s.end) > now)
    .slice(0, count)
    .map((stay) => ({ stay, at: rnTs(stay.end), next: rnBooked(p).find((s) => rnTs(s.start) >= rnTs(stay.end)) }));
/** How much of the days shown is booked: nights booked, nights shown. */
export const rnOccupancy = (p, from, days) => {
  let nights = 0;
  for (let i = 0; i < days; i++) {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    const night = day.setHours(23, 59, 0, 0);
    if (rnBooked(p).some((s) => rnTs(s.start) <= night && rnTs(s.end) > night)) nights++;
  }
  return { nights, days, pct: Math.round((nights / days) * 100) };
};
export const rnCodeText = (code, shown) => (code ? (shown ? [...code].join(" ") : "• ".repeat(code.length).trim()) : "–");
/** The message for a guest: the one of the settings, else the usual one, filled in. */
export const rnMessage = (hass, p, stay, code) => {
  const day = (t) => `${rnDay(hass, t, { weekday: "long", day: "numeric", month: "long" })}, ${rnTime(hass, t)}`;
  const values = { name: stay.name || "", code: code || "", from: day(rnCodeFrom(p, stay)), until: day(rnTs(stay.end)), property: p.name };
  return (p.settings.message || rnT("message_default")).replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m)).replace(/ +([,.!])/g, "$1");
};
