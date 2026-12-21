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
  // grey, stretched contrast, enough pixels for small print
  function prepare(src, w, h) {
    if (!(w > 0 && h > 0)) throw new Error('This picture could not be opened. Try a JPG, PNG or PDF.');
    var k = Math.min(2200 / Math.max(w, h), 2);
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    var im = x.getImageData(0, 0, c.width, c.height), d = im.data, hist = new Uint32Array(256), i, g;
    for (i = 0; i < d.length; i += 4) { g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; d[i] = g; hist[g]++; }
    var n = c.width * c.height, lo = 0, hi = 255, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.01) { lo = i; break; } }
    acc = 0; for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { hi = i; break; } }
    var span = Math.max(hi - lo, 40);
    for (i = 0; i < d.length; i += 4) { g = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / span)); d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
    x.putImageData(im, 0, 0);
    return c;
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
          try { c = prepare(it.src, it.w, it.h); } catch (e) { if (item.free) item.free(); throw e; }
          return worker.recognize(c).then(function (r) { c.width = c.height = 0; if (item.free) item.free(); out.push((r && r.data && r.data.text) || ''); }, function (e) { c.width = c.height = 0; if (item.free) item.free(); throw e; });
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
        var canvas = prepare(video, video.videoWidth, video.videoHeight); stop();
        loadLib().then(function () {
          if (done) throw new Error('cancelled');
          return window.Tesseract.createWorker('deu', 1, { workerPath: OCR + 'worker.min.js', corePath: OCR, langPath: OCR, gzip: false, workerBlobURL: false, cacheMethod: 'none' });
        }).then(function (w) {
          worker = w;
          if (done) { try { w.terminate(); } catch (e) { /* ignore */ } worker = null; throw new Error('cancelled'); }
          return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () { return w.recognize(canvas); });
        }).then(function (r) {
          canvas.width = canvas.height = 0;
          if (done) return;
          var text = (r && r.data && r.data.text) || '';
          if (text.replace(/\s/g, '').length < 8) { if (worker) { worker.terminate(); worker = null; } start('No text found. Try again with more light and the bill flat.'); return; }
          finish(null, text);
        }).catch(function (e) {
          canvas.width = canvas.height = 0;
          if (done) return;
          if (worker) { try { worker.terminate(); } catch (e2) { /* ignore */ } worker = null; }
          start((e && e.message ? e.message : 'The bill could not be read.') + ' You can try again or paste the text.');
        });
      });
      start();
    });
  }
  window.TITI_SCAN = { supported: supported, open: open, readImages: readImages };
})();
