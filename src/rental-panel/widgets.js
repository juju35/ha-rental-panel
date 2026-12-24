// ── The pieces every tab is made of ──
import { rnEsc, rnTe } from "./core.js";
import { RN_PATHS } from "./icons.js";

export const rnIcon = (name, size = 20) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${RN_PATHS[name]}"/></svg>`;
/** A round tinted icon. */
export const rnDot = (name, tone, size = 36) => `<span class="ico t-${tone}" style="width:${size}px;height:${size}px">${rnIcon(name, Math.round(size * 0.55))}</span>`;
/** An outlined button; `data` becomes its data-* attributes, the action read by the panel. */
export const rnBtn = (label, icon, data, { on = false, wide = true } = {}) =>
  `<button class="btn${on ? " on" : ""}${wide ? "" : " round"}"${on ? ' aria-pressed="true"' : ""}${Object.entries(data).map(([k, v]) => ` data-${k}="${rnEsc(typeof v === "object" ? JSON.stringify(v) : v)}"`).join("")}${wide ? "" : ` aria-label="${rnEsc(label)}" title="${rnEsc(label)}"`}>${icon ? rnIcon(icon, 16) : ""}${wide ? rnEsc(label) : ""}</button>`;
/** A call of a Home Assistant service, as the data of a button. */
export const rnCall = (service, entity, data) => ({ action: "call", service, entity, ...(data ? { data } : {}) });
export const rnCard = (title, note, body, cls = "") => `<div class="card ${cls}">${title ? `<h2 class="h"><b>${rnEsc(title)}</b>${note ? `<span>${note}</span>` : ""}</h2>` : ""}${body}</div>`;
/** A line of a card: icon, name, what it says (HTML), what ends it. */
export const rnRow = (icon, tone, name, sub, end = "") => `<div class="row">${icon ? rnDot(icon, tone, 40) : ""}<div class="g"><div class="n">${rnEsc(name)}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>${end}</div>`;
export const rnRows = (rows) => `<div class="rows">${rows.filter(Boolean).join("")}</div>`;
/** A figure: its label, its value and its unit. */
export const rnFig = (label, value, tone = "") => `<div class="fig"><span>${rnEsc(label)}</span><b${tone ? ` class="t-${tone}"` : ""}>${rnEsc(value)}</b></div>`;
export const rnFigs = (figs) => {
  const list = figs.filter(Boolean);
  return list.length ? `<div class="figs">${list.join("")}</div>` : "";
};
export const rnBar = (pct, tone) => `<span class="track"><i class="t-${tone}" style="width:${Math.max(0, Math.min(100, pct || 0)).toFixed(0)}%"></i></span>`;
export const rnStepper = (value, data, less, more) => `<span class="step">${rnBtn(less, "minus", { ...data, by: -1 }, { wide: false })}<b>${rnEsc(value)}</b>${rnBtn(more, "plus", { ...data, by: 1 }, { wide: false })}</span>`;
export const rnSwitch = (on, label, data) => `<button class="sw${on ? " on" : ""}" role="switch" aria-checked="${!!on}" aria-label="${rnEsc(label)}"${Object.entries(data).map(([k, v]) => ` data-${k}="${rnEsc(typeof v === "object" ? JSON.stringify(v) : v)}"`).join("")}><i></i></button>`;
export const rnEmpty = (key) => `<p class="empty">${rnTe(key)}</p>`;


/** A pill saying a state. */
export const rnPill = (text, tone) => `<span class="st t-${tone}">${rnEsc(text)}</span>`;
/** A field of a form; `name` is read back by the panel. */
export const rnField = (label, name, value, type = "text", more = "") => `<label class="field"><span>${rnEsc(label)}</span><input name="${name}" type="${type}" value="${rnEsc(value)}"${more ? ` ${more}` : ""}></label>`;
export const rnSelect = (label, name, value, options) =>
  `<label class="field"><span>${rnEsc(label)}</span><select name="${name}">${options.map(([v, text]) => `<option value="${rnEsc(v)}"${String(v) === String(value) ? " selected" : ""}>${rnEsc(text)}</option>`).join("")}</select></label>`;
export const rnArea = (label, name, value, rows, help = "") => `<label class="field wide"><span>${rnEsc(label)}</span><textarea name="${name}" rows="${rows}">${rnEsc(value)}</textarea>${help ? `<small>${rnEsc(help)}</small>` : ""}</label>`;
/** A box to tick inside a form. */
export const rnTick = (label, name, on, help = "") => `<label class="tick"><span class="g"><span class="n">${rnEsc(label)}</span>${help ? `<small>${rnEsc(help)}</small>` : ""}</span><input type="checkbox" name="${name}"${on ? " checked" : ""}></label>`;
