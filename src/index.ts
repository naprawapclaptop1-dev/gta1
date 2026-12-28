import * as xb from 'xrblocks';
import { GTAOpenWorldGame } from './game';

const CHUNK_RELOAD_KEY = 'gtxr_chunk_reload_state';
const RELOAD_WINDOW_MS = 20_000;
const MAX_AUTO_RELOADS = 2;
let reloadingForChunk = false;

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically imported module|Cannot destructure property 'Simulator'/i.test(
    msg,
  );
}

function readReloadState(): { count: number; ts: number } {
  try {
    const raw = sessionStorage.getItem(CHUNK_RELOAD_KEY);
    if (!raw) return { count: 0, ts: 0 };
    const parsed = JSON.parse(raw) as { count?: number; ts?: number };
    const ts = Number(parsed.ts) || 0;
    if (Date.now() - ts > RELOAD_WINDOW_MS) {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      return { count: 0, ts: 0 };
    }
    return { count: Number(parsed.count) || 0, ts };
  } catch {
    return { count: 0, ts: 0 };
  }
}

function clearReloadState() {
  try {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // ignore storage errors
  }
}

async function waitForServerHealth(): Promise<void> {
  const delays = [350, 700, 1100, 1600];
  for (const ms of delays) {
    try {
      const res = await fetch(`/api/health?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) return;
    } catch {
      // server is likely still restarting
    }
    await new Promise((resolve) => window.setTimeout(resolve, ms));
  }
}

function tryRecoverFromStaleChunk(): boolean {
  if (reloadingForChunk) return true;
  const state = readReloadState();
  if (state.count >= MAX_AUTO_RELOADS) return false;
  try {
    sessionStorage.setItem(
      CHUNK_RELOAD_KEY,
      JSON.stringify({ count: state.count + 1, ts: Date.now() }),
    );
  } catch {
    // ignore storage errors
  }
  reloadingForChunk = true;
  void waitForServerHealth().then(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  });
  return true;
}

function showStartupError(err: unknown) {
  if (reloadingForChunk || (isChunkLoadError(err) && tryRecoverFromStaleChunk())) {
    return;
  }
  console.error('Grand Theft XR startup error:', err);
  const existing = document.getElementById('gtxr-boot-error');
  if (existing) return;
  const el = document.createElement('div');
  el.id = 'gtxr-boot-error';
  el.style.cssText =
    'position:fixed;inset:24px;display:flex;align-items:center;justify-content:center;background:rgba(10,16,28,0.92);color:#fff;font-family:"Segoe UI",sans-serif;padding:24px;border-radius:14px;border:1px solid rgba(255,90,90,0.6);z-index:99999;text-align:center;';
  const msg = (err instanceof Error ? err.message : String(err)).replace(/[<>]/g, '');
  el.innerHTML = `<div><div style="font-size:20px;font-weight:700;color:#ff6b6b;margin-bottom:8px;">Failed to start 3D graphics</div><div style="font-size:13px;opacity:0.85;max-width:480px;margin-bottom:14px;">${msg}</div><button id="gtxr-boot-reload" type="button" style="background:#26e6ff;color:#06131f;border:none;border-radius:8px;padding:8px 18px;font-weight:700;cursor:pointer;">Reload Game</button></div>`;
  document.body.appendChild(el);
  el.querySelector('#gtxr-boot-reload')?.addEventListener('click', () => {
    clearReloadState();
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  });
}

// Do NOT call e.preventDefault() here: preventing default makes Vite's __vitePreload
// resolve the failed dynamic import() to `undefined`, causing Core.startSimulator()
// to crash with "Cannot destructure property 'Simulator' of undefined".
window.addEventListener('vite:preloadError', () => {
  tryRecoverFromStaleChunk();
});

function boot() {
  try {
    const options = new xb.Options();
    options.enableVR();
    options.xrButton.appTitle = 'Grand Theft XR';
    options.xrButton.appDescription =
      'Open-world GTA-style city with vehicle physics, carjacking, weapons, and police chases.';
    options.xrButton.alwaysAutostartSimulator = true;
    options.usePostprocessing = true;
    options.simulator.instructions.enabled = false;
    options.simulator.instructions.showAutomatically = false;
    options.simulator.instructions.overlayEnabled = false;
    options.simulator.simulatorSettingsPanel.enabled = false;
    options.simulator.handPosePanel.enabled = false;
    options.simulator.modeToggle.enabled = false;

    xb.add(new GTAOpenWorldGame());
    void xb
      .init(options)
      .then(() => {
        clearReloadState();
      })
      .catch(showStartupError);
  } catch (err) {
    showStartupError(err);
  }
}

window.addEventListener('unhandledrejection', (e) => {
  if (isChunkLoadError(e.reason) && tryRecoverFromStaleChunk()) {
    return;
  }
  console.error('Unhandled rejection:', e.reason);
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
