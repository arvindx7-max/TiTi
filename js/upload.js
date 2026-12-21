/* TiTi bill file reader: a PDF (its text, or its pages read like a scan) or a picture. Everything happens on this phone; the file is not stored or sent anywhere. */
'use strict';
(function () {
  var MAX_BYTES = 15 * 1024 * 1024, MAX_PAGES = 6, lib = null;
  function loadPdf() {
    if (!lib) lib = import('../pdf/pdf.min.mjs').then(function (m) { m.GlobalWorkerOptions.workerSrc = 'pdf/pdf.worker.min.mjs'; return m; }, function (e) { lib = null; throw e; });
    return lib;
  }
  // Text pieces of one page to lines: same height = same line, left to right, wide gaps become spaces.
  function pageLines(items) {
    var rows = [];
    items.forEach(function (it) {
      if (!it.str || !it.transform) return;
      var y = Math.round(it.transform[5] / 3), r = null, i;
      for (i = 0; i < rows.length; i++) if (Math.abs(rows[i].y - y) <= 1) { r = rows[i]; break; }
      if (!r) { r = { y: y, parts: [] }; rows.push(r); }
      r.parts.push({ x: it.transform[4], w: it.width || 0, s: it.str });
    });
    rows.sort(function (a, b) { return b.y - a.y; });
    return rows.map(function (r) {
      r.parts.sort(function (a, b) { return a.x - b.x; });
      var out = '', end = null;
      r.parts.forEach(function (p) { if (end !== null) out += p.x - end > 12 ? '   ' : (p.x - end > 1 ? ' ' : ''); out += p.s; end = p.x + p.w; });
      return out.replace(/\s+$/, '');
    }).filter(Boolean).join('\n');
  }
  var IMG_EXT = /\.(jpe?g|png|webp|gif|heic|heif|bmp|tiff?)$/i;
  function readPdf(file) {
    var task = null;
    function done() { if (task) { try { task.destroy(); } catch (e) { /* ignore */ } task = null; } }
    return Promise.all([loadPdf(), file.arrayBuffer()]).then(function (a) {
      task = a[0].getDocument({ data: new Uint8Array(a[1]), isEvalSupported: false, disableAutoFetch: true, disableStream: true });
      return task.promise;
    }).then(function (doc) {
      var n = Math.min(doc.numPages, MAX_PAGES), pages = [], i, text = '';
      for (i = 1; i <= n; i++) pages.push(i);
      return pages.reduce(function (p, no) {
        return p.then(function () { return doc.getPage(no).then(function (pg) { return pg.getTextContent().then(function (tc) { text += pageLines(tc.items) + '\n'; }); }); });
      }, Promise.resolve()).then(function () {
        if (text.replace(/\s/g, '').length >= 20) return text;
        // no text inside (a scanned PDF): draw one page at a time and read it like a scan
        if (!(window.TITI_SCAN && window.WebAssembly)) throw new Error('Reading pictures is not available here. Paste the bill text instead.');
        var list = pages.map(function (no) {
          var c = null;
          return {
            load: function () {
              return doc.getPage(no).then(function (pg) {
                var v1 = pg.getViewport({ scale: 1 }), sc = Math.min(2, 2200 / Math.max(v1.width, v1.height, 1)), vp = pg.getViewport({ scale: sc });
                c = document.createElement('canvas'); c.width = Math.max(1, Math.round(vp.width)); c.height = Math.max(1, Math.round(vp.height));
                return pg.render({ canvasContext: c.getContext('2d'), viewport: vp, canvas: c }).promise.then(function () { return { src: c, w: c.width, h: c.height }; });
              });
            },
            free: function () { if (c) { c.width = c.height = 0; c = null; } }
          };
        });
        return window.TITI_SCAN.readImages(list).then(function (t) { list.forEach(function (x) { x.free(); }); return t; }, function (e) { list.forEach(function (x) { x.free(); }); throw e; });
      });
    }).then(function (t) { done(); return t; }, function (e) { done(); throw e; });
  }
  function readImage(file) {
    var make = window.createImageBitmap ? window.createImageBitmap(file) : Promise.reject(new Error('x'));
    return make.then(function (bmp) {
      var item = { src: bmp, w: bmp.width, h: bmp.height };
      function close() { try { if (bmp.close) bmp.close(); } catch (e) { /* ignore */ } }
      return window.TITI_SCAN.readImages([item]).then(function (t) { close(); return t; }, function (e) { close(); throw e; });
    }, function () { throw new Error('This picture could not be opened. Try a JPG, PNG or PDF.'); });
  }
  function read(file) {
    if (!file) return Promise.reject(new Error('No file chosen.'));
    if (file.size > MAX_BYTES) return Promise.reject(new Error('This file is too big (over 15 MB).'));
    var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    var isImg = file.type ? (/^image\//.test(file.type) && file.type !== 'image/svg+xml') : IMG_EXT.test(file.name || '');
    if (!isPdf && !isImg) return Promise.reject(new Error('Choose a PDF or a picture.'));
    if (!isPdf && !(window.TITI_SCAN && window.WebAssembly)) return Promise.reject(new Error('Reading pictures is not available here. Paste the bill text instead.'));
    return (isPdf ? readPdf(file) : readImage(file)).then(function (t) {
      if (String(t).replace(/\s/g, '').length < 8) throw new Error('No text found in this file.');
      return t;
    }, function (e) { try { console.warn('bill file: ' + (e && e.message)); } catch (e3) { /* ignore */ } throw new Error(e && e.message && /^(This|No|Choose|Reading)/.test(e.message) ? e.message : 'This file could not be read. Try another file or paste the text.'); });
  }
  window.TITI_UPLOAD = { read: read, pageLines: pageLines };
})();
