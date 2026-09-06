/**
 * persistence module — save/load of the player's city (FUNC-3).
 *
 * Unlike every other module this one is ALSO imported directly by `src/main.js`, the same way
 * `menu/index.js` is: `hasSave()`/`readSave()` need to run before the module loop (to decide what
 * the start screen offers and what seed/style to boot with), and `loadCity()` needs to run after
 * every stateful module has initialised — exactly where `src/demo/DemoCity.js` already runs — so it
 * is called directly from `boot()` rather than through the normal per-module `init(ctx)` hook.
 * `init(ctx)` here only wires the in-game "save" affordance (Ctrl/Cmd+S); it does no loading itself.
 *
 * Save format (localStorage, versioned so a future shape change can't corrupt an old save):
 *   { version, savedAt, meta:{ seed, cityName, cityStyle, cityEra, population }, roads, zones, buildings, simulation }
 * `meta.cityEra` (FUNC-2) is read with `|| 'modern'` everywhere so a pre-FUNC-2 save (which has no
 * such field) is treated as the 'modern' era its buildings actually were — no version bump needed.
 * `roads`/`zones`/`buildings`/`simulation` are each exactly what that module's own `api.serialize()`
 * returned — this module never reaches into another module's internals, only its public API
 * (ARCHITECTURE.md §1-2, §5). A version mismatch (or a corrupt/missing entry) is treated as "no save"
 * rather than thrown — a bad save must never block booting into a fresh city.
 */
export const name = 'persistence';

export const SAVE_KEY = 'fable.save.v1';
export const SAVE_VERSION = 1;

let ctxRef = null;
let onKeydown = null;

// ------------------------------------------------------------------------------------ module hook

export async function init(ctx) {
  ctxRef = ctx;
  const { world, events } = ctx;
  world.persistence = world.persistence || {};
  world.persistence.api = {
    save: () => doSave(),
    hasSave,
    clear: clearSave,
  };

  onKeydown = (e) => {
    if (e.repeat) return;
    if (!(e.ctrlKey || e.metaKey) || e.code !== 'KeyS') return;
    if (isTyping(e.target)) return;
    e.preventDefault();
    doSave();
  };
  window.addEventListener('keydown', onKeydown);

  function doSave() {
    const ok = saveCity(ctxRef);
    events.emit('notification', ok
      ? { kind: 'success', title: 'City saved', text: `${world.economy.cityName || 'Your city'} — Ctrl/Cmd+S to save again any time.` }
      : { kind: 'error', title: 'Save failed', text: 'Your browser may be blocking local storage (private browsing?).' });
    return ok;
  }
}

export function update() {}

export function dispose() {
  if (onKeydown) window.removeEventListener('keydown', onKeydown);
  onKeydown = null;
  ctxRef = null;
}

function isTyping(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || !!el.isContentEditable;
}

// ------------------------------------------------------------------------------- save/load contract

/** Full parsed save, or null if there is none / it is unreadable / its version doesn't match. */
export function readSave() {
  let raw;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (err) { return null; }
  if (!raw) return null;
  let data;
  try { data = JSON.parse(raw); } catch (err) { return null; }
  if (!data || data.version !== SAVE_VERSION || !data.meta) return null;
  return data;
}

/** Lightweight metadata for the start screen — never throws, never returns partial/invalid data. */
export function readSaveMeta() {
  const data = readSave();
  if (!data) return null;
  return {
    seed: data.meta.seed, cityName: data.meta.cityName, cityStyle: data.meta.cityStyle,
    cityEra: data.meta.cityEra || 'modern', // absent in a pre-FUNC-2 save — 'modern' matches its actual buildings
    population: data.meta.population || 0, savedAt: data.savedAt || null,
  };
}

export function hasSave() { return !!readSave(); }

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* private mode: nothing to clear anyway */ }
}

/** Walk `ctx.modules` (via `world.*.api.serialize()`) and write one versioned save. */
export function saveCity(ctx) {
  const { world } = ctx;
  try {
    const roadsApi = world.roads && world.roads.api;
    const zonesApi = world.zones && world.zones.api;
    const buildingsApi = world.buildings && world.buildings.api;
    const simApi = world.simulation && world.simulation.api;
    const data = {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      meta: {
        seed: world.seed,
        cityName: world.economy.cityName || 'New Fable',
        cityStyle: world.cityStyle || 'american',
        cityEra: world.cityEra || 'modern',
        population: world.economy.population || 0,
      },
      roads: roadsApi && typeof roadsApi.serialize === 'function' ? roadsApi.serialize() : null,
      zones: zonesApi && typeof zonesApi.serialize === 'function' ? zonesApi.serialize() : null,
      buildings: buildingsApi && typeof buildingsApi.serialize === 'function' ? buildingsApi.serialize() : null,
      simulation: simApi && typeof simApi.serialize === 'function' ? simApi.serialize() : null,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('[persistence] save failed', err);
    return false;
  }
}

/**
 * Replay a save (from readSave()) into every stateful module. Must run once all modules have
 * initialised — order matters: roads before zones (zoning derives its grid from the road network),
 * zones before buildings (buildings look their lot up by position via `zones.api.lotAt`), buildings
 * before simulation (economy's occupancy restore position-matches against `world.buildings.list`).
 */
export function loadCity(ctx, data) {
  if (!data || data.version !== SAVE_VERSION) return false;
  const { world } = ctx;
  try {
    if (data.roads && world.roads.api && typeof world.roads.api.deserialize === 'function') world.roads.api.deserialize(data.roads);
    if (data.zones && world.zones.api && typeof world.zones.api.deserialize === 'function') world.zones.api.deserialize(data.zones);
    if (data.buildings && world.buildings.api && typeof world.buildings.api.deserialize === 'function') world.buildings.api.deserialize(data.buildings);
    if (data.simulation && world.simulation && world.simulation.api && typeof world.simulation.api.deserialize === 'function') world.simulation.api.deserialize(data.simulation);
    return true;
  } catch (err) {
    console.error('[persistence] load failed', err);
    return false;
  }
}
