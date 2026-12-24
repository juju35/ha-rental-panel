// ── Today, the bookings, the codes ──
import { rnDay, rnDegrees, rnEsc, rnMidnight, rnNum, rnT, rnTe, rnTime, rnValid, rnWhen } from "./core.js";
import {
  RN_TASK_ICONS,
  rnBooked,
  rnCleaning,
  rnCodeFrom,
  rnCodeText,
  rnColour,
  rnComing,
  rnCurrent,
  rnDayOf,
  rnFacts,
  rnFind,
  rnHeatFrom,
  rnMessage,
  rnMoves,
  rnName,
  rnNext,
  rnOccupancy,
  rnOnes,
  rnSays,
  rnShort,
  rnSpan,
  rnState,
  rnTask,
  rnTicked,
  rnTs,
  rnWarm,
} from "./model.js";
import { rnBar, rnBtn, rnCard, rnDot, rnEmpty, rnField, rnFig, rnFigs, rnIcon, rnPill, rnRow, rnRows, rnSelect } from "./widgets.js";

const rnTaskRows = (c, list) =>
  rnRows(
    list.map(({ t, p }) => {
      const tone = { alert: "bad", warn: "warn", info: "info" }[t.level];
      const forget = c.admin && t.kind === "code_stuck" ? rnBtn(rnT("forget"), "", { action: "act", act: "forget_code", value: t.code, p: p.id, ask: 1 }) : "";
      return rnRow(RN_TASK_ICONS[t.kind], tone, rnTask(c.hass, t, c.now), c.p ? "" : rnEsc(p.name), forget);
    }),
  );

/** Today, for one property. */
export const rnToday = (c, b) => {
  const { hass, p, now } = c;
  if (!p) return rnStreet(c, b);
  const rows = rnDayOf(hass, p, now, c.admin);
  const line = rows.map(
    (r) => `<div class="hr"><time>${rnEsc(rnTime(hass, r.at))}</time>${rnDot(r.icon, r.tone, 40)}<div class="hb${r.hot ? " hot" : ""}"><div class="g"><div class="n">${rnEsc(r.name)}</div>${r.sub ? `<div class="s">${rnEsc(r.sub)}</div>` : ""}</div>${rnPill(r.state, r.tone)}</div></div>`,
  );
  const moves = rnMoves([p], now, 3, rnMidnight(now) + 864e5);
  const tasks = p.tasks.filter((t) => t.kind !== "cleaning");
  return `<div class="split"><div class="col">${tasks.length ? b("tasks", rnCard(rnT("to_do"), "", rnTaskRows(c, tasks.map((t) => ({ t, p }))))) : ""}${b("day", rnCard(rnDay(hass, now, { weekday: "long", day: "numeric", month: "long" }), "", line.length ? `<div class="hours">${line.join("")}</div>` : rnEmpty("day_empty")))}${moves.length ? b("after", rnCard(rnT("after"), "", rnMoveRows(c, moves))) : ""}</div>
    <div class="col">${b("code", rnCodeCard(c))}${b("clean", rnCleanCard(c))}${b("house", rnHouseTiles(c))}</div></div>`;
};
const rnMoveRows = (c, moves) =>
  rnRows(moves.map((m) => rnRow(m.comes ? "car" : "luggage", m.comes ? "info" : "idle", rnT(m.comes ? "arrival_of" : "departure_of", { name: rnName(m.stay) }), rnEsc(c.p ? (m.comes ? rnFacts(m.stay) : m.p.settings.cleaner ? `${rnT("cleaning")} · ${m.p.settings.cleaner}` : "") : m.p.name), `<span class="when">${rnEsc(rnShort(c.hass, m.at, c.now))}</span>`)));

