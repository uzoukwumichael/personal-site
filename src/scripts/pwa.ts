// Progressive enhancement for the PWA: service worker registration, install
// prompt plumbing and a tiny online/offline signal. Safe to run on every page.

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
  interface Window {
    __umInstallPrompt?: InstallPromptEvent | null;
  }
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Registration can fail in private modes or when storage is blocked.
    });
  });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.__umInstallPrompt = event as InstallPromptEvent;
    window.dispatchEvent(new CustomEvent('um:installable'));
  });

  window.addEventListener('appinstalled', () => {
    window.__umInstallPrompt = null;
    window.dispatchEvent(new CustomEvent('um:installed'));
  });
}

function syncOnlineState() {
  document.documentElement.classList.toggle('is-offline', !navigator.onLine);
  document.querySelectorAll<HTMLElement>('[data-online-pill]').forEach((el) => {
    el.hidden = navigator.onLine;
  });
}

window.addEventListener('online', syncOnlineState);
window.addEventListener('offline', syncOnlineState);
if (document.readyState !== 'loading') syncOnlineState();
else document.addEventListener('DOMContentLoaded', syncOnlineState);
