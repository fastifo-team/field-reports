// Keeps the application itself on the phone, so that it opens anywhere, even without network.
// VERSION changes with the files (a test checks it): the phones then take the new ones.
var VERSION = 'ffd3780ef8e4';
var FILES = [
  './', 'index.html', 'office.html', 'demo.html', 'demo.json', 'manifest.webmanifest',
  'static/base.css', 'static/app.css', 'static/archivo.woff2', 'static/icon.svg', 'static/icon-180.png',
  'static/icon-192.png', 'static/icon-512.png', 'static/texts.js', 'static/page.js', 'static/store.js',
  'static/queue.js', 'static/app.js', 'static/office.js', 'static/demo.js'
];
var PREFIX = 'field-reports-';

importScripts('static/store.js', 'static/queue.js');

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(PREFIX + VERSION).then(function (cache) {
    return cache.addAll(FILES.map(function (file) { return new Request(file, {cache: 'reload'}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (name) {
      return name.indexOf(PREFIX) === 0 && name !== PREFIX + VERSION;
    }).map(function (name) { return caches.delete(name); }));
  }).then(function () { return self.clients.claim(); }));
});

// The files come from the phone even when the network is good: the application opens at once.
self.addEventListener('fetch', function (event) {
  var address = new URL(event.request.url);
  if (event.request.method !== 'GET' || address.origin !== self.location.origin || address.pathname.indexOf('/api/') >= 0) return;
  event.respondWith(caches.match(event.request, {ignoreSearch: true}).then(function (kept) {
    return kept || fetch(event.request);
  }));
});

// On Android, the reports also leave once the application is closed.
self.addEventListener('sync', function (event) {
  if (event.tag !== 'reports') return;
  var queue = createQueue(openStore('field-reports', function () {}), sendToServer, function () {});
  event.waitUntil(queue.flush().then(function (gone) {
    if (!gone) throw new Error('Some reports are still waiting');
  }));
});
