/* TiTi v2 sync: keeps the list identical on more than one phone.
   Everything is locked (AES-GCM) on the phone before it is sent; the server only stores scrambled text and an id that cannot be traced to an item.
   The pairing code holds the only key. It is kept on the phone and is never written to the repo or sent anywhere. */
'use strict';
(function () {
  var CFG = window.TITI_SYNC_CONFIG || {};
  var LS = 'titi-sync-v1';
  var POLL_MS = 5000, PAGE = 300, CHUNK = 100;
  var enc = new TextEncoder(), dec = new TextDecoder();
  var subtle = window.crypto && window.crypto.subtle;
  var host = null;                       // set by app.js: records(), applyMany(list), refresh()
  var st = { code: '', base: {}, lastT: '', ge: false, last: 0 };
  var info = { state: 'off', err: '', pending: 0, last: 0 };
  var cr = null, busy = false, again = false, pushTimer = 0, pollTimer = 0, nextTry = 0, fails = 0;

  // ---------- small helpers ----------
  function b64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var r = atob(s), b = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; }
  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + stable(v[k]); }).join(',') + '}';
  }
  function persist() { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) { /* storage blocked: sync keeps working until the page closes */ } }
  function setState(s, err) {
    var changed = info.state !== s || info.err !== (err || '');
    info.state = s; info.err = err || '';
    if (changed && host) host.refresh();
  }
  function configured() { return !!(CFG.projectId && CFG.apiKey && subtle); }

  // ---------- keys ----------
  async function derive(code) {
    var raw = unb64(code);
    if (raw.length !== 32) throw new Error('bad code');
    var hm = await subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    function h(label) { return subtle.sign('HMAC', hm, enc.encode(label)); }
    var encBytes = await h('titi-enc-v1'), idBytes = await h('titi-id-v1'), spBytes = await h('titi-space-v1');
    return {
      aes: await subtle.importKey('raw', encBytes, 'AES-GCM', false, ['encrypt', 'decrypt']),
      idKey: await subtle.importKey('raw', idBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
      space: b64(spBytes).slice(0, 32)
    };
  }
  async function docId(key) { return b64(await subtle.sign('HMAC', cr.idKey, enc.encode(key))).slice(0, 40); }
  async function seal(id, obj) {
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    var ct = await subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc.encode(id) }, cr.aes, enc.encode(JSON.stringify(obj)));
    var out = new Uint8Array(12 + ct.byteLength); out.set(iv); out.set(new Uint8Array(ct), 12);
    return b64(out);
  }
  async function unseal(id, c) {
    var b = unb64(c);
    var pt = await subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: enc.encode(id) }, cr.aes, b.slice(12));
    return JSON.parse(dec.decode(pt));
  }

  // ---------- Firestore over plain fetch (no outside code is loaded) ----------
  function root() { return 'projects/' + CFG.projectId + '/databases/(default)/documents'; }
  async function api(path, body) {
    var res = await fetch('https://firestore.googleapis.com/v1/' + root() + path + '?key=' + encodeURIComponent(CFG.apiKey), {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'omit',
      referrerPolicy: 'origin'            // the key is limited to this app's web address, which Google checks from the referrer
    });
    if (!res.ok) { var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
    return res.json();
  }
  async function push(list) {
    var mine = cr;               // turned off while sending: stop here, nothing more goes out
    for (var i = 0; i < list.length; i += CHUNK) {
      var writes = [];
      for (var j = i; j < Math.min(list.length, i + CHUNK); j++) {
        if (cr !== mine) return;
        var id = await docId(list[j].key);
        var c = await seal(id, { k: list[j].key, v: list[j].v });
        writes.push({ update: { name: root() + '/spaces/' + cr.space + '/records/' + id, fields: { c: { stringValue: c } } }, updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] });
      }
      if (cr !== mine) return;
      await api(':commit', { writes: writes });
    }
  }
  // Reads only what changed since the last visit (ordered by the server's own clock, so the phones' clocks do not matter).
  async function pull(initial) {
    var mine = cr;
    var total = 0, bad = 0, applied = 0;
    for (;;) {
      var sq = { from: [{ collectionId: 'records' }], orderBy: [{ field: { fieldPath: 't' }, direction: 'ASCENDING' }], limit: PAGE };
      if (st.lastT) sq.where = { fieldFilter: { field: { fieldPath: 't' }, op: st.ge ? 'GREATER_THAN_OR_EQUAL' : 'GREATER_THAN', value: { timestampValue: st.lastT } } };
      var rows = await api('/spaces/' + cr.space + ':runQuery', { structuredQuery: sq });
      var docs = rows.filter(function (r) { return r.document; }).map(function (r) { return r.document; });
      if (!docs.length) break;
      var recs = host.records(), todo = [];
      for (var i = 0; i < docs.length; i++) {
        total++;
        var f = docs[i].fields || {}, id = docs[i].name.split('/').pop();
        try {
          var o = await unseal(id, f.c.stringValue);
          if (typeof o.k !== 'string') throw new Error('shape');
          var cur = recs[o.k] === undefined ? null : stable(recs[o.k]), want = o.v === null || o.v === undefined ? null : stable(o.v);
          var pending = !initial && cur !== (st.base[o.k] === undefined ? null : st.base[o.k]);   // a change made here that is not sent yet wins
          if (!pending) todo.push({ key: o.k, v: o.v === undefined ? null : o.v, cur: cur, want: want });
        } catch (e) { bad++; }
      }
      if (cr !== mine) throw new Error('stopped');
      // look again just before applying: a change made while the records were being unlocked must not be overwritten
      var now = host.records(), list = [];
      todo.forEach(function (x) {
        if ((now[x.key] === undefined ? null : stable(now[x.key])) !== x.cur) return;
        if (x.cur !== x.want) { list.push({ key: x.key, v: x.v }); applied++; }
        if (x.want === null) delete st.base[x.key]; else st.base[x.key] = x.want;
      });
      if (list.length) host.applyMany(list);
      var last = docs[docs.length - 1].fields && docs[docs.length - 1].fields.t;
      if (last && last.timestampValue) st.lastT = last.timestampValue;
      st.ge = docs.length >= PAGE;       // a full page may have cut a group of equal times: look again from that time
      persist();
      if (docs.length < PAGE) break;
    }
    if (total && bad === total) { var e2 = new Error('key'); e2.wrong = true; throw e2; }
    return { total: total, applied: applied };
  }
  async function flush() {
    var recs = host.records(), diff = [], keys = {}, k;
    Object.keys(recs).forEach(function (x) { keys[x] = 1; }); Object.keys(st.base).forEach(function (x) { keys[x] = 1; });
    for (k in keys) {
      var cur = recs[k] === undefined ? null : stable(recs[k]), was = st.base[k] === undefined ? null : st.base[k];
      if (cur !== was) diff.push({ key: k, v: recs[k] === undefined ? null : recs[k], json: cur });
    }
    info.pending = diff.length;
    if (!diff.length) return;
    var mine = cr;
    await push(diff);
    if (cr !== mine) return;     // turned off meanwhile: the sync record stays removed
    diff.forEach(function (d) { if (d.json === null) delete st.base[d.key]; else st.base[d.key] = d.json; });
    info.pending = 0; persist();
  }

  // ---------- the cycle ----------
  function countPending() {
    var recs = host.records(), n = 0, keys = {}, k;
    Object.keys(recs).forEach(function (x) { keys[x] = 1; }); Object.keys(st.base).forEach(function (x) { keys[x] = 1; });
    for (k in keys) { var cur = recs[k] === undefined ? null : stable(recs[k]), was = st.base[k] === undefined ? null : st.base[k]; if (cur !== was) n++; }
    return n;
  }
  function failure(e) {
    info.pending = countPending();
    fails++; nextTry = Date.now() + Math.min(60000, 10000 * fails);
    if (e && e.wrong) setState('wrongkey', 'This phone has a different key.');
    else if (e && (e.status === 400 || e.status === 403 || e.status === 404)) setState('error', 'The server refused the request (' + e.status + ').');
    else setState('offline', 'No connection.');
  }
  async function cycle(initial) {
    if (!cr || !host) return;
    if (busy) { again = true; return; }
    busy = true;
    var mine = cr;
    try {
      var r = await pull(!!initial);
      if (cr !== mine) return;          // turned off meanwhile
      await flush();
      if (cr !== mine) return;
      fails = 0; nextTry = 0; st.last = Date.now(); info.last = st.last; persist();
      setState('ok');                    // redraws only when the state changed
      if (r.applied) host.refresh();
    } catch (e) { if (cr === mine) failure(e); }
    finally { busy = false; if (again) { again = false; cycle(); } }
  }
  function tick() {
    if (!cr || document.visibilityState === 'hidden' || Date.now() < nextTry) return;
    if (navigator.onLine === false) { setState('offline', 'No connection.'); return; }
    cycle();
  }
  function arm() {
    clearInterval(pollTimer); pollTimer = setInterval(tick, POLL_MS);
  }

  // ---------- public ----------
  function parseCode(text) {
    var m = /(?:^|[^A-Za-z0-9_-])([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(String(text || ''));
    return m ? m[1] : '';
  }
  function say(e) {
    var r = new Error(e && e.wrong ? 'This code does not fit the online copy.' : e && e.status === 404 ? 'No database was found in the sync project. Create the Firestore database in the Firebase console first.' : e && e.status ? 'The server refused the request (' + e.status + '). Check that the key is allowed for this app and the database rules are published.' : e && e.notfound ? 'No shared list was found for this code.' : 'No connection. Check the internet and try again.');
    r.state = e && e.wrong ? 'wrongkey' : e && e.status ? 'error' : e && e.notfound ? 'notfound' : 'offline';
    return r;
  }
  async function begin(code, initial) {
    cr = await derive(code);
    st = { code: code, base: {}, lastT: '', ge: false, last: 0 }; info.pending = 0; fails = 0; nextTry = 0;
    var mine = cr;
    try {
      setState('syncing');
      var r = await pull(initial);
      if (initial && !r.total) { var nf = new Error('none'); nf.notfound = true; throw nf; }
      await flush();
    } catch (e) { if (cr === mine) await stop(); throw say(e); }
    if (cr !== mine) return;
    st.last = Date.now(); info.last = st.last; persist(); setState('ok'); arm(); host.refresh();
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { nextTry = 0; tick(); } });
  window.addEventListener('online', function () { nextTry = 0; tick(); });
  var API = {
    configured: configured,
    bind: function (h) { host = h; },
    info: function () { return { state: info.state, err: info.err, pending: info.pending, last: info.last, on: info.state !== 'off' }; },
    on: function () { return info.state !== 'off'; },
    code: function () { return st.code; },
    link: function () { return st.code ? location.origin + location.pathname + '#join=' + st.code : ''; },
    parseCode: parseCode,
    start: async function () {
      var raw = window.crypto.getRandomValues(new Uint8Array(32));
      await begin(b64(raw), false);
    },
    join: async function (text) {
      var code = parseCode(text);
      if (!code) { var e = new Error('That is not a recovery code.'); e.state = 'badcode'; throw e; }
      await begin(code, true);
    },
    now: function () { nextTry = 0; return cycle(); },
    changed: function () { if (!cr) return; clearTimeout(pushTimer); pushTimer = setTimeout(function () { nextTry = 0; cycle(); }, 700); },
    stop: stop
  };
  async function stop() {
    clearTimeout(pushTimer); clearInterval(pollTimer); cr = null; st = { code: '', base: {}, lastT: '', ge: false, last: 0 };
    info.state = 'off'; info.err = ''; info.pending = 0; info.last = 0;
    try { localStorage.removeItem(LS); } catch (e) { /* ignore */ }
    if (host) host.refresh();
  }
  API.boot = async function () {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { saved = null; }
    if (!saved || !saved.code || !configured()) return;
    try { cr = await derive(saved.code); } catch (e) { return; }
    st = { code: saved.code, base: saved.base || {}, lastT: saved.lastT || '', ge: !!saved.ge, last: saved.last || 0 };
    info.last = st.last; info.state = 'syncing'; arm();
    cycle();
  };
  window.TITI_SYNC = API;
})();
