// Dev server config: serves class_stats.html at /class-stats (file names cannot contain hyphens).
const classStatsRoute = {
  name: 'class-stats-route',
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      request.url = request.url.replace(/^\/class-stats\/?(?=\?|$)/, '/class_stats.html');
      next();
    });
  },
};

// Client code that runs in the page: reloads on file changes, but waits until the player has left the room.
const reloadClientCode = `
const toast = document.createElement('div');
toast.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:99999;'
  + 'background:#222;color:#fff;padding:6px 12px;border-radius:6px;font:13px sans-serif;display:none';
toast.textContent = 'Code changed: reloading when you leave the room or match';
document.addEventListener('DOMContentLoaded', () => document.body.appendChild(toast));

let reloadPending = false;

// True while the player is in a room or in a running match (bots included), so a reload would lose it.
function isInRoom() {
  const inRoom = typeof NET !== 'undefined' && NET.role !== 'solo';
  const inMatch = typeof state !== 'undefined' && (state === 'play' || state === 'shop');
  return inRoom || inMatch;
}

// Reloads the page now, or shows a notice and retries every second while in a room.
function reloadWhenSafe() {
  if (isInRoom()) {
    toast.style.display = 'block';
    setTimeout(reloadWhenSafe, 1000);
    return;
  }
  location.reload();
}

import.meta.hot.on('gcs:changed', () => {
  if (reloadPending) {
    return;
  }
  reloadPending = true;
  reloadWhenSafe();
});
`;

// Replaces Vite's immediate full-page reload with a deferred one (dev server only).
const gracefulReload = {
  name: 'graceful-reload',
  apply: 'serve',
  handleHotUpdate({ server }) {
    server.ws.send({ type: 'custom', event: 'gcs:changed' });
    return []; // no modules to update: Vite skips its own full-reload
  },
  resolveId(id) {
    return id === '/@gcs-reload' ? id : null;
  },
  load(id) {
    return id === '/@gcs-reload' ? reloadClientCode : null;
  },
  transformIndexHtml() {
    return [{ tag: 'script', attrs: { type: 'module', src: '/@gcs-reload' }, injectTo: 'head' }];
  },
};

export default {
  plugins: [classStatsRoute, gracefulReload],
};
