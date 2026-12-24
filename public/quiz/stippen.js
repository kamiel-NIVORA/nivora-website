/* De gouden stippen op de donkere dia's. Eén veld van stippen dat sneeuwt, en dat
   zich per dia schikt: een kerstboom bij de opening, een groot cijfer per ronde,
   een kerstbal voor de winnaar. Tekent in de maten van het podium (zie quiz.js),
   dus alles schaalt mee met het scherm. */
;(function () {
  var doek = document.getElementById('stippen')
  var ctx = doek.getContext('2d')
  var rustig = matchMedia('(prefers-reduced-motion: reduce)').matches

  var SNEEUW = 260 // stippen die altijd sneeuw blijven
  var FIGUUR = 760 // stippen die zich tot een figuur schikken
  var N = SNEEUW + FIGUUR
  var W = 1920, H = 1080, schaal = 1, staand = false
  var p = [], vorm = 'sneeuw', doelen = null, loopt = false, vorige = 0, tijd = 0, stopKlok = 0

  // één stip als plaatje, sneller dan duizend keer arc()
  var stip = document.createElement('canvas')
  stip.width = stip.height = 32
  var s = stip.getContext('2d')
  s.fillStyle = '#D9A03A'
  s.beginPath(); s.arc(16, 16, 15, 0, 7); s.fill()

  function gok(a, b) { return a + Math.random() * (b - a) }

  for (var i = 0; i < N; i++) {
    p.push({
      x: gok(0, W), y: gok(0, H), vx: 0, vy: 0,
      val: gok(14, 46), zwaai: gok(0, 6.3), r: gok(1, 2.7), a: gok(0.16, 0.75),
      k: gok(1.8, 4.6), nu: 0, dr: 0, da: 0
    })
    p[i].dr = p[i].r; p[i].da = p[i].a
  }

  /* Punten van een cijfer: het cijfer groot tekenen en aftasten op een raster. */
  function cijfer(teken) {
    var hoogte = staand ? 620 : 900
    var c = document.createElement('canvas'), b = 900
    c.width = b; c.height = b
    var g = c.getContext('2d', { willReadFrequently: true })
    g.font = '700 ' + b * 0.98 + 'px "Instrument Sans", sans-serif'
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'
    g.fillText(teken, b / 2, b * 0.86)
    var d = g.getImageData(0, 0, b, b).data
    // de stap zo kiezen dat het cijfer net uit het aantal stippen kan
    for (var stap = 14; stap < 40; stap++) {
      var uit = [], rij = 0
      for (var y = stap / 2; y < b; y += stap * 0.866, rij++) {
        for (var x = (rij % 2 ? stap : stap / 2); x < b; x += stap) {
          if (d[((y | 0) * b + (x | 0)) * 4 + 3] > 140) uit.push([x, y])
        }
      }
      if (uit.length <= FIGUUR) break
    }
    var f = hoogte / b
    var cx = staand ? W / 2 : W - 470, cy = staand ? H * 0.36 : H * 0.47
    return uit.map(function (q) {
      return { x: cx + (q[0] - b / 2) * f, y: cy + (q[1] - b * 0.51) * f, r: stap * f * 0.29, a: 0.92 }
    })
  }

  /* Kerstboom: een kegel van stippen die traag ronddraait. */
  function boom(t) {
    var cx = staand ? W / 2 : W - 510, top = staand ? H * 0.09 : H * 0.1
    var h = staand ? H * 0.5 : H * 0.76, R = h * 0.36, uit = []
    for (var i = 0; i < FIGUUR; i++) {
      var f = Math.sqrt((i + 1) / FIGUUR)
      var slinger = i % 4 !== 0
      var hoek = (slinger ? f * 6.283 * 8 + (i % 2) * 3.1416 : i * 2.39996) + t * 0.28
      var straal = f * R * (slinger ? 1 : 0.8)
      var diep = Math.sin(hoek) // -1 achter, 1 voor
      uit.push({
        x: cx + Math.cos(hoek) * straal,
        y: top + f * h + diep * straal * 0.16,
        r: (slinger ? 3.1 : 2) + diep * 1.25,
        a: 0.5 + diep * 0.38 + (i % 19 === 0 ? 0.25 * Math.sin(t * 2 + i) : 0)
      })
    }
    uit[0] = { x: cx, y: top - 16, r: 10, a: 1 }
    return uit
  }

  /* Kerstbal: een bol van stippen, voor het moment voor de winnaar. */
  function bal(t) {
    var cx = staand ? W / 2 : W - 520, cy = staand ? H * 0.3 : H * 0.5
    var R = staand ? 230 : 320, uit = []
    for (var i = 0; i < FIGUUR; i++) {
      var y = 1 - (2 * (i + 0.5)) / FIGUUR, q = Math.sqrt(1 - y * y)
      var hoek = i * 2.39996 + t * 0.5, diep = Math.sin(hoek) * q
      uit.push({ x: cx + Math.cos(hoek) * q * R, y: cy + y * R, r: 3 + diep * 1.9, a: 0.5 + diep * 0.45 })
    }
    return uit
  }

  function bereken() {
    if (vorm === 'boom') doelen = boom(tijd)
    else if (vorm === 'bal') doelen = bal(tijd)
    else if (vorm.indexOf('cijfer') === 0) doelen = cijfer(vorm.slice(6))
    else doelen = null
  }

  function stel(nieuw) {
    if (nieuw === vorm) return
    if (nieuw === 'knal') {
      // de bal springt open en wordt weer sneeuw
      var cx = staand ? W / 2 : W - 520, cy = staand ? H * 0.3 : H * 0.5
      for (var i = SNEEUW; i < N; i++) {
        var hoek = gok(0, 6.283), kracht = gok(260, 1500)
        if (Math.abs(p[i].x - cx) > 420) { p[i].x = cx; p[i].y = cy }
        p[i].vx = Math.cos(hoek) * kracht; p[i].vy = Math.sin(hoek) * kracht - 160
      }
    }
    vorm = nieuw
    bereken()
    if (rustig) teken(0, true)
  }

  function teken(dt, meteen) {
    tijd += dt
    if (vorm === 'boom' || vorm === 'bal') bereken()
    ctx.setTransform(schaal, 0, 0, schaal, 0, 0)
    ctx.clearRect(0, 0, W, H)
    for (var i = 0; i < N; i++) {
      var q = p[i], d = i >= SNEEUW && doelen ? doelen[i - SNEEUW] : null
      var kr = meteen ? 1 : 1 - Math.exp(-dt * 3)
      if (d) {
        var k = meteen ? 1 : 1 - Math.exp(-dt * q.k)
        q.x += (d.x - q.x) * k; q.y += (d.y - q.y) * k
        q.vx = q.vy = 0
        q.dr += (d.r - q.dr) * kr; q.da += (d.a - q.da) * kr
      } else {
        var rem = Math.exp(-dt * 1.9)
        q.vx *= rem; q.vy *= rem
        q.x += (q.vx + Math.sin(tijd * 0.5 + q.zwaai) * 9) * dt
        q.y += (q.vy + q.val) * dt
        if (q.y > H + 8) { q.y = -8; q.x = gok(0, W) }
        if (q.x < -12) q.x = W + 8; else if (q.x > W + 12) q.x = -8
        // na een figuur niet alle stippen als sneeuw laten zien, dat wordt te druk
        var stil = i >= SNEEUW && i % 3 !== 0 && Math.abs(q.vx) + Math.abs(q.vy) < 30
        q.dr += (q.r - q.dr) * kr; q.da += ((stil ? 0 : q.a) - q.da) * kr * 0.6
      }
      if (q.da < 0.01) continue
      ctx.globalAlpha = q.da > 1 ? 1 : q.da
      ctx.drawImage(stip, q.x - q.dr, q.y - q.dr, q.dr * 2, q.dr * 2)
    }
    ctx.globalAlpha = 1
  }

  function lus(nu) {
    if (!loopt) return
    var dt = Math.min((nu - vorige) / 1000, 0.05)
    vorige = nu
    teken(dt)
    requestAnimationFrame(lus)
  }

  window.Stippen = {
    maat: function (w, h, sch, isStaand) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2)
      if (innerWidth * dpr > 2560) dpr = 2560 / innerWidth
      doek.width = Math.round(innerWidth * dpr); doek.height = Math.round(innerHeight * dpr)
      W = w; H = h; schaal = sch * dpr; staand = isStaand
      for (var i = 0; i < N; i++) if (p[i].x > W || p[i].y > H) { p[i].x = gok(0, W); p[i].y = gok(0, H) }
      bereken()
      if (rustig) teken(0, true)
    },
    vorm: stel,
    aan: function (ja) {
      doek.classList.toggle('uit', !ja)
      clearTimeout(stopKlok)
      if (!ja) { stopKlok = setTimeout(function () { loopt = false }, 900); return }
      if (rustig) { teken(0, true); return }
      if (!loopt) { loopt = true; vorige = performance.now(); requestAnimationFrame(lus) }
    }
  }
})()