const rnEye = (c) => rnBtn(rnT(c.shown ? "hide_code" : "show_code"), c.shown ? "eyeOff" : "eye", { action: "eye" }, { wide: false });
const rnCodeCard = (c) => {
  const stay = rnCurrent(c.p) || rnNext(c.p);
  if (!c.admin || !stay) return "";
  const code = c.p.codes[stay.id]?.code;
  const text = code ? rnSpan(c.hass, rnCodeFrom(c.p, stay), rnTs(stay.end), c.now) : rnT("no_code_yet", { day: rnWhen(c.hass, rnTs(stay.start) - c.p.settings.code_days * 864e5, c.now) });
  return `<div class="card"><div class="row">${rnDot("codes", "info", 40)}<div class="g"><div class="n">${rnTe("code_of", { name: rnName(stay) })}</div><div class="s">${rnEsc(c.hass.states[c.p.roles.lock]?.attributes?.friendly_name || rnT("lock"))}</div></div>${code ? rnEye(c) : ""}</div><div class="code">${rnCodeText(code, c.shown)}</div><p class="muted">${rnEsc(text)}</p></div>`;
};
const rnCleanCard = (c) => {
  const { p, hass } = c;
  const open = rnCleaning(p);
  if (!open) return "";
  const total = p.settings.tasks.length;
  const n = rnTicked(p);
  return `<div class="card"><div class="row">${rnDot("cleaning", "warn", 40)}<div class="g"><div class="n">${rnTe("cleaning")}</div><div class="s">${rnEsc([p.settings.cleaner, rnT("before_time", { time: rnTime(hass, open.by) })].filter(Boolean).join(" · "))}</div></div>${total ? `<b>${n} / ${total}</b>` : ""}</div>${total ? `${rnBar((n / total) * 100, "warn")}<div class="ticks">${rnTickButtons(c, false)}</div>` : ""}<div class="acts">${rnBtn(rnT("finish"), "check", { action: "clean", finish: 1, p: p.id, ask: n < total ? 1 : "" })}</div></div>`;
};
/** The tasks of the cleaning, to tick. */
export const rnTickButtons = (c, long) =>
  c.p.settings.tasks
    .map((t) => {
      const at = c.p.cleaning?.tasks[t];
      return `<button class="ck${at ? " on" : ""}" role="checkbox" aria-checked="${!!at}" data-action="clean" data-task="${rnEsc(t)}" data-done="${at ? "" : 1}" data-p="${c.p.id}"${c.p.cleaning?.done ? " disabled" : ""}>${rnIcon(at ? "checkOn" : "checkOff", 22)}<span class="g">${rnEsc(t)}</span>${long && at ? `<time>${rnEsc(rnTime(c.hass, at))}</time>` : ""}</button>`;
    })
    .join("");

const rnTile = (icon, tone, name, sub, entity) => `<${entity ? `button data-action="more" data-entity="${rnEsc(entity)}"` : "div"} class="tile">${rnDot(icon, tone, 40)}<span class="g"><span class="n">${rnEsc(name)}</span><span class="s">${rnEsc(sub)}</span></span></${entity ? "button" : "div"}>`;
const rnHouseTiles = (c) => {
  const { hass, p } = c;
  const { roles } = p;
  const tiles = [];
  const warm = rnWarm(hass, p);
  if (warm !== null) {
    const next = rnNext(p);
    const up = p.settings.auto_heat && p.mode !== "occupied" && next && rnHeatFrom(p, next) - c.now < 864e5;
    tiles.push(rnTile("heating", p.mode === "occupied" ? "warn" : "info", rnDegrees(hass, warm), up ? rnT("heats_from", { day: rnWhen(hass, rnHeatFrom(p, next), c.now) }) : p.heat ? rnT(`h_${p.heat[0]}`) : rnT("tab_heating"), roles.climates[0]));
  }
  const open = rnOnes(hass, roles.openings);
  if (roles.openings.length) tiles.push(rnTile(open.length ? "doorOpen" : "door", open.length ? "warn" : "good", open.length ? rnT("open_n", { n: open.length }) : rnT("all_closed"), open.map((s) => s.attributes.friendly_name).join(", ") || rnT("doors_windows"), open[0]?.entity_id));
  const wet = rnOnes(hass, roles.leaks);
  const valve = hass.states[roles.water];
  if (roles.leaks.length || valve) tiles.push(rnTile(wet.length ? "leak" : "dry", wet.length ? "bad" : "good", wet.length ? rnT("leak") : roles.leaks.length ? rnT("no_leak") : rnT(["open", "on"].includes(valve.state) ? "water_open" : "water_shut"), rnValid(valve) ? rnT(["open", "on"].includes(valve.state) ? "water_open" : "water_shut") : rnT("leak_sensors"), wet[0]?.entity_id || roles.water));
  const lit = rnOnes(hass, roles.lights);
  if (roles.lights.length) tiles.push(rnTile(lit.length ? "light" : "lightOff", lit.length ? "warn" : "good", lit.length ? rnT("lights_on_n", { n: lit.length }) : rnT("lights_off"), rnT("lights"), lit[0]?.entity_id));
  return tiles.length ? `<div class="tiles two">${tiles.join("")}</div>` : "";
};

