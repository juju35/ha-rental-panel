// ── The cleaning, the heating, the settings ──
import { rnCelsius, rnDay, rnDegrees, rnEsc, rnFahrenheit, rnFmt, rnMidnight, rnT, rnTe, rnTime, rnWhen } from "./core.js";
import { rnBooked, rnCleaning, rnCleanings, rnHeatFrom, rnName, rnNext, rnTicked, rnTs } from "./model.js";
import { rnTickButtons } from "./tabs-day.js";
import { rnArea, rnBar, rnBtn, rnCard, rnDot, rnEmpty, rnField, rnRow, rnRows, rnSelect, rnStepper, rnSwitch, rnTick } from "./widgets.js";

// ── The cleaning ──
export const rnCleaningTab = (c, b) => {
  const { hass, p, now } = c;
  const { settings: s, cleaning } = p;
  const open = rnCleaning(p);
  const total = s.tasks.length;
  const n = rnTicked(p);
  const next = rnCleanings(p, now, 5);
  let top;
  if (open) {
    const says = [s.cleaner, rnT("since_time", { time: rnTime(hass, open.opened) }), rnT("before_time", { time: rnTime(hass, open.by) })].filter(Boolean).join(" · ");
    top = `<div class="card hot t-warn"><div class="row">${rnDot("cleaning", "warn", 52)}<div class="g"><div class="n big2">${rnTe("clean_now")}</div><div class="s">${rnEsc(says)}</div></div>${total ? `<b class="big t-warn">${n} / ${total}</b>` : ""}</div>${total ? rnBar((n / total) * 100, "warn") : ""}<div class="acts">${rnBtn(rnT("finish"), "check", { action: "clean", finish: 1, p: p.id, ask: n < total ? 1 : "" })}</div></div>`;
  } else {
    const clean = p.clean_since && !p.current;
    top = `<div class="card"><div class="row">${rnDot("cleaning", clean ? "good" : "idle", 52)}<div class="g"><div class="n big2">${rnTe(clean ? "clean_done" : "clean_none")}</div><div class="s">${rnEsc(clean ? rnT("clean_since", { day: rnWhen(hass, rnTs(p.clean_since), now) }) : next[0] ? rnT("clean_next", { day: rnWhen(hass, next[0].at, now) }) : "")}</div></div></div></div>`;
  }
  const shown = open || (cleaning?.done && !p.current);
  const list = !total ? rnEmpty("no_task") : shown ? `<div class="ticks one">${rnTickButtons(c, true)}</div>` : `<ul class="plainl">${s.tasks.map((t) => `<li>${rnEsc(t)}</li>`).join("")}</ul>`;
  const rows = next.map(({ stay, at, next: after }) => {
    const hours = after ? Math.round((rnTs(after.start) - at) / 36e5) : 0;
    const gap = !after ? rnT("nobody_after") : hours < 48 ? rnT("hours_before", { n: hours }) : rnT("days_free", { n: Math.floor(hours / 24) });
    return rnRow("calClock", "info", rnDay(hass, at, { weekday: "long", day: "numeric", month: "long" }), rnEsc(`${rnT("departure_of", { name: rnName(stay) })} · ${gap}`), s.cleaner ? `<span class="when">${rnEsc(s.cleaner)}</span>` : `<span class="st t-warn">${rnTe("to_entrust")}</span>`);
  });
  const stock = s.supplies.map((x) => {
    const left = p.supplies[x.name] ?? x.full;
    const low = left <= x.low;
    const data = { action: "supply", p: p.id, name: x.name };
    return `<div class="row">${rnDot("package", low ? "warn" : "good", 40)}<div class="g"><div class="n">${rnEsc(x.name)}</div><div class="s${low ? " t-warn" : ""}">${rnTe("left_n", { n: left })}</div></div>${low ? rnBtn(rnT("bought"), "check", { ...data, left: x.full }) : ""}<span class="step">${rnBtn(rnT("less"), "minus", { ...data, left: Math.max(0, left - 1) }, { wide: false })}${rnBtn(rnT("more"), "plus", { ...data, left: left + 1 }, { wide: false })}</span></div>`;
  });
  return `<div class="split"><div class="col">${b("now", top)}${b("list", rnCard("", "", list))}</div><div class="col">${b("next", rnCard(rnT("next_cleanings"), "", rows.length ? rnRows(rows) : rnEmpty("no_stay")))}${stock.length ? b("stock", rnCard(rnT("supplies"), "", rnRows(stock))) : ""}${c.settings.notify.length ? b("told", rnCard("", "", rnRow("bell", "info", rnT("when_done"), rnTe("when_done_text")))) : ""}</div></div>`;
};

