// ── Styles ──
import { RN_ACCENT } from "./core.js";

export const RN_CSS = `
:host { display:block; min-height:100%; --ph-t:0px; --ph-l:0px; --ph-r:0px; background:transparent; color:var(--primary-text-color); --rn-accent:${RN_ACCENT};
  --rn-card:var(--card-background-color, #fff); --rn-muted:var(--secondary-text-color, #5b6470); --rn-line:color-mix(in srgb, var(--primary-text-color) 12%, transparent);
  --rn-tile:color-mix(in srgb, var(--primary-text-color) 5%, var(--rn-card)); --rn-shadow:0 1px 3px rgba(31,35,40,.10), 0 12px 30px rgba(60,80,130,.14);
  --rn-good:#1f7a44; --rn-warn:#a05a00; --rn-bad:#c62f2f; --rn-info:#1f62c4; --rn-idle:var(--rn-muted); --rn-cold:#0b7285;
  font-family:var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
:host(.dark) { --rn-accent:#8db8ff; --rn-good:#5fd39a; --rn-warn:#f0ad4e; --rn-bad:#ff8a8a; --rn-info:#7db2ff; --rn-cold:#5cc8dc;
  --rn-card:color-mix(in srgb, #fff 10%, var(--primary-background-color, #111)); --rn-shadow:inset 0 0 0 1px rgba(255,255,255,.08), 0 10px 26px rgba(0,0,0,.45); }
* { box-sizing:border-box; }
.t-good { color:var(--rn-good); } .t-warn { color:var(--rn-warn); } .t-bad { color:var(--rn-bad); } .t-info { color:var(--rn-info); } .t-idle { color:var(--rn-idle); } .t-cold { color:var(--rn-cold); }
/* Top bar: the illustrated header across the page (scene.js), its ground at its foot */
.banner { position:relative; height:calc(90px + var(--ph-t)); overflow:hidden; background:#dfe9f3; container:rn-bar / inline-size; margin:calc(-1 * var(--ph-t)) calc(-1 * var(--ph-r)) 0 calc(-1 * var(--ph-l)); }
.banner.night { background:#1b2946; }
.sky { position:absolute; inset:0; } .sb, .sf, .sg, .sl { position:absolute; right:0; bottom:0; pointer-events:none; }
.sb { left:0; top:0; background:var(--rn-back) right 0 bottom 10px / 1140px calc(100% - 10px) no-repeat, var(--rn-more) right 1140px bottom 10px / 640px calc(100% - 10px) repeat-x; } .sg { left:0; height:10px; background:var(--rn-ground) right 0 top 0 / 1140px 10px repeat-x; }
.sf, .sl { width:1140px; height:90px; } .sf { background:var(--rn-front) 0 0 / 100% 100% no-repeat; }
.puff { opacity:0; animation:rn-puff 6s ease-out infinite; } .p1 { animation-delay:-2s; } .p2 { animation-delay:-4s; } @keyframes rn-puff { 0% { opacity:0; transform:none; } 20% { opacity:.75; } 100% { opacity:0; transform:translate(9px, -9px); } }
.gull { animation:rn-gull 6s ease-in-out infinite; } @keyframes rn-gull { 50% { transform:translate(26px, -5px); } }
.hand { transform-origin:566px 28px; animation:rn-turn 6s steps(60) infinite; } @keyframes rn-turn { to { transform:rotate(360deg); } }
.blink { animation:rn-blink 2s steps(1) infinite; } @keyframes rn-blink { 60% { opacity:.15; } }
.spark { transform-box:fill-box; transform-origin:center; animation:rn-spark 3s ease-in-out infinite; } .s1 { animation-delay:-1s; } .s2 { animation-delay:-2s; } @keyframes rn-spark { 0%, 100% { transform:scale(.4); opacity:.3; } 50% { transform:none; opacity:1; } }
.bubble { animation:rn-puff 3s ease-out infinite; } .u1 { animation-delay:-1s; } .u2 { animation-delay:-2s; }
.flame { transform-origin:681px 57px; animation:rn-flame 1s ease-in-out infinite alternate; } .f1 { animation-duration:.75s; } @keyframes rn-flame { from { transform:none; opacity:.95; } to { transform:scale(.92, 1.14); opacity:.7; } }
.ring { transform-box:fill-box; transform-origin:center; animation:rn-ring 3s ease-out infinite; } .r1 { animation-delay:-1s; } .r2 { animation-delay:-2s; } @keyframes rn-ring { from { opacity:.9; } to { transform:scale(2); opacity:0; } }
.htext { position:absolute; left:calc(12px + var(--ph-l)); top:var(--ph-t); bottom:10px; right:calc(64px + var(--ph-r)); display:flex; align-items:center; gap:12px; min-width:0; }
.htext ha-menu-button { flex:none; color:#1d2330; } .night .htext ha-menu-button { color:#fff; }
.hicon { flex:none; width:44px; height:44px; border-radius:50%; display:grid; place-items:center; color:var(--c); background:rgba(255,255,255,.94); box-shadow:0 2px 8px rgba(20,50,30,.2); }
.night .hicon { background:rgba(20,30,50,.86); }
.trow { display:flex; align-items:center; gap:9px; min-width:0; }
.tt { min-width:0; } .tt .n { font-size:20px; font-weight:700; color:#1d2330; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; } .tt .sub { font-size:13px; color:#2c3744; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px; }
.day .tt .n, .day .tt .sub { text-shadow:0 0 6px rgba(255,255,255,.85), 0 0 2px rgba(255,255,255,.9); }
.night .tt .n { color:#fff; } .night .tt .sub { color:rgba(255,255,255,.86); }
.pill { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; border-radius:999px; padding:4px 10px; background:rgba(255,255,255,.94); color:var(--c); white-space:nowrap; }
.pill::before { content:""; width:7px; height:7px; border-radius:50%; background:currentColor; }
.night .pill { background:rgba(20,30,50,.86); }
.hbtns { position:absolute; right:calc(12px + var(--ph-r)); top:var(--ph-t); bottom:10px; display:flex; align-items:center; }
.hbtn { all:unset; box-sizing:border-box; cursor:pointer; width:40px; height:40px; border-radius:50%; display:grid; place-items:center; color:#1d2330; background:rgba(255,255,255,.88); border:1px solid rgba(29,35,48,.18); }
.night .hbtn { color:#fff; background:rgba(20,30,50,.8); border-color:rgba(255,255,255,.25); }
.spin .i { animation:rn-spin 1s linear infinite; } @keyframes rn-spin { to { transform:rotate(360deg); } }
/* Narrower than the drawing: what would lie under the title fades out */
@container rn-bar (max-width: 1000px) { .sf, .sl { -webkit-mask-image:linear-gradient(90deg, transparent calc(1140px - 100cqw + 330px), #000 calc(1140px - 100cqw + 420px)); mask-image:linear-gradient(90deg, transparent calc(1140px - 100cqw + 330px), #000 calc(1140px - 100cqw + 420px)); } }
/* On a phone: one object of the scene beside the title, whole */
@container rn-bar (max-width: 599px) {
  .sf, .sl { right:calc(-1 * var(--shift)); -webkit-mask-image:linear-gradient(90deg, transparent var(--f0), #000 var(--f1), #000 var(--f2), transparent var(--f3)); mask-image:linear-gradient(90deg, transparent var(--f0), #000 var(--f1), #000 var(--f2), transparent var(--f3)); }
  .htext { right:calc(190px + var(--ph-r)); } .trow { flex-direction:column; align-items:flex-start; gap:4px; max-width:100%; } .trow .n { max-width:100%; } .tt .sub { display:none; } .tt .n { font-size:18px; }
}
@container rn-bar (max-width: 389px) { .sf, .sl { display:none; } .htext { right:calc(60px + var(--ph-r)); } }
/* Or the whole of it under the title */
:host([ph-tall]) .banner { height:calc(118px + var(--ph-t)); }
:host([ph-tall]) .sb { background-position:right -3.8333cqw bottom 10px; background-size:190cqw calc(100% - 10px); } :host([ph-tall]) .sg { background-position:right -3.8333cqw top 0; background-size:190cqw 10px; }
:host([ph-tall]) .sf, :host([ph-tall]) .sl { display:block; right:-3.8333cqw; width:190cqw; height:15cqw; bottom:calc(10px - 1.6667cqw); -webkit-mask-image:linear-gradient(180deg, transparent, #000 14px); mask-image:linear-gradient(180deg, transparent, #000 14px); }
:host([ph-tall]) .htext { top:var(--ph-t); bottom:auto; height:50px; right:calc(60px + var(--ph-r)); } :host([ph-tall]) .hbtns { bottom:auto; height:50px; }
:host([ph-tall]) .hicon { width:38px; height:38px; } :host([ph-tall]) .trow { flex-direction:row; align-items:center; gap:8px; } :host([ph-tall]) .tt .sub { display:block; margin-top:0; font-size:12.5px; } :host([ph-tall]) .tt .n { font-size:17px; }
.tabs { display:flex; align-items:center; gap:4px; margin-inline:calc(-1 * var(--ph-l)) calc(-1 * var(--ph-r)); padding:0 calc(12px + var(--ph-r)) 0 calc(12px + var(--ph-l)); overflow-x:auto; scrollbar-width:none; background:var(--rn-card); border-bottom:1px solid var(--rn-line); position:sticky; top:var(--ph-t); z-index:2; }
.tabs::-webkit-scrollbar { display:none; }
.tab { all:unset; flex:none; cursor:pointer; padding:12px 10px 10px; font-size:14px; font-weight:500; color:var(--rn-muted); border-bottom:2px solid transparent; white-space:nowrap; }
.tab.active { color:var(--primary-text-color); font-weight:700; border-bottom-color:var(--rn-accent); }
.tab .cnt { font-size:11.5px; font-weight:700; color:var(--rn-warn); margin-inline-start:5px; } .tab .cnt.t-info { color:var(--rn-info); }
button:focus-visible, input:focus-visible { outline:2px solid var(--rn-accent); outline-offset:2px; }
main { max-width:1200px; margin:0 auto; padding:18px 16px 32px; container:rn-main / inline-size; }
main > .b, .col > .b, .grid > .b { min-width:0; }
.stack, .col { display:flex; flex-direction:column; gap:16px; min-width:0; }
.b:empty { display:none; }
.grid { display:grid; gap:16px; align-items:start; } .g2 { grid-template-columns:repeat(2, minmax(0,1fr)); } .g3 { grid-template-columns:repeat(3, minmax(0,1fr)); }
@container rn-main (max-width: 940px) { .g3 { grid-template-columns:repeat(2, minmax(0,1fr)); } }
@container rn-main (max-width: 700px) { .g2, .g3 { grid-template-columns:minmax(0,1fr); } }
.card { background:var(--rn-card); border-radius:16px; padding:16px; box-shadow:var(--rn-shadow); min-width:0; }
.h { display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin:0 0 10px; font-size:15px; } .h span { font-size:12px; font-weight:500; color:var(--rn-muted); text-align:end; }
.split { display:grid; gap:16px; align-items:start; grid-template-columns:minmax(0,1.42fr) minmax(0,1fr); } .split.even { grid-template-columns:repeat(2, minmax(0,1fr)); }
@container rn-main (max-width: 860px) { .split, .split.even { grid-template-columns:minmax(0,1fr); } }
.h .t-good { color:var(--rn-good); } .h .t-warn { color:var(--rn-warn); } .b > .figs .fig { background:var(--rn-card); box-shadow:var(--rn-shadow); }
.ico { flex:none; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; background:color-mix(in srgb, currentColor 15%, transparent); }
.i { flex:none; display:block; }
/* Lines, tiles, figures */
.rows { display:flex; flex-direction:column; } .row { display:flex; align-items:center; gap:10px; padding:9px 0; min-width:0; } .row + .row { border-top:1px solid var(--rn-line); }
.g { flex:1; min-width:0; } .row .n, .task .n { font-size:13.5px; font-weight:600; overflow-wrap:anywhere; } .row .s:not([class*="t-"]), .task .s { color:var(--rn-muted); } .row .s, .task .s { font-size:12.5px; margin-top:1px; } .row > b { font-size:13.5px; white-space:nowrap; }
.tasks { display:flex; flex-direction:column; gap:8px; } .task { display:flex; align-items:center; flex-wrap:wrap; gap:10px; padding:10px; border-radius:10px; background:var(--rn-tile); } .task .g { flex:1 1 170px; } .task .acts { margin:0; }
.acts { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.figs { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; } .fig { background:var(--rn-tile); border-radius:10px; padding:10px 12px; min-width:0; } .fig span { font-size:12px; color:var(--rn-muted); } .fig b { display:block; font-size:18px; margin-top:2px; overflow-wrap:anywhere; }
.figs + .rows, .acts + .rows, .figs + .acts { margin-top:10px; }
.range b { font-size:16px; } .scale { position:relative; height:8px; border-radius:4px; background:color-mix(in srgb, var(--primary-text-color) 13%, transparent); margin:10px 0 7px; } .scale i { position:absolute; height:8px; border-radius:4px; background:color-mix(in srgb, var(--rn-good) 50%, transparent); } .scale u { position:absolute; top:-3px; width:14px; height:14px; margin-left:-7px; border-radius:50%; background:var(--rn-card); border:3px solid currentColor; }
.track { display:block; min-width:70px; height:8px; border-radius:4px; overflow:hidden; background:color-mix(in srgb, var(--primary-text-color) 13%, transparent); } .track i { display:block; height:8px; border-radius:4px; background:currentColor; } .row .track { margin-top:6px; max-width:320px; }
/* Buttons: outlined, never filled */
.btn { font:inherit; font-size:13px; font-weight:500; min-height:36px; padding:0 13px; border-radius:18px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; background:transparent; color:var(--primary-text-color); border:1px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); }
.btn:not([disabled]):hover { background:color-mix(in srgb, var(--rn-accent) 8%, transparent); border-color:color-mix(in srgb, var(--rn-accent) 45%, transparent); }
.btn.on { border-color:var(--rn-accent); color:var(--rn-accent); font-weight:600; } .btn.arm { border-color:var(--rn-bad); color:var(--rn-bad); font-weight:600; } .btn.round { width:40px; height:40px; padding:0; justify-content:center; border-radius:50%; } .btn[disabled] { opacity:.5; cursor:default; }
.step { display:inline-flex; align-items:center; gap:6px; } .step b { min-width:62px; text-align:center; font-size:13.5px; }
.sw { all:unset; box-sizing:border-box; flex:none; cursor:pointer; width:44px; height:40px; display:grid; place-items:center; } .sw i { position:relative; width:40px; height:22px; border-radius:11px; background:color-mix(in srgb, var(--primary-text-color) 32%, transparent); } .sw i::after { content:""; position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .15s; } .sw.on i { background:var(--rn-info); } .sw.on i::after { left:20px; } .sw:focus-visible { outline:2px solid var(--rn-accent); }
.curve { display:block; width:100%; height:auto; } .curve text { font-size:12px; fill:var(--rn-muted); } .gl { stroke:var(--rn-line); }
@container rn-main (max-width: 520px) { .curve text { font-size:17px; } }
.legend { display:inline-flex; font-size:12px; color:var(--rn-muted); flex-wrap:wrap; gap:4px 12px; justify-content:flex-end; } .legend i { display:inline-block; width:9px; height:9px; border-radius:50%; margin-inline-end:5px; }
.gz { stroke:var(--rn-cold); stroke-dasharray:4 4; } .gw { stroke:var(--rn-warn); stroke-dasharray:4 4; opacity:.7; }
.muted { color:var(--rn-muted); font-size:13px; font-weight:400; } p.muted { margin:0 0 8px; line-height:1.45; }
.sub { display:flex; justify-content:space-between; gap:10px; margin:16px 0 6px; font-size:13.5px; } .sub span { font-weight:500; font-size:12px; color:var(--rn-muted); text-align:end; }
.acts.first { margin:0 0 12px; }
.tiles { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px; } .tile { display:flex; align-items:center; gap:10px; padding:10px; border-radius:10px; background:var(--rn-tile); min-width:0; } .tile .n { font-size:13px; font-weight:600; } .tile .s { font-size:12px; color:var(--rn-muted); }
.big { font-size:22px; font-weight:700; letter-spacing:-.01em; } .big2 { font-size:16px; } .row .big2 { font-size:16px; } .msg { font-size:14px; line-height:1.45; margin:0; }
.when { flex:none; font-size:12.5px; color:var(--rn-muted); text-align:end; }
/* The pill of a line, the outline of what matters now */
.st { flex:none; font-size:11.5px; font-weight:600; line-height:18px; padding:1px 9px; border-radius:999px; white-space:nowrap; background:color-mix(in srgb, currentColor 14%, transparent); }
.hot.t-warn { --h:var(--rn-warn); } .hot.t-bad { --h:var(--rn-bad); }
.card.hot { box-shadow:var(--rn-shadow), inset 0 0 0 1.5px var(--h); } .card.hot.t-warn, .card.hot.t-bad { background:color-mix(in srgb, var(--h) 7%, var(--rn-card)); } .card.hot > * { color:var(--primary-text-color); }
/* The day, hour by hour */
.hours { display:flex; flex-direction:column; gap:14px; } .hr { position:relative; display:grid; grid-template-columns:52px 40px minmax(0,1fr); align-items:center; gap:12px; } .hr time { font-size:13px; font-weight:500; color:var(--rn-muted); text-align:end; white-space:nowrap; }
.hr:not(:last-child)::after { content:""; position:absolute; left:83px; top:calc(50% + 22px); height:calc(100% - 28px); width:2px; background:var(--rn-line); } .hr .ico { z-index:1; }
.hb { display:flex; align-items:center; gap:10px; min-width:0; } .hb .n { font-size:14px; font-weight:600; overflow-wrap:anywhere; } .hb .s { font-size:12.5px; color:var(--rn-muted); margin-top:1px; } .hb.hot { margin:0 -4px 0 0; padding:9px 12px; border-radius:10px; background:color-mix(in srgb, var(--rn-warn) 10%, var(--rn-card)); box-shadow:inset 0 0 0 1.5px var(--rn-warn); }
@container rn-main (max-width: 420px) { .hb { flex-wrap:wrap; gap:4px 10px; } .hb .g { flex:1 1 130px; } .row:has(> .step) { flex-wrap:wrap; justify-content:flex-end; } .row:has(> .step) .g { flex:1 1 calc(100% - 60px); } }
@container rn-main (max-width: 520px) { .hr { grid-template-columns:46px 40px minmax(0,1fr); gap:8px; } .hr:not(:last-child)::after { left:73px; } }
.card > .row { padding:0; } .card > .row + * { margin-top:12px; } .rows + .acts, .pairs + .acts, .track + .acts, .ticks + .acts, .msg + .acts { margin-top:12px; } .card > .track { height:8px; }
.code { font-size:28px; font-weight:600; letter-spacing:.08em; color:var(--rn-info); font-variant-numeric:tabular-nums; } .code + p.muted { margin:6px 0 0; } .cc { flex:none; font-size:17px; font-weight:600; letter-spacing:.06em; font-variant-numeric:tabular-nums; white-space:nowrap; }
.pairs { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px 14px; } .pairs span { display:block; font-size:12.5px; color:var(--rn-muted); } .pairs b, .muted, .row .s { display:block; } .pairs b::first-letter, .muted::first-letter, .row .s:not(.raw)::first-letter { text-transform:uppercase; } .pairs b { font-size:14px; overflow-wrap:anywhere; }
.ticks { display:grid; grid-template-columns:repeat(auto-fill, minmax(160px, 1fr)); gap:0 12px; margin-top:8px; } .ticks.one { grid-template-columns:minmax(0,1fr); margin:0; } .ck { all:unset; box-sizing:border-box; cursor:pointer; display:flex; align-items:center; gap:10px; min-height:40px; font-size:14px; min-width:0; } .ck .i { color:var(--rn-muted); } .ck.on .i { color:var(--rn-good); } .ck.on .g { color:var(--rn-muted); } .ck time { font-size:12.5px; color:var(--rn-muted); } .ck[disabled] { cursor:default; } .one .ck + .ck { border-top:1px solid var(--rn-line); } .ck .g { overflow-wrap:anywhere; }
.plainl { margin:0; padding-inline-start:20px; font-size:14px; line-height:1.9; }
.tiles.two { grid-template-columns:repeat(auto-fill, minmax(190px, 1fr)); } .tiles.two .tile { background:var(--rn-card); box-shadow:var(--rn-shadow); padding:12px; border-radius:14px; } button.tile { all:unset; box-sizing:border-box; cursor:pointer; display:flex; align-items:center; gap:10px; min-width:0; } .tile .n, .tile .s { display:block; overflow-wrap:anywhere; } .tile .n { font-size:14px; } .tile .s { margin-top:1px; } button.tile.roomt { flex-direction:column; align-items:stretch; gap:2px; } .roomt .row { justify-content:space-between; padding:0 0 6px; }
/* The street: a card a property, its two weeks */
.home { all:unset; box-sizing:border-box; cursor:pointer; display:flex; flex-direction:column; gap:12px; width:100%; height:100%; padding:16px; border-radius:16px; background:var(--rn-card); box-shadow:var(--rn-shadow); } .home.hot { box-shadow:var(--rn-shadow), inset 0 0 0 1.5px var(--h); background:color-mix(in srgb, var(--h) 7%, var(--rn-card)); } .home > .row + * { margin-top:0; } .home .row { padding:0; } .home .n, .home .s { display:block; } .home .n { font-size:15px; font-weight:600; }
.d14 { display:grid; grid-template-columns:repeat(14, 1fr); } .d14 em { font-style:normal; font-size:11px; text-align:center; color:var(--rn-muted); } .d14 .now { font-weight:700; color:var(--primary-text-color); } .b14 { position:relative; display:block; height:18px; margin-top:4px; border-radius:5px; overflow:hidden; background:color-mix(in srgb, var(--primary-text-color) 12%, transparent); } .b14 i { position:absolute; top:0; bottom:0; border-radius:4px; box-shadow:0 0 0 1px var(--rn-card); }
.facts { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8px 12px; } .fact { display:flex; gap:7px; min-width:0; font-size:12.5px; line-height:18px; } .fact span { color:var(--primary-text-color); overflow-wrap:anywhere; }
/* The calendar */
.mh { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:8px; } .mh h2 { margin:0; font-size:16px; } .mh h2::first-letter { text-transform:uppercase; } .mh .acts { margin:0; }
.wds, .wk { display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); } .wd { font-size:12.5px; color:var(--rn-muted); text-align:center; padding-bottom:6px; } .wk { position:relative; height:76px; border-top:1px solid var(--rn-line); } .dc { padding:6px 8px; font-size:13px; color:var(--rn-muted); min-width:0; } .dc + .dc { border-inline-start:1px solid var(--rn-line); } .dc em { font-style:normal; white-space:nowrap; } .dc.today { background:color-mix(in srgb, var(--rn-accent) 9%, transparent); } .dc.today em { font-weight:700; color:var(--rn-info); }
.bk { all:unset; box-sizing:border-box; cursor:pointer; position:absolute; top:32px; height:32px; padding:0 9px; display:flex; align-items:center; gap:8px; overflow:hidden; white-space:nowrap; border-radius:8px; background:color-mix(in srgb, var(--k) 27%, var(--rn-card)); font-size:13.5px; } .bk b { overflow:hidden; text-overflow:ellipsis; } .bk span { font-size:12px; color:color-mix(in srgb, var(--primary-text-color) 75%, transparent); } .bk.over { background:color-mix(in srgb, var(--k) 14%, var(--rn-card)); } .bk.cl { border-start-start-radius:0; border-end-start-radius:0; } .bk.cr { border-start-end-radius:0; border-end-end-radius:0; } .bk.low { top:50px; height:24px; box-shadow:0 0 0 1.5px var(--rn-bad); }
.bk:focus-visible, .ck:focus-visible, .home:focus-visible, .tile:focus-visible, .pickr:focus-visible, select:focus-visible, textarea:focus-visible { outline:2px solid var(--rn-accent); outline-offset:2px; }
button.pickr, button.plain { all:unset; box-sizing:border-box; cursor:pointer; display:flex; align-items:center; gap:10px; width:100%; padding:9px 0; } button.plain { padding:0; } button.plain[disabled] { cursor:default; } .row + button.pickr { border-top:1px solid var(--rn-line); } .pickr .n, .pickr .s, .plain .n, .plain .s { display:block; }
.row.wrap { flex-wrap:wrap; } .row.wrap .g { flex:1 1 150px; } .row.wrap .acts { margin:0; } .acts.end { justify-content:flex-end; } .bar { position:sticky; bottom:0; z-index:1; padding:10px 0; }
.bar .btn { background:var(--rn-card); }
@container rn-main (max-width: 520px) { .cr { flex-wrap:wrap; } .cr .g { flex:1 1 calc(100% - 50px); } .cr .cc { margin-inline-start:50px; flex:1 1 auto; } }
/* Which property */
.which { position:relative; margin-inline-start:auto; flex:none; display:flex; align-items:center; gap:6px; padding-inline-start:12px; color:var(--primary-text-color); } .which select { appearance:none; -webkit-appearance:none; border:0; background:none; font-weight:600; font-size:14px; max-width:190px; padding:0 24px 0 0; text-overflow:ellipsis; } .which .i:last-child { position:absolute; right:0; pointer-events:none; color:var(--rn-muted); }
@container rn-main (min-width: 600px) { .phone { display:none; } }
.phone { display:flex; justify-content:flex-end; margin:-6px 0 -2px; } .phone .which { margin:0; }
.form { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; } .form .acts, .form p { grid-column:1 / -1; margin:0; font-size:13px; } .field { display:flex; flex-direction:column; gap:4px; font-size:12.5px; color:var(--rn-muted); } .field { min-width:0; }
.wide, .tick, .form .toast { grid-column:1 / -1; } .field small, .tick small { display:block; font-size:12px; color:var(--rn-muted); margin-top:2px; } .field input, .field select, .field textarea { width:100%; max-width:none; } textarea { resize:vertical; line-height:1.45; padding:8px 10px !important; }
.tick { display:flex; align-items:center; gap:12px; font-size:14px; } .tick .n { font-weight:600; } input[type="checkbox"] { flex:none; appearance:none; -webkit-appearance:none; width:40px; height:22px; min-height:22px; padding:0; border:0; border-radius:11px; position:relative; cursor:pointer; background:color-mix(in srgb, var(--primary-text-color) 32%, transparent); } input[type="checkbox"]::after { content:""; position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .15s; } input[type="checkbox"]:checked { background:var(--rn-info); } input[type="checkbox"]:checked::after { left:20px; }
input, select, textarea { font:inherit; font-size:14px; min-height:40px; min-width:0; padding:0 10px; box-sizing:border-box; color:var(--primary-text-color); background:var(--rn-card); border:1px solid color-mix(in srgb, var(--primary-text-color) 22%, transparent); border-radius:10px; } :host(.dark) { color-scheme:dark; } select { max-width:140px; font-size:13px; } select:focus-visible { outline:2px solid var(--rn-accent); outline-offset:2px; }
.empty { font-size:13.5px; color:var(--rn-muted); margin:4px 0; }
.h b::first-letter { text-transform:uppercase; }
.toast { position:sticky; bottom:16px; z-index:5; margin:16px auto 0; width:fit-content; max-width:100%; padding:10px 16px; border-radius:10px; font-size:13.5px; color:var(--rn-bad); background:var(--rn-card); box-shadow:var(--rn-shadow); }
@media (prefers-reduced-motion: reduce) { * { animation:none !important; transition:none !important; } }
`;
