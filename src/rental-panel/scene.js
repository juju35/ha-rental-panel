// ── The illustrated headers: a place per tab ──
// Each one is drawn by day in a 1140 × 90 box, its objects on the right and its ground at its foot, and served as a file
// of its own (frontend/scenes/<name>.svg), asked when its tab is opened. Set as pictures behind the title: the wall and
// the ground repeat over any width. What lives is drawn over them. No word in them: a figure, an hour, a month at most.
import { RENTAL_VERSION, rnFmt, rnIntl, rnLang, rnTime } from "./core.js";

export const RN_SCENE_W = 1140;
// On a phone with a normal header, the part of each scene that stands beside the title: its bounds
const RN_FOCUS = { today: [698, 816], booking: [858, 982], codes: [742, 874], cleaning: [774, 876], heating: [770, 842], setup: [843, 953], village: [819, 927] };
export const RN_PLACES = { today: "today", bookings: "booking", codes: "codes", cleaning: "cleaning", heating: "heating", settings: "setup" };

// A colour by night: the walls and the skies (`back`) go deep blue, the objects are only dimmed, their whites a bit more
const rnNightColour = (hex, back) => {
  const rgb = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  const light = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const sky = rgb[2] - rgb[0] > 22 && light > 172;
  const [keep, to, mix] = back || sky ? [0.3, [22, 36, 70], 0.42] : [light > 205 ? 0.62 : 0.7, [26, 36, 62], 0.13];
  return `#${rgb.map((v, i) => Math.round(v * keep * (1 - mix) + to[i] * mix).toString(16).padStart(2, "0")).join("")}`;
};
const rnTone = (svg, night, back = false) => (night ? svg.replace(/#[0-9a-f]{6}\b/gi, (hex) => rnNightColour(hex, back)) : svg);

/** The parts of a drawing: defs, back, front, ground, over, and those that differ by night. */
export const rnParts = (text) => {
  const parts = { defs: text.match(/<defs>([\s\S]*?)<\/defs>\n/)?.[1] || "" };
  for (const [, name, body] of text.matchAll(/<!--(\w+)-->([\s\S]*?)(?=\n<!--\w+-->|\n<\/svg>)/g)) parts[name] = body;
  return parts;
};
/** The gradients a part uses; by night, their colours follow the part. */
const rnDefs = (defs, body, tone) => {
  const used = new Set([...body.matchAll(/url\(#(\w+)\)/g)].map((m) => m[1]));
  const kept = [...defs.matchAll(/<(linearGradient|radialGradient|clipPath) id="(\w+)"[\s\S]*?<\/\1>/g)].filter((m) => used.has(m[2]));
  return kept.length ? `<defs>${tone(kept.map((m) => m[0]).join(""))}</defs>` : "";
};

const RN_ART = new Map();
/** Asks a drawing once; `done` is called when it is there. */
const rnAsk = (name, done) => {
  if (RN_ART.has(name)) return;
  RN_ART.set(name, null);
  fetch(`/rental_panel/scenes/${name}.svg?v=${RENTAL_VERSION}`)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((text) => {
      RN_ART.set(name, rnParts(text));
      done();
    })
    .catch(() => RN_ART.delete(name)); // asked again at the next drawing
};

const RN_PEN = 'stroke-linecap="round" stroke-linejoin="round" font-family="Roboto,Arial,sans-serif" font-weight="700" text-anchor="middle"';
const RN_URLS = new Map(); // layer -> [what it holds, its address]
const rnPicture = (layer, key, height, draw, width = RN_SCENE_W) => {
  const had = RN_URLS.get(layer);
  if (had?.[0] === key) return had[1];
  if (had) URL.revokeObjectURL(had[1]);
  const top = height === 10 ? 80 : 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${width} ${height}" width="${width}" height="${height}" preserveAspectRatio="none"><g ${RN_PEN}>${draw()}</g></svg>`;
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  RN_URLS.set(layer, [key, url]);
  return url;
};

const RN_STATUS = { bad: "#d23b2e", warn: "#e08a00", good: "#2e8b45", info: "#1e6fb8", idle: "#7b8794" };
// What lives in each scene: smoke, a light that blinks, a flame, soap bubbles
const rnPuffs = (x, y) => [0, 1, 2].map((i) => `<circle class="puff p${i}" cx="${x + i * 1.5}" cy="${y}" r="${2.2 + i * 0.5}" fill="#ffffff"/>`).join("");
const RN_LIVE = {
  today: (v) => rnPuffs(777, 5) + (v.night ? "" : '<path class="gull" d="M470 24q2.2-2.2 4 0q1.8-2.200 4 0" fill="none" stroke="#5d7283" stroke-width=".8"/>'),
  village: (v) =>
    rnPuffs(753, 5) +
    [724, 870, 986]
      .map((x, i) => (v.tones?.[i] ? `<g class="tagp"><rect x="${x - 9}" y="${[3, 32, 34][i]}" width="18" height="12" rx="6" fill="#ffffff" stroke="#b9c4d2" stroke-width=".6"/><circle cx="${x}" cy="${[9, 38, 40][i]}" r="3.4" fill="${RN_STATUS[v.tones[i]]}"/></g>` : ""))
      .join(""),
  booking: (v) => `<rect x="${604 + 33 * ((new Date(v.now).getDay() + 6) % 7)}" y="21" width="33" height="49" fill="#5b5fa8" opacity=".16"/><path class="hand" d="M566 30V16" stroke="#d5402f" stroke-width=".8" fill="none"/>`,
  codes: () => '<circle class="blink" cx="811" cy="13" r="1.9" fill="#4cd964"/>',
  cleaning: () => [[742, 40, 5], [752, 30, 3], [634, 44, 3.4]].map(([x, y, r], i) => `<path class="spark s${i}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="#7fe0cb"/>`).join("") + [[963, 52, 2], [971, 49, 2.6], [978, 53, 1.8]].map(([x, y, r], i) => `<circle class="bubble u${i}" cx="${x}" cy="${y}" r="${r}" fill="#ffffff" fill-opacity=".75" stroke="#9fd0e6" stroke-width=".4"/>`).join(""),
  heating: () => '<g class="flame"><path d="M672 57Q673 48 677 51 680 41 684 48 687 48 690 57Z" fill="#ffc23a"/></g><g class="flame f1"><path d="M676 57Q677 52 680 53 682 48 684 52 686 53 687 57Z" fill="#fff0a8"/></g>',
  setup: () => [[730, 63], [700, 48], [752, 22], [808, 22], [756, 62]].map(([x, y], i) => `<circle class="ring r${i % 3}" cx="${x}" cy="${y}" r="5" fill="none" stroke="#ffffff" stroke-width="1"/>`).join(""),
};

/**
 * The layers of a header: { style, live }, empty until its drawing is there. `values`: what its figures say, `tones`: the
 * state of the first properties, for the street of them all.
 */
export const rnScene = (hass, name, night, values, done) => {
  const [from, to] = RN_FOCUS[name];
  const place = `--f0:${from - 5}px; --f1:${from + 1}px; --f2:${to - 1}px; --f3:${to + 5}px; --shift:${RN_SCENE_W - (from + to) / 2 - 138}px;`;
  rnAsk(name, done);
  const art = RN_ART.get(name);
  if (!art) return { style: place, live: "" };
  const filled = { ...rnFigures(hass, values), ...values };
  const fill = (svg) => svg.replace(/\{\{(\w+)\}\}/g, (_, k) => String(filled[k] ?? "").replace(/[<>&]/g, ""));
  const pick = (part) => (night && art[`${part}Night`]) || art[part] || "";
  const key = `${name}|${night}|`;
  const layer = (part, back) => {
    const tone = (svg) => rnTone(svg, night, back);
    // Drawn for the night already
    const body = pick(part);
    return rnDefs(art.defs, body, tone) + tone(body);
  };
  const over = pick("over");
  const tonedBack = rnTone(pick("back"), night, true);
  const pictures = {
    back: rnPicture("back", key, 80, () => layer("back", true)),
    // Past the width of the drawing: its left end, mirrored then as it is, without a seam
    more: rnPicture("more", key, 80, () => `${layer("back", true)}<g transform="translate(640 0) scale(-1 1)"><svg width="320" height="80" viewBox="0 0 320 80">${tonedBack}</svg></g>`, 640),
    front: rnPicture("front", key + JSON.stringify(filled), 90, () => fill(`${layer("front", false)}${rnDefs(art.defs, over, (s) => s)}${over}`)),
    ground: rnPicture("ground", key, 10, () => layer("ground", true)),
  };
  return {
    style: `${place}${Object.entries(pictures).map(([k, url]) => ` --rn-${k}:url(${url});`).join("")}`,
    live: `<svg class="sl" viewBox="0 0 ${RN_SCENE_W} 90" aria-hidden="true" focusable="false">${RN_LIVE[name]({ ...values, night })}</svg>`,
  };
};

/** The figures any scene may show: the month and the two weeks of the calendar on the wall. */
const rnFigures = (hass, { now }) => {
  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 14 }, (_, i) => new Date(monday.getTime() + i * 864e5).getDate());
  // The drawing gives the days column by column: this week's, then the one under it
  return {
    month: rnIntl(Intl.DateTimeFormat, rnLang(hass), { month: "long" }).format(new Date(now)).toLocaleUpperCase(rnLang(hass)),
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`d${i}`, days[Math.floor(i / 2) + (i % 2) * 7]])),
  };
};
/** An hour, short, for a sign: 16:00, 4 PM. */
export const rnSign = (hass, t) => rnTime(hass, t).replace(/:00(?=\s)/, "");
/** Degrees without their letter, for a dial. */
export const rnDial = (hass, c) => (c === null || c === undefined ? "–" : `${rnFmt(hass, hass.config?.unit_system?.temperature === "°F" ? (c * 9) / 5 + 32 : c, 1)}°`);
