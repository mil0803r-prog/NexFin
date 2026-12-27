// Red primero; si no hay conexión, se usa la copia guardada.
const CACHE = 'finanzas-v1';
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./'))),
  );
});
// Aviso enviado por el servidor: llega aunque la app esté cerrada.
self.addEventListener('push', (e) => {
  let n = {};
  try { n = e.data.json(); } catch { /* sin datos */ }
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((windows) => {
    // Con la app a la vista suena el tono elegido; si no, el del teléfono.
    const open = windows.filter((c) => c.visibilityState === 'visible');
    open.forEach((c) => c.postMessage({ type: 'aviso', sound: n.sound }));
    const silent = n.sound === 'silencio' || open.length > 0;
    return self.registration.showNotification(n.title || 'NexFin', {
      body: n.body || '', icon: './icon-192.png', tag: n.key, renotify: !!n.key, data: { url: n.url }, silent,
      ...(silent ? {} : { vibrate: n.vibrate }),
    });
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.navigate(url).then((c) => c.focus()) : self.clients.openWindow(url))));
});