/** Today, for all the properties together. */
const rnStreet = (c, b) => {
  const { hass, list, now } = c;
  const from = rnMidnight(now);
  const days = Array.from({ length: 14 }, (_, i) => from + i * 864e5);
  const looks = { house: "house", barn: "barn", flat: "flat" };
  const cards = list.map((p) => {
    const s = rnState(p);
    const bars = p.stays
      .filter((x) => rnTs(x.end) > from && rnTs(x.start) < from + 14 * 864e5)
      .map((x) => {
        const [l, r] = [rnTs(x.start), rnTs(x.end)].map((t) => Math.max(0, Math.min(100, ((t - from) / (14 * 864e5)) * 100)));
        return `<i style="left:${l.toFixed(1)}%;width:${(r - l).toFixed(1)}%;background:${rnColour(x)}" title="${rnEsc(rnName(x))}"></i>`;
      });
    const open = rnCleaning(p);
    const next = rnNext(p);
    const here = rnCurrent(p);
    const facts = [];
    const fact = (icon, tone, text) => facts.push(`<span class="fact t-${tone}">${rnIcon(icon, 18)}<span>${rnEsc(text)}</span></span>`);
    const total = p.settings.tasks.length;
    if (open) fact("cleaning", "warn", total ? rnT("tasks_of", { n: rnTicked(p), total }) : rnT("st_cleaning"));
    else if (here) fact("group", "good", here.guests ? rnT("guests_n", { n: here.guests }) : rnFacts(here));
    else if (p.clean_since) fact("cleaning", "good", rnT("clean_since", { day: rnDay(hass, rnTs(p.clean_since)) }));
    if (c.admin && (here || next)) {
      const on = p.codes[(here || next).id]?.state;
      fact("codes", on === "failed" ? "bad" : on === "active" ? "good" : "info", on === "failed" ? rnT("c_failed") : here ? rnT(on === "active" ? "c_active" : "c_hand") : rnWhen(hass, rnCodeFrom(p, next), now));
    }
    const warm = rnWarm(hass, p);
    if (warm !== null) fact("heating", p.mode === "occupied" ? "good" : "info", `${rnDegrees(hass, warm)}${p.heat ? `, ${rnT(`h_${p.heat[0]}`)}` : ""}`);
    const wrong = p.tasks.find((t) => t.level === "alert" && t.kind !== "cleaning") || p.tasks.find((t) => t.kind === "opening");
    if (wrong) fact(RN_TASK_ICONS[wrong.kind], wrong.level === "alert" ? "bad" : "warn", rnTask(hass, wrong, now));
    else if (p.roles.openings.length) fact("door", "good", rnT("all_closed"));
    const hot = s.tone === "bad" || s.tone === "warn";
    return `<button class="card home${hot ? ` hot t-${s.tone}` : ""}" data-action="property" data-p="${p.id}"><span class="row">${rnDot(looks[p.settings.look], s.tone, 40)}<span class="g"><span class="n">${rnEsc(p.name)}</span><span class="s">${rnEsc(rnSays(hass, p, now))}</span></span>${rnPill(s.text, s.tone)}</span>
      <span class="strip14"><span class="d14">${days.map((d, i) => `<em${i ? "" : ' class="now"'}>${rnEsc(rnDay(hass, d, { day: "numeric" }).replace(/\D/g, ""))}</em>`).join("")}</span><span class="b14">${bars.join("")}</span></span><span class="facts">${facts.join("")}</span></button>`;
  });
  const order = { alert: 0, warn: 1, info: 2 };
  const tasks = list.flatMap((p) => p.tasks.map((t) => ({ t, p }))).sort((x, y) => order[x.t.level] - order[y.t.level]);
  return `<div class="grid g3">${cards.map((html, i) => b(`home${i}`, html)).join("")}</div><div class="split even">${b("tasks", rnCard(rnT("to_do"), "", tasks.length ? rnTaskRows(c, tasks) : rnEmpty("nothing_to_do")))}${b("moves", rnCard(rnT("comings"), "", rnMoves(list, now, 6).length ? rnMoveRows(c, rnMoves(list, now, 6)) : rnEmpty("no_stay")))}</div>`;
};

