// ── The panel ──
import { RENTAL_VERSION, RN_ACCENT, RN_TABS, rnCelsius, rnDegrees, rnEsc, rnLang, rnLoadStrings, rnMidnight, rnT, rnTe, rnWhen } from "./core.js";
import { rnFold } from "./fold.js";
import { RN_PATHS } from "./icons.js";
import { rnBooked, rnCleaning, rnComing, rnCurrent, rnFind, rnHeatFrom, rnMessage, rnMoves, rnNext, rnOccupancy, rnSays, rnState, rnTicked, rnTs, rnWarm } from "./model.js";
import { RN_PLACES, rnDial, rnScene, rnSign } from "./scene.js";
import { RN_CSS } from "./styles.js";
import { rnBookings, rnCodes, rnFirstDay, rnToday } from "./tabs-day.js";
import { rnCleaningTab, rnHeatingTab, rnSettingsTab } from "./tabs-house.js";
import { rnIcon } from "./widgets.js";

const RN_TAB_ICONS = Object.fromEntries(RN_TABS.map((t) => [t, RN_PATHS[t === "settings" ? "cog" : t]]));
const RN_DRAW = { today: rnToday, bookings: rnBookings, codes: rnCodes, cleaning: rnCleaningTab, heating: rnHeatingTab, settings: rnSettingsTab };
const RN_MINUTE = 60000;
const RN_ALL = "all";
const RN_KEPT = "rental-panel-property";

