// Entry point: the modules in their order. scripts/build-frontend.mjs (scripts/bundle.mjs) concatenates them in this
// order into the single module the integration serves.
import "./core.js";
import "./icons.js";
import "./scene.js";
import "./model.js";
import "./fold.js";
import "./widgets.js";
import "./tabs-day.js";
import "./tabs-house.js";
import "./styles.js";
import "./panel.js";
// The assembled module's own exports (the other `export`s only join the modules)
export { RENTAL_VERSION, RN_EN, RN_TABS, rnDegrees, rnEsc, rnWhen } from "./core.js";
export { RN_PATHS } from "./icons.js";
export { rnCleanings, rnDayOf, rnMessage, rnOccupancy, rnSays } from "./model.js";
export { rnParts } from "./scene.js";
export { Rental } from "./panel.js";