// ── The bookings ──
const RN_WEEKS = 5;
export const rnFirstDay = (now, page) => {
  const d = new Date(rnMidnight(now));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + page * 28);
  return d.getTime();
};
const rnAddDays = (t, n) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};
const rnCalendar = (c) => {
  const { hass, p, now } = c;
  const from = rnFirstDay(now, c.page);
  const weeks = [];
  const wd = Array.from({ length: 7 }, (_, i) => `<span class="wd">${rnEsc(rnDay(hass, rnAddDays(from, i), { weekday: "short" }))}</span>`).join("");
  for (let w = 0; w < RN_WEEKS; w++) {
    const [a, z] = [rnAddDays(from, w * 7), rnAddDays(from, w * 7 + 7)];
    const cells = Array.from({ length: 7 }, (_, i) => {
      const d = rnAddDays(a, i);
      const day = new Date(d).getDate();
      return `<span class="dc${d === rnMidnight(now) ? " today" : ""}"><em>${day === 1 ? rnEsc(rnDay(hass, d, { day: "numeric", month: "short" })) : day}</em></span>`;
    }).join("");
    const bars = p.stays
      .filter((s) => rnTs(s.end) > a && rnTs(s.start) < z)
      .map((s, i, all) => {
        const [start, end] = [rnTs(s.start), rnTs(s.end)];
        const at = (t) => ((t - a) / (z - a)) * 100;
        const [l, r] = [Math.max(0, at(start)), Math.min(100, at(end))];
        const twice = i > 0 && rnTs(all[i - 1].end) > start;
        const cls = `${start < a ? " cl" : ""}${end > z ? " cr" : ""}${end <= now ? " over" : ""}${twice ? " low" : ""}`;
        return `<button class="bk${cls}" style="left:${l.toFixed(2)}%;width:${(r - l).toFixed(2)}%;--k:${rnColour(s)}" data-action="pick" data-id="${s.id}" title="${rnEsc(`${rnName(s)} · ${rnSpan(hass, start, end, now)}`)}"><b>${rnEsc(rnName(s))}</b>${s.guests && r - l > 30 ? `<span>${rnTe("guests_n", { n: s.guests })}</span>` : ""}</button>`;
      })
      .join("");
    weeks.push(`<div class="wk">${cells}${bars}</div>`);
  }
  const [m1, m2] = [from, rnAddDays(from, RN_WEEKS * 7 - 1)].map((t) => rnDay(hass, t, { month: "long", year: "numeric" }));
  return `<div class="card"><div class="mh"><h2>${rnEsc(m1 === m2 ? m1 : `${m1} – ${m2}`)}</h2><span class="acts">${rnBtn(rnT("previous"), "left", { action: "page", by: -1 }, { wide: false })}${rnBtn(rnT("next"), "right", { action: "page", by: 1 }, { wide: false })}</span></div><div class="cal"><div class="wds">${wd}</div>${weeks.join("")}</div></div>`;
};
const rnInput = (t) => {
  const d = new Date(t);
  const two = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};
