self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Presence of a fetch handler makes this page installable as a web app.
// Content is always loaded from the network, so updates are not cached here.
self.addEventListener('fetch', () => {});