// ── The heating ──
const RN_W = 660;
/** The curve of the day: what was measured, then what is expected, over the setting. */
const rnHeatCurve = (c) => {
  const { hass, p, now } = c;
  const from = rnMidnight(now);
  const to = from + 864e5;
  const day = c.warm.filter(([t]) => t >= from && t <= now);
  const s = p.settings;
  const warm = p.roles.climates.map((id) => rnCelsius(hass, id)).filter((v) => v !== null);
  const t0 = warm.length ? warm.reduce((x, y) => x + y, 0) / warm.length : null;
  if (t0 !== null) day.push([now, t0]);
  if (day.length < 2) return rnEmpty("no_history");
  // The settings of the day, hour by hour, when the panel holds the heating
  const plan = [];
  if (s.auto_heat) {
    const at = (t) => (rnBooked(p).some((x) => rnHeatFrom(p, x) <= t && rnTs(x.end) > t) ? s.occupied : p.heat?.[0] === "frost" ? s.frost : s.empty);
    for (let t = from; t <= to; t += 9e5) plan.push([t, at(t)]);
  }
  // Expected: towards the setting, a degree and a half an hour up, half a degree down
  const guess = [];
  if (plan.length && t0 !== null) {
    let v = t0;
    guess.push([now, v]);
    for (const [t, want] of plan.filter(([x]) => x > now)) {
      v = v < want ? Math.min(want, v + 0.375) : Math.max(want, v - 0.125);
      guess.push([t, v]);
    }
  }
  const ys = [...day, ...plan, ...guess].map(([, v]) => v);
  const [lo, hi] = [Math.floor(Math.min(...ys) - 0.6), Math.ceil(Math.max(...ys) + 0.6)];
  const X = (t) => 40 + ((t - from) / (to - from)) * (RN_W - 52);
  const Y = (v) => 168 - ((v - lo) / (hi - lo || 1)) * 140;
  const line = (pts) => pts.map(([t, v], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  const stairs = plan.map(([t, v], i) => (i ? `H${X(t).toFixed(1)}V${Y(v).toFixed(1)}` : `M${X(t).toFixed(1)} ${Y(v).toFixed(1)}`)).join("");
  const step = hi - lo > 8 ? 4 : 2;
  const grid = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid.push(`<path class="gl" d="M40 ${Y(v).toFixed(1)}H${RN_W - 12}"/><text x="34" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${rnFmt(hass, rnFahrenheit(hass) ? (v * 9) / 5 + 32 : v, 0)}°</text>`);
  const hours = [0, 4, 8, 12, 16, 20, 24].map((h) => `<text x="${X(from + h * 36e5).toFixed(1)}" y="188" text-anchor="${h === 24 ? "end" : h ? "middle" : "start"}">${rnEsc(rnTime(hass, from + h * 36e5))}</text>`).join("");
  // Nobody there: from a departure to an arrival
  const ends = rnBooked(p).map((x) => rnTs(x.end)).filter((t) => t > from && t < to);
  const starts = rnBooked(p).filter((x) => rnTs(x.start) > from && rnTs(x.start) < to);
  const gap = ends.map((t) => [t, Math.min(to, ...starts.map((x) => rnTs(x.start)).filter((x) => x >= t))]);
  const bands = gap.map(([a, z]) => `<rect x="${X(a).toFixed(1)}" y="22" width="${(X(z) - X(a)).toFixed(1)}" height="146" rx="6" fill="var(--rn-warn)" fill-opacity=".12"/><text x="${((X(a) + X(z)) / 2).toFixed(1)}" y="15" text-anchor="middle">${rnTe("nobody")}</text>`).join("");
  const marks = starts.map((x) => `<path d="M${X(rnTs(x.start)).toFixed(1)} 22V168" stroke="var(--rn-info)" stroke-width="1.5"/>`).join("");
  return `<svg class="curve" viewBox="0 0 ${RN_W} 194" role="img" aria-label="${rnTe("h_now", { t: rnDegrees(hass, t0) })}">${bands}${grid.join("")}${hours}${marks}${plan.length ? `<path d="${stairs}" fill="none" stroke="var(--rn-muted)" stroke-width="2" stroke-dasharray="5 4"/>` : ""}${guess.length > 1 ? `<path d="${line(guess)}" fill="none" stroke="#e8641b" stroke-width="3" stroke-opacity=".5" stroke-dasharray="2 6" stroke-linecap="round"/>` : ""}<path d="${line(day)}" fill="none" stroke="#e8641b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${t0 === null ? "" : `<circle cx="${X(now).toFixed(1)}" cy="${Y(t0).toFixed(1)}" r="6" fill="#e8641b" stroke="#fff" stroke-width="2"/>`}</svg>
    <div class="legend"><span><i style="background:#e8641b"></i>${rnTe("measured")}</span>${plan.length ? `<span><svg width="20" height="6" aria-hidden="true"><path d="M0 3H20" stroke="var(--rn-muted)" stroke-width="2" stroke-dasharray="5 4"/></svg>${rnTe("setpoint")}</span>` : ""}</div>`;
};
export const rnHeatingTab = (c, b) => {
  const { hass, p, now } = c;
  const s = p.settings;
  const next = rnNext(p);
  const soon = s.auto_heat && next && !p.current && rnHeatFrom(p, next) > now ? rnT("heats_from", { day: rnWhen(hass, rnHeatFrom(p, next), now) }) : "";
  const rooms = p.roles.climates.map((id) => {
    const st = hass.states[id];
    const t = rnCelsius(hass, id);
    const heats = st?.attributes?.hvac_action === "heating";
    const set = st?.attributes?.temperature;
    const unit = rnFahrenheit(hass) ? "°F" : "°C";
    return `<button class="tile roomt" data-action="more" data-entity="${rnEsc(id)}"><span class="row">${rnDot(heats ? "radiator" : "heating", heats ? "warn" : "info", 40)}<b class="big t-${heats ? "warn" : "info"}">${rnEsc(rnDegrees(hass, t))}</b></span><span class="n">${rnEsc(st?.attributes?.friendly_name || id)}</span><span class="s">${rnEsc(!st || st.state === "unavailable" ? rnT("silent") : st.state === "off" ? rnT("heating_off") : typeof set === "number" ? rnT("set_to", { t: `${rnFmt(hass, set)} ${unit}` }) : "")}</span></button>`;
  });
  const mode = (key, icon, tone, vars = {}) => {
    const step = c.admin ? rnStepper(rnDegrees(hass, s[key]), { action: "set", key, unit: rnFahrenheit(hass) ? 5 / 9 : 0.5, p: p.id }, rnT("less"), rnT("more")) : `<b>${rnEsc(rnDegrees(hass, s[key]))}</b>`;
    return `<div class="row">${rnDot(icon, tone, 40)}<div class="g"><div class="n">${rnTe(`m_${key}`)}</div><div class="s">${rnTe(`m_${key}_text`, vars)}</div></div>${step}</div>`;
  };
  const rule = (key, icon, tone, vars = {}) => `<div class="row">${rnDot(icon, tone, 40)}<div class="g"><div class="n">${rnTe(key)}</div><div class="s">${rnTe(`${key}_text`, vars)}</div></div>${c.admin ? rnSwitch(s[key], rnT(key), { action: "flip", key, p: p.id }) : ""}</div>`;
  const rules = [
    p.roles.climates.length ? rule("auto_heat", "thermostat", "warn") : "",
    p.roles.lights.length ? rule("auto_lights", "lightOff", "info") : "",
    p.roles.water ? rule("auto_water", "waterOff", "info", { n: s.water_after }) : "",
    p.roles.openings.length ? rule("warn_windows", "window", "bad", { n: s.windows_after }) : "",
  ];
  return `<div class="split"><div class="col">${b("curve", rnCard(rnT("tab_today"), rnEsc(soon), p.roles.climates.length ? rnHeatCurve(c) : rnEmpty("no_climate")))}${rules.some(Boolean) ? b("rules", rnCard(rnT("after_departure"), "", rnRows(rules))) : ""}</div><div class="col">${rooms.length ? b("rooms", `<div class="tiles two">${rooms.join("")}</div>`) : ""}${p.roles.climates.length ? b("modes", rnCard(rnT("settings_temp"), "", rnRows([mode("occupied", "group", "good"), mode("empty", "house", "info"), mode("frost", "snowflake", "cold", { n: s.frost_days })]))) : ""}</div></div>`;
};

// ── The settings ──
const rnBox = (icon, tone, title, sub, body) => `<div class="card"><div class="row">${rnDot(icon, tone, 40)}<div class="g"><div class="n">${rnEsc(title)}</div>${sub ? `<div class="s">${rnEsc(sub)}</div>` : ""}</div></div>${body}</div>`;
const rnRange = (values, text) => values.map((v) => [v, text(v)]);
/** The value of the settings among those offered: one set elsewhere is offered too. */
const rnWith = (values, v) => [...new Set([...values, v])].sort((a, b) => a - b);
const rnTime2 = (minutes) => (minutes < 60 ? `${minutes} min` : `${rnFmtHours(minutes)} h`);
const rnFmtHours = (minutes) => Math.round((minutes / 60) * 10) / 10;
export const rnSettingsTab = (c, b) => {
  const { hass, p, list, settings: g, targets } = c;
  if (!c.admin) return b("none", rnCard("", "", rnEmpty("settings_admin")));
  const s = p.settings;
  const name = (id) => hass.states[id]?.attributes?.friendly_name || id;
  const says = (t) => (t.startsWith("notify.") ? name(t) : t.replace(/^mobile_app_/, "").replace(/_/g, " "));
  const days = (n) => rnT("days_n", { n });
  const calendars = p.roles.calendars.map((id) => `<div class="row"><div class="g"><div class="n">${rnEsc(name(id))}</div><div class="s raw">${rnEsc(id)}</div></div></div>`);
  const place = rnBox("city", "info", rnT("set_property"), rnT("properties_n", { n: list.length }), `<div class="form">${rnField(rnT("name"), "name", p.name, "text", 'maxlength="60"')}${rnSelect(rnT("look"), "look", s.look, [["house", rnT("look_house")], ["barn", rnT("look_barn")], ["flat", rnT("look_flat")]])}${rnField(rnT("arrival"), "arrival", s.arrival, "time")}${rnField(rnT("departure"), "departure", s.departure, "time")}</div>`);
  const books = rnBox("bookings", "cold", rnT("set_calendars"), rnT("read_only"), `${calendars.length ? rnRows(calendars) : rnEmpty("no_calendar")}<div class="acts">${rnBtn(rnT("set_entities"), "pencil", { action: "options" })}</div>`);
  const codes = rnBox("codes", "good", rnT("set_codes"), p.roles.lock ? name(p.roles.lock) : rnT("no_lock"), `<div class="form">${rnTick(rnT("auto_codes"), "auto_codes", s.auto_codes, p.driver ? "" : rnT("hand_text"))}${rnSelect(rnT("code_before"), "code_before", s.code_before, rnRange(rnWith([0, 15, 30, 60, 120, 240], s.code_before), rnTime2))}${rnSelect(rnT("code_days"), "code_days", s.code_days, rnRange(rnWith([1, 2, 3, 7, 14, 30], s.code_days), days))}${rnSelect(rnT("code_length"), "code_length", s.code_length, rnRange([4, 5, 6, 7, 8], String))}${rnSelect(rnT("code_from"), "code_from", s.code_from, [["random", rnT("from_random")], ["phone", rnT("from_phone")]])}${rnField(rnT("first_slot"), "first_slot", s.first_slot, "number", 'min="1" max="250"')}${rnField(rnT("slots"), "slots", s.slots, "number", 'min="1" max="50"')}<p class="muted">${rnTe("slots_text")}</p>${rnArea(rnT("message"), "message", s.message, 3, rnT("message_help"))}</div>`);
  const clean = rnBox("cleaning", "warn", rnT("set_cleaning"), "", `<div class="form">${rnField(rnT("person"), "cleaner", s.cleaner, "text", 'maxlength="60"')}${rnSelect(rnT("tell_by"), "cleaner_notify", s.cleaner_notify, [["", rnT("nobody_told")], ...[...new Set([...targets, s.cleaner_notify])].filter(Boolean).map((t) => [t, says(t)])])}${rnArea(rnT("tasks_list"), "tasks", s.tasks.join("\n"), 6)}${rnArea(rnT("supplies_list"), "supplies", s.supplies.map((x) => `${x.name}; ${x.low}; ${x.full}`).join("\n"), 3, rnT("supplies_help"))}</div>`);
  const heat = rnBox("thermostat", "bad", rnT("set_heating"), "", `<div class="form">${rnSelect(rnT("heat_before"), "heat_before", s.heat_before, rnRange(rnWith([1, 2, 3, 4, 6, 8, 12, 24], s.heat_before), (h) => `${h} h`))}${rnSelect(rnT("frost_after"), "frost_days", s.frost_days, rnRange(rnWith([2, 3, 5, 7, 10, 14, 30], s.frost_days), days))}${p.roles.water ? rnSelect(rnT("water_after"), "water_after", s.water_after, rnRange(rnWith([0, 6, 12, 24, 48, 72], s.water_after), (h) => `${h} h`)) : ""}${rnSelect(rnT("windows_after"), "windows_after", s.windows_after, rnRange(rnWith([10, 15, 30, 60, 120], s.windows_after), rnTime2))}</div>`);
  const pick = (label, key, options) => `<div class="row wrap"><div class="g"><div class="n">${rnTe(label)}</div></div><div class="acts">${options.map(([v, text]) => rnBtn(rnT(text), "", { action: "global", key, value: v }, { on: g[key] === v })).join("")}</div></div>`;
  const flip = (key, help) => `<div class="row"><div class="g"><div class="n">${rnTe(key)}</div>${help ? `<div class="s">${rnTe(help)}</div>` : ""}</div>${rnSwitch(g[key], rnT(key), { action: "gflip", key })}</div>`;
  const look = rnBox("image", "info", rnT("set_look"), "", rnRows([pick("theme", "illustration_theme", [["auto", "theme_auto"], ["day", "theme_day"], ["night", "theme_night"]]), pick("phone_header", "phone_header", [["normal", "header_normal"], ["tall", "header_tall"]])]));
  const known = [...new Set([...targets, ...g.notify])];
  const panel = rnBox("bellOut", "info", rnT("set_panel"), "", rnRows([`<div class="row wrap"><div class="g"><div class="n">${rnTe("notify")}</div></div><div class="acts">${known.length ? known.map((t) => rnBtn(says(t), g.notify.includes(t) ? "check" : "", { action: "notify", value: t }, { on: g.notify.includes(t) })).join("") : `<span class="muted">${rnTe("no_phone")}</span>`}</div></div>`, flip("badge"), flip("admin_only", "admin_only_text")]));
  // One block: a form is drawn again as a whole, never under the fingers
  return `${b("form", `<div data-form="settings" class="split even"><div class="col">${place}${books}${heat}</div><div class="col">${codes}${clean}</div></div><div class="acts end bar">${rnBtn(rnT("cancel"), "", { action: "reset" })}${rnBtn(rnT("save"), "check", { action: "save_settings" }, { on: true })}</div>`)}<div class="split even">${b("look", look)}${b("panel", panel)}</div>`;
};
