/* TiTi – plan, shop, enjoy. Data lives in browser storage on this device; v2 can keep it in step with another phone (see js/sync.js). */
'use strict';
(function () {
  var VERSION = 'v8.5';
  var KEY = 'titi-v1';
  var app = document.getElementById('app');
  var secBy = {}, itemBy = {};
  var BILL = window.TITI_BILL, SCAN = window.TITI_SCAN || null, UPLOAD = window.TITI_UPLOAD || null;

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é/g, 'e').trim(); }
  function hasWord(n, w) {
    w = norm(w.replace(/_/g, ' '));
    var re = new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (w.length <= 3 ? '(s|es)?($|[^a-z])' : ''));
    return re.test(n);
  }
  // German compound words: the last part names the thing (Vollmilch = milk). Needs 4+ letters; a few false friends are skipped.
  var NO_SPLIT = ['schwein', 'schweine'];
  function compoundWord(n, w) {
    w = norm(w);
    if (w.length < 4 || /[^a-z]/.test(w)) return false;
    var ts = n.split(/[^a-z]+/);
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i];
      if (t.length > w.length && NO_SPLIT.indexOf(t) === -1 && (t.slice(-w.length) === w || t.slice(-w.length - 1, -1) === w)) return true;
    }
    return false;
  }
  function autoPic(name) {
    var n = norm(name);
    if (!n) return '';
    for (var i = 0; i < PIC_WORDS.length; i++) {
      var ws = PIC_WORDS[i][1].split(' ');
      for (var j = 0; j < ws.length; j++) if (hasWord(n, ws[j])) return PIC_WORDS[i][0];
    }
    var best = '', bl = 0;
    PIC_WORDS.forEach(function (e) { e[1].split(' ').forEach(function (w) { var wn = norm(w); if (wn.length > bl && compoundWord(n, wn)) { best = e[0]; bl = wn.length; } }); });
    return best;
  }
  // Section words map straight to a picture id.
  function autoSecPic(name) {
    var n = norm(name);
    if (!n) return '';
    for (var i = 0; i < SEC_WORDS.length; i++) { var ws = SEC_WORDS[i][1].split(' '); for (var j = 0; j < ws.length; j++) if (hasWord(n, ws[j])) return SEC_WORDS[i][0]; }
    return '';
  }
  // Loose matching for suggestions: plural, prefix and one-letter typos.
  function lev1(a, b) {
    if (a === b) return true;
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    var i = 0, j = 0, e = 0;
    while (i < la && j < lb) {
      if (a.charAt(i) === b.charAt(j)) { i++; j++; continue; }
      if (++e > 1) return false;
      if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
    }
    return e + (la - i) + (lb - j) <= 1;
  }
  function tokens(str) { return norm(str.replace(/_/g, ' ')).split(/[^a-z]+/).filter(function (w) { return w.length >= 3; }); }
  function suggest(name, isSection) {
    var ts = tokens(name || '');
    if (!ts.length) return [];
    var src = [], i;
    PIC_WORDS.forEach(function (e) { src.push([e[0], tokens(e[1]), 1]); });
    SEC_WORDS.forEach(function (e) { src.push([e[0], tokens(e[1]), isSection ? 1.1 : 0.7]); });
    S.items.forEach(function (c) { src.push([picOfItemStored(c), tokens(c.name + ' ' + (c.alias || '')), 0.9]); });
    PIC_IDS.forEach(function (id) { src.push([id, tokens(id.replace(/-/g, ' ')), 0.6]); });
    var score = {}, order = [];
    src.forEach(function (e) {
      var best = 0;
      ts.forEach(function (t) {
        e[1].forEach(function (w) {
          var v = 0;
          if (w === t || w + 's' === t || t + 's' === w) v = 5;
          else if (t.length >= 4 && w.length >= 4 && (w.indexOf(t) === 0 || t.indexOf(w) === 0)) v = 3;
          else if (t.length >= 5 && w.length >= 4 && lev1(t, w)) v = 2;
          if (v > best) best = v;
        });
      });
      if (best) { var sc = best * e[2]; if (!(e[0] in score)) { score[e[0]] = 0; order.push(e[0]); } if (sc > score[e[0]]) score[e[0]] = sc; }
    });
    order.sort(function (x, y) { return score[y] - score[x]; });
    var good = order.filter(function (p) { return p.indexOf('generic-') !== 0; });
    return good.slice(0, 6);
  }
  // The section where the catalogue keeps the closest known item (used to pre-select the section for a new item).
  function guessSec(name) {
    var p = autoPic(name) || suggest(name, false)[0];
    if (!p) return '';
    var cnt = {}, best = '';
    S.items.forEach(function (c) { if (secBy[c.sec] && picOfItemStored(c) === p) { cnt[c.sec] = (cnt[c.sec] || 0) + 1; if (!best || cnt[c.sec] > cnt[best]) best = c.sec; } });
    return best;
  }
  // Names that found no picture or word match are kept on this device so the list can be copied and shared privately.
  function noteUnmatched(name, isSec) {
    if (autoPic(name) || (isSec && autoSecPic(name))) return;
    var k = norm(name);
    S.unmatched = S.unmatched || [];
    if (S.unmatched.some(function (x) { return norm(x.n) === k && !!x.s === !!isSec; })) return;
    S.unmatched.push({ n: name, s: isSec ? 1 : 0 });
    if (S.unmatched.length > 100) S.unmatched.shift();
  }
  function unmatchedText() { return (S.unmatched || []).map(function (x) { return x.n + (x.s ? ' (section)' : ''); }).join('\n'); }
  function picOfItemStored(c) { return c.pic || (PIC_IDS.indexOf(c.id) !== -1 ? c.id : '') || autoPic(c.name) || 'generic-basket'; }
  // The picture the sheet shows and saves: chosen, exact name match, loose suggestion, then the section's picture.
  function sheetPic(sh) {
    if (sh.pic) return sh.pic;
    var isItem = sh.kind === 'item';
    return autoPic(sh.name) || (!isItem && autoSecPic(sh.name)) || suggest(sh.name, !isItem)[0] || (isItem ? secPicOf(sh.sec) : '') || 'generic-basket';
  }
  function sheetHint(sh) {
    if (sh.pic) return 'Chosen by you';
    var isItem = sh.kind === 'item';
    if (autoPic(sh.name) || (!isItem && autoSecPic(sh.name))) return 'Matched from the name';
    if (suggest(sh.name, !isItem).length) return 'Suggested from the name';
    return isItem ? 'From the section' : 'Default';
  }
  function suggHtml(sh) {
    var sg = suggest(sh.name, sh.kind === 'section');
    if (!sg.length) return '';
    return '<div class="lbl"><span>Suggested pictures</span></div><div class="pgrid sugg">' + sg.map(function (p) { return '<button data-act="setpic" data-pic="' + p + '" aria-pressed="' + (sh.pic === p) + '" aria-label="Picture ' + p.replace(/-/g, ' ') + '">' + pic(p) + '</button>'; }).join('') + '</div>';
  }
  function gridHtml(sh) {
    var q = tokens(sh.pq || ''), ids = PIC_IDS;
    if (q.length) ids = PIC_IDS.filter(function (id) {
      var hay = tokens(id.replace(/-/g, ' ')).concat(PIC_WORDS.filter(function (e) { return e[0] === id; }).reduce(function (a, e) { return a.concat(tokens(e[1])); }, []));
      return q.every(function (t) { return hay.some(function (w) { return w.indexOf(t) === 0 || (t.length >= 5 && lev1(t, w)); }); });
    });
    if (!ids.length) return '<div class="empty" style="padding:14px">No picture matches that word.</div>';
    return ids.map(function (p) { return '<button data-act="setpic" data-pic="' + p + '" aria-pressed="' + (sh.pic === p) + '" aria-label="Picture ' + p.replace(/-/g, ' ') + '">' + pic(p) + '</button>'; }).join('');
  }
  function secPicOf(id) { var s = secBy[id]; if (s && s.pic) return s.pic; for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i][0] === id) return SECTIONS[i][2]; return 'generic-basket'; }
  function picOfItem(c) { return c.pic || (PIC_IDS.indexOf(c.id) !== -1 ? c.id : '') || autoPic(c.name) || secPicOf(c.sec) || 'generic-basket'; }
  function picOfSec(s) { return s.pic || autoPic(s.name) || autoSecPic(s.name) || 'generic-basket'; }
  function pic(id) { return '<span class="pic" aria-hidden="true"><img src="img/' + esc(id) + '.webp" alt="" loading="lazy" decoding="async" data-pic="' + esc(id) + '"></span>'; }
  var FALLBACK_EMOJI = '🛒'; // last fallback, shown only when a picture file cannot be loaded

  // ---------- units ----------
  function autoUnits(name, sec) {
    var n = norm(name);
    for (var i = 0; i < UNIT_RULES.length; i++) for (var j = 0; j < UNIT_RULES[i][0].length; j++) if (n && hasWord(n, UNIT_RULES[i][0][j])) return UNIT_RULES[i][1].slice();
    var bu = null, ul = 0;
    UNIT_RULES.forEach(function (r) { r[0].forEach(function (w) { var wn = norm(w); if (n && wn.length > ul && compoundWord(n, wn)) { bu = r[1]; ul = wn.length; } }); });
    if (bu) return bu.slice();
    return (SEC_UNITS[sec] || ['pc']).slice();
  }
  function unitsFor(c) { return (c.units && c.units.length) ? c.units : autoUnits(c.name, c.sec); }
  function fmtQty(q, u) { return (Math.round(q * 10) / 10) + ' ' + u; }
  function snap(q, u) { var st = STEPS[u], best = st[0]; st.forEach(function (x) { if (Math.abs(x - q) <= Math.abs(best - q)) best = x; }); return best; }
  function smartDefault(c) {
    var allowed = unitsFor(c), seen = [], h = S.history;
    for (var i = 0; i < h.length && seen.length < 5; i++) {
      h[i].items.forEach(function (x) { if (x[0] === c.name && seen.length < 5 && allowed.indexOf(x[3] || 'pc') !== -1) seen.push({ q: x[1], u: x[3] || 'pc' }); });
    }
    if (!seen.length) return { q: FIRST[allowed[0]], u: allowed[0] };
    var count = {}; seen.forEach(function (e) { count[e.u] = (count[e.u] || 0) + 1; });
    var unit = seen[0].u; Object.keys(count).forEach(function (u) { if (count[u] > count[unit]) unit = u; });
    var qs = seen.filter(function (e) { return e.u === unit; }).map(function (e) { return e.q; });
    return { q: snap(qs.reduce(function (a, b) { return a + b; }, 0) / qs.length, unit), u: unit };
  }

  // ---------- state ----------
  var SYNC = window.TITI_SYNC || null;
  var S = load();
  var U = { tab: 'plan', section: null, query: '', editing: false, sheet: null, menu: false, flash: '', openDay: -1, sub: null };
  function fresh() {
    return { v: 1, secs: SECTIONS.map(function (s) { return { id: s[0], name: s[1], pic: s[2] }; }),
      items: ITEMS.map(function (r) { return { id: r[0], name: r[1], sec: r[2], alt: r[3], alias: r[4], pic: PIC_IDS.indexOf(r[0]) !== -1 ? r[0] : (r[5] || '') }; }),
      sel: {}, picked: {}, history: [], mode: { pizza: 'ready', burger: 'ready' }, mealAdded: {}, meals: [], unmatched: [], learn: {}, pref: { de: true } };
  }
  // New built-in sections and items (added in later versions) are merged into saved data once; deleted or edited ones are never touched.
  function mergeCatalogue(s) {
    var known = s.known;
    if (!known) known = { s: SECTIONS.map(function (r) { return r[0]; }).filter(function (i) { return V11.secs.indexOf(i) === -1; }), i: ITEMS.map(function (r) { return r[0]; }).filter(function (i) { return V11.items.indexOf(i) === -1; }) };
    var haveS = {}, haveI = {};
    s.secs.forEach(function (x) { haveS[x.id] = 1; }); s.items.forEach(function (x) { haveI[x.id] = 1; });
    SECTIONS.forEach(function (r) {
      if (known.s.indexOf(r[0]) !== -1 || haveS[r[0]]) return;
      var sec = { id: r[0], name: r[1], pic: r[2] }, at = -1;
      s.secs.forEach(function (x, k) { if (at < 0 && x.id === 'household') at = k; });
      if (at < 0) s.secs.push(sec); else s.secs.splice(at, 0, sec);
      haveS[r[0]] = 1;
    });
    ITEMS.forEach(function (r) {
      if (known.i.indexOf(r[0]) !== -1 || haveI[r[0]]) return;
      if (s.items.some(function (x) { return norm(x.name) === norm(r[1]); })) return; // the user's own item stays, no second copy
      var sec = haveS[r[2]] ? r[2] : (haveS.other ? 'other' : s.secs[0].id);
      s.items.push({ id: r[0], name: r[1], sec: sec, alt: r[3], alias: r[4], pic: PIC_IDS.indexOf(r[0]) !== -1 ? r[0] : (r[5] || '') });
      haveI[r[0]] = 1;
    });
    s.known = { s: SECTIONS.map(function (r) { return r[0]; }), i: ITEMS.map(function (r) { return r[0]; }) };
  }
  // The user's own meals and changes to built-in ones. A record is never removed: deleting marks it, "reset" brings a built-in back.
  function cleanMeal(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(r.id)) return null;
    var ids = function (a) { return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }).slice(0, 100) : []; };
    var m = { id: r.id };
    if (r.del) { m.del = true; return m; }
    if (r.reset) { m.reset = true; return m; }
    m.name = String(r.name || '').slice(0, 60); m.pic = PIC_IDS.indexOf(r.pic) !== -1 ? r.pic : ''; m.two = !!r.two;
    m.rest = ids(r.rest); m.scratch = ids(r.scratch); m.ready = ids(r.ready);
    return m;
  }
  var NEEDREC, FRESH;
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || !Array.isArray(s.secs) || !Array.isArray(s.items)) { s = fresh(); NEEDREC = true; FRESH = true; }
    else if (!Array.isArray(s.history) || !s.history.length) NEEDREC = true;
    return normalise(s);
  }
  function normalise(s) {
    mergeCatalogue(s);
    s.schema = 2;
    s.sel = s.sel || {}; s.picked = s.picked || {}; s.history = s.history || []; s.mode = s.mode || { pizza: 'ready', burger: 'ready' }; s.mealAdded = s.mealAdded || {}; s.unmatched = s.unmatched || []; s.learn = s.learn || {}; s.pref = s.pref || { de: true };
    s.meals = (Array.isArray(s.meals) ? s.meals : []).map(cleanMeal).filter(Boolean);
    return s;
  }
  var SAVEFAIL = false;
  function save(quiet) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); SAVEFAIL = false; }
    catch (e) { // storage full or blocked: keep working in memory, but say so once
      if (!SAVEFAIL) { SAVEFAIL = true; setTimeout(function () { say('Could not save on this phone. Storage may be full.'); render(); }, 0); }
    }
    mirrorSoon();
    if (!quiet && SYNC) SYNC.changed();
  }
  // v4.1 safe copy: the same data is also kept in IndexedDB, so a damaged or emptied main copy can be put back automatically.
  var MIRROR = { state: 'unknown', at: 0, timer: 0, hold: !!NEEDREC };
  function idb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('none')); return; }
      var r; try { r = indexedDB.open('titi'); } catch (e) { rej(e); return; }
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('state')) r.result.createObjectStore('state'); };
      r.onblocked = function () { rej(new Error('blocked')); };
      r.onsuccess = function () {
        var db = r.result;
        db.onversionchange = function () { db.close(); };
        if (db.objectStoreNames.contains('state')) { res(db); return; }
        // the database exists without its store (created by something else): add the store with a version bump
        var v = db.version + 1; db.close();
        var r2; try { r2 = indexedDB.open('titi', v); } catch (e) { rej(e); return; }
        r2.onupgradeneeded = function () { if (!r2.result.objectStoreNames.contains('state')) r2.result.createObjectStore('state'); };
        r2.onblocked = function () { rej(new Error('blocked')); };
        r2.onsuccess = function () { r2.result.onversionchange = function () { r2.result.close(); }; res(r2.result); };
        r2.onerror = function () { rej(r2.error || new Error('idb')); };
      };
      r.onerror = function () { rej(r.error || new Error('idb')); };
    });
  }
  function mirrorPut(text, key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx; try { tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(text, key || 'main'); } catch (e) { db.close(); rej(e); return; }
        tx.oncomplete = function () { db.close(); res(); };
        tx.onerror = tx.onabort = function () { db.close(); rej(tx.error || new Error('idb')); };
      });
    });
  }
  function mirrorGet(key) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var rq; try { rq = db.transaction('state', 'readonly').objectStore('state').get(key || 'main'); } catch (e) { db.close(); rej(e); return; }
        rq.onsuccess = function () { db.close(); res(rq.result || null); };
        rq.onerror = function () { db.close(); rej(rq.error || new Error('idb')); };
      });
    });
  }
  function protRefresh() { if (U.tab === 'settings' && !U.sub && (!U.sheet || (U.sheet.kind === 'sync' && U.sheet.step === 'more'))) render(); }
  function mirrorSoon() {
    clearTimeout(MIRROR.timer);
    // never overwrite the safe copy with an empty state before the recovery check has read it
    if (MIRROR.hold && !S.history.length) return;
    MIRROR.timer = setTimeout(function () {
      var was = MIRROR.state;
      mirrorPut(JSON.stringify(S)).then(function () { MIRROR.state = 'ok'; MIRROR.at = Date.now(); if (was !== 'ok') protRefresh(); }, function () { MIRROR.state = 'off'; if (was !== 'off') protRefresh(); });
    }, 300);
  }
  function recoverFromMirror() {
    if (!NEEDREC) return;
    MIRROR.hold = true;
    var release = function () { if (MIRROR.hold) { MIRROR.hold = false; mirrorSoon(); } };
    mirrorGet().then(function (text) {
      if (MIRROR.state === 'unknown') { MIRROR.state = 'ok'; protRefresh(); }
      if (!text) { release(); return; }
      var m; try { m = JSON.parse(text); } catch (e) { release(); return; }
      if (!m || !Array.isArray(m.secs) || !Array.isArray(m.items) || !Array.isArray(m.history) || !m.history.length) { release(); return; }
      if (S.history.length || MIRROR.restored) { release(); return; } // trips already arrived (shared list or a backup file): keep them
      var sel = S.sel, picked = S.picked, started = Object.keys(sel).length > 0;
      MIRROR.hold = false;
      S = normalise(m);
      if (started) { S.sel = sel; S.picked = picked; } // what the person already ticked on this copy stays on top
      index(); if (U.welcome) endWelcome(); save(); say('Your trips were restored from the safe copy on this phone'); render();
      mirrorGet('meta').then(function (mt) {
        try { var o = JSON.parse(mt || 'null'), cur = meta(); if (o && typeof o === 'object' && typeof o.backup === 'number' && typeof cur.backup !== 'number') { cur.backup = o.backup; localStorage.setItem('titi-meta', JSON.stringify(cur)); protRefresh(); } } catch (e) { /* ignore */ }
      }, function () { /* ignore */ });
    }, function () { MIRROR.state = 'off'; protRefresh(); /* the hold stays: nothing is written until this copy has trips of its own */ });
  }
  var PERSIST = 'unknown';
  function askPersist() {
    try {
      if (!navigator.storage || !navigator.storage.persist) { PERSIST = 'no'; return; }
      var done = function (ok) { PERSIST = ok ? 'yes' : 'no'; protRefresh(); };
      (navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false)).then(function (p) { return p ? true : navigator.storage.persist(); }).then(done, function () { PERSIST = 'no'; });
    } catch (e) { PERSIST = 'no'; }
  }
  function meta() { try { var m = JSON.parse(localStorage.getItem('titi-meta') || '{}'); return m && typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch (e) { return {}; } }
  function setMeta(k, v) { var m = meta(), t; m[k] = v; t = JSON.stringify(m); try { localStorage.setItem('titi-meta', t); } catch (e) { /* ignore */ } mirrorPut(t, 'meta').then(null, function () { /* the safe copy is optional */ }); }
  function index() { secBy = {}; itemBy = {}; S.secs.forEach(function (s) { secBy[s.id] = s; }); S.items.forEach(function (c) { itemBy[c.id] = c; }); }
  index();
  function uid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  var flashTimer = 0;
  function say(t) { U.flash = t; clearTimeout(flashTimer); flashTimer = setTimeout(function () { U.flash = ''; render(); }, 2200); }

  // ---------- icons ----------
  var I = {
    coin: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.6-.8-1.6-1.2-2.8-1.2-1.6 0-2.7.8-2.7 2s1 1.7 2.7 2 2.7.8 2.7 2-1.1 2-2.7 2c-1.2 0-2.2-.4-2.8-1.2M12 6.5V8m0 8v1.5"/></svg>',
    clear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    shield: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    pencil: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
    back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--onAccent)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
    right: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    cal: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="var(--title)" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    cart: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11h10.8L21 7H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/></svg>',
    dots: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
    home: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11L12 4l8.5 7v9h-5.5v-6h-6v6H3.5z"/></svg>',
    meals: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M17 3c-2 2-3 4.5-3 7h3v11"/></svg>',
    gear: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    sync: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.5-5.8L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.5 5.8L4 15.5"/><path d="M4 20v-4.5h4.5"/></svg>',
    hist: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    leaf: '<svg class="leaf" viewBox="0 0 54 70" aria-hidden="true"><path d="M2 66C6 36 22 12 50 4c0 30-14 54-48 62z" fill="var(--leaf)" opacity=".55"/><path d="M4 64C14 44 28 26 46 10" fill="none" stroke="var(--leaf)" stroke-width="1.6" opacity=".8"/></svg>'
  };
  function ring(size, pct, text, sub) {
    var r = size * 0.42, c = 2 * Math.PI * r, h = size / 2;
    return '<span class="ring" style="width:' + size + 'px;height:' + size + 'px"><svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="var(--ringFill)" stroke="var(--ringTrack)" stroke-width="6"/><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="var(--ring)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (c * pct).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + h + ' ' + h + ')"/></svg><span class="c"><span style="font-size:' + Math.round(size / 4) + 'px">' + esc(text) + '</span><small>' + esc(sub) + '</small></span></span>';
  }

  // ---------- derived ----------
  function selIds() { return S.items.filter(function (c) { return S.sel[c.id]; }); }
  function secItems(id) { return S.items.filter(function (c) { return c.sec === id; }); }
  function qtyLabel(id) { var s = S.sel[id]; return s ? fmtQty(s.q, s.u) : ''; }
  function unown(id) { Object.keys(S.mealAdded).forEach(function (k) { S.mealAdded[k] = S.mealAdded[k].filter(function (x) { return x !== id; }); if (!S.mealAdded[k].length) delete S.mealAdded[k]; }); }
  function countWord(n) { return n + (n === 1 ? ' item' : ' items'); }
  function mealOnly(m) { var keep = {}; Object.keys(S.mealAdded).forEach(function (k) { if (k !== m.id) S.mealAdded[k].forEach(function (x) { keep[x] = true; }); }); return mealIds(m).filter(function (i) { return !keep[i]; }); }
  function mealIds(m) { return (S.mealAdded[m.id] || []).filter(function (i) { return S.sel[i]; }); }
  function setSel(c, on) { if (on) { if (!S.sel[c.id]) { var d = smartDefault(c); S.sel[c.id] = { q: d.q, u: d.u }; } } else { delete S.sel[c.id]; delete S.picked[c.id]; unown(c.id); } }
  function deOf(c) { return c.de !== undefined ? c.de : (DE[c.id] || ''); }
  function matches(c, q) { var n = norm(q); return norm(c.name).indexOf(n) !== -1 || norm(c.alias).indexOf(n) !== -1 || norm(c.alt).indexOf(n) !== -1 || norm(deOf(c)).indexOf(n) !== -1; }
  function tint(i) { var t = TINTS[i % TINTS.length]; return '--tbg:' + t[0] + ';--tb:' + t[1] + ';--tbgd:' + t[2] + ';--tbd:' + t[3]; }
  function tintDark(i) { var t = TINTS[i % TINTS.length]; return t; }

  // ---------- views ----------
  function viewHome() {
    return '<header class="homehead"><img src="icons/logo-mark.png" alt=""><div><div class="serif t">TiTi</div><div class="s">Plan · Shop · Enjoy</div></div><span class="saved">' + esc(syncLabel()) + '</span></header>';
  }
  function viewPageHead(title, opts) {
    opts = opts || {};
    return '<header class="pagehead"><div class="row"><button class="rbtn" style="color:var(--text)" data-act="back" aria-label="Back">' + I.back + '</button><h1 class="serif">' + esc(title) + '</h1>' +
      (opts.editOnly ? '<div class="pair"><button class="rbtn' + (U.editing ? ' on' : '') + '" data-act="edit" aria-pressed="' + U.editing + '" aria-label="' + (U.editing ? 'Finish editing' : 'Edit') + '">' + I.pencil + '</button></div>' : opts.tools ? '<div class="pair"><button class="rbtn" data-act="add" aria-label="' + esc(opts.addAria) + '">' + I.plus + '</button><button class="rbtn' + (U.editing ? ' on' : '') + '" data-act="edit" aria-pressed="' + U.editing + '" aria-label="' + (U.editing ? 'Finish editing' : 'Edit') + '">' + I.pencil + '</button></div>' : '<span class="spacer"></span>') +
      '</div>' + (opts.sub ? '<span class="sub">' + esc(opts.sub) + '</span>' : '') + '</header>';
  }
  function rowItem(c, showSec) {
    var on = !!S.sel[c.id], sub = c.alt || '', ed = !!U.editing, de = S.pref.de !== false ? deOf(c) : ''; // in edit mode the pencil is the action: no tick box, no highlight
    if (showSec && secBy[c.sec]) sub = (sub ? sub + ' · ' : '') + secBy[c.sec].name;
    var h = '<div class="irow' + (on && !ed ? ' on' : '') + '" data-row="' + esc(c.id) + '">' + (ed ? '' : '<button class="chk" data-act="toggle" data-id="' + esc(c.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove ' : 'Add ') + esc(c.name) + (on ? ' from this week' : ' to this week') + '"><span>' + (on ? I.check : '') + '</span></button>') +
      '<div class="tx"><div class="nm">' + esc(c.name) + '</div>' + (de ? '<div class="de">' + esc(de) + '</div>' : '') + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>';
    if (U.editing) h += '<button class="ebtn" data-act="edititem" data-id="' + esc(c.id) + '" aria-label="Edit ' + esc(c.name) + '">' + I.pencil + '</button>';
    else if (on) h += qtySelect(c);
    return h + pic(picOfItem(c)) + '</div>';
  }
  function qtySelect(c) {
    var s = S.sel[c.id], cur = s.q + '|' + s.u, found = false, groups = '';
    unitsFor(c).forEach(function (u) {
      var o = STEPS[u].map(function (q) { var v = q + '|' + u; if (v === cur) found = true; return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + fmtQty(q, u) + '</option>'; }).join('');
      groups += '<optgroup label="' + UNIT_NAME[u] + '">' + o + '</optgroup>';
    });
    if (!found) groups = '<option value="' + esc(cur) + '" selected>' + esc(fmtQty(s.q, s.u)) + '</option>' + groups;
    return '<label class="qty"><span class="sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Amount of ' + esc(c.name) + '</span><select data-qty="' + esc(c.id) + '" aria-label="Amount of ' + esc(c.name) + '">' + groups + '</select>' + I.chev + '</label>';
  }
  function weekStats() { var all = selIds(), done = all.filter(function (c) { return S.picked[c.id]; }).length; return { n: all.length, done: done }; }
  // A two-column picture card: + adds the item, then the tick takes it off again and the amount sits beside it.
  function itemCard(c) {
    var on = !!S.sel[c.id], ed = !!U.editing, de = S.pref.de !== false ? deOf(c) : '';
    var h = '<div class="irow card' + (on && !ed ? ' on' : '') + '" data-row="' + esc(c.id) + '">' + pic(picOfItem(c)) +
      '<div class="tx"><div class="nm">' + esc(c.name) + '</div>' + (de ? '<div class="de">' + esc(de) + '</div>' : '') + (c.alt ? '<div class="sub">' + esc(c.alt) + '</div>' : '') + '</div><div class="foot">';
    if (ed) h += '<button class="ebtn" data-act="edititem" data-id="' + esc(c.id) + '" aria-label="Edit ' + esc(c.name) + '">' + I.pencil + '</button>';
    else h += '<button class="chk" data-act="toggle" data-id="' + esc(c.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove ' : 'Add ') + esc(c.name) + (on ? ' from this week' : ' to this week') + '"><span>' + (on ? I.check : I.plus) + '</span></button>' + (on ? qtySelect(c) : '');
    return h + '</div></div>';
  }
  // Items that were on the most trips.
  function buyOften() {
    var n = {}, order = [];
    S.history.forEach(function (d) {
      var seen = {};
      (d.items || []).forEach(function (x) { var id = tripIdOf(x); if (!id || !itemBy[id] || seen[id]) return; seen[id] = true; if (!n[id]) { n[id] = 0; order.push(id); } n[id]++; });
    });
    return order.sort(function (a, b) { return n[b] - n[a]; }).slice(0, 4).map(function (id) { return itemBy[id]; });
  }
  var HERO = ['tomatoes', 'bananas', 'bread', 'broccoli', 'milk'];
  function viewPlan() {
    var h = '';
    if (U.section) {
      var sec = secBy[U.section];
      if (!sec) { U.section = null; return viewPlan(); }
      var rows = secItems(sec.id);
      h += viewPageHead(sec.name, { tools: true, addAria: 'Add item to ' + sec.name, sub: rows.length + (rows.length === 1 ? ' item' : ' items') });
      h += '<div class="secchips" role="group" aria-label="Sections">' + S.secs.map(function (s) { return '<button data-act="chip" data-id="' + esc(s.id) + '" aria-pressed="' + (s.id === sec.id) + '">' + esc(s.name) + '</button>'; }).join('') + '</div>';
      h += '<main>' + (U.editing ? '<div class="hint">Edit mode · tap the pencil on an item to rename it, change its picture, unit or section</div>' : '');
      if (!rows.length) h += '<div class="empty">No items in this section yet. Tap + to add one.</div>';
      h += '<div class="list">' + rows.map(function (c) { return rowItem(c, false); }).join('') + '</div></main>';
      return h;
    }
    h += viewHome();
    var q = U.query.trim();
    h += '<main><div class="search"><div class="box"><label class="bl">' + I.search + '<input id="q" type="search" enterkeyhint="search" placeholder="Search any item..." aria-label="Search any item" value="' + esc(U.query) + '" autocomplete="off" autocapitalize="off"></label>' + (U.query ? '<button type="button" class="clr" data-act="clearq" aria-label="Clear search"><span>' + I.clear + '</span></button>' : '') + '</div>' +
      '<button class="rbtn" data-act="add" aria-label="' + (q ? 'Add new item' : 'Add section') + '" style="box-shadow:var(--shadow)">' + I.plus + '</button>' +
      '<button class="rbtn' + (U.editing ? ' on' : '') + '" data-act="edit" aria-pressed="' + U.editing + '" aria-label="' + (U.editing ? 'Finish editing' : 'Edit') + '" style="box-shadow:var(--shadow)">' + I.pencil + '</button></div>';
    if (q) {
      var res = S.items.filter(function (c) { return matches(c, q); });
      if (!res.length) h += '<button class="add" data-act="addnew">+ Add “' + esc(q) + '” as a new item</button>';
      else h += '<div class="list">' + res.map(function (c) { return rowItem(c, true); }).join('') + '</div>';
      return h + '</main>';
    }
    var st = weekStats();
    if (!U.editing) {
      h += '<button class="week" data-act="openshop"><span class="wtx"><span class="wt serif">This Week</span><span class="ws">' + (st.n ? st.n + ' items · ' + st.done + ' shopped' : 'Nothing planned yet') + '</span><span class="open">Open list ' + I.right + '</span></span>' +
        '<span class="art" aria-hidden="true">' + HERO.map(pic).join('') + '</span></button>';
    } else h += '<div class="hint">Edit mode · tap a section to rename it, change its picture or delete it</div>';
    h += '<div class="grid circles">' + S.secs.map(function (s, i) {
      var items = secItems(s.id), on = items.filter(function (c) { return S.sel[c.id]; }).length;
      return '<button class="tile" style="' + tint(i) + '" data-act="opensec" data-id="' + esc(s.id) + '"><span class="disc">' + pic(picOfSec(s)) + (U.editing ? '<span class="mark">' + I.pencil + '</span>' : on ? '<span class="on">' + on + '<span class="vh"> this week</span></span>' : '') + '</span><span class="nm">' + esc(s.name) + '</span><span class="vh">' + countWord(items.length) + '</span></button>';
    }).join('') + '</div>';
    var often = U.editing ? [] : buyOften();
    if (often.length) h += '<h2 class="serif often">Buy often</h2><div class="cards">' + often.map(itemCard).join('') + '</div>';
    return h + '</main>';
  }
  function viewShop() {
    var all = selIds(), st = weekStats(), h = viewPageHead('Shopping List', { sub: all.length ? all.length + ' items this week' : '' }).replace('data-act="back"', 'data-act="gohome"')
      .replace('<span class="spacer"></span>', '<button class="rbtn" data-act="menu" aria-label="More actions" aria-expanded="' + U.menu + '">' + I.dots + '</button>');
    if (U.menu) h += '<div class="menu" role="menu"><button role="menuitem" data-act="selall">' + (all.length && st.done === all.length ? 'Clear all' : 'Select all') + '</button><button role="menuitem" data-act="mark">Mark as Shopped</button><button role="menuitem" class="rmi" data-act="rmticked"' + (st.done ? '' : ' disabled') + '>Remove ticked from list' + (st.done ? ' (' + st.done + ')' : '') + '</button></div>';
    h += '<main class="shop">';
    var lt = U.lastTrip && S.history.filter(function (x) { return x.ts === U.lastTrip; })[0];
    if (lt) h += '<button class="alt" data-act="shopname" data-ts="' + (Number(lt.ts) || 0) + '">' + (lt.shop ? 'Shop: ' + esc(lt.shop) + ' · change' : 'Trip saved · add shop name') + '</button>';
    if (!all.length) h += '<div class="empty">' + pic('generic-basket') + 'Nothing to buy yet. Choose items in Plan or add a meal, and they appear here.</div>';
    else {
      h += '<div class="summary">' + costLine(all) + '<div class="stats"><span><b>' + st.n + '</b>Total</span><span><b>' + (st.n - st.done) + '</b>Remaining</span><span><b>' + st.done + '</b>Shopped</span></div>' +
        '<button class="primary" data-act="mark"' + (st.done ? '' : ' disabled') + '>Mark as Shopped</button></div>';
      S.secs.forEach(function (s) {
        var rows = all.filter(function (c) { return c.sec === s.id; });
        if (!rows.length) return;
        h += '<div class="secl ghead"><span>' + esc(s.name) + '</span><b>' + countWord(rows.length) + '</b></div><div class="list" style="margin-top:6px">' + rows.map(function (c) {
          var p = !!S.picked[c.id];
          return '<button class="srow" data-act="pick" data-id="' + esc(c.id) + '" aria-pressed="' + p + '">' + pic(picOfItem(c)) + '<span class="tx"><span class="nm">' + esc(c.name) + '<span class="q">' + esc(qtyLabel(c.id)) + '</span></span>' + (S.pref.de !== false && deOf(c) ? '<span class="de" style="display:block">' + esc(deOf(c)) + '</span>' : '') + (c.alt ? '<span class="sub" style="display:block">' + esc(c.alt) + '</span>' : '') + '</span><span class="cb">' + (p ? I.check : '') + '</span></button>';
        }).join('') + '</div>';
      });
    }
    h += '</main><div class="shopbar"><button class="fab" data-act="buyagain" aria-label="Buy again from last trip"' + (S.history.length ? '' : ' disabled') + '>' + I.cart + '</button></div>';
    return h;
  }
  function modeOf(m) { return S.mode[m.id] || (m.modes.length ? m.modes[m.modes.length - 1].id : ''); }
  function mealRec(id) { for (var i = 0; i < S.meals.length; i++) if (S.meals[i].id === id) return S.meals[i]; return null; }
  function putMeal(r) { var i = indexOfId(S.meals, r.id); if (i < 0) S.meals.push(r); else S.meals[i] = r; }
  function builtMeal(id) { return MEALS.filter(function (m) { return m.id === id; })[0] || null; }
  function fromRec(r, base) {
    var two = base && base.modes.length ? base.modes : null;
    return { id: r.id, name: r.name, pic: r.pic || autoPic(r.name) || 'generic-basket', own: !base, rest: r.rest,
      modeLabel: base && base.modeLabel || 'Make it or buy it',
      modes: r.two ? [{ id: 'scratch', label: two ? two[0].label : 'From scratch', title: two ? two[0].title : 'From scratch', ids: r.scratch },
                      { id: 'ready', label: two ? two[1].label : 'Ready bought', title: two ? two[1].title : 'Ready bought', ids: r.ready }] : [] };
  }
  function allMeals() {
    var own = S.meals.filter(function (r) { return !r.del && !r.reset && !builtMeal(r.id); }).sort(function (a, b) { return a.id < b.id ? 1 : -1; }).map(function (r) { return fromRec(r, null); });
    return own.concat(MEALS.map(function (m) { var r = mealRec(m.id); return !r || r.reset ? m : r.del ? null : fromRec(r, m); }).filter(Boolean));
  }
  function mealById(id) { return allMeals().filter(function (m) { return m.id === id; })[0] || null; }
  // An ingredient is found by its id, or by the built-in name when the user has an own item of that name.
  function resolve(id) {
    if (itemBy[id]) return id;
    var row = ITEMS.filter(function (r) { return r[0] === id; })[0]; if (!row) return null;
    var same = S.items.filter(function (c) { return norm(c.name) === norm(row[1]); })[0]; return same ? same.id : null;
  }
  function found(ids) { return ids.map(resolve).filter(function (x, k, a) { return x && a.indexOf(x) === k; }); }
  function names(ids) { return ids.map(function (i) { return itemBy[i] ? itemBy[i].name : ''; }).filter(Boolean).join(', '); }
  function mealWay(m) { return m.modes.length ? (m.modes.filter(function (x) { return x.id === modeOf(m); })[0] || m.modes[0]) : null; }
  function mealTools(m) {
    return '<div class="mtools"><button class="primary" data-act="mealopen" data-meal="' + m.id + '" aria-label="Edit ' + esc(m.name) + '">Edit</button><button class="del' + (U.armDel === m.id ? ' arm' : '') + '" data-act="mealdel" data-meal="' + m.id + '">' + (U.armDel === m.id ? 'Tap again to delete “' + esc(m.name) + '”' : 'Delete “' + esc(m.name) + '”') + '</button></div>';
  }
  function viewMeal(m) {
    var md = mealWay(m), ids = found((md ? md.ids : []).concat(m.rest)), mine = mealIds(m).length;
    var h = viewPageHead(m.name, { sub: countWord(ids.length) + (m.own ? ' · your meal' : '') }).replace('<span class="spacer"></span>', '<button class="rbtn" data-act="mealopen" data-meal="' + m.id + '" aria-label="Edit ' + esc(m.name) + '">' + I.pencil + '</button>');
    h += '<main><div class="hero">' + pic(m.pic) + '</div>';
    if (md) h += '<div class="seg" role="group" aria-label="' + esc(m.modeLabel) + '">' + m.modes.map(function (x) { return '<button data-act="mode" data-meal="' + m.id + '" data-mode="' + x.id + '" aria-pressed="' + (md.id === x.id) + '">' + esc(x.label) + '</button>'; }).join('') + '</div>';
    var list = function (title, part) {
      var f = found(part); if (!f.length) return '';
      return '<div class="secl">' + esc(title) + '</div>' + f.map(function (i) { var c = itemBy[i], d = S.sel[i] || smartDefault(c); return '<div class="brow">' + pic(picOfItem(c)) + '<span class="tx"><span class="nm">' + esc(c.name) + '</span></span><b>' + esc(fmtQty(d.q, d.u)) + '</b></div>'; }).join('');
    };
    if (md) h += list(md.title, md.ids);
    h += list(md ? 'Rest of the ingredients' : 'Ingredients', m.rest) + '</main><div class="cta">';
    if (mine) h += '<button class="primary undo' + (U.armMeal === m.id ? ' armed' : '') + '" data-act="rmmeal" data-meal="' + m.id + '">' + (U.armMeal === m.id ? (mealOnly(m).length ? 'Tap again to remove ' + countWord(mealOnly(m).length) : 'Tap again · items stay, another meal needs them') : 'Added · tap to remove') + '</button>';
    else h += '<button class="primary" data-act="addmeal" data-meal="' + m.id + '">Add ' + esc(m.name) + ' to Shop</button>';
    return h + '</div>';
  }
  function viewMeals() {
    var ed = !!U.mealEdit;
    if (U.meal) { var open = mealById(U.meal); if (open) return viewMeal(open); U.meal = null; }
    var h = viewPageHead('Meals').replace('data-act="back"', 'data-act="gohome"').replace('<span class="spacer"></span>', '<div class="pair"><button class="rbtn' + (ed ? ' on' : '') + '" data-act="mealedit" aria-pressed="' + ed + '" aria-label="' + (ed ? 'Finish editing' : 'Edit meals') + '">' + I.pencil + '</button><button class="rbtn" data-act="mealadd" aria-label="New meal">' + I.plus + '</button></div>') + '<main>';
    var list = allMeals();
    list.forEach(function (m) {
      var md = mealWay(m), ids = found((md ? md.ids : []).concat(m.rest));
      h += '<div class="mcard"><button class="open" data-act="mealview" data-meal="' + m.id + '"><span class="hero">' + pic(m.pic) + '</span><span class="h"><span class="tx"><span class="serif n">' + esc(m.name) + '</span><span class="c">' + countWord(ids.length) + (m.own ? ' · your meal' : '') + (mealIds(m).length ? ' · <strong>added</strong>' : '') + '</span></span><span class="go">' + I.right + '</span></span></button>' + (ed ? mealTools(m) : '') + '</div>';
    });
    if (!list.length) h += '<div class="empty">' + pic('generic-bag') + 'No meals. Tap + to add one.</div>';
    if (ed && S.meals.some(function (r) { return r.del && builtMeal(r.id); })) h += '<button class="alt" data-act="mealback">Bring back deleted built-in meals</button>';
    return h + '</main>';
  }

  // ---------- meal editor and ingredient picker ----------
  function openMeal(m) {
    var two = !!(m && m.modes.length);
    U.sheet = { kind: 'meal', id: m ? m.id : null, name: m ? m.name : '', pic: m ? (mealRec(m.id) && mealRec(m.id).pic !== undefined ? mealRec(m.id).pic : m.pic) : '', two: two,
      rest: m ? found(m.rest) : [], scratch: two ? found(m.modes[0].ids) : [], ready: two ? found(m.modes[1].ids) : [], way: 'scratch', step: 'edit', list: 'rest', sec: '', pq: '', allPics: false };
  }
  function mealPic(sh) { return sh.pic || autoPic(sh.name) || 'generic-basket'; }
  var LIST_NAME = { scratch: 'From scratch', ready: 'Ready bought' };
  function listName(sh, k) { return LIST_NAME[k] || (sh.two ? 'Needed both ways' : 'Ingredients'); }
  function ingRows(sh, k) {
    var h = '<div class="lbl"><span>' + listName(sh, k) + ' (' + sh[k].length + ')</span></div>';
    sh[k].forEach(function (id) { var c = itemBy[id]; if (c) h += '<div class="brow">' + pic(picOfItem(c)) + '<span class="tx"><span class="nm">' + esc(c.name) + '</span></span><button class="xbtn" data-act="ingrm" data-l="' + k + '" data-id="' + esc(id) + '" aria-label="Remove ' + esc(c.name) + '">×</button></div>'; });
    return h + '<button class="alt addto" data-act="ingadd" data-l="' + k + '">+ Add to ' + listName(sh, k) + '</button>';
  }
  function pickRow(sh, c, showSec) {
    var on = sh[sh.list].indexOf(c.id) !== -1, sec = showSec && secBy[c.sec] ? secBy[c.sec].name : '';
    return '<button class="brow" data-act="ingtoggle" data-id="' + esc(c.id) + '" aria-pressed="' + on + '">' + pic(picOfItem(c)) + '<span class="tx"><span class="nm">' + esc(c.name) + '</span>' + (sec ? '<small>' + esc(sec) + '</small>' : '') + '</span><span class="pmark' + (on ? ' on' : '') + '" aria-hidden="true">' + (on ? '✓' : '+') + '</span></button>';
  }
  function newItemSec(sh) { return sh.sec || guessSec(sh.pq) || (secBy.other ? 'other' : S.secs[0].id); }
  function mealResults(sh) {
    var q = sh.pq.trim();
    if (q) {
      var rs = S.items.filter(function (c) { return matches(c, q); }), h = rs.slice(0, 30).map(function (c) { return pickRow(sh, c, true); }).join('');
      if (rs.length > 30) h += '<p class="syncp">Type more letters to see the rest.</p>';
      if (!S.items.some(function (c) { return norm(c.name) === norm(q) || (deOf(c) && norm(deOf(c)) === norm(q)); })) h += '<button class="alt addto" data-act="ingnew">+ Add “' + esc(q) + '” to ' + esc(secBy[newItemSec(sh)].name) + '</button>';
      return h;
    }
    if (sh.sec && secBy[sh.sec]) return secItems(sh.sec).map(function (c) { return pickRow(sh, c, false); }).join('') || '<p class="syncp">No items in this section yet.</p>';
    return '<div class="lbl"><span>Or browse a section</span></div><div class="sgrid">' + S.secs.map(function (s) {
      var n = sh[sh.list].filter(function (id) { return itemBy[id] && itemBy[id].sec === s.id; }).length;
      return '<button data-act="ingsec" data-id="' + esc(s.id) + '">' + pic(picOfSec(s)) + '<span>' + esc(s.name) + '</span>' + (n ? '<b>' + n + '</b>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function viewMealSheet(sh) {
    var open = function (label) { return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="' + esc(label) + '">'; };
    if (sh.step === 'pick') {
      var title = sh.sec && secBy[sh.sec] ? secBy[sh.sec].name : listName(sh, sh.list);
      return open(title).replace('data-act="closesheet"', 'data-act="ingdone"') + '<div class="top"><span class="serif tt">' + esc(title) + '</span><button data-act="ingdone">Done · ' + sh[sh.list].length + '</button></div>' +
        (sh.sec ? '<button class="alt allsec" data-act="ingsec" data-id="">← All sections</button>' : '') +
        '<label class="fld">Search all sections<input id="mq" type="search" maxlength="60" value="' + esc(sh.pq) + '" placeholder="Type a name, English or German" autocomplete="off" autocapitalize="off"></label><div id="mres">' + mealResults(sh) + '</div></div>';
    }
    var t = sh.id ? 'Edit meal' : 'New meal';
    var sg = [mealPic(sh)].concat(suggest(sh.name, false), ['generic-basket', 'pizza', 'burger', 'taco', 'burrito', 'egg-puff']).filter(function (p, k, a) { return a.indexOf(p) === k; }).slice(0, 6);
    var h = open(t) + '<div class="top"><span class="serif tt">' + t + '</span><button data-act="closesheet">Cancel</button></div>' +
      '<div class="prev"><span class="big" id="bigpic">' + pic(mealPic(sh)) + '</span><label class="fld">Name<input id="mname" value="' + esc(sh.name) + '" maxlength="60" placeholder="e.g. Sunday soup" autocomplete="off"></label></div>' +
      '<div class="lbl"><span>Picture</span></div><div class="pgrid sugg">' + sg.map(function (p) { return '<button data-act="setpic" data-pic="' + p + '" aria-pressed="' + (mealPic(sh) === p) + '" aria-label="Picture ' + p.replace(/-/g, ' ') + '">' + pic(p) + '</button>'; }).join('') + '</div>' +
      '<button class="lnk" data-act="mealpics" aria-expanded="' + sh.allPics + '">' + (sh.allPics ? 'Hide all pictures' : 'All pictures') + '</button>';
    if (sh.allPics) h += '<div class="fld"><label><input id="psearch" type="search" value="' + esc(sh.pq) + '" placeholder="Search pictures" aria-label="Search pictures" autocomplete="off" autocapitalize="off"></label></div><div class="pgrid" id="pgrid">' + gridHtml(sh) + '</div>';
    h += '<button class="brow tworow" data-act="mealtwo" role="switch" aria-checked="' + sh.two + '"><span class="tx"><span class="nm">Make it or buy it</span><small>Two ways to get the base</small></span><span class="tsw" aria-hidden="true"><i></i></span></button>';
    if (sh.two) h += '<div class="seg" role="group" aria-label="Which way to fill">' + ['scratch', 'ready'].map(function (k) { return '<button data-act="mealway" data-l="' + k + '" aria-pressed="' + (sh.way === k) + '">' + LIST_NAME[k] + '</button>'; }).join('') + '</div>' + ingRows(sh, sh.way);
    h += ingRows(sh, 'rest');
    var ok = sh.name.trim() && (sh.rest.length || (sh.two && (sh.scratch.length || sh.ready.length)));
    h += '<button class="primary" data-act="mealsave" id="mealsavebtn"' + (ok ? '' : ' disabled') + '>Save meal</button>';
    return h + '</div>';
  }
  var DAYF = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  function h_sub(d) { return d.bill || d.shop ? tripSub(d) : ''; }
  function viewHistory() {
    var h = viewPageHead('History').replace('data-act="back"', 'data-act="settingsback"').replace('<span class="spacer"></span>', '<div class="pair">' + (S.history.length ? '<button class="rbtn" data-act="histedit" aria-label="Edit trips" aria-pressed="' + !!U.histEdit + '">' + I.pencil + '</button>' : '') + '<button class="rbtn" data-act="addtrip" aria-label="Add past trip">' + I.plus + '</button></div>') + '<main>';
    h += '<button class="primary alt2 frombill" data-act="billtrip">Add trip from a bill</button>';
    if (!S.history.length) h += '<div class="empty">' + pic('generic-bag') + 'No trips yet. When you tap Mark as Shopped, the trip is saved here by date.</div>';
    S.history.forEach(function (d, i) {
      var dt = new Date(d.ts), open = U.openDay === i;
      h += '<div class="hday"><button data-act="day" data-i="' + i + '" aria-expanded="' + open + '"><span class="badge"><span class="m">' + esc(dt.toLocaleDateString('en-GB', { month: 'short' })) + '</span><span class="dd">' + dt.getDate() + '</span></span><span class="tx"><span class="dt">' + esc(dt.toLocaleDateString('en-GB', DAYF)) + '</span>' + (h_sub(d) ? '<span class="tsub">' + h_sub(d) + '</span>' : '') + '<span class="strip">' + d.items.slice(0, 6).map(function (x) { return pic(x[2]); }).join('') + '</span></span>' + I.chev + '</button>';
      if (open) h += '<div class="body">' + (d.bill ? viewBillDay(d, i) : esc(d.items.map(function (x) { return x[0] + ' ' + fmtQty(x[1], x[3]); }).join(' · ')) + '<button class="primary alt2" data-act="addbill" data-i="' + i + '">Add bill</button>') + '<button class="primary" data-act="again" data-i="' + i + '">Buy again</button><div class="pairb">' + (d.bill ? '<button class="alt" data-act="editbill" data-i="' + i + '">Correct this bill</button>' : '') + '<button class="alt" data-act="shopname" data-i="' + i + '">' + (d.shop ? 'Change shop name' : 'Add shop name') + '</button></div>' +
        (d.bill ? '<button class="del' + (U.rmBill === i ? ' arm' : '') + '" data-act="rmbill" data-i="' + i + '">' + (U.rmBill === i ? 'Tap again to remove this bill' : 'Remove this bill') + '</button>' : '') + '<button class="alt" data-act="tripdate" data-ts="' + (Number(d.ts) || 0) + '">Change date</button></div>';
      if (U.histEdit) h += '<div class="hdel"><button class="del' + (U.delTrip === d.ts ? ' arm' : '') + '" data-act="deltrip" data-ts="' + (Number(d.ts) || 0) + '">' + (U.delTrip === d.ts ? 'Tap again to delete the trip of ' + esc(dt.toLocaleDateString('en-GB', DAYF)) + (d.bill ? ' and its bill' : '') : 'Delete this trip') + '</button></div>';
      h += '</div>';
    });
    return h + '</main>';
  }
  function viewSettings() {
    if (U.sub === 'history') return viewHistory();
    if (U.sub === 'bill' && U.bill) return viewBill();
    if (U.sub === 'spend') return viewSpending();
    if (U.sub === 'prices') return viewPrices();
    var n = S.history.length, h = '<header class="pagehead"><div class="row"><span class="sp"></span><h1 class="serif">Settings</h1><span class="sp"></span></div></header><main>';
    h += '<div class="setsec">Your data</div><button class="setrow" data-act="openhist"><span class="ic">' + I.hist + '</span><span class="tx"><b>History</b><small>' + (n ? n + (n === 1 ? ' trip' : ' trips') + ' · Buy again' : 'No trips yet') + '</small></span><span class="ch">' + I.right + '</span></button>';
    h += cloudRow();
    var nb = S.history.filter(function (t) { return t.bill; }).length, un = (S.unmatched || []).length, de = S.pref.de !== false;
    h += '<button class="setrow" data-act="openspend"><span class="ic">' + I.coin + '</span><span class="tx"><b>Spending</b><small>' + (nb ? nb + (nb === 1 ? ' bill' : ' bills') + ' · per month and section' : 'Add a bill to a trip first') + '</small></span><span class="ch">' + I.right + '</span></button>';
    h += '<button class="setrow" data-act="openprices"><span class="ic">' + I.coin + '</span><span class="tx"><b>Price history</b><small>Last prices and trend per item</small></span><span class="ch">' + I.right + '</span></button>';
    h += '<div class="setsec">Words</div><button class="setrow" data-act="detoggle" role="switch" aria-checked="' + de + '"><span class="ic">' + I.sync + '</span><span class="tx"><b>Show German names</b><small>A German word under each item name</small></span><span class="sw' + (de ? ' on' : '') + '" aria-hidden="true"><i></i></span></button>';
    h += '<button class="setrow" data-act="openun"><span class="ic">' + I.pencil + '</span><span class="tx"><b>Names I couldn\'t match</b><small>' + (un ? un + (un === 1 ? ' name' : ' names') + ' without a picture' : 'Nothing waiting') + '</small></span><span class="ch">' + I.right + '</span></button>';
    return h + '<div class="ver">TiTi · version ' + esc(VERSION) + '</div></main>';
  }
  function lastBackupText() {
    var lb = meta().backup; lb = typeof lb === 'number' && isFinite(lb) && !isNaN(new Date(lb).getTime()) ? lb : 0;
    return lb ? 'Last file made ' + new Date(lb).toLocaleDateString('en-GB', DAYF) : 'No backup file yet';
  }
  function row(act, id, icon, title, sub) {
    return '<' + (act ? 'button data-act="' + act + '"' : 'div') + ' class="setrow' + (act ? '' : ' static') + '"' + (id ? ' id="' + id + '"' : '') + '><span class="ic">' + icon + '</span><span class="tx"><b>' + title + '</b><small>' + sub + '</small></span>' + (act ? '<span class="ch">' + I.right + '</span></button>' : '</div>');
  }
  function cloudRow() {
    if (!SYNC || !SYNC.configured()) return row('openbackup', '', I.shield, 'Backup file', esc(lastBackupText()));
    var sub = 'Off · your data is only on this phone';
    if (SYNC.on()) sub = (SYNC.info().state === 'ok' ? '\u2713 ' : '') + syncLabel() + (meta().codeSaved === true ? '' : ' · save your code');
    return row('opensync', '', I.sync, 'Cloud backup', esc(sub));
  }
  function protRows() {
    return row('', 'prot-store', I.shield, 'Storage kept by the phone', PERSIST === 'yes' ? 'Yes · iOS will not clear TiTi\u2019s data on its own' : PERSIST === 'no' ? 'Not confirmed by this phone · keep cloud backup on' : 'Checking…') +
      row('', 'prot-copy', I.shield, 'Safe copy on this phone', MIRROR.state === 'off' ? 'Not available here, or the phone is full' : MIRROR.state === 'ok' ? 'On · a second copy inside this phone, restored automatically' : 'Checking…');
  }
  function unitsBlock(sh) {
    var al = sh.units && sh.units.length ? sh.units : autoUnits(sh.name, sh.sec);
    return '<div class="lbl"><span>Sold as</span><span>' + (sh.units && sh.units.length ? 'Chosen by you' : 'Suggested from the name') + '</span></div><div class="chips" role="group" aria-label="Sold as">' + ALL_UNITS.map(function (u) { return '<button data-act="unit" data-u="' + u + '" aria-pressed="' + (al.indexOf(u) !== -1) + '">' + UNIT_NAME[u] + '</button>'; }).join('') + '</div>';
  }
  // ---------- sync (v2) ----------
  function syncTime(t) { return t ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''; }
  function syncWord() {
    var i = SYNC.info();
    return { ok: 'synced', syncing: 'syncing', offline: 'offline', error: 'problem', wrongkey: 'wrong key' }[i.state] || '';
  }
  function syncLabel() {
    if (!SYNC || !SYNC.on()) return 'Saved on this device';
    var i = SYNC.info();
    if (i.state === 'ok') return 'Synced ' + syncTime(i.last);
    if (i.state === 'syncing') return 'Syncing…';
    if (i.state === 'offline') return i.pending ? 'Offline · ' + i.pending + ' waiting' : 'Offline · saved here';
    return 'Sync problem';
  }
  function viewSync(sh) {
    var i = SYNC.info(), on = i.on, b = sh.busy ? ' disabled' : '';
    var title = sh.step === 'more' ? 'More options' : sh.step === 'join' && !on ? 'Restore' : 'Cloud backup';
    var h = '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="' + title + '"><div class="top"><span class="serif tt">' + title + '</span><button data-act="closesheet">Close</button></div>';
    var msg = sh.msg ? '<p class="syncmsg" role="alert">' + esc(sh.msg) + '</p>' : '';
    if (sh.step === 'more') {
      h += row('openbackup', '', I.hist, 'Backup file', esc(lastBackupText()) + ' · locked with a passphrase') + row('openrestore', '', I.hist, 'Restore from a file', 'Replaces what is on this phone');
      if (on) h += row('syncnow', '', I.sync, 'Sync now', esc(syncLabel()));
      h += '<div class="setsec">On this phone</div>' + protRows();
      if (on) h += '<button class="del' + (sh.confirm ? ' arm' : '') + '" data-act="syncstop">' + (sh.confirm ? 'Tap again to turn off cloud backup' : 'Turn off cloud backup') + '</button>' +
        (sh.confirm ? '<p class="syncp">Your list stays on this phone. Keep your recovery code if you want to join again.</p>' : '');
      return h + '<button class="lnk" data-act="syncback">Back</button></div>';
    }
    if (sh.step === 'join' && !on) {
      return h + '<p class="syncp">Paste your recovery code.</p>' +
        '<label class="fld">Recovery code<textarea id="syncin" class="unlist" rows="3" placeholder="Paste the code here" autocomplete="off" autocapitalize="off" spellcheck="false">' + esc(sh.code || '') + '</textarea></label>' + msg +
        '<p class="syncp">The online copy comes onto this phone. Where both differ, the online copy wins.</p>' +
        '<button class="primary" data-act="syncjoin"' + b + '>' + (sh.busy ? 'Restoring…' : 'Restore my data') + '</button>' +
        '<button class="lnk" data-act="syncback"' + b + '>Back</button></div>';
    }
    if (sh.step === 'fresh' && !on) {
      return h + '<p class="syncp"><b>This copy has no trips yet.</b> If you used TiTi before, restore with your recovery code. Turning on here starts a new, empty backup.</p>' + msg +
        '<button class="primary" data-act="syncjoinform"' + b + '>Restore with a code</button>' +
        '<button class="alt" data-act="syncstartanyway"' + b + '>' + (sh.busy ? 'Setting up…' : 'Start a new backup anyway') + '</button>' +
        '<button class="lnk" data-act="syncback"' + b + '>Back</button></div>';
    }
    if (!on) {
      return h + '<p class="syncp">Keeps your list and history safe online. It is locked on this phone before it is sent.</p>' + msg +
        '<button class="primary" data-act="syncstart"' + b + '>' + (sh.busy ? 'Setting up…' : 'Turn on cloud backup') + '</button>' +
        '<button class="alt" data-act="syncjoinform"' + b + '>I have a recovery code</button>' +
        '<button class="lnk" data-act="syncmore"' + b + '>More options</button></div>';
    }
    var ok = i.state === 'ok', saved = meta().codeSaved === true;
    var head = ok ? (saved ? 'Your data is safe' : 'Backed up. Now save your code') : ({ syncing: 'Syncing…', offline: 'Offline', error: 'Problem', wrongkey: 'Wrong key' }[i.state] || '');
    var line = ok ? (i.last ? 'Synced ' + syncTime(i.last) : 'Synced') : i.state === 'offline' ? (i.pending ? i.pending + ' changes wait on this phone' : 'Saved on this phone, sent later') : i.err || '';
    h += '<div class="syncst' + (ok ? '' : ' bad') + '" role="status"><span class="dot" aria-hidden="true">' + (ok ? '\u2713' : '!') + '</span><span><b>' + esc(head) + '</b><small>' + esc(line) + '</small></span></div>';
    if (i.state === 'wrongkey') h += '<p class="syncmsg">Turn cloud backup off under More options and restore again with the right code.</p>';
    if (sh.step === 'invite') {
      h += '<label class="fld">Recovery code<textarea id="synccode" class="unlist" readonly rows="3" aria-label="Recovery code">' + esc(SYNC.code()) + '</textarea></label>' +
        '<p class="syncwarn"><b>Save it in your password manager.</b> It is the only way to get your data back. Anyone who has it can read and change your list.</p>' +
        '<button class="primary" data-act="synccopy">Copy code</button>' + (navigator.share ? '<button class="alt" data-act="syncshare">Share to add a phone…</button>' : '') +
        '<button class="alt" data-act="syncsaved">I have saved the code</button>' +
        '<button class="lnk" data-act="syncinvite">Hide code</button>';
    } else h += row('syncinvite', '', I.shield, 'Recovery code', 'Copy it, or share it to add a phone');
    return h + '<button class="lnk" data-act="syncmore">More options</button></div>';
  }
  function viewWelcome() {
    var w = U.welcome;
    return '<main class="welcome"><h1 class="serif">Welcome to TiTi</h1><p class="syncp">Used TiTi before? Bring back your list and history with your recovery code.</p>' +
      '<label class="fld">Recovery code<textarea id="wcode" class="unlist" rows="3" placeholder="Paste the code here" autocomplete="off" autocapitalize="off" spellcheck="false">' + esc(w.code || '') + '</textarea></label>' +
      (w.msg ? '<p class="syncmsg" role="alert">' + esc(w.msg) + '</p>' : '') +
      '<button class="primary" data-act="wrestore"' + (w.busy ? ' disabled' : '') + '>' + (w.busy ? 'Restoring…' : 'Restore my data') + '</button>' +
      '<button class="lnk" data-act="openrestore"' + (w.busy ? ' disabled' : '') + '>Restore from a backup file</button><button class="lnk" data-act="wskip"' + (w.busy ? ' disabled' : '') + '>Start fresh</button></main>';
  }
  function endWelcome() { U.welcome = null; setMeta('welcome', 'done'); }
  function viewSheet() {
    if (U.confirmRm) { var n = selIds().filter(function (c) { return S.picked[c.id]; }).length; return '<button class="scrim" data-act="rmcancel" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Remove ticked items"><div class="top"><span class="serif tt">Remove ' + n + (n === 1 ? ' item' : ' items') + '?</span><button data-act="rmcancel">Cancel</button></div><p style="margin:4px 0 0;color:var(--text2);font-size:16px;line-height:1.4">They come off this week\'s list. They are not logged to History and stay in the catalogue.</p><button class="primary dangerbtn" data-act="rmconfirm">Remove ' + n + (n === 1 ? ' item' : ' items') + '</button></div>'; }
    var sh = U.sheet; if (!sh) return '';
    if (sh.kind === 'sync') return viewSync(sh);
    if (sh.kind === 'meal') return viewMealSheet(sh);
    if (sh.kind === 'pasttrip') return viewPastTrip(sh);
    if (sh.kind === 'line' && U.bill) return viewLineSheet(sh);
    if (sh.kind === 'find' && U.bill) return viewFindSheet(sh);
    if (sh.kind === 'addline' && U.bill) return viewAddLine(sh);
    if (sh.kind === 'price') return priceSheet(sh);
    if (sh.kind === 'shop') return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Shop name"><div class="top"><span class="serif tt">Where did you shop?</span><button data-act="closesheet">' + 'Cancel' + '</button></div>' +
      '<label class="fld">Shop name<input id="shopin" value="' + esc(sh.v) + '" maxlength="40" placeholder="e.g. Supermarket" autocomplete="off"></label><button class="primary" data-act="shopsave">Save shop name</button></div>';
    if (sh.kind === 'tripdate') return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Date of the trip"><div class="top"><span class="serif tt">When did you shop?</span><button data-act="closesheet">Cancel</button></div>' +
      '<label class="fld">Date of the trip<input id="tdin" type="date" max="' + ymd(new Date()) + '" value="' + esc(sh.v) + '"></label>' + (sh.msg ? '<p class="syncmsg" role="alert">' + esc(sh.msg) + '</p>' : '') + '<button class="primary" data-act="tripdatesave">Save date</button></div>';
    if (sh.kind === 'backup') return viewBackup(sh);
    if (sh.kind === 'unmatched') {
      var un = S.unmatched || [];
      return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Names I could not match"><div class="top"><span class="serif tt">Names I couldn\'t match</span><button data-act="closesheet">Close</button></div>' +
        '<p style="margin:4px 0 8px;color:var(--text2);font-size:16px;line-height:1.4">These new names found no picture or word. They stay on this device. Copy the list and share it in your private chat so more pictures and words can be added.</p>' +
        '<textarea id="unlist" class="unlist" readonly rows="6" aria-label="Names without a match">' + esc(unmatchedText()) + '</textarea>' +
        '<button class="primary" data-act="copyun"' + (un.length ? '' : ' disabled') + '>Copy list</button>' +
        '<button class="del' + (sh.confirm ? ' arm' : '') + '" data-act="clearun"' + (un.length ? '' : ' disabled') + '>' + (sh.confirm ? 'Tap again to clear ' + countWord(un.length) : 'Clear list (' + un.length + ')') + '</button></div>';
    }
    var isItem = sh.kind === 'item', cur = sheetPic(sh);
    var title = (sh.id ? 'Edit ' : 'New ') + (isItem ? 'item' : 'section');
    var hint = sheetHint(sh);
    var h = '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="' + title + '"><div class="top"><span class="serif tt">' + title + '</span><button data-act="closesheet">Cancel</button></div>';
    h += '<div class="prev"><span class="big" id="bigpic">' + pic(cur) + '</span><label class="fld">Name<input id="sname" value="' + esc(sh.name) + '" maxlength="60" placeholder="' + (isItem ? 'e.g. Tomatoes' : 'e.g. Snacks') + '" autocomplete="off"></label></div>';
    h += '<div id="sugg">' + suggHtml(sh) + '</div>';
    h += '<div class="lbl"><span>All pictures</span><span id="pichint">' + hint + '</span></div><div class="fld" style="margin-top:6px"><label><span class="sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Search pictures</span><input id="psearch" type="search" value="' + esc(sh.pq || '') + '" placeholder="Search pictures, e.g. snack, baby" autocomplete="off" autocapitalize="off"></label><button type="button" class="clr" id="pclr" data-act="clearpq" aria-label="Clear picture search"' + (sh.pq ? '' : ' hidden') + '><span>' + I.clear + '</span></button></div><div class="pgrid" id="pgrid">' + gridHtml(sh) + '</div>';
    if (isItem) {
      h += '<div id="unitsblk">' + unitsBlock(sh) + '</div>';
      h += '<label class="fld">German name<input id="sde" value="' + esc(sh.de || '') + '" maxlength="60" placeholder="e.g. Tomaten" autocomplete="off"></label>';
      h += '<label class="fld"><span>German words used to match bills</span><input id="swords" value="' + esc(sh.words || '') + '" maxlength="120" placeholder="e.g. tomaten tomate" autocomplete="off" autocapitalize="off"></label>';
      h += '<label class="fld">Note (optional)<input id="salt" value="' + esc(sh.alt) + '" maxlength="80" placeholder="e.g. or blueberries"></label>';
      h += '<label class="fld"><span id="sechint">Section' + (sh.secGuess ? ' · guessed from the name' : '') + '</span><select id="ssec">' + S.secs.map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === sh.sec ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></label>';
    }
    h += '<button class="primary" data-act="savesheet" id="savebtn"' + (sh.name.trim() ? '' : ' disabled') + '>' + (sh.id ? 'Save changes' : 'Add ' + (isItem ? 'item' : 'section')) + '</button>';
    if (sh.id) {
      var nm = sh.name || (isItem ? 'item' : 'section');
      var twin = isItem && itemBy[sh.id] && sameName(itemBy[sh.id].name, sh.id);
      if (twin) h += '<button class="alt" data-act="mergesame">' + (sh.armMerge ? 'Tap again to merge both into one “' + esc(twin.name) + '”' : 'Merge with the other “' + esc(twin.name) + '” in ' + esc(secBy[twin.sec] ? secBy[twin.sec].name : 'another section')) + '</button>';
      h += '<button class="del' + (sh.confirm ? ' arm' : '') + '" data-act="delsheet">' + (sh.confirm ? 'Tap again to delete “' + esc(nm) + '”' + (isItem ? '' : ' and its ' + secItems(sh.id).length + ' items') : 'Delete ' + (isItem ? 'item' : 'section') + ' “' + esc(nm) + '”') + '</button>';
    }
    return h + '</div>';
  }
  var TABS = [['plan', 'Plan', 'home'], ['shop', 'Shop', 'cart'], ['meals', 'Meals', 'meals'], ['settings', 'Settings', 'gear']];
  function render() {
    var keepQ = (document.activeElement && document.activeElement.id === 'q') || U.focusQ;
    var pos = keepQ && !U.focusQ ? document.activeElement.selectionStart : 0; U.focusQ = false;
    var body = U.tab === 'plan' ? viewPlan() : U.tab === 'shop' ? viewShop() : U.tab === 'meals' ? viewMeals() : viewSettings();
    var left = selIds().filter(function (c) { return !S.picked[c.id]; }).length;
    var nav = '<nav aria-label="Main">' + TABS.map(function (t) {
      var badge = t[0] === 'shop' && left ? '<b class="navbadge">' + (left > 99 ? '99+' : left) + '</b>' : '';
      return '<button data-act="tab" data-tab="' + t[0] + '"' + (U.tab === t[0] ? ' aria-current="page"' : '') + (badge ? ' aria-label="Shop, ' + left + ' to buy"' : '') + '><span class="ico">' + I[t[2]] + badge + '</span><span>' + t[1] + '</span><i></i></button>';
    }).join('') + '</nav>';
    // the same screen drawn again (a background refresh, a tap inside it) keeps its place instead of jumping to the top
    var view = [U.tab, U.sub, U.section, U.meal, U.bill && U.bill.step, !!U.query].join('|'), old = app.querySelector('main'), keep = old && view === U.view ? old.scrollTop : 0;
    U.view = view;
    var chips = app.querySelector('.secchips'), cx = chips ? chips.scrollLeft : 0;
    app.innerHTML = (U.welcome ? viewWelcome() : body + nav) + (U.flash ? '<div class="flash" role="status">' + esc(U.flash) + '</div>' : '') + viewSheet();
    var row = app.querySelector('.secchips');
    if (row) { // the chosen section chip stays in sight
      row.scrollLeft = cx;
      var cur = row.querySelector('[aria-pressed="true"]');
      if (cur && (cur.offsetLeft < row.scrollLeft || cur.offsetLeft + cur.offsetWidth > row.scrollLeft + row.clientWidth)) row.scrollLeft = cur.offsetLeft - 16;
    }
    if (keep) { var mm = app.querySelector('main'); if (mm) mm.scrollTop = keep; }
    if (U.focusP) { U.focusP = false; var pi = document.getElementById('psearch'); if (pi) pi.focus(); }
    if (keepQ) { var q = document.getElementById('q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
  }

  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ptStep(u) { return u === 'g' ? 100 : (u === 'kg' || u === 'L') ? 0.5 : 1; }
  function startShare(sh) {
    if (sh.busy) return;
    sh.busy = true; sh.msg = '';
    SYNC.start().then(function () { setMeta('codeSaved', false); sh.busy = false; if (U.sheet !== sh) { render(); return; } sh.step = 'invite'; render(); }, function (e) { sh.busy = false; sh.msg = e.message; render(); });
  }
  function viewPastTrip(sh) {
    var q = norm(sh.pq || ''), res = q ? S.items.filter(function (c) { return matches(c, sh.pq) && !sh.lines.some(function (l) { return l.id === c.id; }); }).slice(0, 8) : [];
    var exact = q && S.items.some(function (c) { return norm(c.name) === q; });
    var h = '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Add past trip"><div class="top"><span class="serif tt">Add past trip</span><button data-act="closesheet">Close</button></div>' +
      '<label class="fld">Date of the trip<input id="ptdate" type="date" value="' + esc(sh.date) + '"></label>' +
      '<div class="lbl"><span>Items bought</span><span>' + (sh.lines.length ? countWord(sh.lines.length) : 'none yet') + '</span></div>';
    sh.lines.forEach(function (l, k) {
      var low = Math.round((l.q - ptStep(l.u)) * 10) / 10 <= 0;
      h += '<div class="srow ptline">' + pic(l.pic) + '<span class="tx"><span class="nm">' + esc(l.name) + '</span><span class="de" style="display:block">' + esc(fmtQty(l.q, l.u)) + '</span></span>' +
        '<span class="ptctl"><button class="rbtn" data-act="ptdec" data-k="' + k + '" aria-label="Less ' + esc(l.name) + '"' + (low ? ' aria-disabled="true"' : '') + '>−</button><button class="rbtn" data-act="ptinc" data-k="' + k + '" aria-label="More ' + esc(l.name) + '">+</button>' +
        '<span class="gap"></span><button class="rbtn" data-act="ptdel" data-k="' + k + '" aria-label="Remove ' + esc(l.name) + '">' + I.clear + '</button></span>' +
        '<span class="chips ptunits" role="group" aria-label="Sold as: ' + esc(l.name) + '">' + ALL_UNITS.map(function (u) { return '<button data-act="ptunit" data-k="' + k + '" data-u="' + u + '" aria-pressed="' + (l.u === u) + '">' + UNIT_NAME[u] + '</button>'; }).join('') + '</span></div>';
    });
    h += '<label class="fld">Add an item<input id="ptq" type="search" maxlength="60" value="' + esc(sh.pq || '') + '" placeholder="Search your items…" autocomplete="off" autocapitalize="off"></label>' +
      '<div class="list" id="ptres" style="margin-top:10px">' + ptResults(sh, res, exact) + '</div>' +
      (sh.msg ? '<p class="syncmsg" role="alert">' + esc(sh.msg) + '</p>' : '') +
      '<p class="syncp">Pick items from the list or type a new name. The trip joins History like any other trip; you can add its bill afterwards.</p>' +
      '<button class="primary" data-act="ptsave">Save trip</button></div>';
    return h;
  }
  function ptResults(sh, res, exact) {
    var h = res.map(function (c) { return '<button class="srow" data-act="ptadd" data-id="' + esc(c.id) + '"><span class="tx"><span class="nm">' + esc(c.name) + '</span>' + (deOf(c) ? '<span class="de" style="display:block">' + esc(deOf(c)) + '</span>' : '') + '</span>' + pic(picOfItem(c)) + '</button>'; }).join('');
    if ((sh.pq || '').trim() && !exact) h += '<button class="alt" data-act="ptnew">New item “' + esc(titleCase(sh.pq.trim())) + '”</button>';
    return h;
  }

  // ---------- actions ----------
  function shoppedFlow() {
    var picked = selIds().filter(function (c) { return S.picked[c.id]; });
    if (!picked.length) return;
    S.history.unshift({ ts: Date.now(), items: picked.map(function (c) { return [c.name, S.sel[c.id].q, picOfItem(c), S.sel[c.id].u, c.id]; }) });
    picked.forEach(function (c) { delete S.sel[c.id]; delete S.picked[c.id]; unown(c.id); });
    save(); say('Logged to History · ' + picked.length + ' items');
    U.lastTrip = S.history[0].ts;
  }
  // Puts a trip's items on the list again. An item is found by its id, so renaming it does not lose it.
  function buyFrom(d) {
    var n = 0;
    d.items.forEach(function (x) { var c = itemBy[tripIdOf(x)] || sameName(x[0]); if (c && !S.sel[c.id]) { S.sel[c.id] = { q: x[1], u: x[3] || 'pc' }; n++; } });
    return n;
  }
  function addMany(ids) {
    var n = 0; ids.forEach(function (i) { var c = itemBy[i]; if (c && !S.sel[c.id]) { setSel(c, true); n++; } });
    return n;
  }
  function openItemSheet(c) {
    var def = U.section || (secBy.other ? 'other' : S.secs[0] && S.secs[0].id);
    U.sheet = c ? { kind: 'item', id: c.id, name: c.name, de: deOf(c), words: c.alias || '', alt: c.alt || '', sec: c.sec, pic: c.auto ? '' : (c.pic || ''), units: c.units || null, confirm: false } : { kind: 'item', id: null, name: U.query.trim(), de: '', words: '', alt: '', sec: def, pic: '', units: null, confirm: false, secAuto: !U.section };
    if (!c && U.sheet.secAuto) { var g = guessSec(U.sheet.name); if (g) { U.sheet.sec = g; U.sheet.secGuess = true; } }
  }
  function openSecSheet(s) { U.sheet = s ? { kind: 'section', id: s.id, name: s.name, pic: s.auto ? '' : (s.pic || ''), confirm: false } : { kind: 'section', id: null, name: '', pic: '', confirm: false }; }
  function saveSheet() {
    var sh = U.sheet, name = sh.name.trim(); if (!name) return;
    if (sh.kind === 'section') {
      if (sh.id) { var s = secBy[sh.id]; s.name = name; s.pic = sheetPic(sh); s.auto = !sh.pic; }
      else { S.secs.push({ id: uid('s'), name: name, pic: sheetPic(sh), auto: !sh.pic }); noteUnmatched(name, true); }
    } else {
      var twin = sameName(name, sh.id);
      if (twin && (!sh.id || norm(itemBy[sh.id].name) !== norm(name))) { say('“' + twin.name + '” already exists in ' + (secBy[twin.sec] ? secBy[twin.sec].name : 'another section') + '.'); return; }
      var wl = BILL.norm((sh.words || '').replace(/[^A-Za-zÄÖÜäöüß ]+/g, ' ')).replace(/\s+/g, ' ').trim();
      var rec = { name: name, de: (sh.de || '').trim(), alias: wl, sec: sh.sec, alt: sh.alt.trim(), pic: sheetPic(sh), auto: !sh.pic, units: sh.units && sh.units.length ? sh.units : undefined };
      if (sh.id && rec.de === (DE[sh.id] || '')) delete rec.de;
      if (sh.id) { Object.assign(itemBy[sh.id], rec); if (rec.de === undefined) delete itemBy[sh.id].de; if (!rec.units) delete itemBy[sh.id].units; var cs = S.sel[sh.id]; if (cs && unitsFor(itemBy[sh.id]).indexOf(cs.u) === -1) { var d = smartDefault(itemBy[sh.id]); S.sel[sh.id] = { q: d.q, u: d.u }; } }
      else { rec.id = uid('i'); S.items.push(rec); noteUnmatched(name, false); if (U.query) U.query = ''; }
    }
    index(); save(); U.sheet = null; say('Saved');
  }
  function sameName(name, not) { var k = norm(name); return S.items.filter(function (c) { return c.id !== not && norm(c.name) === k; })[0]; }
  // Two items with one name become one. A built-in item is kept, so built-in meals still find it.
  function mergeItems(a, b) {
    var built = function (c) { return ITEMS.some(function (r) { return r[0] === c.id; }); };
    var keep = built(b) && !built(a) ? b : a, gone = keep === a ? b : a, from = gone.id, to = keep.id;
    var swap = function (list) { var out = []; list.forEach(function (x) { x = x === from ? to : x; if (out.indexOf(x) === -1) out.push(x); }); return out; };
    ['de', 'alias', 'alt', 'units'].forEach(function (f) { if (!keep[f] && gone[f]) keep[f] = gone[f]; });
    if (gone.auto === false && keep.auto !== false) { keep.pic = gone.pic; keep.auto = false; }
    if (S.sel[from] && !S.sel[to]) { S.sel[to] = S.sel[from]; if (S.picked[from]) S.picked[to] = true; }
    delete S.sel[from]; delete S.picked[from];
    S.history.forEach(function (h) {
      (h.items || []).forEach(function (x) { if (x[4] === from) x[4] = to; });
      ((h.bill && h.bill.lines) || []).forEach(function (l) { if (l.id === from) l.id = to; });
    });
    Object.keys(S.learn).forEach(function (k) { if (S.learn[k] === from) S.learn[k] = to; });
    S.meals.forEach(function (m) { Object.keys(m).forEach(function (f) { if (Array.isArray(m[f])) m[f] = swap(m[f]); }); });
    Object.keys(S.mealAdded).forEach(function (k) { S.mealAdded[k] = swap(S.mealAdded[k]); });
    S.items = S.items.filter(function (c) { return c.id !== from; });
    return keep;
  }
  function deleteSheet() {
    var sh = U.sheet;
    if (!sh.confirm) { sh.confirm = true; return; }
    if (sh.kind === 'section') {
      secItems(sh.id).forEach(function (c) { delete S.sel[c.id]; delete S.picked[c.id]; unown(c.id); });
      S.items = S.items.filter(function (c) { return c.sec !== sh.id; }); S.secs = S.secs.filter(function (s) { return s.id !== sh.id; });
    } else { delete S.sel[sh.id]; delete S.picked[sh.id]; unown(sh.id); S.items = S.items.filter(function (c) { return c.id !== sh.id; }); }
    index();
    Object.keys(S.learn).forEach(function (k) { if (!itemBy[S.learn[k]]) delete S.learn[k]; });
    save(); say(sh.kind === 'section' ? 'Section deleted' : 'Item deleted'); U.sheet = null;
  }
  // ---------- v4: prices, bills, spending, backup ----------
  function eur(v) { try { return v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }); } catch (e) { return (Math.round(v * 100) / 100).toFixed(2) + ' EUR'; } }
  function cleanWords(s) { return String(s || '').replace(/[^A-Za-zÄÖÜäöüß ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function tillId(c) {
    if (ITEMS.some(function (r) { return r[0] === c.id; })) return c.id;
    var same = ITEMS.filter(function (r) { return norm(r[1]) === norm(c.name); })[0];
    return same ? same[0] : c.id;
  }
  function candidates() {
    return S.items.map(function (c) {
      var w = [cleanWords(c.name)], d = cleanWords(deOf(c));
      if (d) w.push(d);
      cleanWords(c.alias).split(' ').forEach(function (x) { if (x) w.push(x); });
      var key = tillId(c);
      (TILL[key] || '').split(' ').forEach(function (x) { if (x) w.push(cleanWords(x)); });
      return { id: c.id, words: w.filter(Boolean), not: NOT_TILL[key] };
    });
  }
  var BU = { pc: ['pc', 1], pack: ['pc', 1], kg: ['kg', 1], g: ['kg', 0.001], L: ['L', 1] };
  function priceList(id) {
    var out = [];
    S.history.forEach(function (h) {
      if (!h.bill) return;
      h.bill.lines.forEach(function (l) { if (l.id === id && l.kind === 'item' && l.qty > 0) out.push({ ts: h.ts, up: l.price / l.qty, u: l.unit, price: l.price, qty: l.qty }); });
    });
    return out;
  }
  // the average price per piece, pack or kilo over all saved bills, each purchase counting once
  function avgUp(id, bu) { var l = priceList(id).filter(function (x) { return x.u === bu; }); return l.length ? l.reduce(function (a, x) { return a + x.up; }, 0) / l.length : null; }
  function costLine(all) {
    var sum = 0, miss = 0, any = false;
    S.history.forEach(function (h) { if (h.bill) any = true; });
    if (!any) return '';
    all.forEach(function (c) {
      var s = S.sel[c.id], m = BU[s.u], p = m ? avgUp(c.id, m[0]) : null;
      if (p != null) sum += p * s.q * m[1]; else miss++;
    });
    return '<div class="cost" role="status"><span>Estimated cost</span><b>' + esc(eur(sum)) + '</b><small>Average prices from your bills' + (miss ? ' · ' + miss + (miss === 1 ? ' item has' : ' items have') + ' no price yet' : '') + '</small></div>';
  }
  function titleCase(s) { return s.toLowerCase().replace(/(^|\s)([a-zäöü])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function tripIdOf(x) { if (x[4]) return x[4]; var k = norm(x[0]); for (var i = 0; i < S.items.length; i++) if (norm(S.items[i].name) === k) return S.items[i].id; return null; }
  function plannedIds(h) { var out = []; ((h && !h.unplanned && h.items) || []).forEach(function (x) { var id = tripIdOf(x); if (id && itemBy[id] && out.indexOf(id) === -1) out.push(id); }); return out; }
  // Learned till names of items that no longer exist must not block matching.
  function learned() { var o = {}; Object.keys(S.learn).forEach(function (k) { if (itemBy[S.learn[k]]) o[k] = S.learn[k]; }); return o; }
  function billLine(l, cands, planned) {
    var o = { till: l.name, qty: l.qty, unit: l.unit, price: l.price, read: l.read, kind: l.kind, flags: l.flags || [], id: null, how: 'none', cands: [], skip: false, isNew: false, newName: '', user: false };
    if (l.kind === 'item') { var m = BILL.matchName(l.name, cands, learned(), planned); o.id = m.id && itemBy[m.id] ? m.id : null; o.how = m.how; o.cands = m.cands; }
    return o;
  }
  // Planned items of this trip that no bill line is linked to yet.
  function missingPlanned() {
    var b = U.bill, have = {};
    b.lines.forEach(function (l) { if (l.kind === 'item' && !l.skip && l.id) have[l.id] = true; });
    return plannedIds(S.history[b.i]).filter(function (id) { return !have[id]; });
  }
  // Planned by count (piece or pack), found on the bill, but fewer than planned: another line may belong to them.
  function shortPlanned() {
    var b = U.bill, have = {};
    b.lines.forEach(function (l) { if (l.kind === 'item' && !l.skip && l.id && l.unit === 'pc') have[l.id] = (have[l.id] || 0) + l.qty; });
    var h = S.history[b.i]; return ((h && !h.unplanned && h.items) || []).filter(function (x) { var id = tripIdOf(x); return have[id] < x[1] && (x[3] === 'pc' || x[3] === 'pack'); }).map(tripIdOf);
  }
  function readBill() {
    var b = U.bill, r = BILL.parseBill(b.text || ''), cands = candidates(), planned = plannedIds(S.history[b.i]);
    if (!r.lines.length) { b.msg = 'No bill lines found. Try the scan again with more light, or paste the text.'; return; }
    b.lines = r.lines.map(function (l) { return billLine(l, cands, planned); });
    readShop(b);
    b.count = r.count; b.total = r.total; b.sum = r.sum; b.ok = r.ok; b.step = 'check'; b.msg = ''; b.warned = false; b.typed = false; b.leave = ''; b.touched = false;
    if (b.fresh) { b.dateUnread = !(r.date && r.date <= ymd(new Date())); b.date = b.dateUnread ? ymd(new Date()) : r.date; }
  }
  // The shop name: one used before for this bill's header, or an earlier name printed at the top, or the web address.
  // Anything else found is only offered to tap.
  function readShop(b) {
    var f = BILL.shopOf(b.text || ''), top = ' ' + BILL.norm((b.text || '').split('\n').slice(0, 12).join(' ')).replace(/[^a-z0-9]+/g, ' ') + ' ', names = [], before = '', named = '';
    S.history.forEach(function (h) {
      if (!h.shop) return;
      if (names.indexOf(h.shop) === -1) names.push(h.shop);
      if (!before && f.head && h.bill && h.bill.head === f.head) before = h.shop;
    });
    named = names.filter(function (n) { var k = BILL.norm(n).replace(/[^a-z0-9]+/g, ' ').trim(); return k.length > 1 && top.indexOf(' ' + k + ' ') !== -1; })[0] || '';
    b.head = f.head;
    if (!b.shop || b.shop === b.autoShop) b.shop = b.autoShop = before || named || f.web;
    var ideas = [];
    [before, named, f.web].concat(f.options, names.slice(0, 3)).forEach(function (n) {
      // one letter off a name already offered is the same name, misread
      if (n && !ideas.some(function (x) { return x.toLowerCase() === n.toLowerCase() || n.length > 3 && BILL.near(x, n); })) ideas.push(n.slice(0, 40));
    });
    b.shopIdeas = ideas.slice(0, 4);
  }
  function shopChips(b) {
    var l = (b.shopIdeas || []).filter(function (n) { return n !== b.shop; });
    return l.length ? '<div class="shopideas"><span>' + (b.shop ? 'Not right? Tap another' : 'Tap a name') + '</span><div class="chips">' + l.map(function (n) { return '<button type="button" data-act="shoppick" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div></div>' : '';
  }
  function recheckBill() { var b = U.bill; b.sum = Math.round(b.lines.reduce(function (a, x) { return a + (x.skip ? 0 : x.price); }, 0) * 100) / 100; b.ok = b.total != null && Math.abs(b.sum - b.total) <= 0.01; }
  // Links a bill line to an item; other lines with the same till name follow unless the user set them.
  function setLine(k, id) {
    U.bill.touched = true;
    var b = U.bill, first = b.lines[k], key = BILL.keyOf(first.till);
    b.lines.forEach(function (l) {
      if (l !== first && (l.user || l.skip || l.kind !== 'item' || !key || BILL.keyOf(l.till) !== key)) return;
      l.id = id; l.how = 'user'; l.user = true; l.isNew = false; l.skip = false; l.flags = [];
    });
    recheckBill(); U.sheet = null;
  }
  // One line cannot cost more than the whole bill (plus what was taken off): the price was misread.
  function overBill(l) {
    var b = U.bill; if (!b || b.total == null || l.kind !== 'item') return false;
    var off = b.lines.reduce(function (a, x) { return x.price < 0 && !x.skip ? a - x.price : a; }, 0);
    return l.price > b.total + off + 0.005;
  }
  function lineNeedsCheck(l) { return l.kind === 'item' && !l.skip && (!l.checked && overBill(l) || !l.isNew && (!l.id || l.flags.length > 0 && !l.checked)); }
  function saveBill() {
    var b = U.bill, h = b.fresh ? { ts: 0, items: [], unplanned: true } : S.history[b.i]; if (!h) return;
    if (b.fresh) {
      var de = document.getElementById('billdate'); if (de && de.value) b.date = de.value;
      var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.date || '');
      if (!dm || b.date > ymd(new Date())) { say(dm ? 'The trip date cannot be in the future.' : 'Choose the date of the trip.'); return; }
      h.ts = Math.min(new Date(+dm[1], +dm[2] - 1, +dm[3], 12).getTime(), Date.now());
      var sum = b.total != null ? b.total : b.sum, day = new Date(h.ts).toDateString(), mark = day + ' ' + sum;
      if (b.dupOk !== mark && S.history.some(function (x) { return x.bill && new Date(x.ts).toDateString() === day && Math.abs(x.bill.total - sum) < 0.005; })) {
        b.dupOk = mark; say('A bill with this date and total is already saved. Tap Save bill again to add it twice.'); return;
      }
    }
    var planned = {}; if (!h.unplanned) h.items.forEach(function (x) { var id = tripIdOf(x); if (id) planned[id] = true; });
    var lines = [], n = 0;
    b.lines.forEach(function (l) {
      if (l.skip) return;
      var o = { till: l.till, qty: l.qty, unit: l.unit, price: l.price, kind: l.kind };
      if (l.hand) o.hand = true;
      if (l.kind === 'item' && !l.checked && l.read != null && l.flags.indexOf('guess') !== -1) o.guess = l.read;
      if (l.kind === 'item') {
        if (l.isNew && sameName(l.newName)) { l.id = sameName(l.newName).id; l.isNew = false; l.user = true; }
        if (l.isNew) {
          var sec = guessSec(l.newName) || (secBy.other ? 'other' : S.secs[0].id);
          var c = { id: uid('i'), name: l.newName, de: '', alias: '', sec: sec, alt: '', pic: '', auto: true };
          S.items.push(c); index(); noteUnmatched(c.name, false); l.id = c.id; l.user = true; n++;
        }
        if (l.id) { o.id = l.id; o.extra = !planned[l.id]; if (l.user) S.learn[BILL.keyOf(l.till)] = l.id; } else o.extra = true;
      }
      lines.push(o);
    });
    if (!lines.length) { say('Add at least one line.'); return; }
    var total = b.total != null ? b.total : b.sum;
    var head = b.head || (h.bill && h.bill.head);
    h.bill = { total: total, lines: lines, at: Date.now() };
    if (head) h.bill.head = head; // remembers which shop name belongs to this bill header
    if (h.unplanned) {
      var rows = {}; h.items = [];
      lines.forEach(function (l, k) {
        if (l.kind !== 'item') return;
        var c = l.id ? itemBy[l.id] : null, u = l.unit || 'pc', key = (l.id || 'line' + k) + ' ' + u;
        if (rows[key]) rows[key][1] += l.qty || 1; else h.items.push(rows[key] = [c ? c.name : l.till, l.qty || 1, c ? picOfItem(c) : 'generic-bag', u, l.id || '']);
      });
    }
    h.shop = (b.shop || '').trim().slice(0, 40) || undefined; if (h.shop === undefined) delete h.shop;
    if (b.fresh) {
      while (S.history.some(function (x) { return x.ts === h.ts; })) h.ts -= 1000;
      S.history.push(h); S.history.sort(function (a, z) { return z.ts - a.ts; });
    }
    var i = b.fresh ? S.history.indexOf(h) : b.i; U.bill = null; U.sub = 'history'; U.openDay = i;
    save(); say('Bill saved' + (n ? ' · ' + n + (n === 1 ? ' new item' : ' new items') : ''));
  }
  function billTrip(h) {
    var bill = h.bill, lines = bill.lines.filter(function (l) { return l.kind === 'item'; }), used = {}, rows = { bought: [], extra: [], not: [] }, other = 0;
    bill.lines.forEach(function (l) { if (l.kind !== 'item') other += l.price; });
    var byId = {}; lines.forEach(function (l) { if (l.id) (byId[l.id] = byId[l.id] || []).push(l); });
    (h.unplanned ? [] : h.items).forEach(function (x) {
      var id = tripIdOf(x), ls = id ? byId[id] : null;
      if (ls) {
        used[id] = true; var q = 0, p = 0; ls.forEach(function (l) { q += l.qty; p += l.price; });
        var u = ls[0].unit, pu = x[3] || 'pc', a = BU[pu], z = BU[u], diff = '';
        // packs and pieces count the same; weights and volumes allow 10 % either way
        if ((pu === 'pc' || pu === 'pack') && u === 'pc') { u = pu; if (q < x[1]) diff = fmtQty(x[1] - q, pu) + ' less'; else if (q > x[1]) diff = fmtQty(q - x[1], pu) + ' more'; }
        else if (a && z && a[0] === z[0] && a[0] !== 'pc') { var r = (q * z[1]) / (x[1] * a[1]); if (r < 0.9) diff = 'less than planned'; else if (r > 1.1) diff = 'more than planned'; }
        rows.bought.push({ name: x[0], pic: x[2], pq: x[1], pu: x[3], q: q, u: u, p: p, diff: diff });
      }
      else rows.not.push({ name: x[0], pic: x[2], id: id, pq: x[1], pu: x[3] });
    });
    lines.forEach(function (l) { if (!l.id || !used[l.id]) { var c = l.id ? itemBy[l.id] : null; rows.extra.push({ name: c ? c.name : l.till, pic: c ? picOfItem(c) : 'generic-bag', q: l.qty, u: l.unit, p: l.price }); } });
    return { rows: rows, other: other, total: bill.total };
  }
  function tripSub(h) { return (h.shop ? esc(h.shop) + ' · ' : '') + (h.bill ? esc(eur(h.bill.total)) : ''); }
  function viewBillDay(h, i) {
    var t = billTrip(h), r = t.rows, s = '<div class="bsum"><b>' + esc(eur(t.total)) + '</b> total' + (h.shop ? ' · ' + esc(h.shop) : '') + '</div>';
    function row(x, mid) { return '<div class="brow">' + pic(x.pic) + '<span class="tx"><span class="nm">' + esc(x.name) + '</span><small>' + mid + '</small></span>' + (x.p != null ? '<b>' + esc(eur(x.p)) + '</b>' : '') + (x.id !== undefined ? '<button class="keep" data-act="keepon" data-id="' + esc(x.id || '') + '" data-i="' + i + '" data-n="' + esc(x.name) + '">Keep on list</button>' : '') + '</div>'; }
    if (r.bought.length) s += '<div class="secl">Bought as planned</div>' + r.bought.map(function (x) { return row(x, 'planned ' + esc(fmtQty(x.pq, x.pu)) + ' → bought ' + esc(fmtQty(x.q, x.u)) + (x.diff ? ' · <strong>' + esc(x.diff) + '</strong>' : '')); }).join('');
    if (r.extra.length) s += '<div class="secl">' + (h.unplanned ? 'On the bill' : 'Extra, not planned') + '</div>' + r.extra.map(function (x) { return row(x, esc(fmtQty(x.q, x.u))); }).join('');
    if (r.not.length) s += '<div class="secl">Not bought</div>' + r.not.map(function (x) { return row(x, 'planned ' + esc(fmtQty(x.pq, x.pu)) + ' · not on the bill'); }).join('');
    if (t.other) s += '<div class="bsum2">Deposit and discounts: ' + esc(eur(t.other)) + '</div>';
    return s;
  }
  function viewBill() {
    var b = U.bill, h = S.history[b.i], dt = h ? new Date(h.ts).toLocaleDateString('en-GB', DAYF) : '';
    var hd = viewPageHead(b.editing ? 'Correct bill' : b.fresh ? 'Trip from a bill' : 'Add bill', { sub: dt }).replace('data-act="back"', 'data-act="billback"') + '<main>';
    if (b.step === 'input') {
      hd += '<label class="fld">Shop name (optional)<input id="billshop" value="' + esc(b.shop || '') + '" maxlength="40" placeholder="e.g. Supermarket" autocomplete="off"></label>';
      hd += '<p class="syncp">Scan the bill with the camera. The picture is read on this phone and thrown away. It is not saved to Photos and never sent anywhere.</p>';
      hd += '<button class="primary" data-act="scanbill"' + (SCAN && SCAN.supported() && !b.busy ? '' : ' disabled') + '>Scan bill</button>';
      if (!(SCAN && SCAN.supported())) hd += '<p class="syncp">Scanning is not available here. Choose a PDF or picture, or paste the bill text.</p>';
      hd += '<label class="alt filebtn' + (b.busy ? ' busy' : '') + '">' + (b.busy ? 'Reading the file…' : 'Choose a PDF or picture') + '<input id="billfile" type="file" accept="application/pdf,image/*"' + (b.busy ? ' disabled' : '') + '></label><p class="syncp">A bill PDF from your email works best. The file is read on this phone and is not stored.</p>';
      hd += '<div class="lbl"><span>Or paste the bill text</span></div><p class="syncp">Hard to read bill? Take a photo, press and hold its text in Photos, tap Select All and Copy, then paste it here.</p><textarea id="billtext" class="unlist" rows="6" placeholder="Paste the bill text here" autocomplete="off" autocapitalize="off" spellcheck="false">' + esc(b.text || '') + '</textarea>';
      if (b.msg) hd += '<p class="syncmsg" role="alert">' + esc(b.msg) + '</p>';
      return hd + '<button class="alt" data-act="readbill"' + (b.busy ? ' disabled' : '') + ' style="width:100%;display:block">Read pasted text</button><button class="alt" data-act="typebill"' + (b.busy ? ' disabled' : '') + ' style="width:100%;display:block">Type the lines yourself</button></main>';
    }
    var chk = b.lines.filter(lineNeedsCheck), good = b.lines.filter(function (l) { return l.kind === 'item' && !l.skip && !lineNeedsCheck(l); }), oth = b.lines.filter(function (l) { return l.kind !== 'item'; });
    hd += '<div class="bsum">' + billSum(b) + '</div><div id="billgap">' + billGap(b) + '</div>';
    if (b.fresh) hd += '<label class="fld">Date of the trip<input id="billdate" type="date" value="' + esc(b.date) + '"></label>' + (b.dateUnread && !b.typed ? '<p class="syncp datenote" role="status">The date could not be read from the bill, so today is filled in. Please check it.</p>' : '');
    hd += '<label class="fld">Shop name (optional)<input id="billshop" value="' + esc(b.shop || '') + '" maxlength="40" placeholder="e.g. Supermarket" autocomplete="off"></label>' + shopChips(b);
    var got = b.lines.filter(function (l) { return l.kind === 'item' && !l.skip; }).length;
    if (!b.ok && !b.typed && b.count > got && b.count - got <= 2) hd += '<p class="syncp countnote" role="status">The bill seems to list ' + b.count + ' items, ' + got + (got === 1 ? ' was' : ' were') + ' read. Add the missing line below.</p>';
    if (!b.ok || b.typed) hd += '<label class="fld">Total on the bill (EUR)<input id="billtotal" inputmode="decimal" value="' + esc(b.total != null ? String(b.total).replace('.', ',') : '') + '"></label>';
    function lrow(l) {
      var k = b.lines.indexOf(l), c = l.id ? itemBy[l.id] : null, to = l.isNew ? 'New item: ' + l.newName : c ? c.name : 'Choose item';
      return '<button class="brow" data-act="pickline" data-k="' + k + '">' + pic(c ? picOfItem(c) : 'generic-bag') + '<span class="tx"><span class="nm">' + esc(l.till) + '</span><small>→ ' + esc(to) + ' · ' + esc(l.qty != null ? fmtQty(l.qty, l.unit) : '') + (!l.skip && overBill(l) ? ' · <strong>more than the whole bill, check the price</strong>' : !l.skip && !l.checked && l.read != null ? ' · <strong>price read as ' + esc(eur(l.read)) + ', corrected, please check</strong>' : !l.skip && !l.checked && l.flags.indexOf('price') !== -1 ? ' · <strong>price unclear, please check</strong>' : !l.skip && !l.checked && l.flags.indexOf('split') !== -1 ? ' · <strong>name was joined with another, please check</strong>' : '') + '</small></span><b>' + esc(eur(l.price)) + '</b></button>';
    }
    if (chk.length) hd += '<div class="secl">Please check (' + chk.length + ')</div>' + chk.map(lrow).join('');
    var planned = plannedIds(h), on = good.filter(function (l) { return planned.indexOf(l.id) !== -1; }), off = good.filter(function (l) { return planned.indexOf(l.id) === -1; }), miss = missingPlanned();
    if (off.length) hd += '<div class="secl">' + (b.fresh || (h && h.unplanned) ? 'On the bill' : 'Not on your list') + ' (' + off.length + ')</div>' + off.map(lrow).join('');
    if (miss.length) hd += '<div class="secl">On your list, not found yet (' + miss.length + ')</div>' + miss.map(function (id) { var c = itemBy[id]; return '<div class="brow">' + pic(picOfItem(c)) + '<span class="tx"><span class="nm">' + esc(c.name) + '</span></span><button class="keep" data-act="findline" data-id="' + esc(id) + '">Find on bill</button></div>'; }).join('');
    if (on.length) hd += '<div class="secl">On your list (' + on.length + ')</div>' + on.map(lrow).join('');
    if (oth.length) hd += '<div class="secl">Deposit and discounts</div>' + oth.map(function (l) { return '<div class="brow"><span class="tx"><span class="nm">' + esc(l.name || l.till) + '</span></span><b>' + esc(eur(l.price)) + '</b>' + (l.hand ? '<button class="keep" data-act="rmline" data-k="' + b.lines.indexOf(l) + '">Remove</button>' : '') + '</div>'; }).join('');
    return hd + '<button class="alt" data-act="addline" style="width:100%;display:block">Add a missing line</button><button class="alt" data-act="billagain" style="width:100%;display:block">' + (b.leave === 'again' ? 'Not saved yet. Tap again to go back' : 'Back') + '</button>' +
      '<div class="savebar"><button class="primary" data-act="savebill">Save bill' + (chk.length ? ' (' + chk.length + ' to check)' : '') + '</button></div></main>';
  }
  // What is missing when the lines do not add up, with the ways to put it right.
  function billGap(b) {
    if (b.ok || b.total == null) return '';
    var d = Math.round((b.total - b.sum) * 100) / 100;
    return '<div class="gap" role="status"><p>' + (d > 0 ? '<b>' + esc(eur(d)) + ' is missing</b> from the lines.' : 'The lines are <b>' + esc(eur(-d)) + ' more</b> than the total.') + '</p>' +
      (d > 0 ? '<button class="alt" data-act="addgap" data-p="' + esc(d.toFixed(2).replace('.', ',')) + '">Add a line for ' + esc(eur(d)) + '</button>' : '') +
      (b.editing ? '' : '<button class="alt" data-act="pasteinstead">' + (b.leave === 'paste' ? 'Lines will be read again. Tap again' : 'Paste copied text instead') + '</button><p class="syncp">In Photos, press and hold the text on the bill, then Select All and Copy.</p>') + '</div>';
  }
  function billSum(b) { return '<b>' + (b.total != null ? esc(eur(b.total)) : 'No total found') + '</b>' + (b.ok ? ' · lines add up' : b.total != null ? ' · lines add up to ' + esc(eur(b.sum)) + ', check them' : ''); }
  function pickRows(list) { return list.map(function (c) { return '<button class="srow" data-act="setline" data-id="' + esc(c.id) + '"><span class="tx"><span class="nm">' + esc(c.name) + '</span>' + (deOf(c) ? '<span class="de" style="display:block">' + esc(deOf(c)) + '</span>' : '') + '</span>' + pic(picOfItem(c)) + '</button>'; }).join(''); }
  function pickResults(sh) {
    var l = U.bill.lines[sh.k], q = norm(sh.pq || ''), list;
    if (!q && sh.sec && secBy[sh.sec]) return '<button class="alt allsec" data-act="linesec" data-id="">← All sections</button><div class="lbl"><span>' + esc(secBy[sh.sec].name) + '</span></div>' + (pickRows(secItems(sh.sec)) || '<p class="syncp">No items in this section yet.</p>');
    if (q) list = S.items.filter(function (c) { return matches(c, sh.pq); }).slice(0, 12);
    else {
      var ids = missingPlanned().concat(shortPlanned());
      (l.cands || []).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
      list = ids.slice(0, 12).map(function (id) { return itemBy[id]; }).filter(Boolean);
    }
    var sections = q ? '' : '<div class="lbl"><span>Or browse a section</span></div><div class="sgrid">' + S.secs.map(function (x) { return '<button data-act="linesec" data-id="' + esc(x.id) + '">' + pic(picOfSec(x)) + '<span>' + esc(x.name) + '</span></button>'; }).join('') + '</div>';
    return (pickRows(list) || '<p class="syncp">' + (q ? 'No item found. Use New item below.' : 'No suggestion. Search for the item, or add it as new.') + '</p>') + sections;
  }
  function viewAddLine(sh) {
    return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Add a bill line"><div class="top"><span class="serif tt">Add a missing line</span><button data-act="closesheet">Close</button></div>' +
      '<label class="fld">Name on the bill<input id="alname" maxlength="60" value="' + esc(sh.name) + '" placeholder="e.g. Test Item Alpha" autocomplete="off"></label>' +
      '<div class="two"><label class="fld">Quantity<input id="alq" inputmode="decimal" value="' + esc(sh.q) + '"></label><label class="fld">Price (EUR)<input id="alp" inputmode="decimal" value="' + esc(sh.p) + '"></label></div>' +
      '<label class="chkline"><input id="alback" type="checkbox"' + (sh.back ? ' checked' : '') + '> Money back (Pfand or discount): subtract it</label>' +
      (sh.msg ? '<p class="syncmsg" role="alert">' + esc(sh.msg) + '</p>' : '') +
      '<p class="syncp">The price is what the whole line cost.</p><button class="primary" data-act="alsave">Add line</button></div>';
  }
  function decimal(s) { var t = String(s).trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? +t : NaN; }
  // After a line that needed a check is settled, open the next one, so the list can be worked through in one go.
  function nextCheck(k, needed) {
    if (!needed) return;
    var b = U.bill, order = b.lines.map(function (l, i) { return i; }).filter(function (i) { return i !== k && lineNeedsCheck(b.lines[i]); });
    var next = order.filter(function (i) { return i > k; })[0]; if (next === undefined) next = order[0];
    if (next !== undefined) U.sheet = { kind: 'line', k: next, pq: '' };
  }
  // Leaving a read bill that is not saved takes a second tap.
  function mayLeave(how) {
    var b = U.bill; if (!b || b.step !== 'check' || (b.editing && !b.touched) || !b.lines.length || b.leave === how) return true;
    b.leave = how; say('Not saved yet. Tap again to leave without saving.'); return false;
  }
  function viewFindSheet(sh) {
    var b = U.bill, c = itemBy[sh.id], planned = plannedIds(S.history[b.i]);
    var rank = function (l) { return !l.id && !l.isNew ? 0 : planned.indexOf(l.id) === -1 ? 1 : 2; };
    var list = b.lines.filter(function (l) { return l.kind === 'item' && !l.skip; }).sort(function (x, y) { return rank(x) - rank(y); });
    return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Choose bill line"><div class="top"><span class="serif tt">Which line is ' + esc(c ? c.name : 'it') + '?</span><button data-act="closesheet">Done</button></div>' +
      list.map(function (l) { var t = l.isNew ? 'New item: ' + l.newName : itemBy[l.id] ? itemBy[l.id].name : 'Not matched'; var armed = sh.arm === b.lines.indexOf(l); t = armed ? 'Used by ' + t + ' · tap again to move it' : t; return '<button class="brow" data-act="linkline" data-k="' + b.lines.indexOf(l) + '"><span class="tx"><span class="nm">' + esc(l.till) + '</span><small>' + (armed ? '' : 'now: ') + esc(t) + '</small></span><b>' + esc(eur(l.price)) + '</b></button>'; }).join('') +
      '<button class="alt" data-act="closesheet">It is not on this bill</button></div>';
  }
  function viewLineSheet(sh) {
    var l = U.bill.lines[sh.k];
    return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Choose item"><div class="top"><span class="serif tt">Which item is this?</span><button data-act="closesheet">Done</button></div>' +
      '<p class="syncp"><b>' + esc(l.till) + '</b></p>' +
      '<label class="fld">Search your items<input id="pickq" type="search" value="' + esc(sh.pq || '') + '" placeholder="e.g. tomatoes or Tomaten" autocomplete="off" autocapitalize="off"></label>' +
      '<div class="list" id="pickres" style="margin-top:10px">' + pickResults(sh) + '</div>' +
      '<button class="alt" data-act="newline">New item “' + esc(titleCase(BILL.tokensOf(l.till).join(' ')) || l.till) + '”</button>' +
      '<div class="two"><label class="fld">Quantity<input id="lq" inputmode="decimal" value="' + esc(l.qty != null ? String(l.qty).replace('.', ',') : '') + '"></label><label class="fld">Price (EUR)<input id="lp" inputmode="decimal" value="' + esc(String(l.price).replace('.', ',')) + '"></label></div>' +
      (l.id || l.isNew ? '<button class="alt" data-act="okline">The name is right, the numbers are checked</button>' : '') +
      '<button class="del" data-act="skipline">Not food: leave out “' + esc(l.till.slice(0, 30)) + '”</button></div>';
  }
  function priceSheet(sh) {
    var c = itemBy[sh.id], l = priceList(sh.id).slice(0, 8).reverse(), units = {};
    l.forEach(function (x) { units[x.u] = (units[x.u] || 0) + 1; });
    var u = Object.keys(units).sort(function (a, b) { return units[b] - units[a]; })[0], pts = l.filter(function (x) { return x.u === u; });
    var min = Math.min.apply(null, pts.map(function (p) { return p.up; })), max = Math.max.apply(null, pts.map(function (p) { return p.up; })), W = 300, H = 110, svg = '';
    if (pts.length > 1) {
      var d = pts.map(function (p, k) { return Math.round(10 + k * (W - 20) / (pts.length - 1)) + ',' + Math.round(H - 12 - (max === min ? 0.5 : (p.up - min) / (max - min)) * (H - 24)); });
      svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="pchart" role="img" aria-label="Price trend"><polyline points="' + d.join(' ') + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' + d.map(function (p) { var xy = p.split(','); return '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="4" fill="currentColor"/>'; }).join('') + '</svg>';
    }
    return '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Price history"><div class="top"><span class="serif tt">' + esc(c ? c.name : 'Item') + '</span><button data-act="closesheet">Close</button></div>' + svg +
      '<div class="list" style="margin-top:10px">' + priceList(sh.id).slice(0, 12).map(function (x) { return '<div class="brow"><span class="tx"><span class="nm">' + esc(new Date(x.ts).toLocaleDateString('en-GB', DAYF)) + '</span><small>' + esc(fmtQty(x.qty, x.u)) + '</small></span><b>' + esc(eur(x.up)) + ' / ' + esc(x.u) + '</b></div>'; }).join('') + '</div></div>';
  }
  function viewPrices() {
    var h = viewPageHead('Price history').replace('data-act="back"', 'data-act="settingsback"') + '<main>', rows = [];
    S.items.forEach(function (c) { var l = priceList(c.id); if (l.length) rows.push({ c: c, l: l }); });
    if (!rows.length) return h + '<div class="empty">' + pic('generic-bag') + 'No prices yet. Add a bill to a trip in History and the prices show up here.</div></main>';
    rows.sort(function (a, b) { return a.c.name < b.c.name ? -1 : 1; });
    return h + '<div class="list" style="margin-top:12px">' + rows.map(function (r) {
      var a = r.l[0], prev = null; for (var i = 1; i < r.l.length; i++) if (r.l[i].u === a.u) { prev = r.l[i]; break; }
      var tr = prev ? (a.up > prev.up + 0.005 ? ' ▲' : a.up < prev.up - 0.005 ? ' ▼' : ' =') : '';
      return '<button class="srow" data-act="priceitem" data-id="' + esc(r.c.id) + '"><span class="tx"><span class="nm">' + esc(r.c.name) + '</span><small class="sm">' + esc(eur(a.up)) + ' / ' + esc(a.u) + tr + ' · ' + r.l.length + (r.l.length === 1 ? ' price' : ' prices') + '</small></span>' + pic(picOfItem(r.c)) + '</button>';
    }).join('') + '</div></main>';
  }
  function viewSpending() {
    var h = viewPageHead('Spending').replace('data-act="back"', 'data-act="settingsback"') + '<main>', months = {}, extra = 0, itemTot = 0;
    S.history.forEach(function (t) {
      if (!t.bill) return;
      var d = new Date(t.ts), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), m = months[k] = months[k] || { sum: 0, secs: {} };
      m.sum += t.bill.total || 0;
      t.bill.lines.forEach(function (l) { if (l.kind !== 'item') return; itemTot += l.price; var c = l.id ? itemBy[l.id] : null, sid = c ? c.sec : 'other'; m.secs[sid] = (m.secs[sid] || 0) + l.price; if (l.extra) extra += l.price; });
    });
    var keys = Object.keys(months).sort().reverse();
    if (!keys.length) return h + '<div class="empty">' + pic('generic-bag') + 'No spending yet. Add a bill to a trip in History.</div></main>';
    var mx = Math.max.apply(null, keys.map(function (k) { return months[k].sum; })) || 1;
    h += '<div class="secl">Per month</div>' + keys.slice(0, 12).map(function (k) {
      var d = new Date(k + '-15');
      return '<div class="brow"><span class="tx"><span class="nm">' + esc(d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })) + '</span><span class="bar"><i style="width:' + Math.round(100 * months[k].sum / mx) + '%"></i></span></span><b>' + esc(eur(months[k].sum)) + '</b></div>';
    }).join('');
    var last = months[keys[0]], sk = Object.keys(last.secs).sort(function (a, b) { return last.secs[b] - last.secs[a]; });
    h += '<div class="secl">Per section, latest month</div>' + sk.map(function (sid) { var s = secBy[sid]; return '<div class="brow">' + pic(s ? picOfSec(s) : 'generic-basket') + '<span class="tx"><span class="nm">' + esc(s ? s.name : 'Other') + '</span></span><b>' + esc(eur(last.secs[sid])) + '</b></div>'; }).join('');
    h += '<div class="secl">Extras</div><div class="bsum2">' + (itemTot ? Math.round(100 * extra / itemTot) : 0) + '% of the item prices were extras that were not planned.</div>';
    return h + '</main>';
  }
  // backup: one file, locked with a passphrase (PBKDF2-SHA256, AES-GCM). Nothing is sent anywhere.
  function toB64(buf) { var a = new Uint8Array(buf), s = '', i; for (i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function fromB64(s) { var b = atob(s), a = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function passKey(pass, salt, it) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: it, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function makeBackup(pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), it = 250000;
    return passKey(pass, salt, it).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(JSON.stringify(S))); }).then(function (ct) {
      return JSON.stringify({ app: 'titi', v: 1, kdf: 'PBKDF2-SHA256', it: it, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) });
    });
  }
  function openBackup(text, pass) {
    var f;
    try { f = JSON.parse(text); } catch (e) { return Promise.reject(new Error('This is not a TiTi backup file.')); }
    if (!f || f.app !== 'titi' || f.v !== 1 || typeof f.ct !== 'string' || typeof f.salt !== 'string' || typeof f.iv !== 'string' || !(f.it >= 100000 && f.it <= 2000000)) return Promise.reject(new Error('This is not a TiTi backup file.'));
    var salt, iv, ct;
    try { salt = fromB64(f.salt); iv = fromB64(f.iv); ct = fromB64(f.ct); } catch (e) { return Promise.reject(new Error('This is not a TiTi backup file.')); }
    return passKey(pass, salt, f.it).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, k, ct); }).then(function (pt) {
      var s = JSON.parse(new TextDecoder().decode(pt));
      if (!s || !Array.isArray(s.secs) || !Array.isArray(s.items) || !Array.isArray(s.history)) throw new Error('The backup is damaged.');
      return s;
    }, function () { throw new Error('Wrong passphrase, or the file is damaged.'); });
  }
  function viewBackup(sh) {
    var h = '<button class="scrim" data-act="closesheet" aria-label="Close"></button><div class="sheet" role="dialog" aria-label="Backup and restore"><div class="top"><span class="serif tt">Backup and restore</span><button data-act="closesheet">Close</button></div>', bk = U.backup || {}, msg = bk.msg ? '<p class="' + (bk.ok && /^File chosen/.test(bk.msg) ? 'syncp' : 'syncmsg') + '" role="alert">' + esc(bk.msg) + '</p>' : '', b = bk.busy ? ' disabled' : '';
    if (bk.step === 'make') {
      return h + '<p class="syncp">Choose a passphrase of at least 8 characters. The file is locked with it. Without the passphrase nobody can open it, not even you.</p>' +
        '<label class="fld">Passphrase<input id="bpass" type="password" autocomplete="new-password" value="' + esc(bk.pass || '') + '"></label><label class="fld">Repeat passphrase<input id="bpass2" type="password" autocomplete="new-password" value="' + esc(bk.pass2 || '') + '"></label>' + msg +
        '<button class="primary" data-act="domake"' + b + '>' + (bk.busy ? 'Locking…' : 'Create backup file') + '</button><button class="alt" data-act="bkmenu"' + b + '>Back</button></div>';
    }
    if (bk.step === 'restore') {
      return h + '<p class="syncp">Choose a TiTi backup file and enter its passphrase. Restoring replaces everything on this phone.</p>' + (SYNC && SYNC.on() ? '<p class="syncwarn">Cloud backup will be turned off first, so newer trips online are not deleted. Have your recovery code ready.</p>' : '') +
        '<label class="fld">Backup file<input id="rfile" type="file" accept=".titibackup,application/json,text/plain"></label><label class="fld">Passphrase<input id="rpass" type="password" autocomplete="off" value="' + esc(bk.rpass || '') + '"></label>' + msg +
        '<button class="del' + (bk.confirm ? ' arm' : '') + '" data-act="dorestore"' + b + '>' + (bk.confirm ? 'Tap again to replace everything on this phone' : 'Restore from file') + '</button><button class="alt" data-act="bkmenu"' + b + '>Back</button></div>';
    }
    return h + '<p class="syncp">The backup holds your list, items, History, bills and prices in one locked file. Keep it somewhere safe, for example in Files or iCloud Drive.</p>' + msg +
      '<button class="primary" data-act="bkmake">Create backup file</button><button class="alt" data-act="bkrestore">Restore from a backup file</button></div>';
  }
  var ACT = {
    clearq: function () { U.query = ''; U.focusQ = true; },
    clearpq: function () { if (U.sheet) { U.sheet.pq = ''; U.focusP = true; } },
    tab: function (t) { U.meal = null; U.lastTrip = null; U.confirmRm = false; U.armMeal = null; U.tab = t.dataset.tab; U.mealEdit = false; U.armDel = null; U.sub = U.tab === 'settings' && U.bill && U.bill.step === 'check' ? 'bill' : null; U.histEdit = false; U.delTrip = null; U.menu = false; if (U.tab !== 'plan') U.editing = false; if (U.tab === 'plan') U.section = null; U.query = ''; },
    back: function () { if (U.tab === 'meals') { U.meal = null; U.armMeal = null; } else if (U.section) { U.section = null; U.editing = false; } },
    chip: function (t) { U.section = t.dataset.id; },
    mealview: function (t) { U.meal = t.dataset.meal; U.armDel = null; U.armMeal = null; },
    openhist: function () { U.sub = 'history'; U.openDay = -1; U.histEdit = false; U.delTrip = null; },
    histedit: function () { U.histEdit = !U.histEdit; U.delTrip = null; },
    deltrip: function (t) {
      var ts = +t.dataset.ts; if (U.delTrip !== ts) { U.delTrip = ts; return; }
      S.history = S.history.filter(function (h) { return h.ts !== ts; });
      U.delTrip = null; U.openDay = -1; U.rmBill = null; if (!S.history.length) U.histEdit = false;
      MIRROR.hold = false; // deleting the last trip must reach the safe copy too, or it would be restored
      save(); say('Trip deleted');
    },
    settingsback: function () { U.sub = null; },
    gohome: function () { U.tab = 'plan'; U.section = null; U.editing = false; },
    add: function () { if (U.section) openItemSheet(null); else if (U.query.trim()) openItemSheet(null); else openSecSheet(null); },
    addnew: function () { openItemSheet(null); },
    edit: function () { U.editing = !U.editing; },
    opensec: function (t) { var s = secBy[t.dataset.id]; if (U.editing) openSecSheet(s); else { U.section = s.id; } },
    openshop: function () { U.tab = 'shop'; U.editing = false; },
    rmticked: function () { U.menu = false; U.confirmRm = true; },
    rmcancel: function () { U.confirmRm = false; },
    rmconfirm: function () { var ids = selIds().filter(function (c) { return S.picked[c.id]; }); ids.forEach(function (c) { setSel(c, false); }); U.confirmRm = false; save(); say(countWord(ids.length) + ' removed from Shop'); },
    rmmeal: function (t) {
      var id = t.dataset.meal; if (U.armMeal !== id) { U.armMeal = id; return; }
      U.armMeal = null; var gone = mealOnly({ id: id });
      gone.forEach(function (i) { delete S.sel[i]; delete S.picked[i]; });
      delete S.mealAdded[id]; save(); say(gone.length ? countWord(gone.length) + ' removed from Shop' : 'Nothing to remove: the other meal still needs these');
    },
    edititem: function (t) { openItemSheet(itemBy[t.dataset.id]); },
    toggle: function (t) { var c = itemBy[t.dataset.id]; setSel(c, !S.sel[c.id]); save(); },
    pick: function (t) { var id = t.dataset.id; if (S.picked[id]) delete S.picked[id]; else S.picked[id] = true; save(); },
    menu: function () { U.menu = !U.menu; },
    selall: function () { var all = selIds(), every = all.length && all.every(function (c) { return S.picked[c.id]; }); all.forEach(function (c) { if (every) delete S.picked[c.id]; else S.picked[c.id] = true; }); U.menu = false; save(); },
    mark: function () { U.menu = false; shoppedFlow(); },
    buyagain: function () { if (!S.history.length) return; var n = buyFrom(S.history[0]); save(); say(n ? 'Added ' + n + ' items from the last trip' : 'Those items are already on the list'); },
    again: function (t) { var d = S.history[+t.dataset.i], n = buyFrom(d); save(); U.tab = 'shop'; say(n ? 'Added ' + n + ' items to Shop' : 'Those items are already on the list'); },
    day: function (t) { U.delTrip = null; var i = +t.dataset.i; U.openDay = U.openDay === i ? -1 : i; },
    mode: function (t) { U.armMeal = null; S.mode[t.dataset.meal] = t.dataset.mode; save(); },
    mealedit: function () { U.mealEdit = !U.mealEdit; U.armDel = null; U.armMeal = null; },
    mealadd: function () { U.armDel = null; openMeal(null); },
    mealopen: function (t) { U.armDel = null; var m = mealById(t.dataset.meal); if (m) openMeal(m); },
    mealdel: function (t) {
      var id = t.dataset.meal; if (U.armDel !== id) { U.armDel = id; return; }
      U.armDel = null; putMeal({ id: id, del: true }); delete S.mealAdded[id]; save(); say('Meal deleted. Items already on the list stay.');
    },
    mealback: function () { S.meals.forEach(function (r) { if (r.del && builtMeal(r.id)) putMeal({ id: r.id, reset: true }); }); save(); },
    mealpics: function () { var sh = U.sheet; sh.allPics = !sh.allPics; sh.pq = ''; },
    mealtwo: function () {
      var sh = U.sheet; sh.two = !sh.two;
      // switched off: what was "from scratch" joins the one list, so nothing disappears unseen
      if (!sh.two) { sh.moved = sh.scratch.filter(function (x) { return sh.rest.indexOf(x) === -1; }); sh.rest = sh.rest.concat(sh.moved); }
      else if (sh.moved) { sh.rest = sh.rest.filter(function (x) { return sh.moved.indexOf(x) === -1; }); sh.moved = null; }
    },
    mealway: function (t) { U.sheet.way = t.dataset.l; },
    ingadd: function (t) { var sh = U.sheet; sh.step = 'pick'; sh.list = t.dataset.l; sh.sec = ''; sh.pq = ''; },
    ingdone: function () { var sh = U.sheet; sh.step = 'edit'; sh.pq = ''; sh.sec = ''; },
    linesec: function (t) { U.sheet.sec = t.dataset.id; U.sheet.pq = ''; },
    shopname: function (t) { var h = t.dataset.ts ? S.history.filter(function (x) { return x.ts === +t.dataset.ts; })[0] : S.history[+t.dataset.i]; if (h) U.sheet = { kind: 'shop', ts: h.ts, v: h.shop || '' }; },
    shoppick: function (t) { if (U.bill) U.bill.shop = t.dataset.v; },
    shopsave: function () {
      var sh = U.sheet; if (!sh || sh.kind !== 'shop') return;
      var h = S.history.filter(function (x) { return x.ts === sh.ts; })[0], v = sh.v.trim().slice(0, 40);
      if (h) { if (v) h.shop = v; else delete h.shop; save(); }
      U.sheet = null; if (h) say('Saved');
    },
    tripdate: function (t) { var h = S.history.filter(function (x) { return x.ts === +t.dataset.ts; })[0]; if (h) U.sheet = { kind: 'tripdate', ts: h.ts, v: ymd(new Date(h.ts)), msg: '' }; },
    // A trip is known by its time, so a new date gives it a new key: sync sees the old one removed and the new one added.
    tripdatesave: function () {
      var sh = U.sheet; if (!sh || sh.kind !== 'tripdate') return;
      var el = document.getElementById('tdin'); if (el) sh.v = el.value;
      var h = S.history.filter(function (x) { return x.ts === sh.ts; })[0]; if (!h) { U.sheet = null; return; }
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sh.v || '');
      if (!m || sh.v > ymd(new Date())) { sh.msg = m ? 'The trip date cannot be in the future.' : 'Choose the date of the trip.'; return; }
      if (sh.v !== ymd(new Date(h.ts))) {
        var old = new Date(h.ts), ts = Math.min(new Date(+m[1], +m[2] - 1, +m[3], old.getHours(), old.getMinutes(), old.getSeconds(), old.getMilliseconds()).getTime(), Date.now());
        while (S.history.some(function (x) { return x !== h && x.ts === ts; })) ts -= 1000;
        if (U.lastTrip === h.ts) U.lastTrip = ts;
        h.ts = ts; S.history.sort(function (a, b) { return b.ts - a.ts; });
        U.openDay = S.history.indexOf(h); U.delTrip = null; U.rmBill = null;
        save(); say('Date changed');
      }
      U.sheet = null;
    },
    ingsec: function (t) { U.sheet.sec = t.dataset.id; U.sheet.pq = ''; },
    ingtoggle: function (t) { var l = U.sheet[U.sheet.list], i = l.indexOf(t.dataset.id); if (i === -1) l.push(t.dataset.id); else l.splice(i, 1); },
    ingrm: function (t) { var sh = U.sheet, l = sh[t.dataset.l], i = l.indexOf(t.dataset.id); if (i !== -1) l.splice(i, 1); },
    ingnew: function () {
      var sh = U.sheet, name = sh.pq.trim(); if (!name) return;
      var twin = sameName(name); if (twin) { if (sh[sh.list].indexOf(twin.id) === -1) sh[sh.list].push(twin.id); sh.pq = ''; return; }
      var rec = { id: uid('i'), name: name, de: '', alias: '', sec: newItemSec(sh), alt: '', pic: autoPic(name) || '', auto: true };
      S.items.push(rec); noteUnmatched(name, false); index(); save(); sh[sh.list].push(rec.id); sh.pq = '';
    },
    mealsave: function () {
      var sh = U.sheet, name = sh.name.trim(); if (!name) return;
      var id = sh.id || uid('m');
      putMeal(cleanMeal({ id: id, name: name, pic: sh.pic, two: sh.two, rest: sh.rest, scratch: sh.two ? sh.scratch : [], ready: sh.two ? sh.ready : [] }));
      save(); U.sheet = null; say('Saved');
    },
    addmeal: function (t) {
      var m = mealById(t.dataset.meal); if (!m) return; var md = m.modes.length ? (m.modes.filter(function (x) { return x.id === modeOf(m); })[0] || m.modes[0]) : null;
      var all = found((md ? md.ids : []).concat(m.rest)), had = {}; all.forEach(function (i) { had[i] = !!S.sel[i]; });
      var n = addMany(all), owned = (S.mealAdded[m.id] || []).filter(function (i) { return S.sel[i]; });
      all.forEach(function (i) { var other = Object.keys(S.mealAdded).some(function (k) { return k !== m.id && S.mealAdded[k].indexOf(i) !== -1; }); if ((!had[i] || other) && owned.indexOf(i) === -1) owned.push(i); });
      if (owned.length) S.mealAdded[m.id] = owned; save(); U.tab = 'shop'; U.editing = false; say(n ? n + ' items added to Shop' : 'Everything is already on the list');
    },
    closesheet: function () { U.sheet = null; U.backup = null; },
    opensync: function () { U.sheet = { kind: 'sync', step: SYNC.on() ? 'on' : 'off', confirm: false, msg: '', busy: false, code: '' }; },
    syncback: function () { U.sheet.step = SYNC.on() ? 'on' : 'off'; U.sheet.msg = ''; U.sheet.confirm = false; },
    syncmore: function () { U.sheet.step = 'more'; U.sheet.msg = ''; U.sheet.confirm = false; },
    syncsaved: function () { setMeta('codeSaved', true); U.sheet.step = 'on'; },
    openrestore: function (t) { ACT.openbackup(t); ACT.bkrestore(t); },
    wskip: function () { endWelcome(); },
    wrestore: function () {
      var w = U.welcome, el = document.getElementById('wcode'); if (!w || w.busy) return; if (el) w.code = el.value;
      w.busy = true; w.msg = '';
      SYNC.join(w.code).then(function () { setMeta('codeSaved', true); endWelcome(); say('Restored: welcome back'); render(); }, function (e) { w.busy = false; w.msg = e.message; render(); });
    },
    syncjoinform: function () { U.sheet.step = 'join'; U.sheet.msg = ''; },
    syncstart: function () {
      var sh = U.sheet; if (!S.history.length && !sh.newok) { sh.step = 'fresh'; sh.msg = ''; return; }
      startShare(sh);
    },
    syncstartanyway: function () { var sh = U.sheet; sh.newok = true; startShare(sh); },
    addtrip: function () { U.delTrip = null; U.sheet = { kind: 'pasttrip', date: ymd(new Date()), lines: [], pq: '', msg: '' }; },
    ptadd: function (t) { var c = itemBy[t.dataset.id], sh = U.sheet; if (!c || sh.lines.some(function (l) { return l.id === c.id; })) return; var d = smartDefault(c); sh.lines.push({ id: c.id, name: c.name, pic: picOfItem(c), q: d.q, u: d.u }); sh.pq = ''; sh.msg = ''; },
    ptnew: function () { var sh = U.sheet, nm = titleCase(sh.pq.trim()); if (!nm || sh.lines.some(function (l) { return norm(l.name) === norm(nm); })) { if (nm) { sh.pq = ''; sh.msg = ''; } return; } sh.lines.push({ id: '', name: nm, pic: autoPic(nm) || 'generic-basket', q: 1, u: 'pc' }); sh.pq = ''; sh.msg = ''; },
    ptinc: function (t) { var l = U.sheet.lines[+t.dataset.k]; if (!l) return; l.q = Math.round((l.q + ptStep(l.u)) * 10) / 10; },
    ptdec: function (t) { var l = U.sheet.lines[+t.dataset.k]; if (!l) return; var n = Math.round((l.q - ptStep(l.u)) * 10) / 10; if (n > 0) l.q = n; },
    ptunit: function (t) { var l = U.sheet.lines[+t.dataset.k], u = t.dataset.u; if (!l || ALL_UNITS.indexOf(u) === -1 || l.u === u) return; l.u = u; l.q = FIRST[u]; },
    ptdel: function (t) { U.sheet.lines.splice(+t.dataset.k, 1); },
    ptsave: function () {
      var sh = U.sheet, de = document.getElementById('ptdate'); if (de && de.value) sh.date = de.value;
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sh.date || '');
      if (!m) { sh.msg = 'Choose the date of the trip.'; return; }
      if (!sh.lines.length) { sh.msg = 'Add at least one item.'; return; }
      var day = new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0), now = Date.now();
      if (day.getFullYear() !== +m[1] || day.getMonth() !== +m[2] - 1 || day.getDate() !== +m[3]) { sh.msg = 'Choose a real date.'; return; }
      if (sh.date > ymd(new Date(now))) { sh.msg = 'The trip date cannot be in the future.'; return; }
      var ts = Math.min(day.getTime(), now); // today before noon is saved as now, never in the future
      while (S.history.some(function (h) { return h.ts === ts; })) ts -= 1000;
      S.history.push({ ts: ts, items: sh.lines.map(function (l) { return [l.name, l.q, l.pic, l.u, l.id]; }) });
      S.history.sort(function (a, b) { return b.ts - a.ts; });
      save(); U.sheet = null; U.openDay = -1; say('Trip added to History');
    },
    syncjoin: function () {
      var sh = U.sheet, el = document.getElementById('syncin'); if (el) sh.code = el.value;
      sh.busy = true; sh.msg = '';
      SYNC.join(sh.code).then(function () { setMeta('codeSaved', true); sh.busy = false; sh.step = 'on'; say('Restored: this phone now shows your list'); render(); }, function (e) { sh.busy = false; sh.msg = e.message; render(); });
    },
    syncinvite: function () { U.sheet.step = U.sheet.step === 'invite' ? 'on' : 'invite'; },
    synccopy: function () {
      var ok = function () { say('Code copied'); render(); }, no = function () { say('Could not copy: press and hold the code to copy it'); render(); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(SYNC.code()).then(ok, no); else no(); } catch (e) { no(); }
    },
    syncshare: function () { try { navigator.share({ text: 'TiTi recovery code: ' + SYNC.code() }).catch(function () { /* cancelled */ }); } catch (e) { /* not available */ } },
    syncnow: function () { SYNC.now(); },
    syncstop: function () { var sh = U.sheet; if (!sh.confirm) { sh.confirm = true; return; } SYNC.stop(); U.sheet = null; say('Cloud backup is off on this phone'); },
    detoggle: function () { S.pref.de = S.pref.de === false; save(); },
    openspend: function () { U.sub = 'spend'; },
    openprices: function () { U.sub = 'prices'; },
    priceitem: function (t) { U.sheet = { kind: 'price', id: t.dataset.id }; },
    addbill: function (t) { U.sub = 'bill'; U.bill = { i: +t.dataset.i, step: 'input', shop: (S.history[+t.dataset.i] || {}).shop || '', text: '', msg: '' }; },
    billtrip: function () { U.delTrip = null; U.sub = 'bill'; U.bill = { i: -1, fresh: true, date: '', step: 'input', shop: '', text: '', msg: '' }; },
    billback: function () { if (!mayLeave('back')) return; U.sub = 'history'; U.bill = null; U.sheet = null; },
    typebill: function () { var b = U.bill; if (!b) return; b.lines = []; b.total = null; b.sum = 0; b.ok = false; b.step = 'check'; b.typed = true; b.msg = ''; b.leave = ''; if (b.fresh && !b.date) b.date = ymd(new Date()); },
    rmline: function (t) { U.bill.lines.splice(+t.dataset.k, 1); U.bill.touched = true; recheckBill(); },
    addline: function () { U.bill.leave = ''; U.sheet = { kind: 'addline', name: '', q: '1', p: '', back: false, msg: '' }; },
    alsave: function () {
      var sh = U.sheet, b = U.bill, name = sh.name.trim(), q = decimal(sh.q), p = decimal(sh.p);
      if (!name) { sh.msg = 'Enter the name.'; return; }
      if (!sh.back && !(q > 0)) { sh.msg = 'Enter a quantity above zero.'; return; }
      if (!(p >= 0)) { sh.msg = 'Enter the price, for example 1,29.'; return; }
      if (sh.back) {
        b.lines.push({ till: name, name: name, qty: null, unit: null, price: -Math.round(p * 100) / 100, kind: 'discount', flags: [], hand: true });
        b.touched = true; recheckBill(); U.sheet = null; return;
      }
      b.lines.push(billLine({ name: name, qty: q, unit: q % 1 ? 'kg' : 'pc', price: Math.round(p * 100) / 100, kind: 'item', flags: [] }, candidates(), plannedIds(S.history[b.i])));
      b.touched = true; recheckBill(); U.sheet = null;
    },
    billagain: function () { if (!mayLeave('again')) return; if (U.bill && U.bill.editing) { U.sub = 'history'; U.openDay = U.bill.i; U.bill = null; U.sheet = null; return; } if (U.bill) { U.bill.step = 'input'; U.bill.msg = ''; U.bill.leave = ''; } },
    readbill: function () { if (U.bill && U.bill.busy) return; readBill(); },
    scanbill: function () {
      if (!SCAN || !U.bill || U.bill.busy) return;
      SCAN.open().then(function (text) { if (!U.bill) return; U.bill.text = text; readBill(); render(); }, function (e) { if (U.bill && e && e.message !== 'cancelled') { U.bill.msg = e.message; render(); } });
    },
    pickline: function (t) { U.sheet = { kind: 'line', k: +t.dataset.k, pq: '' }; },
    setline: function (t) { var k = U.sheet.k, need = lineNeedsCheck(U.bill.lines[k]); setLine(k, t.dataset.id); nextCheck(k, need); },
    findline: function (t) { U.sheet = { kind: 'find', id: t.dataset.id }; },
    linkline: function (t) {
      var k = +t.dataset.k, l = U.bill.lines[k], id = U.sheet.id, from = l.isNew ? l.newName : l.id !== id && itemBy[l.id] ? itemBy[l.id].name : '';
      if (from && U.sheet.arm !== k) { U.sheet.arm = k; return; }
      setLine(k, id); if (from) say('Moved from ' + from);
    },
    editbill: function (t) {
      var i = +t.dataset.i, h = S.history[i]; if (!h || !h.bill) return;
      var cands = candidates(), planned = plannedIds(h);
      var lines = h.bill.lines.map(function (l) { return billLine({ name: l.till, qty: l.qty, unit: l.unit, price: l.price, kind: l.kind }, cands, planned); }).map(function (x, k) {
        var was = h.bill.lines[k]; if (was.hand) x.hand = true;
        if (x.kind === 'item' && was.id && itemBy[was.id]) { x.id = was.id; x.how = 'saved'; x.flags = []; x.checked = true; }
        if (x.kind === 'item' && typeof was.guess === 'number') { x.read = was.guess; x.flags = ['guess']; x.checked = false; }
        return x;
      });
      U.sub = 'bill'; U.bill = { i: i, step: 'check', editing: true, shop: h.shop || '', text: '', msg: '', total: h.bill.total, lines: lines }; recheckBill();
      lines.forEach(function (l) { if (overBill(l)) l.checked = false; });
    },
    newline: function () { var k = U.sheet.k, l = U.bill.lines[k], need = lineNeedsCheck(l); U.bill.touched = true; l.id = null; l.isNew = true; l.skip = false; l.user = true; l.newName = titleCase(BILL.tokensOf(l.till).join(' ')) || l.till; l.flags = []; recheckBill(); U.sheet = null; nextCheck(k, need); },
    skipline: function () { var k = U.sheet.k, l = U.bill.lines[k], need = lineNeedsCheck(l); U.bill.touched = true; l.skip = true; recheckBill(); U.sheet = null; nextCheck(k, need); },
    okline: function () { var k = U.sheet.k, l = U.bill.lines[k], need = lineNeedsCheck(l); U.bill.touched = true; l.checked = true; l.flags = []; U.sheet = null; nextCheck(k, need); },
    savebill: function () {
      var b = U.bill, n = b.lines.filter(lineNeedsCheck).length, off = !b.ok && b.total != null, why = [];
      if (off) why.push('The lines do not add up to the total.');
      if (n) why.push(n + (n === 1 ? ' line still needs' : ' lines still need') + ' a check.');
      var mark = n + ' ' + b.sum + ' ' + b.total; // warn again when something changed
      if (why.length && b.warned !== mark) { b.warned = mark; say(why.join(' ') + ' Tap Save bill again to save anyway.'); return; }
      saveBill();
    },
    addgap: function (t) { U.bill.leave = ''; U.sheet = { kind: 'addline', name: '', q: '1', p: t.dataset.p, back: false, msg: '' }; },
    pasteinstead: function () { if (!mayLeave('paste')) return; var b = U.bill; b.step = 'input'; b.text = ''; b.msg = ''; b.leave = ''; },
    rmbill: function (t) { var i = +t.dataset.i; if (U.rmBill !== i) { U.rmBill = i; return; } delete S.history[i].bill; delete S.history[i].shop; U.rmBill = null; save(); say('Bill removed'); },
    keepon: function (t) { var c = itemBy[t.dataset.id]; if (!c) { say('This item no longer exists'); return; } var x = S.history[+t.dataset.i], p = null; (x ? x.items : []).forEach(function (r) { if (r[4] === c.id || norm(r[0]) === norm(c.name)) p = r; }); if (S.sel[c.id]) { say(c.name + ' is already on the list'); return; } setSel(c, true); if (p && S.sel[c.id]) S.sel[c.id] = { q: p[1], u: p[3] }; save(); say(c.name + ' is back on the list'); },
    openbackup: function () { U.backup = { step: 'menu', msg: '' }; U.sheet = { kind: 'backup' }; },
    bkmenu: function () { U.backup = { step: 'menu', msg: '' }; },
    bkmake: function () { U.backup = { step: 'make', pass: '', pass2: '', msg: '' }; },
    bkrestore: function () { U.backup = { step: 'restore', rpass: '', msg: '', confirm: false, text: '' }; },
    domake: function () {
      var bk = U.backup; if (bk.busy) return;
      if ((bk.pass || '').length < 8) { bk.msg = 'The passphrase needs at least 8 characters.'; return; }
      if (bk.pass !== bk.pass2) { bk.msg = 'The two passphrases are not the same.'; return; }
      bk.busy = true; bk.msg = '';
      makeBackup(bk.pass).then(function (txt) {
        var d = new Date(), name = 'titi-backup-' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.titibackup', file = null;
        try { file = new File([txt], name, { type: 'application/json' }); } catch (e) { file = null; }
        function dl() { var u = URL.createObjectURL(new Blob([txt], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
        var fin = function () { setMeta('backup', Date.now()); U.backup = null; U.sheet = null; say('Backup file created'); render(); };
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).then(fin, function (e) { if (e && e.name === 'AbortError') { U.backup.busy = false; U.backup.msg = 'Not saved. Tap Create backup file to try again.'; render(); } else { dl(); fin(); } });
        else { dl(); fin(); }
      }, function () { U.backup.busy = false; U.backup.msg = 'The backup could not be created on this device.'; render(); });
    },
    dorestore: function () {
      var bk = U.backup; if (bk.busy) return;
      if (!bk.text) { bk.msg = 'Choose a backup file first.'; return; }
      if (!bk.rpass) { bk.msg = 'Enter the passphrase.'; return; }
      if (!bk.confirm) { bk.confirm = true; return; }
      bk.busy = true; bk.msg = '';
      openBackup(bk.text, bk.rpass).then(function (s) {
        if (U.backup !== bk) return;
        // cloud backup is turned off first: otherwise an older file would delete newer trips online
        var code = SYNC && SYNC.on() ? SYNC.code() : '';
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { bk.busy = false; bk.confirm = false; bk.msg = 'This phone could not store the backup. Nothing was changed.'; render(); return; }
        if (code) SYNC.stop();   // only now: a backup that could not be stored leaves cloud backup on
        S = load(); MIRROR.restored = true; if (MIRROR.hold && S.history.length) { MIRROR.hold = false; } index(); U.backup = null; U.sheet = null; U.bill = null; U.sub = null; if (U.welcome) endWelcome(); save(); say('Backup restored');
        if (code) U.sheet = { kind: 'sync', step: 'join', confirm: false, busy: false, code: code, msg: 'Backup restored. Cloud backup is now off, so nothing online was deleted. Tap Restore my data to join it again.' };
        render();
      }, function (e) { if (U.backup !== bk) return; bk.busy = false; bk.confirm = false; bk.msg = e.message; render(); });
    },
    openun: function () { U.sheet = { kind: 'unmatched', confirm: false }; },
    copyun: function () {
      var txt = unmatchedText();
      var ok = function () { say('List copied'); render(); }, no = function () { say('Could not copy: press and hold the list to copy it'); render(); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, no); else no(); } catch (e) { no(); }
    },
    clearun: function () { var sh = U.sheet; if (!sh.confirm) { sh.confirm = true; return; } S.unmatched = []; save(); U.sheet = null; say('List cleared'); },
    setpic: function (t) { U.sheet.pic = U.sheet.pic === t.dataset.pic ? '' : t.dataset.pic; },
    unit: function (t) {
      var sh = U.sheet, cur = sh.units && sh.units.length ? sh.units.slice() : autoUnits(sh.name, sh.sec), u = t.dataset.u, i = cur.indexOf(u);
      if (i === -1) cur.push(u); else if (cur.length > 1) cur.splice(i, 1);
      sh.units = ALL_UNITS.filter(function (x) { return cur.indexOf(x) !== -1; });
    },
    savesheet: saveSheet,
    delsheet: deleteSheet,
    mergesame: function () {
      var sh = U.sheet, c = itemBy[sh.id], twin = c && sameName(c.name, c.id); if (!twin) return;
      if (!sh.armMerge) { sh.armMerge = true; return; }
      var keep = mergeItems(c, twin); index(); save(); U.sheet = null; say('Merged into one “' + keep.name + '”');
    }
  };
  app.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t || !app.contains(t)) return;
    var f = ACT[t.dataset.act]; if (!f) return;
    var scroller = app.querySelector('main'), top = scroller ? scroller.scrollTop : 0, sheetEl = app.querySelector('.sheet'), stop = sheetEl ? sheetEl.scrollTop : 0, before = U.sheet;
    var how = t.dataset.act; if (U.bill && how !== 'billback' && how !== 'billagain') U.bill.leave = '';
    f(t); render();
    var m2 = app.querySelector('main'); if (m2 && ['toggle', 'pick', 'mode', 'day', 'selall', 'unit', 'setpic', 'delsheet', 'mergesame', 'rmmeal', 'rmconfirm', 'mealdel', 'mealback'].indexOf(t.dataset.act) !== -1) m2.scrollTop = top;
    var s2 = app.querySelector('.sheet'); if (s2 && sheetEl && U.sheet === before && ['ingadd', 'ingdone', 'ingsec'].indexOf(how) === -1) s2.scrollTop = stop;
  });
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'alback' && U.sheet) { U.sheet.back = t.checked; return; }
    if (t.dataset.qty) { var p = t.value.split('|'); S.sel[t.dataset.qty] = { q: parseFloat(p[0]), u: p[1] }; save(); render(); }
    else if (t.id === 'rfile' && U.backup) {
      var bk = U.backup, f = t.files && t.files[0], mine = (bk.pick = (bk.pick || 0) + 1);
      bk.text = ''; bk.ok = false; bk.confirm = false; bk.msg = '';
      if (!f) { render(); return; }
      if (f.size > 5e6) { bk.msg = 'This file is too big to be a TiTi backup.'; render(); return; }
      f.text().then(function (x) { if (U.backup !== bk || bk.pick !== mine) return; bk.text = x; bk.ok = true; bk.msg = 'File chosen: ' + f.name.slice(0, 40); render(); }, function () { if (U.backup !== bk || bk.pick !== mine) return; bk.msg = 'This file could not be read.'; render(); });
    }
    else if (t.id === 'billfile' && U.bill) {
      var bf = t.files && t.files[0]; if (!bf || !UPLOAD) return;
      var ub = U.bill; ub.busy = true; ub.msg = ''; render();
      UPLOAD.read(bf).then(function (text) { if (U.bill !== ub || ub.step !== 'input') { ub.busy = false; return; } ub.busy = false; ub.text = text; readBill(); render(); }, function (e) { if (U.bill !== ub) return; ub.busy = false; if (ub.step === 'input') ub.msg = e.message; render(); });
    }
    else if (t.id === 'ptdate' && U.sheet && U.sheet.kind === 'pasttrip') { U.sheet.date = t.value; U.sheet.msg = ''; }
    else if (t.id === 'ssec' && U.sheet) { U.sheet.sec = t.value; U.sheet.secAuto = false; U.sheet.secGuess = false; render(); }
  });
  app.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var t = e.target;
    if (t.id === 'q' && U.query) { U.query = ''; U.focusQ = true; render(); }
    else if (t.id === 'psearch' && U.sheet && U.sheet.pq) { U.sheet.pq = ''; U.focusP = true; render(); }
  });
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'q') { U.query = t.value; render(); }
    else if (t.id === 'billtotal' && U.bill) {
      var bt = decimal(t.value); U.bill.total = bt >= 0 ? Math.round(bt * 100) / 100 : null; U.bill.typed = true; U.bill.touched = true; U.bill.leave = ''; recheckBill();
      // a changed total can make a line that was already confirmed impossible again
      U.bill.lines.forEach(function (l) { if (overBill(l)) l.checked = false; });
      var bg = document.getElementById('billgap'); if (bg) bg.innerHTML = billGap(U.bill);
      var bs = app.querySelector('.bsum'); if (bs) bs.innerHTML = billSum(U.bill);
    }
    else if (t.id === 'sname' && U.sheet) {
      U.sheet.name = t.value;
      var sh = U.sheet;
      var big = document.getElementById('bigpic'); if (big) big.innerHTML = pic(sheetPic(sh));
      var hint = document.getElementById('pichint'); if (hint) hint.textContent = sheetHint(sh);
      var sg = document.getElementById('sugg'); if (sg) sg.innerHTML = suggHtml(sh);
      if (sh.kind === 'item' && !sh.id && sh.secAuto) {
        var g = guessSec(sh.name); sh.secGuess = !!g; if (g) sh.sec = g;
        var se = document.getElementById('ssec'); if (se) se.value = sh.sec;
        var sc = document.getElementById('sechint'); if (sc) sc.textContent = 'Section' + (sh.secGuess ? ' · guessed from the name' : '');
      }
      var ub = document.getElementById('unitsblk'); if (ub && sh.kind === 'item') ub.innerHTML = unitsBlock(sh);
      var b = document.getElementById('savebtn'); if (b) b.disabled = !sh.name.trim();
    } else if (t.id === 'psearch' && U.sheet) { U.sheet.pq = t.value; var pc = document.getElementById('pclr'); if (pc) pc.hidden = !t.value; var g = document.getElementById('pgrid'); if (g) g.innerHTML = gridHtml(U.sheet); }
    else if (t.id === 'mname' && U.sheet) {
      U.sheet.name = t.value; var mb = document.getElementById('bigpic'); if (mb) mb.innerHTML = pic(mealPic(U.sheet));
      var sv = document.getElementById('mealsavebtn'), ms = U.sheet; if (sv) sv.disabled = !(ms.name.trim() && (ms.rest.length || (ms.two && (ms.scratch.length || ms.ready.length))));
    }
    else if (t.id === 'mq' && U.sheet) { U.sheet.pq = t.value; var mr = document.getElementById('mres'); if (mr) mr.innerHTML = mealResults(U.sheet); }
    else if (t.id === 'salt' && U.sheet) U.sheet.alt = t.value;
    else if (t.id === 'sde' && U.sheet) U.sheet.de = t.value;
    else if (t.id === 'swords' && U.sheet) U.sheet.words = t.value;
    else if (t.id === 'billshop' && U.bill) U.bill.shop = t.value;
    else if (t.id === 'shopin' && U.sheet) U.sheet.v = t.value;
    else if ((t.id === 'alname' || t.id === 'alq' || t.id === 'alp') && U.sheet) U.sheet[t.id === 'alname' ? 'name' : t.id === 'alq' ? 'q' : 'p'] = t.value;
    else if (t.id === 'billdate' && U.bill) { U.bill.date = t.value; U.bill.dateUnread = false; }
    else if (t.id === 'tdin' && U.sheet && U.sheet.kind === 'tripdate') { U.sheet.v = t.value; U.sheet.msg = ''; }
    else if (t.id === 'billtext' && U.bill) U.bill.text = t.value;
    else if ((t.id === 'lq' || t.id === 'lp') && U.sheet && U.bill) { U.bill.touched = true; var ln = U.bill.lines[U.sheet.k], nv = parseFloat(String(t.value).replace(',', '.')); if (isFinite(nv) && nv >= 0) { if (t.id === 'lq') ln.qty = nv; else { ln.price = Math.round(nv * 100) / 100; recheckBill(); } } }
    else if (t.id === 'pickq' && U.sheet) { U.sheet.pq = t.value; var pr = document.getElementById('pickres'); if (pr) pr.innerHTML = pickResults(U.sheet); }
    else if (t.id === 'ptq' && U.sheet && U.sheet.kind === 'pasttrip') { var psh = U.sheet; psh.pq = t.value; var qn = norm(psh.pq), rs = qn ? S.items.filter(function (c) { return matches(c, psh.pq) && !psh.lines.some(function (l) { return l.id === c.id; }); }).slice(0, 8) : [], pe = document.getElementById('ptres'); if (pe) pe.innerHTML = ptResults(psh, rs, qn && S.items.some(function (c) { return norm(c.name) === qn; })); }
    else if (t.id === 'bpass' && U.backup) U.backup.pass = t.value;
    else if (t.id === 'bpass2' && U.backup) U.backup.pass2 = t.value;
    else if (t.id === 'rpass' && U.backup) U.backup.rpass = t.value;
    else if (t.id === 'syncin' && U.sheet) U.sheet.code = t.value;
  });
  // Picture files that fail to load fall back to an emoji (the only place emoji are used).
  document.addEventListener('error', function (e) {
    var t = e.target; if (t && t.tagName === 'IMG' && t.dataset && t.dataset.pic) { var s = document.createElement('span'); s.className = 'emo'; s.textContent = FALLBACK_EMOJI; t.replaceWith(s); }
  }, true);
  window.addEventListener('pageshow', function () { /* nothing to refresh: data is local */ });
  // Opening animation: once per fresh launch. Opening the app again from the background keeps the same page (and session), so it does not replay.
  function splash() {
    var seen = false;
    try { seen = sessionStorage.getItem('titi-splash') === '1'; sessionStorage.setItem('titi-splash', '1'); } catch (e) { /* storage blocked: play every time */ }
    if (seen) return;
    var d = document.createElement('div');
    d.id = 'splash'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<div class="stage">' + ['tomatoes', 'apples', 'carrots', 'milk', 'bread', 'rice'].map(function (p) { return '<img class="pic" src="img/' + p + '.webp" alt="">'; }).join('') + '<img class="mark" src="icons/logo-mark.png" alt=""></div><div class="word">TiTi</div><div class="tag">Plan · Shop · Enjoy</div><div class="dots"><i></i><i></i><i></i></div>';
    document.body.appendChild(d);
    var done = function () { if (d.parentNode) d.parentNode.removeChild(d); };
    d.addEventListener('click', done);
    d.addEventListener('animationend', function (e) { if (e.target === d) done(); });
    setTimeout(done, 3200);
  }
  // ---------- sync bridge (v2): the list as small records, one per section, item, selection, meal setting and trip ----------
  function indexOfId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return i; return -1; }
  function toRecords() {
    var r = {};
    S.secs.forEach(function (s) { r['sec:' + s.id] = s; });
    r.order = S.secs.map(function (s) { return s.id; });
    S.items.forEach(function (c) { r['item:' + c.id] = c; });
    Object.keys(S.sel).forEach(function (k) { r['sel:' + k] = S.sel[k]; });
    Object.keys(S.picked).forEach(function (k) { if (S.picked[k]) r['picked:' + k] = true; });
    Object.keys(S.mealAdded).forEach(function (k) { r['meal:' + k] = S.mealAdded[k]; });
    Object.keys(S.mode).forEach(function (k) { r['mode:' + k] = S.mode[k]; });
    S.meals.forEach(function (m) { r['mymeal:' + m.id] = m; });
    S.history.forEach(function (h) { r['hist:' + h.ts] = h; });
    Object.keys(S.learn).forEach(function (k) { r['learn:' + k] = S.learn[k]; });
    r.pref = S.pref;
    return r;
  }
  function applyMany(list) {
    var order = null;
    list.forEach(function (x) {
      var i = x.key.indexOf(':'), kind = i < 0 ? x.key : x.key.slice(0, i), id = i < 0 ? '' : x.key.slice(i + 1), v = x.v, at;
      if (kind === 'sec') { at = indexOfId(S.secs, id); if (v && typeof v === 'object') { if (at < 0) S.secs.push(v); else S.secs[at] = v; } else if (at >= 0) S.secs.splice(at, 1); }
      else if (kind === 'order') order = Array.isArray(v) ? v : null;
      else if (kind === 'item') {
        at = indexOfId(S.items, id);
        if (v && typeof v === 'object') { if (at < 0) S.items.push(v); else S.items[at] = v; }
        else if (at >= 0) { S.items.splice(at, 1); delete S.sel[id]; delete S.picked[id]; unown(id); }
      }
      else if (kind === 'sel') { if (v && typeof v === 'object') S.sel[id] = v; else delete S.sel[id]; }
      else if (kind === 'picked') { if (v) S.picked[id] = true; else delete S.picked[id]; }
      else if (kind === 'meal') { if (Array.isArray(v)) S.mealAdded[id] = v; else delete S.mealAdded[id]; }
      else if (kind === 'mode') { if (typeof v === 'string') S.mode[id] = v; }
      // never removed by a null: a phone on an older version does not know these records and would otherwise delete them
      else if (kind === 'mymeal') { var mm = cleanMeal(v); if (mm && mm.id === id) putMeal(mm); }
      else if (kind === 'learn') { if (typeof v === 'string') S.learn[id] = v; else delete S.learn[id]; }
      else if (kind === 'pref') { if (v && typeof v === 'object') S.pref = { de: v.de !== false }; }
      else if (kind === 'hist') { var ts = +id; S.history = S.history.filter(function (h) { return h.ts !== ts; }); if (v && typeof v === 'object') S.history.push(v); }
    });
    if (order) { var pos = {}; order.forEach(function (id, k) { pos[id] = k; }); S.secs = S.secs.map(function (s, k) { return [s, k]; }).sort(function (a, b) { return (pos[a[0].id] === undefined ? 1e6 + a[1] : pos[a[0].id]) - (pos[b[0].id] === undefined ? 1e6 + b[1] : pos[b[0].id]); }).map(function (p) { return p[0]; }); }
    S.history.sort(function (a, b) { return b.ts - a.ts; });
    index(); save(true);
  }
  if (SYNC) {
    SYNC.bind({ records: toRecords, applyMany: applyMany, refresh: function () { render(); } });
    var jm = /#join=([A-Za-z0-9_-]{43})/.exec(location.hash || '');
    if (jm && !SYNC.on()) { U.sheet = { kind: 'sync', step: 'join', confirm: false, msg: '', busy: false, code: jm[1] }; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } }
  }
  var home = navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (home && SYNC && SYNC.configured() && !SYNC.on() && !U.sheet && !S.history.length && (FRESH || meta().welcome === 'pending') && meta().welcome !== 'done') {
    var saved = null; try { saved = localStorage.getItem('titi-sync-v1'); } catch (e) { saved = null; }
    if (!saved) { U.welcome = { msg: '', busy: false, code: '' }; setMeta('welcome', 'pending'); }
  }
  splash();
  render();
  askPersist(); recoverFromMirror(); mirrorSoon();
  if (SYNC) SYNC.boot();
  function updateReady() {
    if (document.getElementById('update')) return;
    var d = document.createElement('div'); d.id = 'update'; d.setAttribute('role', 'status');
    var t = document.createElement('span'); t.textContent = 'A new version is ready';
    var l = document.createElement('button'); l.type = 'button'; l.className = 'later'; l.textContent = 'Later'; l.addEventListener('click', function () { d.remove(); });
    var u = document.createElement('button'); u.type = 'button'; u.textContent = 'Update';
    u.addEventListener('click', function () {
      // a bill that is read but not saved would be lost by reloading: ask for a second tap
      if (U.bill && !d.dataset.armed) { d.dataset.armed = '1'; t.textContent = 'The unsaved bill will be lost'; u.textContent = 'Update anyway'; return; }
      location.reload();
    });
    d.appendChild(t); d.appendChild(l); d.appendChild(u); document.body.appendChild(d);
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (had) updateReady(); had = true; });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') reg.update().catch(function () { /* offline */ }); });
    }).catch(function () { /* offline support is optional */ });
  }
  window.__TITI = { version: VERSION, applyMany: applyMany, updateReady: updateReady, mirrorGet: mirrorGet, setMeta: setMeta, persistState: function () { return PERSIST; }, state: function () { return S; }, autoPic: autoPic, autoUnits: autoUnits, guessSec: guessSec, records: toRecords, apply: applyMany };
})();