export class Rental extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "today";
    this._inv = null;
    this._which = ""; // the property shown, or all of them
    this._form = null; // the stay or the person being written
    this._picked = "";
    this._page = 0;
    this._eye = false; // the codes are hidden until they are asked for
    this._warm = new Map(); // property -> what its thermostats measured today
    this._armed = "";
    this._toast = "";
    this._error = "";
    this._blocks = new Map(); // block -> what it holds, so that only what changed is drawn again
    this._seen = () => document.hidden || this._render();
    this._onSize = () => this._phone();
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
  }

  set hass(hass) {
    const first = !this._hass;
    const lang = first ? "" : rnLang(this._hass);
    const back = this._hass?.connected === false && hass.connected;
    this._hass = hass;
    this.classList?.toggle("dark", !!hass.themes?.darkMode);
    if (first) this._start();
    else if (lang !== rnLang(hass)) rnLoadStrings(hass).then(() => this._render(true));
    else if (this._inv) {
      const revision = hass.states[this._inv.sensor]?.attributes?.revision;
      if (back || revision !== this._revision) {
        this._revision = revision;
        this._inventory().then((ok) => ok && this._render());
      }
      if (this._signature() !== this._sig) this._render();
    }
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) menu.hass = hass;
  }
  get hass() {
    return this._hass;
  }
  set narrow(v) {
    this._narrow = v;
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) menu.narrow = v;
  }
  set route(r) {
    const tab = String(r?.path || "").replace(/^\//, "").split("/")[0];
    if (!RN_TABS.includes(tab) || tab === this._tab) return;
    this._leave();
    this._tab = tab;
    if (this._inv) this._render();
  }
  set panel(p) {
    this._panel = p;
  }
  connectedCallback() {
    // Home Assistant paints the custom panel's wrapper with the page color: transparent, so that the background a
    // theme sets (ha-panel-background) shows behind the panel
    const wrapper = this.parentElement;
    if (wrapper?.localName === "ha-panel-custom") wrapper.style.backgroundColor = "transparent";
    document.addEventListener("visibilitychange", this._seen);
    globalThis.addEventListener?.("resize", this._onSize);
    this._minute = setInterval(() => document.hidden || this._render(), RN_MINUTE);
    if (this._inv) this._render(true);
  }
  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._seen);
    globalThis.removeEventListener?.("resize", this._onSize);
    clearInterval(this._minute);
    clearTimeout(this._armTimer);
    clearTimeout(this._copyTimer);
    this._leave();
    this._eye = false;
    this._fold?.detach();
    this._fold = null;
  }

  async _start() {
    await rnLoadStrings(this._hass);
    if (await this._inventory()) this._render(true);
  }
  async _inventory(read = false) {
    try {
      const { states } = this._hass; // as asked: a change on the way is asked again
      this._inv = await this._hass.callWS({ type: "rental_panel/inventory", ...(read ? { read } : {}) });
      this._revision = states[this._inv.sensor]?.attributes?.revision;
      return true;
    } catch (_e) {
      if (!this._inv) this.shadowRoot.innerHTML = `<style>${RN_CSS}</style><main><div class="card empty">${rnTe("failed")}</div></main>`;
      return false;
    }
  }

  // ── Which property ──
  _property() {
    const list = this._inv.properties;
    if (!this._which) {
      try {
        this._which = localStorage.getItem(RN_KEPT) || RN_ALL;
      } catch (_e) {
        this._which = RN_ALL;
      }
    }
    const found = list.find((p) => p.id === this._which);
    if (found) return found;
    // Together on the first tab only
    return list.length === 1 || this._tab !== "today" ? list[0] : null;
  }
  _choose(id) {
    this._which = id;
    this._picked = "";
    this._page = 0;
    this._leave();
    try {
      localStorage.setItem(RN_KEPT, id);
    } catch (_e) {
      // not kept
    }
  }
  /** What was being written goes with the tab. */
  _leave() {
    this._form = null;
    this._error = "";
    this._toast = "";
    this._dirty = false;
    this._disarm();
  }

  // ── The curve of the day ──
  /** What the thermostats of a property measured since midnight: the mean of them, by quarters of an hour. */
  async _history(p) {
    const ids = p.roles.climates;
    const now = Date.now();
    const had = this._warm.get(p.id);
    if (!ids.length || (had && now - had.at < 10 * RN_MINUTE)) return;
    this._warm.set(p.id, { at: now, points: had?.points || [] });
    let answer = null;
    try {
      answer = await this._hass.callWS({ type: "history/history_during_period", start_time: new Date(rnMidnight(now)).toISOString(), entity_ids: ids, minimal_response: false, no_attributes: false, significant_changes_only: false });
    } catch (_e) {
      return; // no history: the curve is left out
    }
    const rows = ids.map((id) => (answer?.[id] || []).map((x) => [(x.lu ?? x.lc) * 1000, rnCelsius({ ...this._hass, states: { [id]: { state: x.s, attributes: x.a || {} } } }, id)]).filter(([, v]) => v !== null)).filter((r) => r.length);
    const points = [];
    for (let t = rnMidnight(now); rows.length && t <= now; t += 9e5) {
      const last = rows.map((r) => r.filter(([at]) => at <= t + 9e5 - 1).pop()?.[1]).filter((v) => v !== undefined);
      if (last.length) points.push([Math.min(t + 4.5e5, now), last.reduce((a, b) => a + b, 0) / last.length]);
    }
    this._warm.set(p.id, { at: now, points });
    this._render();
  }

  // ── Drawing ──
  _night() {
    const t = this._inv.settings.illustration_theme;
    return t === "night" || (t !== "day" && !!this._hass.themes?.darkMode);
  }
  /** Everything the tabs read. */
  _context() {
    const p = this._property();
    return {
      hass: this._hass,
      p,
      list: this._inv.properties,
      settings: this._inv.settings,
      targets: this._inv.targets || [],
      admin: !!this._inv.properties.some((x) => x.codes) || !!this._hass.user?.is_admin,
      form: this._form,
      error: this._error,
      picked: this._picked,
      page: this._page,
      shown: this._eye,
      copied: this._copied,
      warm: (p && this._warm.get(p.id)?.points) || [],
      now: Date.now(),
    };
  }
  /** The states the panel shows: it is drawn again only when one of them changes. */
  _signature() {
    const h = this._hass;
    if (this._idsFor !== this._inv) {
      const ids = new Set([this._inv.sensor]);
      for (const p of this._inv.properties) for (const v of Object.values(p.roles)) for (const id of [v].flat()) if (id) ids.add(id);
      this._ids = [...ids];
      this._idsFor = this._inv;
    }
    return `${h.themes?.darkMode}|${this._ids.map((id) => h.states[id]?.last_updated ?? h.states[id]?.state).join()}`;
  }
  /** What the header says on a tab: its title, its line, its pill, its icon. */
  _head(c) {
    const { hass, p, list, now } = c;
    const tab = this._tab;
    if (!p) {
      const today = list.flatMap((x) => rnBooked(x)).filter((s) => rnTs(s.start) > now && rnMidnight(rnTs(s.start)) === rnMidnight(now)).length;
      const alerts = list.flatMap((x) => x.tasks).filter((t) => t.level === "alert").length;
      const state = alerts ? ["bad", rnT("alerts_n", { n: alerts })] : today ? ["info", rnT("arrivals_today_n", { n: today })] : ["good", rnT("all_good")];
      return { title: rnT("rentals"), sub: list.length ? rnT("occupied_n", { n: list.filter((x) => x.current).length, total: list.length }) : "", tone: state[0], pill: state[1], icon: "city" };
    }
    const more = (text) => [p.name, text].filter(Boolean).join(" · ");
    const [here, next] = [rnCurrent(p), rnNext(p)];
    if (tab === "today") {
      const s = rnState(p);
      return { title: p.name, sub: rnSays(hass, p, now), tone: s.tone, pill: s.text, icon: { house: "house", barn: "barn", flat: "flat" }[p.settings.look] };
    }
    const title = rnT(`tab_${tab}`);
    if (tab === "bookings") {
      const use = rnOccupancy(p, rnFirstDay(now, 0), 35);
      return { title, sub: more(rnT("arrivals_n", { n: rnComing(p, now).length })), tone: "info", pill: rnT("booked_pct", { n: use.pct }), icon: "bookings" };
    }
    if (tab === "codes") {
      const codes = Object.values(p.codes || {});
      const bad = codes.filter((x) => ["failed", "stuck"].includes(x.state)).length;
      const stay = here || next;
      return { title, sub: more(stay ? rnT("from_day", { name: stay.name || rnT("guest"), day: rnWhen(hass, rnTs(stay.start) - p.settings.code_before * RN_MINUTE, now) }) : ""), tone: bad ? "bad" : "good", pill: bad ? rnT("alerts_n", { n: bad }) : rnT("active_n", { n: codes.filter((x) => x.state === "active").length }), icon: "codes" };
    }
    if (tab === "cleaning") {
      const open = rnCleaning(p);
      const total = p.settings.tasks.length;
      return { title, sub: more([p.settings.cleaner, open && rnT("before_time", { time: rnWhen(hass, rnTs(open.by), now) })].filter(Boolean).join(", ")), tone: open ? "warn" : "good", pill: open ? (total ? rnT("count_of", { n: rnTicked(p), total }) : rnT("st_cleaning")) : rnT(p.current ? "st_occupied" : "st_ready"), icon: "cleaning" };
    }
    if (tab === "heating") {
      const warm = rnWarm(hass, p);
      const from = p.settings.auto_heat && next && !here && rnHeatFrom(p, next) > now ? rnT("heats_from", { day: rnWhen(hass, rnHeatFrom(p, next), now) }) : "";
      return { title, sub: more([warm === null ? "" : rnDegrees(hass, warm), from].filter(Boolean).join(", ")), tone: p.heat?.[0] === "occupied" ? "warn" : "info", pill: rnT(p.heat ? `h_${p.heat[0]}` : "h_hand"), icon: "heating" };
    }
    return { title, sub: list.map((x) => x.name).join(", "), tone: "idle", pill: rnT("properties_n", { n: list.length }), icon: "cog" };
  }
  _figures(c) {
    const { hass, p, list, now } = c;
    if (!p) return { now, tones: list.map((x) => rnState(x).tone) };
    const next = rnMoves([p], now, 1)[0];
    const total = p.settings.tasks.length;
    return { now, hour: next ? rnSign(hass, next.at) : "", count: total && p.cleaning && !p.current ? `${rnTicked(p)} / ${total}` : "", t: rnDial(hass, rnWarm(hass, p)), target: p.heat ? `→ ${rnDial(hass, p.settings[p.mode])}` : "" };
  }
  _render(full = false) {
    if (!this._inv || !this._hass) return;
    // A field being filled, or a form changed and not saved, is not drawn again under the user's fingers
    if (!full && this._busy()) return;
    this._sig = this._signature();
    if (!this._inv.properties.length) this._tab = "today";
    const c = this._context();
    const tab = this._tab;
    if (c.p && tab === "heating") this._history(c.p);
    const blocks = new Map();
    const b = (id, html) => {
      blocks.set(id, html);
      return `<div class="b" data-b="${id}"></div>`;
    };
    const head = this._head(c);
    const night = this._night();
    b("status", `<span class="pill" style="--c:var(--rn-${head.tone})">${rnEsc(head.pill)}</span>`);
    b("icon", `<span class="hicon" style="--c:var(--rn-${head.tone})">${rnIcon(head.icon, 26)}</span>`);
    b("sub", `<span>${rnEsc(head.sub)}</span>`);
    const scene = rnScene(this._hass, c.p ? RN_PLACES[tab] : "village", night, this._figures(c), () => this._render());
    b("scene", `<div class="sky" style="${scene.style}"><div class="sb"></div><div class="sg"></div><div class="sf"></div>${scene.live}</div>`);
    const body = c.list.length ? RN_DRAW[tab](c, b) : b("none", `<div class="card empty">${rnTe("no_property")}</div>`);
    const cleaning = c.list.filter(rnCleaning).length;
    const wrong = c.list.flatMap((p) => p.tasks).filter((t) => t.level === "alert").length;
    const counts = { today: wrong || "", cleaning: cleaning || "" };
    const nav = RN_TABS.filter((t) => c.admin || !["codes", "settings"].includes(t))
      .map((t) => `<button class="tab${t === tab ? " active" : ""}" role="tab" aria-selected="${t === tab}" data-tab="${t}">${rnTe(`tab_${t}`)}${counts[t] ? `<span class="cnt${t === "today" ? " t-bad" : ""}">${counts[t]}</span>` : ""}</button>`)
      .join("");
    const all = tab === "today" ? [[RN_ALL, rnT("all_properties")]] : [];
    const which = c.list.length > 1 ? `<label class="which">${rnIcon("house")}<select data-which aria-label="${rnTe("property")}">${[...all, ...c.list.map((p) => [p.id, p.name])].map(([id, name]) => `<option value="${rnEsc(id)}"${id === (c.p?.id || RN_ALL) ? " selected" : ""}>${rnEsc(name)}</option>`).join("")}</select>${rnIcon("down")}</label>` : "";
    const narrow = (this.clientWidth || globalThis.innerWidth || 1000) < 700;
    const layout = `<style>${RN_CSS}</style><div class="banner ${night ? "night" : "day"}"><div class="b" data-b="scene"></div>
      <div class="htext"><ha-menu-button></ha-menu-button><div class="b" data-b="icon"></div><div class="tt"><div class="trow"><span class="n">${rnEsc(head.title)}</span><div class="b" data-b="status"></div></div><div class="sub b" data-b="sub"></div></div></div>
      <div class="hbtns"><button class="hbtn" data-action="refresh" aria-label="${rnTe("refresh")}" title="${rnTe("refresh")}">${rnIcon("refresh")}</button></div></div>
      <nav class="tabs" role="tablist">${nav}${narrow ? "" : which}</nav><main>${narrow && which ? `<div class="phone">${which}</div>` : ""}<div class="stack">${body}</div>${this._toast ? `<div class="toast" role="alert">${rnTe(this._toast)}</div>` : ""}</main>`;
    // The folded bar copies the title and the pill: drawn again with them
    const stale = !!this.hasAttribute?.("pf-folded") && ["status", "icon", "sub"].some((id) => this._blocks.get(id) !== blocks.get(id));
    if (full || stale || layout !== this._layout) this._drawAll(layout, blocks, head.tone);
    else for (const [id, html] of blocks) if (this._blocks.get(id) !== html) this._fill(id, html);
    this._blocks = blocks;
    this._phone();
    this._arm();
  }
  /** Is something being written? */
  _busy() {
    if (["input", "select", "textarea"].includes(this.shadowRoot.activeElement?.localName)) return true;
    return !!this._dirty;
  }
  _fill(id, html) {
    const el = this.shadowRoot.querySelector(`[data-b="${id}"]`);
    if (el) el.innerHTML = html;
  }
  _drawAll(layout, blocks, tone) {
    const folded = !!this.hasAttribute?.("pf-folded");
    this._fold?.detach();
    this._layout = layout;
    // Each block in its place at once: the page keeps its height, and its scroll
    this.shadowRoot.innerHTML = layout.replace(/(<div class="[^"]*\bb" data-b="([\w-]+)">)<\/div>/g, (m, open, id) => (blocks.has(id) ? `${open}${blocks.get(id)}</div>` : m));
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) {
      menu.hass = this._hass;
      menu.narrow = this._narrow;
    }
    // On a phone, the active tab may be past the edge
    const nav = this.shadowRoot.querySelector(".tabs");
    const active = nav?.querySelector(".active");
    if (active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    this._fold = rnFold(this, {
      top: ".banner",
      tabs: ".tabs",
      tab: ".tab",
      key: (x) => x.dataset.tab,
      icons: RN_TAB_ICONS,
      name: ".tt .n",
      sub: ".tt .sub",
      icon: ".hicon",
      status: ".tt .pill",
      acts: ".hbtns > .hbtn",
      statusColor: () => `var(--rn-${tone})`,
      accent: "var(--rn-accent)",
      menu: () => ({ hass: this._hass, narrow: this._narrow }),
      folded,
    });
  }
  /** Phones: the header goes up to the edges of the screen, that Home Assistant keeps clear; it may be a tall one. */
  _phone() {
    const around = this.parentElement;
    const style = around && typeof getComputedStyle === "function" ? getComputedStyle(around) : null;
    const px = (side) => Math.max(0, Math.round(Number.parseFloat(style?.[`padding${side}`]) || 0));
    for (const [name, side] of [["t", "Top"], ["r", "Right"], ["l", "Left"]]) this.style?.setProperty?.(`--ph-${name}`, `${px(side)}px`);
    const width = this.clientWidth || globalThis.innerWidth || 0;
    this.toggleAttribute?.("ph-tall", this._inv?.settings.phone_header === "tall" && width > 0 && width < 600);
  }

  // ── Actions ──
  /** A button that asks once more shows it until it is pressed again, or for four seconds. */
  _arm() {
    if (!this._armed) return;
    for (const el of this.shadowRoot.querySelectorAll?.("[data-ask='1']") || []) {
      if (this._askKey(el.dataset) !== this._armed) continue;
      el.classList.add("arm");
      if (el.classList.contains("round")) el.setAttribute("aria-label", rnT("confirm"));
      else el.textContent = rnT("confirm");
    }
  }
  _askKey(d) {
    return `${d.act || d.action}|${d.value || d.p || ""}`;
  }
  _disarm() {
    clearTimeout(this._armTimer);
    this._armed = "";
  }
  _onChange(ev) {
    const el = ev.composedPath()[0];
    if (el.dataset && "which" in el.dataset) {
      this._choose(el.value);
      el.blur?.();
      this._render(true);
    } else if (el.closest?.("[data-form]")) this._dirty = true;
  }
  async _onClick(ev) {
    const el = ev.composedPath().find((n) => n instanceof Element && (n.dataset?.tab || n.dataset?.action));
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.tab) {
      this._leave();
      this._tab = d.tab;
      this._page = 0;
      history.replaceState(null, "", `/${this._panel?.url_path || "rental"}/${d.tab}`);
      this._render(true);
      return;
    }
    if (d.ask) {
      const key = this._askKey(d);
      if (this._armed !== key) {
        this._disarm();
        this._armed = key;
        this._armTimer = setTimeout(() => {
          this._disarm();
          if (!this._dirty) this._render(true);
        }, 4000);
        this._arm();
        return;
      }
      this._disarm();
    }
    try {
      await this._act(d, el);
    } catch (err) {
      const known = { code_taken: "code_taken" }[err?.message];
      if (this._form) this._error = known || "failed";
      else this._toast = "failed";
      this._render(true);
      this._toast = "";
    }
  }
  /** Asks something of a property, then reads it again. */
  async _ask(message) {
    await this._hass.callWS(message);
    this._leave();
    await this._inventory();
    this._render(true);
  }
  async _act(d, el) {
    const p = this._property();
    const g = this._inv.settings;
    switch (d.action) {
      case "refresh":
        el.classList.add("spin");
        this._warm.clear();
        await this._inventory(true);
        this._render(true);
        return;
      case "property":
        this._choose(d.p);
        this._render(true);
        return;
      case "more":
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: d.entity }, bubbles: true, composed: true }));
        return;
      case "eye":
        this._eye = !this._eye;
        this._render(true);
        return;
      case "pick":
        this._picked = d.id;
        this._leave();
        this._render(true);
        return;
      case "page":
        this._page += Number(d.by);
        this._render();
        return;
      case "form":
        this._leave();
        this._form = d.kind || d.id ? { form: "stay", kind: d.kind, stay: rnFind(p, d.id) } : d.person ? { form: "person", person: d.person } : null;
        this._render(true);
        return;
      case "act": {
        const value = d.value?.startsWith("{") ? JSON.parse(d.value) : d.value || true;
        return this._ask({ type: "rental_panel/act", property: d.p, action: d.act, value });
      }
      case "clean":
        return this._ask({ type: "rental_panel/clean", property: d.p, ...(d.finish ? { finish: true } : { task: d.task, done: !!d.done }) });
      case "supply":
        return this._ask({ type: "rental_panel/clean", property: d.p, supply: d.name, left: Number(d.left) });
      case "save_stay":
        return this._saveStay(p);
      case "save_person": {
        const [form, f] = this._read("person");
        if (!f.name) return;
        return this._ask({ type: "rental_panel/act", property: p.id, action: "save_person", value: { ...(form.dataset.id ? { id: form.dataset.id } : {}), name: f.name, code: f.code.replace(/\D/g, ""), when: f.when } });
      }
      case "copy": {
        const stay = rnFind(p, d.id);
        await navigator.clipboard.writeText(rnMessage(this._hass, p, stay, p.codes[d.id].code));
        this._copied = true;
        clearTimeout(this._copyTimer);
        this._copyTimer = setTimeout(() => {
          this._copied = false;
          this._render();
        }, 2500);
        this._render();
        return;
      }
      case "options":
        history.pushState(null, "", "/config/integrations/integration/rental_panel");
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        return;
      case "flip":
        return this._save({ [d.key]: !p.settings[d.key] }, p.id);
      case "set":
        return this._save({ [d.key]: Math.round((p.settings[d.key] + Number(d.by) * Number(d.unit)) * 100) / 100 }, p.id);
      case "global":
        return this._save({ [d.key]: d.value });
      case "gflip":
        return this._save({ [d.key]: !g[d.key] });
      case "notify":
        return this._save({ notify: g.notify.includes(d.value) ? g.notify.filter((x) => x !== d.value) : [...g.notify, d.value] });
      case "reset":
        this._leave();
        this._render(true);
        return;
      case "save_settings":
        return this._saveSettings(p);
      default:
    }
  }
  /** The fields of a form, by name. */
  _read(name) {
    const form = this.shadowRoot.querySelector(`[data-form="${name}"]`);
    const fields = {};
    for (const el of form.querySelectorAll("[name]")) fields[el.name] = el.type === "checkbox" ? el.checked : el.value.trim();
    return [form, fields];
  }
  async _saveStay(p) {
    const [form, f] = this._read("stay");
    const [start, end] = [new Date(f.start), new Date(f.end)];
    if (!(end > start)) {
      // Said beside the fields, that stay as they were typed
      let said = form.querySelector(".t-bad");
      if (!said) {
        said = document.createElement("p");
        said.className = "t-bad";
        said.setAttribute("role", "alert");
        form.querySelector(".acts").before(said);
      }
      said.textContent = rnT("bad_dates");
      return;
    }
    const id = form.dataset.id;
    await this._ask({ type: "rental_panel/act", property: p.id, action: "save_stay", value: { ...(id ? { id } : {}), kind: f.kind, name: f.name, guests: Number(f.guests) || null, start: start.toISOString(), end: end.toISOString() } });
  }
  async _saveSettings(p) {
    const [, f] = this._read("settings");
    const lines = (text) => [...new Set(text.split("\n").map((x) => x.trim()).filter(Boolean))];
    const numbers = ["code_before", "code_days", "code_length", "first_slot", "slots", "heat_before", "frost_days", "water_after", "windows_after"];
    const supplies = lines(f.supplies).map((x) => {
      const [name, low, full] = x.split(";").map((v) => v.trim());
      const [a, z] = [Number(low) || 0, Number(full) || 1];
      return { name, low: a, full: Math.max(z, a + 1) };
    });
    await this._save({ ...f, tasks: lines(f.tasks), supplies: supplies.filter((x) => x.name), ...Object.fromEntries(numbers.filter((k) => k in f).map((k) => [k, Number(f[k])])) }, p.id);
  }
  /** Saves settings: those of a property, or those of the panel. */
  async _save(settings, property) {
    await this._ask({ type: "rental_panel/update_settings", ...(property ? { property } : {}), settings });
  }
}
if (!customElements.get("rental-panel")) customElements.define("rental-panel", Rental);
console.info(`%c RENTAL %c v${RENTAL_VERSION} `, `color:#fff;background:${RN_ACCENT};font-weight:700`, "");
