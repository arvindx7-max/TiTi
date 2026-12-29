/* TiTi bill scanner: opens the camera inside the app, takes one picture into memory, reads the text on this phone and throws the picture away.
   Nothing is saved to Photos, stored or sent. The reading engine (Tesseract.js with German data, Apache-2.0) is bundled in ocr/. */
'use strict';
(function () {
  var OCR = 'ocr/';
  function supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebAssembly); }
  function loadLib() {
    return new Promise(function (res, rej) {
      if (window.Tesseract) return res();
      var s = document.createElement('script'); s.src = OCR + 'tesseract.min.js';
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('The reader could not be loaded. Paste the bill text instead.')); };
      document.head.appendChild(s);
    });
  }
  // The part of a photo that holds the bill: the largest bright block on a darker background. null = use the whole picture.
  function paperBox(src, w, h) {
    var k = Math.min(1, 320 / Math.max(w, h)), sw = Math.max(1, Math.round(w * k)), sh = Math.max(1, Math.round(h * k));
    var c = document.createElement('canvas'); c.width = sw; c.height = sh;
    var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, sw, sh);
    var d = x.getImageData(0, 0, sw, sh).data, n = sw * sh, g = new Uint8Array(n), hist = new Float64Array(256), i, sum = 0;
    c.width = c.height = 0;
    for (i = 0; i < n; i++) { g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; hist[g[i]]++; sum += g[i]; }
    // Otsu: the grey level that best splits paper from background
    var wb = 0, sb = 0, best = 0, cutAt = 128, gap = 0;
    for (i = 0; i < 256; i++) {
      wb += hist[i]; if (!wb) continue; if (wb === n) break;
      sb += i * hist[i]; var mb = sb / wb, mf = (sum - sb) / (n - wb), v = wb * (n - wb) * (mb - mf) * (mb - mf);
      if (v > best) { best = v; cutAt = i; gap = mf - mb; }
    }
    if (gap < 50) return null;
    function run(len, share, min) { // longest stretch of mostly bright columns or rows; small breaks (folds, print) are bridged
      var bestA = 0, bestB = -1, a = -1, last = -1, t, max = Math.max(2, Math.round(len * 0.04));
      for (t = 0; t < len; t++) {
        if (share(t) < min) continue;
        if (a < 0 || t - last > max) a = t;
        last = t; if (last - a > bestB - bestA) { bestA = a; bestB = last; }
      }
      return [bestA, bestB + 1];
    }
    var cols = run(sw, function (cx) { var m = 0, y; for (y = 0; y < sh; y++) if (g[y * sw + cx] > cutAt) m++; return m / sh; }, 0.3);
    if (cols[1] - cols[0] < sw * 0.2) return null;
    var rows = run(sh, function (ry) { var m = 0, cx; for (cx = cols[0]; cx < cols[1]; cx++) if (g[ry * sw + cx] > cutAt) m++; return m / (cols[1] - cols[0]); }, 0.45);
    if (rows[1] - rows[0] < sh * 0.3) return null;
    if ((cols[1] - cols[0]) * (rows[1] - rows[0]) > n * 0.85) return null;
    var pad = Math.round(Math.max(sw, sh) * 0.015);
    var x0 = Math.max(0, cols[0] - pad), x1 = Math.min(sw, cols[1] + pad), y0 = Math.max(0, rows[0] - pad), y1 = Math.min(sh, rows[1] + pad);
    var px = Math.floor(x0 / k), py = Math.floor(y0 / k);
    return { x: px, y: py, w: Math.min(w - px, Math.ceil((x1 - x0) / k)), h: Math.min(h - py, Math.ceil((y1 - y0) / k)) };
  }
  // grey, stretched contrast, enough pixels for small print
  function prepare(src, w, h, box) {
    if (!(w > 0 && h > 0)) throw new Error('This picture could not be opened. Try a JPG, PNG or PDF.');
    box = box || { x: 0, y: 0, w: w, h: h };
    w = box.w; h = box.h;
    var k = Math.min(2200 / Math.max(w, h), 2);
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
    var im = x.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256), i, g;
    for (i = 0; i < d.length; i += 4) { g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
    var n = c.width * c.height, lo = 0, hi = 255, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.01) { lo = i; break; } }
    acc = 0; for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { hi = i; break; } }
    var span = Math.max(hi - lo, 40);
    for (i = 0; i < d.length; i += 4) { g = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / span)); d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
    flatten(d, c.width, c.height);
    x.putImageData(im, 0, 0);
    return straighten(c, d);
  }
  // Shadows and creases: divide every point by the paper brightness around it (the brightest value per block, smoothed).
  function flatten(d, w, h) {
    var B = 48, gw = Math.ceil(w / B), gh = Math.ceil(h / B), top = new Float32Array(gw * gh), bg = new Float32Array(gw * gh), x, y, i, j, k;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { k = ((y / B) | 0) * gw + ((x / B) | 0); i = d[(y * w + x) * 4]; if (i > top[k]) top[k] = i; }
    for (y = 0; y < gh; y++) for (x = 0; x < gw; x++) {
      var sum = 0, n = 0;
      for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) if (x + i >= 0 && x + i < gw && y + j >= 0 && y + j < gh) { sum += top[(y + j) * gw + x + i]; n++; }
      bg[y * gw + x] = Math.max(60, sum / n);
    }
    for (y = 0; y < h; y++) {
      var fy = Math.max(0, Math.min(gh - 1, y / B - 0.5)), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (x = 0; x < w; x++) {
        var fx = Math.max(0, Math.min(gw - 1, x / B - 0.5)), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        var p = (bg[y0 * gw + x0] * (1 - tx) + bg[y0 * gw + x1] * tx) * (1 - ty) + (bg[y1 * gw + x0] * (1 - tx) + bg[y1 * gw + x1] * tx) * ty;
        k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = Math.min(255, (d[k] * 255) / p);
      }
    }
  }
  // Finds the small tilt at which the text rows are sharpest and turns the picture back.
  function straighten(c, d) {
    var w = c.width, h = c.height, step = Math.max(1, Math.round(w / 500)), pts = [], x, y, a, best = 0, top = -1;
    for (y = 0; y < h; y += step) for (x = 0; x < w; x += step) if (d[(y * w + x) * 4] < 140) pts.push(x / step, y / step);
    if (pts.length < 200 || pts.length > 200000) return c;
    var size = Math.ceil((h + w) / step) + 2, off = Math.ceil(w / step);
    for (a = -4; a <= 4; a += 0.5) {
      var t = Math.tan(a * Math.PI / 180), rows = new Float64Array(size + off), score = 0, i;
      for (i = 0; i < pts.length; i += 2) rows[Math.round(pts[i + 1] - pts[i] * t) + off]++;
      for (i = 0; i < rows.length; i++) score += rows[i] * rows[i];
      if (score > top * (a === 0 ? 1 : 1.0001)) { top = score; best = a; }
    }
    if (Math.abs(best) < 0.5) return c;
    var out = document.createElement('canvas'); out.width = w; out.height = h;
    var o = out.getContext('2d'); o.fillStyle = '#fff'; o.fillRect(0, 0, w, h);
    o.translate(w / 2, h / 2); o.rotate(-best * Math.PI / 180); o.drawImage(c, -w / 2, -h / 2);
    c.width = c.height = 0;
    return out;
  }
  // The whole picture first; a copy cut to the paper is the second try.
  function versions(src, w, h) {
    var out = [prepare(src, w, h)], box = paperBox(src, w, h);
    if (box) out.push(prepare(src, w, h, box));
    return out;
  }
  function drop(list) { list.forEach(function (c) { c.width = c.height = 0; }); }
  // How usable a reading is: it adds up, it has a total, it has lines.
  function score(text) {
    var r = window.TITI_BILL.parseBill(text);
    return (r.ok ? 10000 : 0) + (r.total != null ? 1000 : 0) + r.lines.length * 10 - (r.total != null ? Math.min(9, Math.round(Math.abs(r.sum - r.total))) : 0);
  }
  // Reads one picture. Background, large print and specks can spoil a reading, so a reading that does not add up
  // is tried again (cut to the paper, then smaller) and the best one is kept.
  function readCanvas(worker, list) {
    var c = list[list.length - 1], rest = list.slice(1), sizes = [0.7, 0.55], best = '', top = -1;
    function keep(r) { var t = (r && r.data && r.data.text) || '', n = score(t); if (n > top) { top = n; best = t; } }
    function next() {
      if (top >= 10000) return best;
      if (rest.length) return worker.recognize(rest.shift()).then(function (r) { keep(r); return next(); });
      if (!sizes.length) return best;
      var k = sizes.shift(), d = document.createElement('canvas'); d.width = Math.max(1, Math.round(c.width * k)); d.height = Math.max(1, Math.round(c.height * k));
      d.getContext('2d').drawImage(c, 0, 0, d.width, d.height);
      return worker.recognize(d).then(function (r) { d.width = d.height = 0; keep(r); return next(); });
    }
    return worker.recognize(list[0]).then(function (r) { keep(r); return next(); });
  }
  // Reads the text of one or more pictures (canvases or bitmaps) on this phone. Nothing is kept.
  function readImages(list) {
    var worker = null, out = [];
    return loadLib().then(function () {
      return window.Tesseract.createWorker('deu', 1, { workerPath: OCR + 'worker.min.js', corePath: OCR, langPath: OCR, gzip: false, workerBlobURL: false, cacheMethod: 'none' });
    }).then(function (w) {
      worker = w;
      return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    }).then(function () {
      return list.reduce(function (p, item) {
        return p.then(function () { return item.load ? item.load() : item; }).then(function (it) {
          var c;
          try { c = versions(it.src, it.w, it.h); } catch (e) { if (item.free) item.free(); throw e; }
          return readCanvas(worker, c).then(function (text) { drop(c); if (item.free) item.free(); out.push(text); }, function (e) { drop(c); if (item.free) item.free(); throw e; });
        });
      }, Promise.resolve());
    }).then(function () { return worker.terminate(); }).then(function () { return out.join('\n'); }, function (e) { if (worker) { try { worker.terminate(); } catch (e2) { /* ignore */ } } throw e; });
  }
  function open() {
    return new Promise(function (resolve, reject) {
      var ov = document.createElement('div'); ov.className = 'scanov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Scan bill');
      ov.innerHTML = '<div class="scanbar"><button type="button" class="scanx" aria-label="Close">Cancel</button><span class="scantt">Scan bill</span><span class="scansp"></span></div>' +
        '<div class="scanview"><video playsinline muted autoplay></video><div class="scanframe" aria-hidden="true"></div></div>' +
        '<p class="scanmsg" role="status">Hold the bill flat, fill the frame, good light.</p>' +
        '<div class="scanbtns"><button type="button" class="scango primary">Take picture and read</button></div>';
      document.body.appendChild(ov);
      var video = ov.querySelector('video'), msg = ov.querySelector('.scanmsg'), go = ov.querySelector('.scango'), stream = null, worker = null, done = false;
      function stop() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } video.srcObject = null; }
      function finish(err, text) {
        if (done) return; done = true; stop();
        if (worker) { try { worker.terminate(); } catch (e) { /* ignore */ } worker = null; }
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        if (err) reject(err); else resolve(text);
      }
      ov.querySelector('.scanx').addEventListener('click', function () { finish(new Error('cancelled')); });
      function start(note) {
        if (done) return;
        go.disabled = true; msg.textContent = note || 'Starting the camera…';
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false }).then(function (s) {
          if (done) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s; video.srcObject = s; var p = video.play(); if (p && p.catch) p.catch(function () { /* autoplay is allowed for a muted inline video */ });
          go.disabled = false; msg.textContent = note || 'Hold the bill flat, fill the frame, good light.';
        }, function (e) {
          msg.textContent = (e && e.name === 'NotAllowedError') ? 'TiTi has no permission to use the camera. Allow it in the iPhone Settings for TiTi, then try again, or paste the bill text instead.' : 'The camera could not be started. Paste the bill text instead.';
        });
      }
      go.addEventListener('click', function () {
        if (!video.videoWidth) return;
        go.disabled = true; msg.textContent = 'Reading the bill…';
        var shots = versions(video, video.videoWidth, video.videoHeight); stop();
        loadLib().then(function () {
          if (done) throw new Error('cancelled');
          return window.Tesseract.createWorker('deu', 1, { workerPath: OCR + 'worker.min.js', corePath: OCR, langPath: OCR, gzip: false, workerBlobURL: false, cacheMethod: 'none' });
        }).then(function (w) {
          worker = w;
          if (done) { try { w.terminate(); } catch (e) { /* ignore */ } worker = null; throw new Error('cancelled'); }
          return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () { return readCanvas(w, shots); });
        }).then(function (text) {
          drop(shots);
          if (done) return;
          if (text.replace(/\s/g, '').length < 8) { if (worker) { worker.terminate(); worker = null; } start('No text found. Try again with more light and the bill flat.'); return; }
          finish(null, text);
        }).catch(function (e) {
          drop(shots);
          if (done) return;
          if (worker) { try { worker.terminate(); } catch (e2) { /* ignore */ } worker = null; }
          start((e && e.message ? e.message : 'The bill could not be read.') + ' You can try again or paste the text.');
        });
      });
      start();
    });
  }
  window.TITI_SCAN = { paperBox: paperBox, supported: supported, open: open, readImages: readImages };
})();