const rnHourOf = (t, hour) => new Date(t).setHours(...hour.split(":").map(Number), 0, 0);
/** The form of a stay: a new one, or one to change. */
const rnStayForm = (c) => {
  const { stay, kind } = c.form;
  const s = c.p.settings;
  const start = stay ? rnTs(stay.start) : rnHourOf(rnAddDays(c.now, 1), s.arrival);
  const end = stay ? rnTs(stay.end) : rnHourOf(rnAddDays(c.now, 3), s.departure);
  const k = stay?.kind || kind;
  const listed = stay && stay.from !== "panel";
  return rnCard(
    rnT(stay ? "change" : k === "blocked" ? "block" : "add_stay"),
    "",
    `<div class="form" data-form="stay" data-id="${stay?.id || ""}">${rnSelect(rnT("kind"), "kind", k, [["stay", rnT("stay")], ["blocked", rnT("blocked")]])}${rnField(rnT("name"), "name", stay?.name || "", "text", 'maxlength="60"')}${rnField(rnT("guests"), "guests", stay?.guests || "", "number", 'min="1" max="99"')}${rnField(rnT("from"), "start", rnInput(start), "datetime-local")}${rnField(rnT("to"), "end", rnInput(end), "datetime-local")}
      <p class="muted">${rnTe("only_here")}</p>${c.error ? `<p class="t-bad" role="alert">${rnTe(c.error)}</p>` : ""}<div class="acts">${rnBtn(rnT("save"), "check", { action: "save_stay" }, { on: true })}${rnBtn(rnT("cancel"), "", { action: "form" })}${stay ? rnBtn(rnT(listed ? "as_calendar" : "delete"), listed ? "sync" : "trash", { action: "act", act: "remove_stay", value: stay.id, p: c.p.id, ask: 1 }) : ""}</div></div>`,
  );
};
export const rnBookings = (c, b) => {
  const { hass, p, now } = c;
  const from = rnFirstDay(now, c.page);
  const use = rnOccupancy(p, from, RN_WEEKS * 7);
  const picked = rnFind(p, c.picked) || rnCurrent(p) || rnNext(p);
  const to = rnAddDays(from, RN_WEEKS * 7);
  const plan = rnBooked(p).filter((s) => rnTs(s.end) > Math.max(from, now) && rnTs(s.end) < to).length;
  let side = "";
  if (picked) {
    const [start, end] = [rnTs(picked.start), rnTs(picked.end)];
    const state = picked.id === p.current ? ["now_there", "good"] : end <= now ? ["past", "idle"] : picked.id === p.next ? ["next_one", "info"] : ["planned", "info"];
    const facts = [
      [rnT("arrival"), rnWhen(hass, start, now)],
      [rnT("departure"), rnWhen(hass, end, now)],
      ...(picked.kind === "stay" ? [...(c.admin && end > now ? [[rnT("code"), p.codes[picked.id] ? rnCodeText(p.codes[picked.id].code, c.shown) : "–"]] : []), [rnT("cleaning"), [p.settings.cleaner, rnDay(hass, end)].filter(Boolean).join(", ")]] : []),
    ];
    side = `<div class="card hot" style="--h:${rnColour(picked)}"><div class="row">${rnDot(picked.kind === "blocked" ? "block" : "group", picked.kind === "blocked" ? "idle" : "good", 40)}<div class="g"><div class="n">${rnEsc(rnName(picked))}</div><div class="s">${rnEsc(rnFacts(picked))}</div></div>${rnPill(rnT(state[0]), state[1])}</div><div class="pairs">${facts.map(([k, v]) => `<div><span>${rnEsc(k)}</span><b>${rnEsc(v)}</b></div>`).join("")}</div>${c.admin ? `<div class="acts">${rnBtn(rnT("change"), "pencil", { action: "form", id: picked.id })}${picked.id === p.current ? rnBtn(rnT("left_early"), "luggage", { action: "act", act: "left", p: p.id, ask: 1 }) : ""}</div>` : ""}</div>`;
  }
  const coming = rnComing(p, now).filter((s) => s.id !== picked?.id).slice(0, 6);
  const read = p.roles.calendars.length ? rnRow("sync", "info", rnT("calendars_n", { n: p.roles.calendars.length }), p.read_at ? rnTe("read_at", { time: rnTime(hass, p.read_at) }) : "") : rnRow("calAlert", "warn", rnT("no_calendar"), "");
  return `<div class="split"><div class="col">${b("cal", rnCalendar(c))}${b("use", rnFigs([rnFig(rnT("nights_booked"), `${use.nights} / ${use.days}`), rnFig(rnT("occupancy"), `${use.pct} %`), rnFig(rnT("cleanings"), plan)]))}</div>
    <div class="col">${c.form?.form === "stay" ? b("form", rnStayForm(c)) : b("picked", side)}${coming.length ? b("coming", rnCard("", "", rnRows(coming.map((s) => `<button class="row pickr" data-action="pick" data-id="${s.id}"><span class="ico" style="width:36px;height:36px;color:${rnColour(s)}">${rnIcon("car", 20)}</span><span class="g"><span class="n">${rnEsc(rnName(s))}</span><span class="s">${rnEsc(rnFacts(s))}</span></span><span class="when">${rnEsc(rnDay(hass, rnTs(s.start), { weekday: "short", day: "numeric", month: "short" }))}</span></button>`)))) : ""}${b("read", `<div class="card">${read}${c.admin ? `<div class="acts">${rnBtn(rnT("block"), "block", { action: "form", kind: "blocked" })}${rnBtn(rnT("add_stay"), "plus", { action: "form", kind: "stay" })}</div>` : ""}</div>`)}</div></div>`;
};

