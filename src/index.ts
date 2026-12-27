import * as xb from 'xrblocks';
import { GTAOpenWorldGame } from './game';

const CHUNK_RELOAD_KEY = 'gtxr_chunk_reload_once';
let reloadingForChunk = false;

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|error loading dynamically imported module|Cannot destructure property 'Simulator'/i.test(
    msg,
  );
}

function tryRecoverFromStaleChunk(): boolean {
  if (reloadingForChunk) return true;
  try {
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) return false;
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    reloadingForChunk = true;
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
    return true;
  } catch {
    return false;
  }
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
  el.innerHTML = `<div><div style="font-size:20px;font-weight:700;color:#ff6b6b;margin-bottom:8px;">Nie udało się uruchomić grafiki 3D</div><div style="font-size:13px;opacity:0.85;max-width:480px;margin-bottom:14px;">${msg}</div><button id="gtxr-boot-reload" type="button" style="background:#26e6ff;color:#06131f;border:none;border-radius:8px;padding:8px 18px;font-weight:700;cursor:pointer;">Odśwież grę</button></div>`;
  document.body.appendChild(el);
  el.querySelector('#gtxr-boot-reload')?.addEventListener('click', () => {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      // ignore storage errors
    }
    window.location.reload();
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
      'Otwarty świat w stylu GTA z fizyką jazdy, kradzieżą aut i pościgami policyjnymi.';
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
        try {
          sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        } catch {
          // ignore storage errors
        }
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
