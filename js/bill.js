/* TiTi bill reader: turns the text of a German till receipt into lines (name, amount, price) and links lines to items.
   Pure functions, no page access. The text is read on this device and is never sent anywhere. */
(function (root) {
  'use strict';
  function norm(s) { return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/é/g, 'e').trim(); }
  function num(s) { return parseFloat(String(s).replace(',', '.')); }
  function r2(x) { return Math.round(x * 100) / 100; }
  var TOTAL_RE = /^(summe|gesamt|gesamtbetrag|endbetrag|zu zahlen|zahlbetrag|total)\b/;
  var SKIP_RE = /^(zwischensumme|subtotal|ec|karte|bar|girocard|visa|mastercard|maestro|rueckgeld|zahlung|mwst|ust|steuer|netto|brutto|ihr einkauf|vielen dank|bon|beleg|kasse|datum|uhrzeit|tel|www|steuernr|ust id)\b/;
  var DEPOSIT_RE = /\b(pfand|leergut|leerg|einweg|mehrweg)\b|^\W?fand\b/; // "fand": the P is often lost on faded paper
  var DISCOUNT_RE = /\b(rabatt|coupon\w*|gutschein|preisvorteil|aktion|sparen|nachlass)\b/;
  // the payment line under the total repeats the amount in small print, which often reads better
  var CARD_RE = /^\W*(mastercard|visa|girocard|maestro|ec[- ]?karte|ec[- ]?cash|kartenzahlung)\b/;
  var COUNT_RE = /^\W*(posten|anzahl artikel|artikelanzahl)\W+(\d{1,3})\b/;
  var VOID_RE = /\b(storno|void|korrektur)\b/;
  var NOISE = ['bio', 'frisch', 'frische', 'lose', 'stk', 'stueck', 'st', 'pck', 'pkg', 'pk', 'kg', 'g', 'ml', 'l', 'eur', 'x', 'ca', 'gr', 'kl', 'mini', 'maxi', 'xl'];
  // price at the end of a line, e.g. "1,29 A", "1,29 A *", "1,29 EUR", "0,25-" (a minus behind the number)
  var PRICE_END = /(-?\d{1,4}[.,]\d{2})(-?)\s*(?:eur|€)?(?:\s*\*?\s*[abc][.:;]?|\s*[1-3]|\s+[08])?\s*\*?\s*$/i; // a tax letter B is often read as 8, sometimes as 0; deposit lines print it as *B
  // "2 x 1,29" or "0,512 kg x 2,99 EUR/kg": the amount and the unit price, at the start of a line or after a name
  var QTY = /(\d+(?:[.,]\d+)?)\s*(kg|g|l|stk|st|stueck|pck)?\s*[x*]\s*(\d{1,4}[.,]\d{2})\s*(?:eur|€)?\s*(?:\/\s*(kg|l|stk|st|pck)\.?)?/i;

  // a space read inside the price at the end of a line: "1, 29" or "1 ,29"
  function closeGap(line) { return line.replace(/(\d)(?:\s+([.,])\s*|([.,])\s+)(\d{2})(?=-?\s*(?:eur|€)?(?:\s*\*?\s*[a-c0-38][.:;]?)?\s*\*?\s*$)/i, function (m, a, b, c, d) { return a + (b || c) + d; }); }
  // Specks beside the paper are read as short junk after the price: "6,99 B   | \", or "4,99B" read as "4,998.  &".
  function trimTail(line) {
    return line.replace(/(\d[.,]\d{2})\s+\d%\s*$/, '$1 B') // a tax letter read as a percent figure
      .replace(/(\d[.,]\d{2})8[.:;]+$/, '$1 B') // "4,99B." read as "4,998."
      .replace(/(\d{1,4}\s?[.,]\s?\d{2})(?:\s?\*?\s?[AB]|\s?\*?8)[.,]?\s{2,}(?!.*\d[.,]\d{2}).{1,12}$/, '$1 B');
  }
  // "SUMNE 12,34" or "5UMME EUR 12,34": the word before the total with one letter misread, standing alone before the amount
  function nearTotal(line, p) {
    var w = norm(line.slice(0, p.at)).replace(/[:.]+/g, ' ').replace(/(^|\s)(eur|€)(?=\s|$)/g, ' ').replace(/[^a-z0-9]+/g, '');
    if (!/^[a-z0-9]{4,12}$/.test(w)) return false;
    var f = w.replace(/5/g, 's').replace(/0/g, 'o').replace(/1/g, 'l');
    return ['summe', 'total', 'gesamt', 'endbetrag', 'zahlbetrag', 'gesamtbetrag'].some(function (t) { return lev1(f, t); });
  }
  // A product whose name starts with "Total" is not the end of the bill.
  function totalName(n) {
    if (!/^total\b/.test(n)) return false;
    return n.replace(/-?\d+[.,]\d{2}.*$/, '').split(/[^a-z]+/).slice(1).some(function (w) { return w.length >= 3 && !/^(eur|betrag|zahlen|inkl|mwst|summe|artikel|positionen|gesamt|brutto|netto|sum|due|amount)$/.test(w); });
  }
  function priceOf(line) {
    var m = PRICE_END.exec(line);
    if (!m) return null;
    var v = num(m[1]); if (m[2] === '-') v = -Math.abs(v);
    return { v: v, at: m.index };
  }
  function qtyOf(line) {
    var m = QTY.exec(line);
    if (!m) return null;
    var q = num(m[1]), u = (m[2] || '').toLowerCase(), per = (m[4] || '').toLowerCase(), up = num(m[3]);
    if (u === 'g') { q = q / 1000; u = 'kg'; }
    if (u === 'kg' || per === 'kg') u = 'kg'; else if (u === 'l' || per === 'l') u = 'L'; else u = 'pc';
    return { q: q, u: u, up: up, at: m.index, len: m[0].length };
  }
  function tidy(name) {
    return String(name || '').replace(/[|_*#«»„“”‘’£]+/g, ' ').replace(/^[\s.,:;'\-]*\d{3,}\s+/, '').replace(/\s+[a-c]\s*$/i, '').replace(/\s*(?:€|\beur)\s*$/i, '').replace(/\s+e\s*$/, '').replace(/\s{2,}/g, ' ').trim();
  }
  function hasLetters(s) { return /[a-zäöüß]{2}/i.test(s); }

  // The first real date printed on the bill (dd.mm.yyyy or dd.mm.yy) as yyyy-mm-dd, or ''.
  function dateOf(text) {
    var re = /(^|[^\d.])(\d{2})\.(\d{2})\.(20\d{2}|\d{2})(?![\d.])/g, m;
    while ((m = re.exec(String(text || '')))) {
      var y = m[4].length === 2 ? 2000 + +m[4] : +m[4], d = new Date(y, +m[3] - 1, +m[2]);
      if (d.getFullYear() === y && d.getMonth() === +m[3] - 1 && d.getDate() === +m[2]) return y + '-' + m[3] + '-' + m[2];
    }
    return '';
  }
  // The euro sign in front of a price is often read as one more digit (1,11 becomes 81,11). Where leaving out that
  // first digit on as few lines as possible makes the lines add up exactly to the total, do it and mark those lines.
  function repair(lines, total) {
    var diff = r2(lines.reduce(function (a, l) { return a + l.price; }, 0) - total);
    if (Math.abs(diff) <= 0.01) return;
    var sus = [];
    lines.forEach(function (l) {
      if (l.kind === 'deposit' || (l.qty != null && l.qty !== 1)) return;
      var cents = Math.round(Math.abs(l.price) * 100);
      if (cents < 1000) return;
      var rest = cents % Math.pow(10, String(cents).length - 1);
      if (!rest) return;
      var to = (l.price < 0 ? -rest : rest) / 100;
      sus.push({ l: l, to: to, gain: r2(l.price - to) });
    });
    if (!sus.length || sus.length > 10) return;
    var best = null, ties = 0;
    for (var mask = 1; mask < (1 << sus.length); mask++) {
      var gain = 0, pick = [];
      sus.forEach(function (s, k) { if (mask & (1 << k)) { gain += s.gain; pick.push(s); } });
      if (Math.abs(r2(gain) - diff) > 0.005) continue;
      if (!best || pick.length < best.length) { best = pick; ties = 0; } else if (pick.length === best.length) ties++;
    }
    if (!best || ties) return; // two ways to make it fit: do not guess
    best.forEach(function (s) {
      var l = s.l; l.read = l.price; l.price = s.to;
      if (l.unitPrice != null) l.unitPrice = s.to;
      l.flags = l.flags.filter(function (f) { return f !== 'big' && f !== 'price'; });
      l.flags.push('fixed');
    });
  }
  // One line cannot cost more than the whole bill. When another line is also wrong the sum cannot confirm the fix,
  // so the likely price is filled in and the line is left for the user to check.
  function impossible(lines, total) {
    var off = lines.reduce(function (a, l) { return l.price < 0 ? a - l.price : a; }, 0);
    lines.forEach(function (l) {
      if (l.kind !== 'item' || (l.qty != null && l.qty !== 1) || l.price <= total + off + 0.005) return;
      var cents = Math.round(l.price * 100), rest = cents % Math.pow(10, String(cents).length - 1);
      if (cents < 1000 || !rest || rest / 100 > total + off) return;
      l.read = l.price; l.price = rest / 100; if (l.unitPrice != null) l.unitPrice = l.price;
      l.flags = l.flags.filter(function (f) { return f !== 'big'; }); l.flags.push('guess');
    });
  }
  // ---------- text copied from a photo by the phone: names in one block, prices in another ----------
  var PRICE_ONLY = /^(-?\d{1,4}[.,]\d{2}-?)(\s*\*?\s*[ABab]\*?)?$/;
  var HEAD_RE = /www|\btel\b|^\W*(ust|uid|st\.?-?nr|steuernr)|^eur$|^€$/i;
  // two names copied onto one line: split before a shortened word ("Herz.") that follows a full word
  function splitName(n) {
    var w = n.split(' '), i;
    for (i = 2; i < w.length; i++) if (/^[A-Za-zÄÖÜäöüß]{3,}\./.test(w[i]) && /^[A-Za-zÄÖÜäöüß]{4,}$/.test(w[i - 1])) return [w.slice(0, i).join(' '), w.slice(i).join(' ')];
    return null;
  }
  // Returns { text, split: [names to check] } as an ordinary bill text, or null when this is not such a layout.
  function columnsOf(text) {
    var rows = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var only = [], inline = 0;
    rows.forEach(function (l, i) {
      var m = PRICE_ONLY.exec(l);
      if (m) only.push({ at: i, v: num(m[1].replace(/-$/, '')) * (/-/.test(m[1]) ? -1 : 1), s: m[1], tax: !!m[2] });
      else if (priceOf(l) && hasLetters(l.slice(0, priceOf(l).at))) inline++;
    });
    if (only.length < 3 || inline > 1) return null;
    var taxed = only.filter(function (p) { return p.tax; }), plain = only.filter(function (p) { return !p.tax; });
    var items = taxed, total = null;
    if (taxed.length < 2) { total = only[only.length - 1].v; items = only.filter(function (p) { return Math.abs(p.v - total) > 0.005; }); }
    else {
      var sum = r2(taxed.reduce(function (a, p) { return a + p.v; }, 0));
      if (plain.some(function (p) { return Math.abs(p.v - sum) <= 0.01; })) total = sum;
      else if (plain.length) total = plain[plain.length - 1].v;
    }
    if (!items.length) return null;
    var end = rows.length, start = 0, i;
    for (i = 0; i < rows.length; i++) if (PRICE_ONLY.test(rows[i]) || COUNT_RE.test(norm(rows[i])) || TOTAL_RE.test(norm(rows[i]))) { end = i; break; }
    for (i = 0; i < end; i++) if (HEAD_RE.test(rows[i])) start = i + 1;
    var names = [], weights = [];
    rows.slice(start, end).forEach(function (l) {
      var w = /^(\d+[.,]\d+)\s*kg\b/i.exec(l);
      if (w) { weights.push(num(w[1])); return; }
      if (hasLetters(l) && !/^\d{5}\s|€\s*\/|strasse|straße|platz/i.test(l) && !SKIP_RE.test(norm(l))) names.push(l);
    });
    if (!start && names.length > items.length) names = names.slice(-items.length);
    if (names.length < 2 || names.length > items.length) return null;
    var split = [], k = 0;
    while (names.length < items.length && k < names.length) {
      var two = splitName(names[k]);
      if (two) { names.splice(k, 1, two[0], two[1]); split.push(two[0], two[1]); }
      k++;
    }
    while (names.length < items.length) { names.push('Name not copied ' + (names.length + 1)); split.push(names[names.length - 1]); }
    var units = [];
    rows.forEach(function (l) { var u = /(\d{1,4}[.,]\d{2})\s*€?\s*\/\s*kg/i.exec(l); if (u) units.push(num(u[1])); });
    var out = rows.slice(0, start);
    items.forEach(function (p, n) {
      out.push(names[n] + ' ' + p.s + ' A');
      weights.some(function (q, wi) {
        return units.some(function (up) { if (Math.abs(r2(q * up) - p.v) > 0.02) return false; out.push(q.toFixed(3).replace('.', ',') + ' kg x ' + up.toFixed(2).replace('.', ',') + ' EUR/kg'); weights.splice(wi, 1); return true; });
      });
    });
    if (total != null) out.push('SUMME ' + total.toFixed(2).replace('.', ','));
    rows.forEach(function (l) { if (COUNT_RE.test(norm(l))) out.push(l); });
    var d = dateOf(text);
    if (d) out.push(d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4));
    return { text: out.join('\n'), split: split };
  }
  // Reads the whole text. Returns { lines, total, sum, ok, date, count }.
  function parseBill(text) {
    var col = columnsOf(text);
    if (!col) return parseRows(text);
    var r = parseRows(col.text);
    r.lines.forEach(function (l) { if (col.split.indexOf(l.raw.replace(/\s+\d{1,4}[.,]\d{2}.*$/, '')) !== -1 || col.split.indexOf(l.raw) !== -1) l.flags.push('split'); });
    return r;
  }
  function parseRows(text) {
    var raw = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return trimTail(l.trim()).replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var lines = [], total = null, pending = null, names = [], prices = [], i;
    var paid = null, count = null;
    raw.forEach(function (l) {
      var n = norm(l), c = COUNT_RE.exec(n), p = priceOf(closeGap(l));
      if (c && count == null) count = +c[2];
      if (p && p.v > 0 && paid == null && CARD_RE.test(n)) paid = p.v;
    });
    var last = null, dep = null, ahead = null; // the item on the line just above, and an amount line waiting for the item below
    function fits(it, a) { return Math.abs(r2(a.q * a.up) - it.price) <= 0.02; }
    function amount(it, a) { it.qty = a.q; it.unit = a.u; it.unitPrice = a.up; it.flags = it.flags.filter(function (f) { return f !== 'sum'; }); }
    function addItem(name, q, u, up, price, extra) {
      var l = { row: i, raw: name, name: tidy(name), qty: q, unit: u, unitPrice: up, price: r2(price), kind: 'item', flags: [] };
      if (q != null && up != null && Math.abs(r2(q * up) - l.price) > 0.02) l.flags.push('sum');
      if (Math.abs(l.price) > 50) l.flags.push('big');
      if (!l.name || !hasLetters(l.name)) l.flags.push('name');
      if (ahead && ahead.row === i - 1 && u === 'pc' && q === 1 && fits(l, ahead)) amount(l, ahead);
      ahead = null; lines.push(l); pending = null; return l;
    }
    for (i = 0; i < raw.length; i++) {
      var line = closeGap(raw[i]), n = norm(line), p = priceOf(line), q, above = last, back = dep;
      last = null; dep = null;
      if (TOTAL_RE.test(n) && !(p && totalName(n))) { if (p) total = Math.abs(p.v); if (total != null) break; continue; }
      // a misread total word counts only when the amount is what the lines so far add up to, or more than any one of them
      if (p && lines.length && nearTotal(line, p)) {
        var run = r2(lines.reduce(function (a, l) { return a + l.price; }, 0));
        if (Math.abs(run - p.v) <= 0.01 || lines.every(function (l) { return p.v > l.price + 0.005; })) { total = Math.abs(p.v); break; }
      }
      if (p && lines.length && CARD_RE.test(n)) break; // paying comes after the last item
      if (SKIP_RE.test(n)) continue;
      if (p && VOID_RE.test(n)) {
        var amt = Math.abs(p.v), at = -1, k;
        for (k = lines.length - 1; k >= 0; k--) if (lines[k].kind === 'item' && Math.abs(lines[k].price) === amt) { at = k; break; }
        if (at < 0) for (k = lines.length - 1; k >= 0; k--) if (lines[k].kind === 'item') { at = k; break; }
        if (at >= 0) lines.splice(at, 1);
        pending = null; continue;
      }
      if (p && DEPOSIT_RE.test(n)) { lines.push({ raw: line, name: 'Deposit', qty: null, unit: null, unitPrice: null, price: r2(p.v), kind: 'deposit', flags: [] }); pending = null; dep = p.v; continue; }
      if (p && p.v < 0) { lines.push({ raw: line, name: tidy(line.slice(0, p.at)) || 'Discount', qty: null, unit: null, unitPrice: null, price: r2(p.v), kind: 'discount', flags: [] }); pending = null; continue; }
      if (p && DISCOUNT_RE.test(n)) { lines.push({ raw: line, name: tidy(line.slice(0, p.at)), qty: null, unit: null, unitPrice: null, price: r2(-Math.abs(p.v)), kind: 'discount', flags: [] }); pending = null; continue; }
      // "3X 1234567890123 NAME €0,50 €1,50": the count in front, the unit price before the line price
      var cm = p && /^(\d{1,2})\s*[x×]\s+(?=\S*[a-zäöü0-9])/i.exec(line);
      if (cm) {
        var um = /^(.*?)\s+(?:€|eur|e)?\s*(\d{1,4}[.,]\d{2,3})\s*(?:€|eur|e)?\s*$/i.exec(line.slice(cm[0].length, p.at).replace(/(?:€|\seur|\se)\s*$/i, ''));
        // a slightly misread unit price is taken from the line price instead
        var each = +cm[1] ? r2(p.v / +cm[1]) : 0;
        if (um && +cm[1] >= 1 && hasLetters(tidy(um[1])) && Math.abs(num(um[2]) - each) <= 0.03) { last = addItem(um[1], +cm[1], 'pc', each, p.v); continue; }
      }
      q = qtyOf(line);
      if (q && q.at === 0) {
        if (back != null && Math.abs(Math.abs(back) - r2(q.q * q.up)) <= 0.02) continue; // the count under a deposit line
        // "3 Stk x 1,25" or "0,756 kg x 1,29 EUR/kg": never an item of its own. It belongs to the item printed
        // just above it (when the sum fits), to the item that follows, or to a name without a price before it.
        var t2 = priceOf(line.slice(q.len)), cost = t2 ? t2.v : r2(q.q * q.up);
        var nx = raw[i + 1] || '', np = priceOf(nx), below = !t2 && np && Math.abs(np.v - cost) <= 0.02 && hasLetters(tidy(nx.slice(0, np.at))) && !TOTAL_RE.test(norm(nx));
        if (above && above.qty === 1 && above.unit === 'pc' && Math.abs(above.price - cost) <= 0.02) { amount(above, q); if (!fits(above, q)) above.flags.push('sum'); }
        else if (pending && !below) addItem(pending, q.q, q.u, q.up, cost);
        else { q.row = i; ahead = q; pending = null; }
        continue;
      }
      if (q && q.at > 0 && hasLetters(line.slice(0, q.at))) { var t3 = priceOf(line.slice(q.at + q.len)); last = addItem(line.slice(0, q.at), q.q, q.u, q.up, t3 ? t3.v : r2(q.q * q.up)); continue; }
      if (p) {
        var nm = line.slice(0, p.at).trim();
        if (hasLetters(tidy(nm))) { last = addItem(nm, 1, 'pc', p.v, p.v); continue; }
        prices.push(p.v); continue;
      }
      // a line that starts with a barcode is an article, even when its price ran together with what follows it
      var gm = /^\W*\d{8,14}\s+(.*?)\s+(?:€|e)?\s*(\d{1,4}[.,]\d{2})\d{1,2}\s*$/i.exec(line);
      if (gm && hasLetters(tidy(gm[1]))) { last = addItem(gm[1], 1, 'pc', num(gm[2]), num(gm[2])); last.flags.push('price'); continue; }
      if (hasLetters(line) && line.length >= 3) { pending = line; names.push(line); }
    }
    // names and prices printed in two columns: pair them in order when the counts agree
    if (!lines.some(function (l) { return l.kind === 'item'; }) && names.length && names.length === prices.length) {
      names.forEach(function (nm, k) { addItem(nm, 1, 'pc', prices[k], prices[k]); });
    }
    // no total, or one read with a digit too many or too few: the card payment line shows the amount again
    if (paid != null && lines.length) {
      var items = r2(lines.reduce(function (a, l) { return a + l.price; }, 0));
      if (total == null) total = paid;
      // a total that is smaller than one of the lines cannot be right; one below the lines and the payment lost a digit
      else if (total !== paid && (Math.abs(paid - items) <= 0.01 && Math.abs(total - items) > 0.01 ||
        paid < total && paid >= items - 0.01 && total.toFixed(2).slice(-paid.toFixed(2).length) === paid.toFixed(2) ||
        lines.some(function (l) { return l.price > total + 0.005; }) && paid >= items - 0.01 ||
        paid > total && paid >= items - 0.01 && Math.abs(total - items) > 0.01 && !/auszahlung|cashback/i.test(text))) total = paid;
    }
    if (total != null) { repair(lines, total); impossible(lines, total); }
    var sum = r2(lines.reduce(function (a, l) { return a + l.price; }, 0));
    // faded paper: the word before the total is often unreadable. A lone price equal to the sum of the lines is the total.
    if (total == null && lines.length > 1 && prices.some(function (v) { return Math.abs(v - sum) <= 0.01; })) total = sum;
    return { lines: lines, total: total, sum: sum, ok: total != null && Math.abs(sum - total) <= 0.01, date: dateOf(text), count: count };
  }

  // ---------- putting several readings of one photo together ----------
  var QTY_LINE = /^\W*\d+(?:[.,]\d+)?\s*(?:kg|g|l|stk|st|stueck|pck)?\s*[x*]/i;
  function rowsOf(text) { return String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return trimTail(l.trim()).replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
  // Two readings of the same printed line share most of their letters.
  function alike(a, b) {
    var x = norm(a).replace(/[^a-z]/g, ''), y = norm(b).replace(/[^a-z]/g, '');
    if (x.length < 3 || y.length < 3) return x === y;
    var pairs = {}, hit = 0, i, k;
    for (i = 0; i < x.length - 1; i++) { k = x.substr(i, 2); pairs[k] = (pairs[k] || 0) + 1; }
    for (i = 0; i < y.length - 1; i++) { k = y.substr(i, 2); if (pairs[k]) { pairs[k]--; hit++; } }
    return 2 * hit / (x.length + y.length - 2) >= 0.5;
  }
  // Returns the text of a reading made of the best lines of all readings, but only when those lines add up to the total
  // in exactly one likely way. Otherwise ''. Nothing is invented: every line and price was read from the photo.
  function combine(texts) {
    var reads = texts.map(function (t) { var r = parseBill(t); r.rows = rowsOf(t); return r; }).filter(function (r) { return r.lines.length; });
    if (reads.length < 2) return '';
    var votes = {};
    reads.forEach(function (r) { if (r.total != null) votes[r.total] = (votes[r.total] || 0) + 1; });
    var totals = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; });
    if (!totals.length) return '';
    var total = +totals[0];
    var order = reads.slice().sort(function (a, b) { return b.lines.length - a.lines.length; }), slots = [];
    order.forEach(function (r) {
      var at = 0;
      r.lines.forEach(function (l) {
        if (l.row == null && l.kind === 'item') return;
        var row = l.row != null ? l.row : r.rows.indexOf(l.raw), j, hit = -1;
        if (row < 0) return;
        for (j = at; j < slots.length; j++) if (slots[j].kind === l.kind && (l.kind !== 'item' || alike(slots[j].name, l.name))) { hit = j; break; }
        if (hit < 0) { slots.splice(at, 0, { kind: l.kind, name: l.name, opts: {}, seen: 0 }); hit = at; }
        var block = [r.rows[row]];
        if (l.kind === 'item') {
          if (row > 0 && QTY_LINE.test(r.rows[row - 1]) && l.unit === 'kg') block.unshift(r.rows[row - 1]);
          if (r.rows[row + 1] && QTY_LINE.test(r.rows[row + 1])) block.push(r.rows[row + 1]);
        }
        var s = slots[hit], key = l.price.toFixed(2), o = s.opts[key] || (s.opts[key] = { price: l.price, n: 0, block: block });
        o.n++; s.seen++; if (block.length > o.block.length) o.block = block;
        at = hit + 1;
      });
    });
    if (!slots.length || slots.length > 60) return '';
    // which price for each line: a search over sums, keeping the way most readings agree on
    var want = Math.round(total * 100), best = { 0: { score: 0, pick: [], ties: 0 } };
    slots.forEach(function (s) {
      var next = {}, opts = Object.keys(s.opts).map(function (k) { return s.opts[k]; });
      if (s.seen < 2) opts = opts.concat([null]); // a line only one reading saw may be a speck
      Object.keys(best).forEach(function (sum) {
        opts.forEach(function (o) {
          var b = best[sum], v = +sum + (o ? Math.round(o.price * 100) : 0), score = b.score + (o ? o.n * 10 : 0);
          if (!next[v] || score > next[v].score) next[v] = { score: score, pick: b.pick.concat([o]), ties: b.ties };
          else if (score === next[v].score) next[v].ties = 1;
        });
      });
      if (Object.keys(next).length > 4000) next = {};
      best = next;
    });
    var win = best[want];
    if (!win || win.ties) return '';
    var base = order[0], first = base.lines[0].row || 0, out = base.rows.slice(0, first);
    win.pick.forEach(function (o) { if (o) out = out.concat(o.block); });
    out.push('SUMME ' + total.toFixed(2).replace('.', ','));
    reads.some(function (r) { return r.date && out.push(r.date.slice(8) + '.' + r.date.slice(5, 7) + '.' + r.date.slice(0, 4)); });
    var counts = {};
    reads.forEach(function (r) { if (r.count != null) counts[r.count] = (counts[r.count] || 0) + 1; });
    var often = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    if (often) out.push('Posten: ' + often);
    var text = out.join('\n'), check = parseBill(text);
    return check.ok ? text : '';
  }

  // ---------- the shop's name ----------
  function titled(s) { s = s.replace(/-+/g, ' ').trim(); return s.length <= 3 ? s.toUpperCase() : s.replace(/(^| )([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  // From the top of the bill: the name in the web address, and the text lines that could be the name.
  // No list of shops is built in. Returns { web, head, options }.
  var WEB_RE = /(?:[wv]{2,3}|wu)\W{0,3}([a-z0-9][a-z0-9-]{1,30})\s?\.\s?(?:de|com|at|ch|net|eu)\b/i;
  function webLine(text) {
    var l = rowsOf(text).slice(0, 12).filter(function (x) { return x.indexOf('@') === -1 && WEB_RE.test(x); })[0];
    return l ? 'www.' + WEB_RE.exec(l)[1].toLowerCase() + '.de' : '';
  }
  function shopOf(text) {
    var rows = rowsOf(text), r = parseBill(text), end = r.lines.length && r.lines[0].row != null ? r.lines[0].row : 8, head = rows.slice(0, Math.min(end, 12));
    var web = '', options = [];
    head.some(function (l) {
      if (l.indexOf('@') !== -1) return false;
      var m = WEB_RE.exec(l) || /^([a-z][a-z0-9-]{1,30})\.(?:de|at|ch)$/i.exec(l);
      if (m) web = titled(m[1].toLowerCase());
      return !!web;
    });
    head.forEach(function (l, at) {
      // the street line, above the postcode and town
      if (/^\W*\d{5}\s/.test(l) || /^\W*\d{5}\s/.test(head[at + 1] || '') || /\s\d{1,3}\s?[a-z]?\W*$/i.test(l)) return;
      var t = tidy(l).replace(/[^A-Za-zÄÖÜäöüß0-9&.' -]+/g, ' ').replace(/\s{2,}/g, ' ').trim(), n = norm(t);
      if (options.length >= 4 || t.length < 2 || t.length > 30 || /\d{2}/.test(t) || /(^| )(tel|fax|www|eur|str|ust|uid|bon|kasse|beleg|filiale)\b|strasse|str\.|platz|weg\b/.test(n)) return;
      var words = t.split(' '), short = words.filter(function (w) { return w.length < 3; }).length;
      if ((t.match(/[A-Za-zÄÖÜäöüß]/g) || []).length < t.length * 0.6 || !/[A-Za-zÄÖÜäöüß]{4}/.test(t) || short * 2 > words.length) return;
      options.push(t);
    });
    // a misread copy of the name in the web address
    if (web) options = options.filter(function (o) { var n = norm(o); return n === norm(web) || !lev1(n, norm(web)); });
    // a name printed large is usually all capitals: offer it first
    options.sort(function (a, b) { return /^[A-ZÄÖÜ&' -]{4,}$/.test(b) - /^[A-ZÄÖÜ&' -]{4,}$/.test(a); });
    options = options.slice(0, 3);
    return { web: web, head: norm(web || options[0] || ''), options: options };
  }

  // ---------- linking a till name to an item ----------
  function tokensOf(name) {
    return norm(name).replace(/[0-9.,]+/g, ' ').split(/[^a-z]+/).filter(function (t) { return t.length >= 2 && NOISE.indexOf(t) === -1; });
  }
  function keyOf(name) { return tokensOf(name).join(' '); }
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
  // Colours, tastes and pack words say nothing about which item it is: they never match on their own.
  var WEAK = ['weiss', 'rot', 'rote', 'gelb', 'gruen', 'braun', 'schwarz', 'hell', 'dunkel', 'hot', 'spicy', 'scharf', 'mild', 'suess', 'sauer', 'natur', 'classic', 'original', 'gross', 'klein', 'fein', 'zart', 'creme', 'gesalzen', 'mit', 'und', 'the', 'and', 'tafel'];
  // cut: words the till shortened with a dot ("Champ."), which may stand for the start of a longer word.
  function wordScore(tokens, w, cut) {
    var parts = w.split(' '), hit = 0, best = 0, k, t, real = false;
    for (k = 0; k < parts.length; k++) {
      var pw = parts[k], ok = 0;
      for (t = 0; t < tokens.length; t++) {
        var tk = tokens[t];
        var was = ok;
        if (tk === pw || tk === pw + 's' || tk === pw + 'n' || tk === pw + 'en' || tk === pw + 'e') ok = Math.max(ok, 10);
        else if (cut && cut.indexOf(tk) !== -1 && pw.indexOf(tk) === 0) ok = Math.max(ok, 4);
        else if (pw.length >= 4 && tk.length > pw.length && tk.slice(-pw.length) === pw) ok = Math.max(ok, 5);
        else if (tk.length >= 5 && pw.length >= 5 && pw.indexOf(tk) === 0) ok = Math.max(ok, 4);
        else if (tk.length >= 5 && pw.length >= 5 && lev1(tk, pw)) ok = Math.max(ok, 3);
        if (ok > was && WEAK.indexOf(tk) === -1) real = true;
      }
      if (!ok) return 0;
      hit += ok;
    }
    if (!real && !(parts.length > 1 && tokens.length === parts.length)) return 0;
    best = hit + (parts.length > 1 ? 5 * parts.length : 0) + Math.min(w.length, 12) / 20;
    return best;
  }
  // cands: [{ id, words: ['phrase', ...], not: ['word start', ...] }]; learned: { 'till key': id }; planned: ids on this trip's list, which win
  // over other items unless another item fits clearly better. Returns { id, how, cands }.
  function matchName(name, cands, learned, planned) {
    var tokens = tokensOf(name), key = tokens.join(' '), cut = [], re = /([a-z]{4,})\./g, m, src = norm(name);
    while ((m = re.exec(src))) cut.push(m[1]);
    if (!tokens.length) return { id: null, how: 'none', cands: [] };
    if (learned && Object.prototype.hasOwnProperty.call(learned, key)) return { id: learned[key], how: 'learned', cands: [learned[key]] };
    // a learned till name read with one wrong letter; only when all near names point to the same item
    if (learned && key.length >= 6) {
      var near = Object.keys(learned).filter(function (k) { return k.length >= 6 && lev1(k, key); }).map(function (k) { return learned[k]; });
      if (near.length && near.every(function (id) { return id === near[0]; })) return { id: near[0], how: 'learned', cands: [near[0]] };
    }
    var scored = [];
    cands.forEach(function (c) {
      // "not": words or word parts that show the line is something else (cole slaw is not lettuce)
      if (c.not && tokens.some(function (t) { return c.not.some(function (x) { return t.indexOf(x) !== -1; }); })) return;
      var best = 0, extra = 0;
      c.words.forEach(function (w) { var s = wordScore(tokens, norm(w), cut); if (s > best) { extra += best ? 0.5 : 0; best = s; } else if (s) extra += 0.5; });
      if (best) scored.push({ id: c.id, s: best + Math.min(extra, 2) });
    });
    if (!scored.length) return { id: null, how: 'none', cands: [] };
    scored.sort(function (a, b) { return b.s - a.s; });
    var top = scored[0], ids = scored.slice(0, 4).map(function (x) { return x.id; });
    var mine = scored.filter(function (x) { return planned && planned.indexOf(x.id) !== -1; });
    if (mine.length && mine[0].s >= 3 && mine[0].s >= top.s - 2) {
      var pids = mine.map(function (x) { return x.id; }).concat(ids.filter(function (id) { return planned.indexOf(id) === -1; })).slice(0, 4);
      if (mine.length > 1 && mine[1].s >= mine[0].s - 0.25) return { id: null, how: 'ambiguous', cands: pids };
      return { id: mine[0].id, how: 'word', cands: pids };
    }
    if (scored.length > 1 && scored[1].s >= top.s - 0.25) return { id: null, how: 'ambiguous', cands: ids };
    if (top.s < 3) return { id: null, how: 'weak', cands: ids };
    return { id: top.id, how: 'word', cands: ids };
  }

  var api = { parseBill: parseBill, combine: combine, shopOf: shopOf, webLine: webLine, near: function (a, b) { return lev1(norm(a), norm(b)); }, matchName: matchName, keyOf: keyOf, tokensOf: tokensOf, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TITI_BILL = api;
})(typeof window !== 'undefined' ? window : globalThis);
