/* De kerstquiz: dia's, bediening, timers en scorebord. Geen afhankelijkheden, en
   alles zit na het laden in het geheugen, dus de quiz loopt door zonder wifi. */
;(function () {
  'use strict'
  var $ = function (s, r) { return (r || document).querySelector(s) }
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)) }
  var veilig = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  var body = document.body, stage = $('#stage'), deck = $('#deck')

  /* ── inhoud ────────────────────────────────────────────────────────────── */
  var RONDES = [
    { titel: ['Blinde', 'kunstenaar'], timer: 60, uitleg: ['Eén iemand tekent geblinddoekt wat wij zeggen.', 'De anderen raden wat het is.', 'Je krijgt één minuut.'] },
    { titel: ['Meesterchef'], timer: 300, uitleg: ['Twee koks per team maken elk apart een amuse.', 'Vier ingrediënten, en niet bij elkaar kijken.', 'Je krijgt vijf minuten.'] },
    { titel: ['Lijn', 'lopen'], uitleg: ['Draai tien toertjes rond je as.', 'Loop daarna over de lijn.', 'Wie het verst raakt, wint.'] },
    { titel: ['Tien', 'kennisvragen'], vragen: true, uitleg: ['Tien vragen, van makkelijk naar moeilijk.', 'Overleg stil en schrijf je antwoord op.', 'Elk juist antwoord is één punt.'] },
    { titel: ['Catwalk'], uitleg: ['Stel een outfit samen die niemand anders heeft.', 'Toon je beste walk.', 'De beste show wint.'] },
    { titel: ['Nabootsen'], uitleg: ['Iedereen van het team beeldt één keer iets uit.', 'De rest van het team raadt.', 'Het team dat er het meest raadt, wint.'] },
    { titel: ['Water in', 'de mond'], timer: 120, uitleg: ['Twee mensen gaan naar voor met water in de mond.', 'Iemand van het andere team probeert hen te doen lachen.', 'Hou je het twee minuten vol?'] }
  ]

  var dias = [] // { html, klas, donker, vorm, stappen, waar }
  var regels = function (r, i) { return r.map(function (t, n) { return '<span class="m" style="--i:' + (n + (i || 0)) + '"><span>' + t + '</span></span>' }).join('') }
  var lijst = function (r) { return '<ul>' + r.map(function (t, n) { return '<li><i class="streep" style="--i:' + (n + 1) + '"></i><span class="op" style="--i:' + (n + 2) + ';display:block">' + t + '</span></li>' }).join('') + '</ul>' }

  dias.push({
    klas: 'titel opening', donker: true, vorm: 'boom', waar: '',
    html: '<p class="label mono op">Kerstavond 2026</p><h1>' + regels(['De', 'kerstquiz']) + '</h1><p class="voet op" style="--i:3"><i class="streep" style="--i:2"></i>Met Kamiel en Lars</p>'
  })
  dias.push({
    klas: 'uitleg', waar: '',
    html: '<h2>' + regels(['Zo werkt het']) + '</h2>' + lijst(['We spelen in teams, zeven rondes lang.', 'Een ronde winnen is drie punten waard, een juiste kennisvraag één.', 'Het team met de meeste punten wint.'])
  })
  RONDES.forEach(function (r, i) {
    var naam = r.titel.join(' '), waar = 'Ronde ' + (i + 1)
    dias.push({ klas: 'titel', donker: true, vorm: 'cijfer' + (i + 1), waar: '', html: '<p class="label mono op">Ronde ' + (i + 1) + ' van 7</p><h1>' + regels(r.titel) + '</h1>' })
    dias.push({ klas: 'uitleg', waar: waar, html: '<h2>' + regels([naam]) + '</h2>' + lijst(r.uitleg) })
    if (r.timer) dias.push({ klas: 'timer', donker: true, vorm: 'sneeuw', waar: waar, timer: r.timer, html: timerHtml(naam, r.timer) })
    if (r.vragen) window.QUIZ_VRAGEN.forEach(function (v, n) {
      dias.push({
        klas: 'kennis', waar: waar, stappen: 1, vorm: 'sneeuw',
        html: '<p class="label mono op">Vraag ' + (n + 1) + ' van 10, ' + v.thema.toLowerCase().replace('belgië', 'België') + '</p><h2 class="vraag"><span class="m" style="--i:1"><span>' + v.vraag + '</span></span></h2>' +
          '<div class="blok" aria-hidden="true"><p class="antwoord"><span class="m"><span>' + v.antwoord + '</span></span></p><p class="extra">' + v.extra + '</p></div>'
      })
    })
  })
  dias.push({
    klas: 'einde', donker: true, stappen: 1, vorm: 'bal', vorm2: 'knal', waar: '',
    html: '<p class="label mono op">Eindstand</p><h1>' + regels(['En de', 'winnaar is']) + '</h1><div class="slot"><p class="winnaar"></p><ol></ol></div>'
  })

  dias.forEach(function (d, n) {
    var el = document.createElement('section')
    el.className = 'dia ' + d.klas
    el.innerHTML = d.html
    if (d.timer) el.dataset.duur = d.timer
    el.setAttribute('aria-hidden', 'true')
    d.el = el; d.n = n; d.stappen = d.stappen || 0
    deck.appendChild(el)
  })

  /* ── maat: het podium vult het hele scherm, wat de verhouding ook is ───── */
  function maat() {
    var w = innerWidth, h = innerHeight, staand = h > w * 1.05
    var s = staand ? Math.min(w / 780, h / 1200) : Math.min(w / 1920, h / 1080)
    stage.style.width = w / s + 'px'
    stage.style.height = h / s + 'px'
    stage.style.transform = 'scale(' + s + ')'
    body.classList.toggle('staand', staand)
    body.classList.toggle('klein', !staand && h < 520)
    Stippen.maat(w / s, h / s, s, staand)
  }

  /* ── navigatie ─────────────────────────────────────────────────────────── */
  var nu = -1, stap = 0
  function toon(n, st) {
    n = Math.max(0, Math.min(dias.length - 1, n))
    var d = dias[n], vorige = dias[nu]
    if (vorige && vorige !== d) {
      vorige.el.classList.remove('nu')
      vorige.el.setAttribute('aria-hidden', 'true')
      if (vorige.klok) vorige.klok.pauze()
    }
    nu = n; stap = Math.min(st || 0, d.stappen)
    d.el.classList.toggle('open', stap > 0)
    d.el.classList.add('nu')
    d.el.removeAttribute('aria-hidden')
    var blok = $('.blok', d.el)
    if (blok) blok.setAttribute('aria-hidden', String(stap === 0))
    if (d.klas === 'einde') vulEinde()
    var donker = !!d.donker || stap > 0
    body.classList.toggle('donker', donker)
    $('meta[name=theme-color]').content = donker ? '#121110' : '#F2F0EB'
    if (donker) Stippen.vorm(stap > 0 && d.vorm2 ? d.vorm2 : d.vorm)
    Stippen.aan(donker)
    $('#waar').textContent = d.waar
    $('#lijn i').style.transform = 'scaleX(' + (n + 1) / dias.length + ')'
    try { history.replaceState(null, '', '#' + (n + 1) + (stap ? '.' + stap : '')) } catch (e) {}
  }
  function volgende() {
    if (stap < dias[nu].stappen) toon(nu, stap + 1)
    else if (nu < dias.length - 1) toon(nu + 1, 0)
  }
  function terug() {
    if (stap > 0) toon(nu, stap - 1)
    else if (nu > 0) toon(nu - 1, dias[nu - 1].stappen)
  }
  function uitHash() {
    var m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash)
    return m ? [m[1] - 1, +m[2] || 0] : [0, 0]
  }

  /* ── volledig scherm en scherm wakker houden ───────────────────────────── */
  var html = document.documentElement
  var kanVol = !!(html.requestFullscreen || html.webkitRequestFullscreen)
  function volScherm() {
    if (!kanVol) return
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else { var b = (html.requestFullscreen || html.webkitRequestFullscreen).call(html); if (b && b.catch) b.catch(function () {}) }
  }
  if (!kanVol) $('[data-doe=scherm]').hidden = true
  var slot = null
  function wakker() {
    if (!navigator.wakeLock || slot || document.visibilityState !== 'visible') return
    navigator.wakeLock.request('screen').then(function (l) { slot = l; l.addEventListener('release', function () { slot = null }) }).catch(function () {})
  }
  document.addEventListener('visibilitychange', wakker)

  /* ── geluid ────────────────────────────────────────────────────────────── */
  var audio = null
  function geluidKlaar() {
    var A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    // anders zwijgt een iPhone die op stil staat
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {}
    try { audio = audio || new A(); if (audio.state !== 'running') audio.resume() } catch (e) {}
  }
  function bel() {
    geluidKlaar()
    if (!audio) return
    var t = audio.currentTime + 0.03
    ;[[784, 0], [988, 0.17], [1319, 0.34], [1319, 0.95]].forEach(function (n) {
      [1, 2.76].forEach(function (boven, i) {
        var o = audio.createOscillator(), g = audio.createGain()
        o.type = 'sine'; o.frequency.value = n[0] * boven
        g.gain.setValueAtTime(0.0001, t + n[1])
        g.gain.exponentialRampToValueAtTime(i ? 0.07 : 0.38, t + n[1] + 0.012)
        g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + (i ? 0.5 : 1.5))
        o.connect(g); g.connect(audio.destination)
        o.start(t + n[1]); o.stop(t + n[1] + 1.6)
      })
    })
  }

  /* ── timers: één gouden stip per seconde ───────────────────────────────── */
  function opKlok(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) }
  function timerHtml(naam, duur) {
    return '<div class="kop op"><p class="naam">' + naam + '</p></div>' +
      '<div class="klok op" style="--i:1" role="timer">' + opKlok(duur) + '</div>' +
      '<div class="op" style="--i:2"><div class="seconden" aria-hidden="true">' + new Array(duur + 1).join('<i></i>') + '</div>' +
      '<div class="rij"><button type="button" class="grootknop hoofd" data-doe="start">Start</button><button type="button" class="grootknop" data-doe="opnieuw">Opnieuw</button></div></div>'
  }
  function Klok(d) {
    var cijfers = $('.klok', d.el), stippen = $$('.seconden i', d.el), knop = $('[data-doe=start]', d.el)
    var rest = d.timer * 1000, eind = 0, tik = 0, laatst = d.timer
    function verf() {
      var s = Math.ceil(rest / 1000)
      cijfers.textContent = s > 0 ? opKlok(s) : 'Tijd!'
      cijfers.classList.toggle('bijna', s <= 10 && s > 0 && s < d.timer)
      cijfers.classList.toggle('gedaan', s === 0)
      if (s !== laatst) {
        stippen.forEach(function (i, n) { i.classList.toggle('weg', n >= s) })
        if (s <= 10 && tik) { cijfers.classList.remove('tik'); void cijfers.offsetWidth; cijfers.classList.add('tik') }
        laatst = s
      }
      knop.textContent = tik ? 'Pauze' : rest === d.timer * 1000 ? 'Start' : rest > 0 ? 'Verder' : 'Nog eens'
    }
    function loop() {
      rest = Math.max(0, eind - Date.now())
      if (rest === 0) { clearInterval(tik); tik = 0; bel() }
      verf()
    }
    this.pauze = function () { if (!tik) return; rest = Math.max(0, eind - Date.now()); clearInterval(tik); tik = 0; verf() }
    this.start = function () { geluidKlaar(); if (rest === 0) rest = d.timer * 1000; eind = Date.now() + rest; clearInterval(tik); tik = setInterval(loop, 100); verf() }
    this.loopt = function () { return !!tik }
    this.wissel = function () { if (tik) this.pauze(); else this.start() }
    this.opnieuw = function () { clearInterval(tik); tik = 0; rest = d.timer * 1000; verf() }
  }
  dias.forEach(function (d) { if (d.timer) d.klok = new Klok(d) })

  /* ── scorebord ─────────────────────────────────────────────────────────── */
  var SLEUTEL = 'kerstquiz.stand', MAX = 6
  var NAMEN = ['Team Kerstman', 'Team Rendier', 'Team Sneeuwman', 'Team Kerstboom', 'Team Kalkoen', 'Team Kerstbal']
  var bord = $('#stand'), teamsEl = $('#teams')
  function lees() {
    try {
      var t = JSON.parse(localStorage.getItem(SLEUTEL))
      if (Array.isArray(t) && t.length >= 2) return t.slice(0, MAX).map(function (x, i) { return { naam: String(x.naam || '').slice(0, 24) || NAMEN[i], punten: Math.max(0, Math.round(+x.punten) || 0) } })
    } catch (e) {}
    return NAMEN.slice(0, 2).map(function (n) { return { naam: n, punten: 0 } })
  }
  var teams = lees()
  function bewaar() {
    try { localStorage.setItem(SLEUTEL, JSON.stringify(teams)) } catch (e) {}
    if (nu >= 0 && dias[nu].klas === 'einde') vulEinde()
  }
  function kop() { return Math.max.apply(null, teams.map(function (t) { return t.punten })) }
  function tekenTeams() {
    teamsEl.dataset.n = teams.length
    teamsEl.innerHTML = teams.map(function (t, i) {
      return '<div class="team" data-i="' + i + '"><div><input type="text" maxlength="24" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="Naam van team ' + (i + 1) + '" value="' + veilig(t.naam) + '">' +
        (teams.length > 2 ? '<button type="button" class="weg mono" data-doe="weg">Weghalen</button>' : '') + '</div>' +
        '<div class="punten" aria-live="polite"></div>' +
        '<div class="plusmin"><button type="button" data-doe="min" aria-label="Een punt minder">−</button><button type="button" data-doe="plus" aria-label="Een punt erbij">+</button></div></div>'
    }).join('')
    $('[data-doe=erbij]').disabled = teams.length >= MAX
    verfPunten()
  }
  function verfPunten(i) {
    var hoogst = kop()
    $$('.team', teamsEl).forEach(function (el, n) {
      var p = $('.punten', el)
      p.textContent = teams[n].punten
      p.classList.toggle('op-kop', hoogst > 0 && teams[n].punten === hoogst)
      if (n === i) { p.classList.remove('wip'); void p.offsetWidth; p.classList.add('wip') }
    })
  }
  function punt(i, v) {
    if (!teams[i]) return
    teams[i].punten = Math.max(0, teams[i].punten + v)
    verfPunten(i); bewaar()
  }
  function standOpen(ja) {
    if (ja === !bord.hidden) return
    if (ja) { teams = lees(); tekenTeams() } else if (document.activeElement) document.activeElement.blur()
    bord.hidden = !ja
    deck.inert = $('#bediening').inert = ja
  }
  // twee tikken voor iets dat je niet terugkrijgt
  function zeker(knop, doe) {
    if (knop.classList.contains('zeker')) { doe(); return }
    var tekst = knop.textContent
    knop.classList.add('zeker'); knop.textContent = 'Zeker? Tik nog eens'
    setTimeout(function () { knop.classList.remove('zeker'); knop.textContent = tekst }, 2500)
  }
  teamsEl.addEventListener('input', function (e) {
    var el = e.target.closest('.team')
    teams[el.dataset.i].naam = e.target.value.trim() || NAMEN[el.dataset.i]
    bewaar()
  })
  teamsEl.addEventListener('focusout', function (e) {
    if (e.target.matches('input')) e.target.value = teams[e.target.closest('.team').dataset.i].naam
  })
  addEventListener('storage', function (e) {
    if (e.key !== SLEUTEL) return
    teams = lees()
    if (!bord.hidden) tekenTeams()
    if (dias[nu].klas === 'einde') vulEinde()
  })

  function vulEinde() {
    var el = dias[dias.length - 1].el, hoogst = kop()
    var rij = teams.slice().sort(function (a, b) { return b.punten - a.punten })
    var eerst = rij.filter(function (t) { return t.punten === hoogst })
    var naam = hoogst === 0 ? 'Nog geen punten' : eerst.length === 1 ? eerst[0].naam : 'Gelijkspel'
    var w = $('.winnaar', el)
    w.textContent = naam
    w.classList.toggle('lang', naam.length > 14)
    var ol = $('ol', el)
    ol.classList.toggle('veel', rij.length > 4)
    ol.innerHTML = rij.map(function (t) { return '<li' + (hoogst > 0 && t.punten === hoogst ? ' class="eerst"' : '') + '><span>' + veilig(t.naam) + '</span><span>' + t.punten + '</span></li>' }).join('')
  }

  /* ── knoppen, toetsen, klikken en vegen ────────────────────────────────── */
  var DOE = {
    vorige: terug, volgende: volgende, scherm: volScherm,
    stand: function () { standOpen(true) }, sluit: function () { standOpen(false) },
    start: function () { dias[nu].klok.wissel() }, opnieuw: function () { dias[nu].klok.opnieuw() },
    plus: function (k) { punt(+k.closest('.team').dataset.i, 1) },
    min: function (k) { punt(+k.closest('.team').dataset.i, -1) },
    erbij: function () {
      if (teams.length >= MAX) return
      var vrij = NAMEN.filter(function (n) { return !teams.some(function (t) { return t.naam === n }) })
      teams.push({ naam: vrij[0], punten: 0 }); bewaar(); tekenTeams()
    },
    weg: function (k) { zeker(k, function () { teams.splice(+k.closest('.team').dataset.i, 1); bewaar(); tekenTeams() }) },
    nul: function (k) { zeker(k, function () { teams.forEach(function (t) { t.punten = 0 }); bewaar(); tekenTeams() }) }
  }

  var geveegd = 0, laatsteKlik = 0, begin = null
  document.addEventListener('click', function (e) {
    wakker()
    if (Date.now() - geveegd < 400) return
    var knop = e.target.closest('button')
    if (knop) {
      if (knop.disabled) return
      if (e.detail > 0) knop.blur() // spatie moet daarna gewoon "volgende" blijven
      if (knop.dataset.doe === 'volgende') { if (Date.now() - laatsteKlik < 350) return; laatsteKlik = Date.now() }
      if (DOE[knop.dataset.doe]) DOE[knop.dataset.doe](knop)
      return
    }
    if (!bord.hidden || e.target.closest('#bediening')) return
    // naast de knop klikken mag een lopende timer niet wegduwen
    if (dias[nu].klok && dias[nu].klok.loopt()) return
    // een dubbelklik mag het antwoord niet meteen verklappen
    if (Date.now() - laatsteKlik < 350) return
    laatsteKlik = Date.now()
    volgende()
  })
  document.addEventListener('pointerdown', function (e) { begin = e.pointerType === 'mouse' || !e.isPrimary ? null : { x: e.clientX, y: e.clientY } })
  document.addEventListener('pointerup', function (e) {
    if (!begin || !e.isPrimary) return
    var dx = e.clientX - begin.x, dy = e.clientY - begin.y
    begin = null
    if (!bord.hidden || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.3) return
    geveegd = Date.now()
    if (dx < 0) volgende(); else terug()
  })
  document.addEventListener('pointercancel', function () { begin = null })

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.target.matches('input')) { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.target.blur() } return }
    var toets = e.key.length === 1 ? e.key.toLowerCase() : e.key
    if (toets === 'f') { if (!e.repeat) volScherm(); return }
    if (toets === 's') { if (!e.repeat) standOpen(bord.hidden); return }
    if (!bord.hidden) {
      // 1 tot 6 geeft een punt, met shift gaat er een punt af (ook op azerty)
      var m = /^(?:Digit|Numpad)([1-6])$/.exec(e.code)
      if (toets === 'Escape') standOpen(false)
      else if (m) punt(m[1] - 1, e.shiftKey ? -1 : 1)
      return
    }
    if ((toets === ' ' || toets === 'Enter') && e.target.closest('button')) return
    if (toets === ' ' && dias[nu].klok && dias[nu].klok.loopt()) { e.preventDefault(); if (!e.repeat) dias[nu].klok.pauze(); return }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].indexOf(toets) >= 0) { e.preventDefault(); if (!e.repeat) (toets === ' ' && e.shiftKey ? terug : volgende)() }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].indexOf(toets) >= 0) { e.preventDefault(); if (!e.repeat) terug() }
    else if (toets === 'Home') toon(0, 0)
    else if (toets === 'End') toon(dias.length - 1, 0)
    else if (toets === 't' && dias[nu].klok && !e.repeat) dias[nu].klok.wissel()
    else if (toets === 'r' && dias[nu].klok) dias[nu].klok.opnieuw()
    wakker()
  })

  // muis even stil: knoppen en pijl verdwijnen van het grote scherm
  var rust = 0
  function beweeg(e) {
    body.classList.remove('stil')
    clearTimeout(rust)
    if (!e || e.pointerType === 'mouse') rust = setTimeout(function () { if (matchMedia('(hover: hover)').matches) body.classList.add('stil') }, 2800)
  }
  document.addEventListener('pointermove', beweeg)
  document.addEventListener('pointerdown', beweeg)
  document.addEventListener('focusin', function () { beweeg() })

  addEventListener('resize', maat)
  addEventListener('hashchange', function () { var h = uitHash(); toon(h[0], h[1]) })

  function begin_() { maat(); var h = uitHash(); toon(h[0], h[1]); beweeg(); wakker() }
  // het cijfer in stippen heeft het lettertype nodig
  var klaar = false, eens = function () { if (!klaar) { klaar = true; begin_() } }
  document.fonts.load('700 40px "Instrument Sans"', '1234567').then(eens, eens)
  setTimeout(eens, 1500)

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/quiz/sw.js', { scope: '/quiz' }).catch(function () {})
})()