// ── The codes ──
const RN_CODE_TONES = { planned: "info", active: "good", failed: "bad", stuck: "bad", later: "idle", over: "idle", hand: "warn" };
const rnCodeRow = (icon, tone, name, sub, code, state, more = "") => `<div class="row cr">${rnDot(icon, tone, 40)}<div class="g"><div class="n">${rnEsc(name)}</div><div class="s">${rnEsc(sub)}</div></div><span class="cc">${code}</span>${rnPill(rnT(`c_${state}`), RN_CODE_TONES[state])}${more}</div>`;
export const rnCodes = (c, b) => {
  const { hass, p, now } = c;
  if (!c.admin) return b("none", rnCard("", "", rnEmpty("codes_admin")));
  const lock = hass.states[p.roles.lock];
  const hand = !p.driver || !p.settings.auto_codes;
  const state = (code) => (["failed", "stuck"].includes(code.state) ? code.state : code.state === "active" ? "active" : hand ? "hand" : "planned");
  const stays = rnBooked(p).filter((s) => rnTs(s.end) > now - 2 * 864e5).slice(0, 8);
  const rows = stays.map((s) => {
    const code = p.codes[s.id];
    const name = rnName(s);
    if (rnTs(s.end) <= now && code?.state !== "stuck") return rnCodeRow("group", "idle", name, rnWhen(hass, rnTs(s.end), now), "–", "over");
    if (!code) return rnCodeRow("group", "idle", name, rnT("no_code_yet", { day: rnDay(hass, rnTs(s.start) - p.settings.code_days * 864e5, { weekday: "long", day: "numeric", month: "long" }) }), "–", "later");
    return rnCodeRow("group", s.id === p.current ? "good" : "info", name, rnSpan(hass, rnCodeFrom(p, s), rnTs(s.end), now), rnCodeText(code.code, c.shown), state(code), rnBtn(rnT("new_code"), "refresh", { action: "act", act: "new_code", value: s.id, p: p.id, ask: 1 }, { wide: false }));
  });
  const people = p.people.map((x) => rnCodeRow(x.when === "always" ? "home" : "cleaning", "good", x.name, rnT(x.when === "always" ? "always" : "when_cleaning"), rnCodeText(x.code, c.shown), state(p.codes[x.id] || {}), rnBtn(rnT("change"), "pencil", { action: "form", person: x.id }, { wide: false })));
  const used = Object.values(p.codes).filter((x) => x.state === "active" || x.state === "stuck").length;
  const battery = rnNum(hass.states[p.roles.battery]);
  const shut = lock?.state === "locked";
  const text = !p.roles.lock ? "no_lock_text" : !p.driver ? "hand_text" : p.settings.auto_codes ? "" : "codes_off";
  const door = `<div class="card"><button class="row plain"${lock ? ` data-action="more" data-entity="${rnEsc(p.roles.lock)}"` : " disabled"}>${rnDot(lock ? (shut ? "lock" : "unlock") : "lockOff", lock ? (rnValid(lock) ? (shut ? "good" : "warn") : "bad") : "idle", 52)}<span class="g"><span class="n big2">${rnEsc(lock?.attributes?.friendly_name || rnT("no_lock"))}</span><span class="s">${lock ? rnEsc(rnValid(lock) ? `${rnT(shut ? "locked" : "unlocked")}${lock.last_changed ? ` ${rnT("since", { day: rnWhen(hass, Date.parse(lock.last_changed), now) })}` : ""}` : rnT("silent")) : ""}</span></span></button>${text ? `<p class="muted">${rnTe(text)}</p>` : ""}${lock ? `<div class="pairs">${battery === null ? "" : `<div><span>${rnTe("battery")}</span><b class="${battery <= 20 ? "t-bad" : ""}">${Math.round(battery)} %</b></div>`}${p.driver ? `<div><span>${rnTe("codes_used")}</span><b>${rnTe("count_of", { n: used, total: p.settings.slots })}</b></div>` : ""}</div>` : ""}</div>`;
  const stay = rnBooked(p).find((s) => rnTs(s.end) > now && p.codes[s.id]);
  const sent = stay && p.sent.includes(stay.id);
  const message = stay
    ? `<div class="card"><div class="h"><b>${rnTe("message_for", { name: rnName(stay) })}</b>${rnPill(rnT(sent ? "sent" : "not_sent"), sent ? "good" : "warn")}</div><p class="msg">${rnEsc(rnMessage(hass, p, stay, c.shown ? p.codes[stay.id].code : "•".repeat(p.codes[stay.id].code.length)))}</p><div class="acts end">${rnBtn(rnT(sent ? "mark_unsent" : "mark_sent"), "", { action: "act", act: "sent", value: { id: stay.id, sent: !sent }, p: p.id })}${rnBtn(rnT(c.copied ? "copied" : "copy"), c.copied ? "check" : "copy", { action: "copy", id: stay.id })}</div></div>`
    : "";
  const passes = [...p.passes].reverse().slice(0, 8);
  const seen = passes.map((x) => rnRow(x.in ? "login" : "logout", x.in ? "good" : "idle", x.name || rnT("no_name"), rnEsc([rnT(x.in ? "came_in" : "went_out"), x.code && rnT("with_code")].filter(Boolean).join(" · ")), `<span class="when">${rnEsc(rnWhen(hass, rnTs(x.at), now))}</span>`));
  const person = c.form?.form === "person" ? b("form", rnPersonForm(c)) : "";
  return `<div class="split"><div class="col">${b("guests", rnCard(rnT("travellers"), rnEye(c), rows.length ? rnRows(rows) : rnEmpty("no_stay")))}${person || b("people", `${rnCard(rnT("people"), "", `${people.length ? rnRows(people) : rnEmpty("people_text")}<div class="acts">${rnBtn(rnT("add_person"), "plus", { action: "form", person: "new" })}</div>`)}`)}</div><div class="col">${b("door", door)}${b("message", message)}${b("passes", rnCard(rnT("last_passes"), "", seen.length ? rnRows(seen) : rnEmpty("no_pass")))}</div></div>`;
};
const rnPersonForm = (c) => {
  const x = c.p.people.find((q) => q.id === c.form.person);
  return rnCard(
    rnT(x ? "change" : "add_person"),
    "",
    `<div class="form" data-form="person" data-id="${x?.id || ""}">${rnField(rnT("name"), "name", x?.name || "", "text", 'maxlength="60"')}${rnField(rnT("code"), "code", x?.code || "", "text", 'inputmode="numeric" maxlength="8" autocomplete="off"')}${rnSelect(rnT("when"), "when", x?.when || "always", [["always", rnT("always")], ["cleaning", rnT("when_cleaning")]])}<p class="muted">${rnTe("code_empty")}</p>${c.error ? `<p class="t-bad" role="alert">${rnTe(c.error)}</p>` : ""}<div class="acts">${rnBtn(rnT("save"), "check", { action: "save_person" }, { on: true })}${rnBtn(rnT("cancel"), "", { action: "form" })}${x ? rnBtn(rnT("delete"), "trash", { action: "act", act: "remove_person", value: x.id, p: c.p.id, ask: 1 }) : ""}</div></div>`,
  );
};
