import { Config } from './core/Config.js';
import { EventBus } from './core/EventBus.js';
import { Engine } from './core/Engine.js';
import { World } from './core/World.js';
import { Input } from './core/Input.js';
import { CameraController } from './core/CameraController.js';
import { AssetLoader } from './core/AssetLoader.js';
import { installDebugAPI } from './core/DebugAPI.js';
import { MODULES } from './modules/registry.js';
import { makeRng } from './shared/random.js';

const loadingBar = document.getElementById('loading-bar');
const loadingStatus = document.getElementById('loading-status');
let menuModule = null;
const setLoading = (fraction, text) => {
  if (loadingBar) loadingBar.style.width = `${Math.round(fraction * 100)}%`;
  if (loadingStatus && text) loadingStatus.textContent = text;
  // §5b: the start screen mirrors core progress inside its own panel while modules initialise.
  try { menuModule?.setProgress?.(fraction, text); } catch (_) { /* the menu must never block boot */ }
};

async function boot() {
  const canvas = document.getElementById('game');
  const config = new Config();
  const events = new EventBus();
  const engine = new Engine({ canvas, config, events });
  const world = new World(config);
  const assets = new AssetLoader(engine.renderer, events);
  const input = new Input(canvas);
  const cameraController = new CameraController(engine.camera, input, world, canvas);

  const ctx = {
    engine,
    renderer: engine.renderer,
    scene: engine.scene,
    camera: engine.camera,
    world,
    events,
    assets,
    input,
    cameraController,
    config,
    modules: {},
    moduleStatus: {},
    uiRoot: document.getElementById('ui-root'),
  };
  const debug = installDebugAPI(ctx);

  engine.onUpdate(function coreInput(dt) {
    input.beginFrame();
    cameraController.update(dt);
  });
  engine.onAfterRender(() => input.endFrame());
  engine.start();

  // --- persistence (FUNC-3): imported directly like menu.js, so a save can be offered/applied
  // before module init picks the seed, and replayed once modules are ready (see its file header) ---
  const persistence = await import('./modules/persistence/index.js');
  const saveMeta = (() => { try { return persistence.readSaveMeta(); } catch (err) { return null; } })();

  // --- start screen: runs BEFORE module init so it can choose the seed the world is built from ---
  if (config.menu) {
    try {
      const menu = await import('./modules/menu/index.js');
      ctx.modules.menu = menu;
      menuModule = menu;
      document.getElementById('loading')?.classList.add('hidden');
      const choice = await menu.showStartScreen(ctx, { saveMeta });
      if (choice) {
        if (choice.mode === 'continue') {
          const saved = persistence.readSave();
          if (saved) {
            if (Number.isFinite(saved.meta.seed)) {
              config.seed = saved.meta.seed;
              world.seed = saved.meta.seed;
              world.rng = makeRng(saved.meta.seed);
            }
            if (saved.meta.cityName) world.economy.cityName = saved.meta.cityName;
            if (saved.meta.cityStyle) { config.cityStyle = saved.meta.cityStyle; world.cityStyle = saved.meta.cityStyle; }
            config.cityEra = saved.meta.cityEra || 'modern'; // absent in a pre-FUNC-2 save — the era its buildings actually were
            world.cityEra = config.cityEra;
            config.demo = false;
            ctx.pendingLoad = saved;
          } else {
            // vanished or corrupted between the menu check and now — fall back to a fresh map, never crash
            console.warn('[main] save selected but unreadable, starting a new city instead');
            config.demo = false;
          }
        } else {
          if (Number.isFinite(choice.seed)) {
            config.seed = choice.seed;
            world.seed = choice.seed;
            world.rng = makeRng(choice.seed);
          }
          if (choice.cityName) world.economy.cityName = choice.cityName;
          if (choice.cityStyle) { config.cityStyle = choice.cityStyle; world.cityStyle = choice.cityStyle; }
          if (choice.cityEra) { config.cityEra = choice.cityEra; world.cityEra = choice.cityEra; }
          config.demo = choice.mode === 'demo';
        }
        ctx.startChoice = choice;
        events.emit('game:start', choice);
      }
      document.getElementById('loading')?.classList.remove('hidden');
    } catch (err) {
      console.error('[main] start screen failed, continuing without it', err);
      ctx.moduleStatus.menu = { ok: false, error: String(err && err.stack || err) };
    }
  }

  // --- load modules in order ---
  const list = [...MODULES].sort((a, b) => a.order - b.order).filter((m) => !config.focus || config.focus.includes(m.name));
  let i = 0;
  for (const entry of list) {
    setLoading((i / (list.length + 1)) * 0.9, `Loading ${entry.name}`);
    const t0 = performance.now();
    try {
      const mod = await entry.load();
      ctx.modules[entry.name] = mod;
      if (typeof mod.init === 'function') await mod.init(ctx);
      if (typeof mod.update === 'function') {
        const fn = (dt, elapsed) => mod.update(dt, elapsed);
        fn.moduleName = entry.name;
        engine.onUpdate(fn);
      }
      ctx.moduleStatus[entry.name] = { ok: true, ms: Math.round(performance.now() - t0) };
      events.emit(`module:ready:${entry.name}`, mod);
    } catch (err) {
      console.error(`[main] module "${entry.name}" failed to initialise`, err);
      ctx.moduleStatus[entry.name] = { ok: false, error: String(err && err.stack || err) };
      debug.errors.push(`module ${entry.name}: ${err && err.message}`);
    }
    i++;
  }
  events.emit('modules:ready');

  // --- module showcases (?showcase=roads,props) ---
  if (config.showcase) {
    const showcases = import.meta.glob('./modules/*/showcase.js');
    for (const name of config.showcase) {
      const key = `./modules/${name}/showcase.js`;
      setLoading(0.91, `Showcase ${name}`);
      try {
        if (!showcases[key]) throw new Error(`no showcase.js for module "${name}"`);
        const mod = await showcases[key]();
        await mod.showcase(ctx);
        ctx.moduleStatus[`showcase:${name}`] = { ok: true };
      } catch (err) {
        console.error(`[main] showcase "${name}" failed`, err);
        ctx.moduleStatus[`showcase:${name}`] = { ok: false, error: String(err && err.stack || err) };
        debug.errors.push(`showcase ${name}: ${err && err.message}`);
      }
    }
  }

  // --- load a save (FUNC-3), or build the demo city ---
  if (ctx.pendingLoad) {
    setLoading(0.92, 'Restoring your city');
    try {
      const ok = persistence.loadCity(ctx, ctx.pendingLoad);
      ctx.moduleStatus.persistence = { ok };
      if (!ok) console.warn('[main] saved city failed to load; continuing with whatever was restored');
      // A player's city can be anywhere on the map (wherever they laid their first road) — unlike
      // the demo city, nothing re-points the stock camera presets at it, so open over its centroid
      // instead of whatever empty terrain the default 'city' preset happens to frame.
      const nodes = world.roads.nodes ? [...world.roads.nodes.values()] : [];
      if (nodes.length) {
        let sx = 0, sz = 0;
        for (const n of nodes) { sx += n.x; sz += n.z; }
        debug.presets.savedcity = { target: { x: sx / nodes.length, z: sz / nodes.length }, distance: 420, yaw: 0.6, pitch: 0.55 };
        config.cam = 'savedcity';
      }
    } catch (err) {
      console.error('[main] failed to restore saved city', err);
      ctx.moduleStatus.persistence = { ok: false, error: String(err && err.stack || err) };
      debug.errors.push(`persistence: ${err && err.message}`);
    }
  } else if (config.demo) {
    setLoading(0.92, 'Building city');
    try {
      const { buildDemoCity } = await import('./demo/DemoCity.js');
      await buildDemoCity(ctx);
      ctx.moduleStatus.demo = { ok: true };
    } catch (err) {
      console.error('[main] demo city failed', err);
      ctx.moduleStatus.demo = { ok: false, error: String(err && err.stack || err) };
      debug.errors.push(`demo: ${err && err.message}`);
    }
  }

  // An empty world has no city to look at. Map origin is wherever the heightmap put it — often a
  // slope or open water — so search for the flattest dry patch and open the camera over that.
  if (!config.demo && !ctx.pendingLoad && !config.showcase) {
    const spot = findBuildableStart(world);
    if (spot) {
      debug.presets.newcity = { target: { x: spot.x, z: spot.z }, distance: 380, yaw: 0.6, pitch: 0.62 };
      config.cam = 'newcity';
      if (config.debug) console.log('[main] new-city start', spot);
    }
  }
  debug.setCamera(config.cam, true) || debug.setCamera('city', true);
  setLoading(1, 'Ready');
  await debug.waitStable(2);
  document.getElementById('loading')?.classList.add('hidden');
  debug.ready = true;
  events.emit('game:ready');
  if (config.debug) console.log('[main] ready', debug.stats());
}

