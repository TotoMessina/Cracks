// Client-side PWA state manager: install prompt, iOS guidance, offline status, and SW updates.

const listeners = new Set();

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator?.standalone === true,
  );
}

function detectIos() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
}

const state = {
  deferredPrompt: null,
  canInstall: false,
  isInstalled: detectStandalone(),
  isIos: detectIos(),
  isOnline: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  updateReady: false,
  waitingWorker: null,
};

function notify() {
  const snap = getPwaState();
  listeners.forEach((fn) => fn(snap));
}

export function getPwaState() {
  return {
    canInstall: state.canInstall,
    isInstalled: state.isInstalled,
    isIos: state.isIos,
    isOnline: state.isOnline,
    updateReady: state.updateReady,
  };
}

export function subscribePwa(listener) {
  listeners.add(listener);
  listener(getPwaState());
  return () => listeners.delete(listener);
}

export async function triggerPwaInstall() {
  if (!state.deferredPrompt) return { outcome: 'unavailable' };
  const promptEvent = state.deferredPrompt;
  state.deferredPrompt = null;
  state.canInstall = false;
  notify();
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice.catch(() => ({ outcome: 'dismissed' }));
  if (choice?.outcome === 'accepted') {
    state.isInstalled = true;
    notify();
  }
  return choice || { outcome: 'dismissed' };
}

export function applyPwaUpdate() {
  if (state.waitingWorker) {
    state.waitingWorker.postMessage('SKIP_WAITING');
    state.updateReady = false;
    notify();
  } else if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

/** Reads PWA launcher shortcut query param (?action=quickCup|sponsors|manager|store) once and cleans URL. */
export function readLaunchAction() {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const action = url.searchParams.get('action');
    if (!action) return null;
    url.searchParams.delete('action');
    const clean = `${url.pathname}${url.search}${url.hash}`;
    window.history?.replaceState?.(null, '', clean || '/');
    const allowed = new Set(['quickCup', 'sponsors', 'manager', 'store']);
    return allowed.has(action) ? action : null;
  } catch {
    return null;
  }
}

let initialized = false;

export function initPwaListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    state.canInstall = true;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    state.deferredPrompt = null;
    state.canInstall = false;
    state.isInstalled = true;
    notify();
  });

  window.addEventListener('online', () => {
    state.isOnline = true;
    notify();
  });

  window.addEventListener('offline', () => {
    state.isOnline = false;
    notify();
  });
}

export function registerPwaServiceWorker() {
  initPwaListeners();
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          state.waitingWorker = reg.waiting;
          state.updateReady = true;
          notify();
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              state.waitingWorker = installing;
              state.updateReady = true;
              notify();
            }
          });
        });
        navigator.serviceWorker.ready.then((readyReg) => {
          readyReg.active?.postMessage('refresh-offline-copy');
        }).catch(() => {});
      })
      .catch(() => { /* offline mode unavailable */ });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  });
}
