/* Houdt de kerstquiz bruikbaar als de wifi wegvalt, ook na herladen.
   Bereik is enkel /quiz (zie de header in vercel.json), de rest van de site
   merkt hier niets van. Netwerk eerst, anders de bewaarde versie. */
// verhoog dit nummer bij elke wijziging, dan vernieuwt elk toestel zijn bewaarde versie
var KAST = 'kerstquiz-3'
var ALLES = ['/quiz', '/quiz/leiding', '/quiz/quiz.css', '/quiz/vragen.js', '/quiz/stippen.js', '/quiz/quiz.js', '/quiz/icon.svg', '/quiz/fonts/instrument-sans.woff2', '/quiz/fonts/geist-mono.woff2']

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(KAST).then(function (k) { return k.addAll(ALLES.map(function (p) { return new Request(p, { cache: 'reload' }) })) }).then(function () { return self.skipWaiting() }))
})
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (n) {
    return Promise.all(n.filter(function (x) { return x.indexOf('kerstquiz-') === 0 && x !== KAST }).map(function (x) { return caches.delete(x) }))
  }).then(function () { return self.clients.claim() }))
})
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url), pad = u.pathname.replace(/\/$/, '')
  if (e.request.method !== 'GET' || u.origin !== location.origin || ALLES.indexOf(pad) < 0) return
  e.respondWith(caches.open(KAST).then(function (kast) {
    var net = fetch(e.request).then(function (r) {
      if (r.ok && !r.redirected) kast.put(pad, r.clone())
      return r
    })
    var traag = new Promise(function (ja) { setTimeout(ja, 2500) }).then(function () { return kast.match(pad) })
    return Promise.race([net, traag.then(function (r) { return r || net })]).catch(function () {
      return kast.match(pad).then(function (r) { return r || Response.error() })
    })
  }))
})
