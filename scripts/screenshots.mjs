// Renders the sidebar panel with mock data (scripts/mock-states.mjs) and saves the README screenshots: the tabs, then the
// animated headers as GIFs (needs ffmpeg).
// Usage: npm run screenshots [-- name…] (CHROMIUM_PATH=/path/to/chrome to use an installed browser)
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { inventory, mockWS, NOW, states } from "./mock-states.mjs";
import { writeIfChanged } from "./screenshot-write.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const frontend = `${root}custom_components/rental_panel/frontend/`;
// The panel is an ES module served from a fake origin whose /rental_panel/ files come from the repository.
const ORIGIN = "http://ha.test";

const THEMES = {
  light: {
    "--primary-background-color": "#eef1f5",
    "--secondary-background-color": "#ececec",
    "--card-background-color": "#ffffff",
    "--primary-text-color": "#1f2328",
    "--secondary-text-color": "#5b6470",
    "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111",
    "--secondary-background-color": "#282828",
    "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1",
    "--secondary-text-color": "#a0a6b2",
    "--divider-color": "rgba(225,225,225,.14)",
  },
};

// Every capture, light and dark: the properties together, each tab of one, and a phone with both headers
export const shots = [
  { file: "panel-properties", tab: "today", width: 1280, property: "all" },
  { file: "panel-today", tab: "today", width: 1280 },
  { file: "panel-bookings", tab: "bookings", width: 1280 },
  { file: "panel-codes", tab: "codes", width: 1280 },
  { file: "panel-cleaning", tab: "cleaning", width: 1280 },
  { file: "panel-heating", tab: "heating", width: 1280 },
  { file: "panel-settings", tab: "settings", width: 1280 },
  { file: "panel-phone", tab: "cleaning", width: 390 },
  { file: "panel-phone-normal", tab: "codes", width: 390, header: "normal" },
].flatMap((s) => [
  { ...s, theme: "light" },
  { ...s, file: `${s.file}-dark`, theme: "dark" },
]);
// The headers: a loop of 6 seconds each
const GIF = { seconds: 6, fps: 10, width: 1140 };
export const gifs = [
  { file: "header-properties", tab: "today", property: "all" },
  { file: "header-today", tab: "today" },
  { file: "header-bookings", tab: "bookings" },
  { file: "header-codes", tab: "codes" },
  { file: "header-cleaning", tab: "cleaning" },
  { file: "header-heating", tab: "heating" },
  { file: "header-settings", tab: "settings" },
].flatMap((s) => [
  { ...s, width: GIF.width, theme: "light" },
  { ...s, width: GIF.width, file: `${s.file}-dark`, theme: "dark" },
]);

const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  :root { --primary-color: #03a9f4; ${Object.entries(THEMES[theme])
    .map(([k, v]) => `${k}:${v};`)
    .join("")} }
  body { margin: 0; background: var(--primary-background-color); color: var(--primary-text-color);
         font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
</style></head><body><div id="root"></div></body></html>`;

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so anti-aliased edges depended on the frames drawn before (CI timing).
const browser = await chromium.launch({ args: ["--disable-partial-raster"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

async function open(s, scale) {
  const context = await browser.newContext({ deviceScaleFactor: scale, viewport: { width: s.width, height: 900 }, timezoneId: "Europe/Paris" });
  const page = await context.newPage();
  await page.clock.setFixedTime(NOW);
  page.on("pageerror", (err) => console.error(`${s.file}: ${err.message}`));
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/rental_panel/i18n/")) return route.fulfill({ status: 404, body: "" });
    if (path.startsWith("/rental_panel/")) return route.fulfill({ contentType: path.endsWith(".js") ? "text/javascript" : "image/svg+xml", body: readFileSync(`${frontend}${path.slice(14)}`, "utf8") });
    return route.fulfill({ contentType: "text/html", body: pageHtml(s.theme, s.width) });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ url: "/rental_panel/rental-panel.js", type: "module" });
  await page.exposeFunction("mockWS", (msg) => mockWS(msg, { ...inventory, settings: { ...inventory.settings, phone_header: s.header || "tall" } }));
  await page.evaluate(
    async ({ s, states }) => {
      const hass = {
        states,
        language: "en",
        locale: { language: "en", time_format: "24", first_weekday: "monday" },
        user: { is_admin: true },
        themes: { darkMode: s.theme === "dark" },
        callWS: (msg) => window.mockWS(msg),
        callService: async () => {},
      };
      localStorage.setItem("rental-panel-property", s.property || "cottage");
      await customElements.whenDefined("rental-panel");
      const el = document.createElement("rental-panel");
      el.panel = { url_path: "rental", config: { version: "test" } };
      el.route = { path: `/${s.tab}` };
      el.hass = hass;
      document.getElementById("root").appendChild(el);
    },
    { s, states },
  );
  // The drawing of the header is asked, then set as pictures
  await page.waitForFunction(() => document.querySelector("rental-panel").shadowRoot.querySelector(".sl"));
  await page.waitForTimeout(700);
  return page;
}

const FREEZE = (ms) => {
  for (const a of document.querySelector("rental-panel").shadowRoot.getAnimations()) {
    a.pause();
    a.currentTime = ms;
  }
};
const only = process.argv.slice(2);
const wanted = (list) => list.filter((x) => !only.length || only.includes(x.file));
const out = process.env.SHOTS_DIR || `${root}screenshots/`;
for (const s of wanted(shots)) {
  const page = await open(s, 2);
  await page.evaluate(FREEZE, 1000);
  // The whole page in the window: nothing sticks to its foot, and nothing scrolls (the top bar would fold)
  await page.setViewportSize({ width: s.width, height: 3000 });
  await page.waitForTimeout(100);
  const box = await page.locator("#root").boundingBox();
  const png = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: s.width, height: Math.ceil(box.height) } });
  // Rewritten only when the pixels change: an identical picture never shows up as a modified file.
  const written = writeIfChanged(`${out}${s.file}.png`, png);
  console.log(`screenshots/${s.file}.png${written ? "" : " (unchanged)"}`);
  await page.context().close();
}

const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { maxBuffer: 1 << 30 });
const frames = (file) => ffmpeg("-i", file, "-f", "framemd5", "-").toString();
for (const s of wanted(gifs)) {
  const page = await open(s, 1);
  const dir = mkdtempSync(join(tmpdir(), "gif-"));
  for (let i = 0; i < GIF.seconds * GIF.fps; i++) {
    // The clock of the animations is set, not waited for: the same frames on any machine
    await page.evaluate(FREEZE, 12000 + (i * 1000) / GIF.fps);
    writeFileSync(join(dir, `${String(i).padStart(3, "0")}.png`), await page.screenshot({ clip: { x: 0, y: 0, width: GIF.width, height: 90 } }));
  }
  const made = join(dir, "out.gif");
  ffmpeg("-framerate", String(GIF.fps), "-i", join(dir, "%03d.png"), "-vf", "split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4", "-fflags", "+bitexact", "-flags", "+bitexact", "-loop", "0", made);
  const target = `${out}${s.file}.gif`;
  const same = existsSync(target) && frames(target) === frames(made);
  if (!same) copyFileSync(made, target);
  console.log(`screenshots/${s.file}.gif${same ? " (unchanged)" : ""}`);
  rmSync(dir, { recursive: true });
  await page.context().close();
}

await browser.close();
