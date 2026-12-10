/* Service worker d'Odienné Séjour
   - rend le site installable (PWA)
   - affiche les notifications push, même quand le site est fermé
   - affiche une page claire quand il n'y a pas d'internet */

const CACHE = 'odienne-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pages : on essaie internet, et si la connexion est coupée on montre la page hors connexion.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode !== 'navigate') return;
  event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
});

// Notification reçue (envoyée depuis /admin/promotions)
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Odienné Séjour', body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'Odienné Séjour';
  const options = {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    data: { url: data.url || '/' },
    tag: data.tag || 'promo-odienne',
  };
  if (data.vibrate) options.vibrate = data.vibrate;
  if (data.urgent) {
    options.requireInteraction = true;
    options.renotify = true;
  }
  if (data.image) options.image = data.image;

  event.waitUntil(self.registration.showNotification(title, options));
});

// Clic sur la notification : on ouvre l'offre
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || '/',
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus().then(() => ('navigate' in client ? client.navigate(target) : undefined));
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
