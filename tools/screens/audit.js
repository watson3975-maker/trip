// Runs inside the app's page. __X.audit() looks at what is on the screen right now and lists what looks broken:
//   cut      a line of text or a button that a box around it cuts off
//   side     text or a control that runs out of the screen at the side, or a page that scrolls sideways
//   overlap  two texts on top of each other, or something solid on top of a text
//   bars     fixed parts (top bar, tab bar, switches that stick) on top of each other, or see-through over text
//   tight    a coloured tag glued to the word before or after it
//   image    a picture that didn't load
//   words    undefined, NaN, [object Object] and the like
//   faint    text that can hardly be read on its background (worked out from the picture, in run.mjs)
//   short    (only a note) text shortened with …
(function () {
  var W = window, D = document;
  function cs(e) { return getComputedStyle(e); }
  function name(e) { return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.classList && e.classList.length ? '.' + Array.prototype.slice.call(e.classList, 0, 3).join('.') : ''); }
  function shown(e) { for (var n = e, kid = null; n && n.nodeType === 1; kid = n, n = n.parentElement) { if (n.tagName === 'DETAILS' && !n.open && kid && kid.tagName !== 'SUMMARY') return false; var c = cs(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .15) return false; } return true; }
  function rgba(s) { var m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return [0, 0, 0, 0]; var p = m[1].split(/[ ,\/]+/).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
  function hasBg(e) { var c = cs(e); return rgba(c.backgroundColor)[3] > .5 || (c.backgroundImage !== 'none' && c.backgroundImage.indexOf('gradient') >= 0) || /IMG|VIDEO|CANVAS/.test(e.tagName); }
  function fixedOf(e) { for (var n = e; n && n.nodeType === 1; n = n.parentElement) { var c = cs(n); if (c.position === 'fixed' || n.tagName === 'DIALOG') return n; if (c.position === 'sticky' && stuck(n, c)) return n; } return null; }
  function scroller(e) { for (var n = e.parentElement; n; n = n.parentElement) if (/auto|scroll/.test(cs(n).overflowY) && n.scrollHeight > n.clientHeight + 1) return n; return null; }
  function stuck(n, c) { var t = parseFloat(c.top), bo = parseFloat(c.bottom); if (isNaN(t)) return !isNaN(bo) && Math.abs(W.innerHeight - n.getBoundingClientRect().bottom - bo) < 1.5; var s = scroller(n), y = n.getBoundingClientRect().top - (s ? s.getBoundingClientRect().top : 0); return Math.abs(y - t) < 1.5 && (s ? s.scrollTop : W.scrollY) > 2; }
  /* how much of a rect the boxes around it leave visible; scroll boxes cut on purpose along the way they scroll */
  function clip(e, r) {
    var o = { l: r.left, t: r.top, r: r.right, b: r.bottom, by: null, hx: 0, hy: 0, sx: false, sy: false };
    for (var n = e; n && n !== D.documentElement; n = n.parentElement) {
      var c = cs(n), x = c.overflowX, y = c.overflowY, pos = c.position;
      if (x !== 'visible' || y !== 'visible') {
        var b = n.getBoundingClientRect(), roll = /auto|scroll/;
        var bx = { l: b.left + n.clientLeft, t: b.top + n.clientTop, r: b.right - n.clientLeft, b: b.bottom - n.clientTop };
        if (n !== D.body) {
          if (x !== 'visible') { var cx = Math.max(0, bx.l - o.l) + Math.max(0, o.r - bx.r); if (roll.test(x)) { if (cx) o.sx = true; } else if (cx > o.hx + .01) { o.hx = cx; o.by = n; } o.l = Math.max(o.l, bx.l); o.r = Math.min(o.r, bx.r); }
          if (y !== 'visible') { var cy = Math.max(0, bx.t - o.t) + Math.max(0, o.b - bx.b); if (roll.test(y)) { if (cy) o.sy = true; } else if (cy > o.hy + .01) { o.hy = cy; o.by = o.by || n; } o.t = Math.max(o.t, bx.t); o.b = Math.min(o.b, bx.b); }
        }
      }
      if (pos === 'fixed') break;
    }
    o.w = o.r - o.l; o.h = o.b - o.t; return o;
  }
  function lines() {
    var out = [], w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT), n, H = W.innerHeight, V = W.innerWidth;
    while ((n = w.nextNode())) {
      var s = n.nodeValue; if (!/\S/.test(s)) continue; var e = n.parentElement; if (!e || /SCRIPT|STYLE|TITLE|OPTION|SELECT/.test(e.tagName)) continue;
      var rg = D.createRange(); rg.selectNodeContents(n); var rs = rg.getClientRects(), rows = [];
      for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > H) continue; var q = rows[rows.length - 1]; if (q && Math.abs(q.top - r.top) < 3) { q.right = Math.max(q.right, r.right); q.left = Math.min(q.left, r.left); } else rows.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }); }
      if (!rows.length || !shown(e)) continue;
      rows.forEach(function (r) { out.push({ e: e, r: r, s: s.trim().replace(/\s+/g, ' ').slice(0, 60) }); });
    }
    return out;
  }
  // the elements at a point, from the top one down, without invisible ones
  function stack(x, y) { return D.elementsFromPoint(x, y).filter(function (e) { return e !== D.documentElement && shown(e); }); }
  function related(a, b) { return a === b || a.contains(b) || b.contains(a); }
  function audit() {
    var texts = [], out = [], seen = {}, V = W.innerWidth, H = W.innerHeight;
    function add(kind, e, msg) { var k = kind + '|' + name(e) + '|' + msg; if (seen[k]) return; seen[k] = 1; out.push({ kind: kind, el: name(e), at: (e.parentElement ? name(e.parentElement) : ''), msg: msg }); }
    var st = D.createElement('style'); st.textContent = '*{pointer-events:auto!important}'; D.head.appendChild(st);
    try {
      var over = D.querySelectorAll('dialog[open]'), dlg = over.length ? over[over.length - 1] : null, L = lines().filter(function (l) { return !dlg || dlg.contains(l.e); }), top = [], edge = 0;
      if (dlg) { var sb = dlg.querySelector('.sbar'); if (sb) edge = sb.getBoundingClientRect().bottom + 16; } else if (W.scrollY > 2 && D.querySelector('#top')) edge = D.querySelector('#top').getBoundingClientRect().bottom + 4;
      if (D.documentElement.scrollWidth > V + 1 && cs(D.documentElement).overflowX !== 'hidden' && cs(D.body).overflowX !== 'hidden') add('side', D.documentElement, 'the page scrolls sideways: ' + D.documentElement.scrollWidth + ' > ' + V);
      L.forEach(function (l) {
        var e = l.e, r = l.r, c = clip(e, r), h = r.bottom - r.top, w = r.right - r.left; if (c.w < 2 || c.h < 2) { l.gone = true; return; }
        l.c = c; var mx = (c.l + c.r) / 2, my = (c.t + c.b) / 2;
        if (/\b(undefined|NaN|Invalid Date)\b|\[object |\bnull\b/.test(l.s)) add('words', e, l.s);
        if (mx < 0 || mx > V || my < 0 || my > H) return;
        // the middle of the line, and its two ends when they're free
        [c.l + 4, c.r - 4].forEach(function (x) { if (c.w < 30 || x < 0 || x > V || e.closest('svg')) return; var z = stack(x, my); for (var q = 0; q < z.length && !related(z[q], e); q++) if (hasBg(z[q])) { var zf = fixedOf(z[q]); if ((!zf || zf === fixedOf(e)) && !z[q].closest('.gm-style, .maplibregl-map')) add('overlap', e, 'an end of "' + l.s + '" is under ' + name(z[q])); break; } });
        var es = stack(mx, my); l.fix = fixedOf(e);
        // covered by something solid that isn't a bar or a sheet
        for (var i = 0, under = null; i < es.length && !related(es[i], e); i++) if (hasBg(es[i])) { under = es[i]; break; }
        l.top = !under && i < es.length;
        if (under) { var fx = fixedOf(under), fr = fx && fx.getBoundingClientRect(); if (fr && fr.width * fr.height > V * H * .6) return; if (!fx || (l.fix && fx !== l.fix && !related(fx, l.fix) && !/DIALOG/.test(fx.tagName))) add('overlap', e, '"' + l.s + '" is under ' + name(under)); }
        if (!l.top) return;
        top.push(l);
        var ell = null; for (var n = e; n && n !== D.body; n = n.parentElement) { var sc = cs(n); if (sc.textOverflow === 'ellipsis' && sc.overflowX !== 'visible' && n.scrollWidth > n.clientWidth + 1) { ell = n; break; } if (sc.webkitLineClamp && sc.webkitLineClamp !== 'none' && n.scrollHeight > n.clientHeight + 2) { ell = n; break; } if (sc.display !== 'inline' && sc.display !== 'inline-block' && n !== e) break; }
        if (ell) add('short', e, '"' + l.s + '"');
        else { if (c.hx > 2) add('cut', e, '"' + l.s + '" loses ' + Math.round(c.hx) + ' px at the side, box ' + name(c.by)); if (c.hy > Math.max(3, h * .22) && c.h > h * .12) add('cut', e, '"' + l.s + '" loses ' + Math.round(c.hy) + ' px of its height, box ' + name(c.by)); }
        if (!c.sx && (r.right > V + 1 || r.left < -1) && c.hx <= 2) add('side', e, '"' + l.s + '" from ' + Math.round(r.left) + ' to ' + Math.round(r.right) + ' of ' + V);
        if (c.t >= edge && !e.closest('svg')) texts.push({ x: Math.max(0, c.l), y: Math.max(0, c.t), r: Math.min(V, c.r), b: Math.min(H, c.b), s: l.s, el: name(e), at: e.parentElement ? name(e.parentElement) : '' });
      });
      // two texts on top of each other
      for (var i = 0; i < top.length; i++) for (var j = i + 1; j < top.length; j++) { var A = top[i], B = top[j]; if (A.e === B.e || A.fix !== B.fix) continue; var a = A.c, b = B.c, dy = Math.min(a.b, b.b) - Math.max(a.t, b.t), dx = Math.min(a.r, b.r) - Math.max(a.l, b.l); if (dx > 3 && dy > Math.min(a.h, b.h) * .45) add('overlap', A.e, '"' + A.s + '" and "' + B.s + '"'); }
      // buttons, tags, icons and pictures that a box cuts
      var all = D.querySelectorAll('button, a, input, textarea, select, img, svg, [role="button"], [role="tab"], summary');
      Array.prototype.forEach.call(all, function (e) {
        if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return; var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > H || !shown(e)) return;
        if (e.tagName === 'IMG' && e.complete && !e.naturalWidth && (e.currentSrc || e.src)) add('image', e, String(e.currentSrc || e.src).slice(-60));
        if (e.tagName.toLowerCase() === 'svg' && (r.width > 60 || !e.closest('button, a, summary, .tr, .lead'))) return; if (e.closest('.gm-style, .maplibregl-map, .map, .m-wrap')) return;
        var c = clip(e, r); if (c.w < 2 || c.h < 2) return;
        if (e.tagName !== 'IMG') { if (c.hx > 2.5) add('cut', e, 'a control loses ' + Math.round(c.hx) + ' px at the side, box ' + name(c.by)); if (c.hy > 2.5) add('cut', e, 'a control loses ' + Math.round(c.hy) + ' px of its height, box ' + name(c.by)); }
        if (!c.sx && c.hx <= 2.5 && (c.r > V + 1 || c.l < -1)) add('side', e, 'a control from ' + Math.round(r.left) + ' to ' + Math.round(r.right) + ' of ' + V);
      });
      // tags glued to words
      Array.prototype.forEach.call(D.querySelectorAll('em, b, i, small, span'), function (e) {
        if (!e.textContent.trim() || !shown(e)) return; var c = cs(e); if (!/inline/.test(c.display) || (rgba(c.backgroundColor)[3] < .05 && c.borderTopWidth === '0px')) return; var r = e.getBoundingClientRect(); if (r.width < 6 || r.bottom < 0 || r.top > H) return;
        [e.previousSibling, e.nextSibling].forEach(function (s, k) { if (!s) return; var q; if (s.nodeType === 3) { if (!s.nodeValue.trim()) return; var g = D.createRange(); g.selectNodeContents(s); var z = g.getClientRects(); q = z[k ? 0 : z.length - 1]; if (/\s$/.test(s.nodeValue) && !k) return; } else if (s.nodeType === 1 && s.textContent.trim()) q = s.getBoundingClientRect(); if (!q || !q.width) return; if (Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) < 6) return; var gap = k ? q.left - r.right : r.left - q.right; if (gap < 3 && gap > -4) add('tight', e, '"' + e.textContent.trim().slice(0, 24) + '" sits ' + gap.toFixed(0) + ' px from "' + s.textContent.trim().slice(0, 24) + '"'); });
      });
      // fixed parts: solid where text runs under them, and never on top of each other
      var bars = Array.prototype.filter.call(D.querySelectorAll('body *'), function (e) { var c = cs(e); if (c.position !== 'fixed' && !(c.position === 'sticky' && stuck(e, c))) return false; var r = e.getBoundingClientRect(); return r.width > 20 && r.height > 12 && r.bottom > 0 && r.top < H && shown(e) && e.textContent.trim() && !(e.parentElement && e.parentElement.closest('dialog') && !e.closest('dialog[open]')); });
      bars = bars.filter(function (b) { return !bars.some(function (p) { return p !== b && p.contains(b) && cs(p).position === 'fixed' && cs(b).position === 'fixed'; }); });
      var open = D.querySelector('dialog[open]');
      if (!open) for (i = 0; i < bars.length; i++) for (j = i + 1; j < bars.length; j++) { var p = bars[i], q = bars[j]; if (related(p, q)) continue; var P = p.getBoundingClientRect(), Q = q.getBoundingClientRect(), ox = Math.min(P.right, Q.right) - Math.max(P.left, Q.left), oy = Math.min(P.bottom, Q.bottom) - Math.max(P.top, Q.top); if (ox > 8 && oy > 4 && !(P.width >= V && P.height >= H) && !(Q.width >= V && Q.height >= H)) add('bars', p, name(p) + ' and ' + name(q) + ' overlap by ' + Math.round(oy) + ' px'); }
      bars.forEach(function (b) { if (open && !open.contains(b)) return; var r = b.getBoundingClientRect(); if (r.width < V * .5 || r.height > H * .6) return; var c = cs(b), solid = rgba(c.backgroundColor)[3] > .9 || rgba(cs(b, '::before').backgroundColor)[3] > .9 || (c.webkitBackdropFilter && c.webkitBackdropFilter !== 'none') || (c.backdropFilter && c.backdropFilter !== 'none' && rgba(c.backgroundColor)[3] > .6); if (solid || b.querySelector(':scope > .ct-pane-g') || Array.prototype.some.call(b.children, function (k) { var kr = k.getBoundingClientRect(), kc = cs(k); return kr.width > r.width * .8 && kr.height > r.height * .8 && (rgba(kc.backgroundColor)[3] > .6 || kc.backgroundImage !== 'none'); })) return;
        L.some(function (l) { if (l.gone || b.contains(l.e)) return false; if (open && !open.contains(l.e)) return false; var q = l.r, oy = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top), ox = Math.min(q.right, r.right) - Math.max(q.left, r.left); if (oy > 5 && ox > 5 && q.bottom <= r.bottom + 1 && shown(l.e)) { add('bars', b, 'is see-through over "' + l.s + '"'); return true; } return false; }); });
    } finally { st.remove(); }
    (W.__E || []).splice(0).forEach(function (m) { out.push({ kind: 'error', el: 'script', at: '', msg: m }); });
    return { out: out, texts: texts };
  }
  /* everything that opens something: used to walk through the app */
  function layer() { var d = D.querySelectorAll('dialog[open]'); if (d.length) return d[d.length - 1]; var o = D.querySelector('#menu:not([hidden])'); if (o) return o; o = D.querySelector('#guide:not([hidden])'); if (o) return o; return D.querySelector('#view'); }
  function openers(root) {
    root = root || layer(); var out = [], used = {};
    Array.prototype.forEach.call(root.querySelectorAll('button, summary, [role="button"], a[href^="#"], .cell[onclick], .cell.tap'), function (e) {
      if (!shown(e) || e.disabled || e.closest('.gseg')) return; var r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return;
      var t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), c = e.className && e.className.baseVal === undefined ? String(e.className).split(' ').slice(0, 2).join('.') : '';
      var k = e.tagName + '|' + c + '|' + t; if (used[k]) return; used[k] = 1; out.push({ k: k, t: t, c: c, tag: e.tagName, i: out.length });
    }); return out;
  }
  function press(k) { var l = layer(), hit = null; Array.prototype.some.call(l.querySelectorAll('button, summary, [role="button"], a[href^="#"], .cell[onclick], .cell.tap'), function (e) { var t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50), c = e.className && e.className.baseVal === undefined ? String(e.className).split(' ').slice(0, 2).join('.') : ''; if (e.tagName + '|' + c + '|' + t === k && shown(e)) { hit = e; return true; } return false; }); if (!hit) return false; if (hit.click) hit.click(); else hit.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }
  function scroll(y) { var l = layer(); if (l && l.tagName === 'DIALOG') { var s = l; if (s.scrollHeight <= s.clientHeight + 2) { s = Array.prototype.filter.call(l.querySelectorAll('*'), function (e) { return /auto|scroll/.test(cs(e).overflowY) && e.scrollHeight > e.clientHeight + 4; })[0]; } if (!s) return 0; s.scrollTop = y; return s.scrollHeight - s.clientHeight; } W.scrollTo(0, y); return D.documentElement.scrollHeight - W.innerHeight; }
  function where() { var l = layer(), d = l && l.tagName === 'DIALOG', t = l && l.querySelector('h1, h2, .dv-t, b'); return { hash: location.hash, dlg: d ? l.id || l.className : '', title: t ? t.textContent.trim().slice(0, 50) : '', n: D.querySelectorAll('dialog[open]').length }; }
  W.__X = { audit: audit, lines: lines, clip: clip, stack: stack, openers: openers, press: press, scroll: scroll, where: where, name: name };
})();