/**
 * Pick where a brand-new city opens: score a coarse grid on how much of the surrounding 200 m is dry
 * and gently sloped, and take the best. Deterministic — same seed, same starting view.
 */
function findBuildableStart(world) {
  const t = world.terrain;
  if (!t || !t.ready || typeof t.getHeight !== 'function') return null;
  const R = world.half * 0.62;      // stay away from the map edge
  const STEP = 120;                 // candidate spacing
  const PROBE = 40;                 // sample spacing inside a candidate
  let best = null;
  for (let cz = -R; cz <= R; cz += STEP) {
    for (let cx = -R; cx <= R; cx += STEP) {
      let dry = 0, total = 0, maxDrop = 0;
      const h0 = t.getHeight(cx, cz);
      if (t.isWater && t.isWater(cx, cz)) continue;
      for (let dz = -200; dz <= 200; dz += PROBE) {
        for (let dx = -200; dx <= 200; dx += PROBE) {
          const x = cx + dx, z = cz + dz;
          total++;
          if (t.isWater && t.isWater(x, z)) continue;
          dry++;
          maxDrop = Math.max(maxDrop, Math.abs(t.getHeight(x, z) - h0));
        }
      }
      if (!total) continue;
      const dryness = dry / total;
      if (dryness < 0.85) continue;                    // a buildable start is not a lakeside sliver
      const flatness = 1 / (1 + maxDrop / 12);         // 12 m of relief across 400 m is already rolling
      const centreBias = 1 - Math.hypot(cx, cz) / (R * 1.6);
      const score = dryness * 0.45 + flatness * 0.45 + centreBias * 0.10;
      if (!best || score > best.score) best = { x: cx, z: cz, score, dryness, maxDrop: +maxDrop.toFixed(1) };
    }
  }
  return best;
}

boot().catch((err) => {
  console.error('[main] fatal', err);
  const el = document.getElementById('loading-status');
  if (el) el.textContent = 'Failed to start: ' + (err && err.message);
});
