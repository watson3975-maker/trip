/* Frame-time check for the test pages: switches tabs, drags the tab bar lens and the Trip switcher thumb,
   and prints how long each frame took. Test only, never loaded by the real app. */
(function () {
  var out = document.createElement("pre"); out.id = "bench";
  out.style.cssText = "position:fixed;z-index:999;left:6px;top:6px;right:6px;max-height:46vh;overflow:auto;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.82);color:#9f9;padding:8px;border-radius:8px;white-space:pre-wrap;pointer-events:none";
  function log(s) { out.textContent += s + "\n"; }
  function frames(n) { return new Promise(function (res) { var t = [], last = performance.now(); (function f(now) { t.push(now - last); last = now; if (t.length < n) requestAnimationFrame(f); else res(t); })(last); requestAnimationFrame(function g(now) {}); }); }
  function stats(t) { t = t.slice(1); var s = t.slice().sort(function (a, b) { return a - b; }), sum = t.reduce(function (a, b) { return a + b; }, 0); return "avg " + (sum / t.length).toFixed(1) + "ms, p95 " + s[Math.floor(s.length * .95)].toFixed(1) + "ms, max " + s[s.length - 1].toFixed(1) + "ms, over 20ms: " + t.filter(function (x) { return x > 20; }).length + "/" + t.length; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pe(el, type, x, y, id) { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id || 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y, button: 0, buttons: type === "pointerup" ? 0 : 1 })); }
  function dragAcross(el, steps) {
    var r = el.getBoundingClientRect(), y = r.top + r.height / 2, x0 = r.left + 20, x1 = r.right - 20, t = [], last = 0, i = 0;
    return new Promise(function (res) {
      pe(el, "pointerdown", x0, y);
      (function f(now) {
        if (last) t.push(now - last); last = now;
        var p = i / steps, x = p < .5 ? x0 + (x1 - x0) * p * 2 : x1 - (x1 - x0) * (p - .5) * 2;
        var t0 = performance.now(); pe(el, "pointermove", x, y); t.push(-(performance.now() - t0));
        if (++i <= steps) requestAnimationFrame(f); else { pe(el, "pointerup", x0, y); res(t); }
      })(0);
    });
  }
  function run() {
    document.body.appendChild(out);
    log("UA " + navigator.userAgent.slice(0, 80) + "\nviewport " + innerWidth + "x" + innerHeight + ", " + (window.BENCH_LABEL || ""));
    var seq = ["trip", "wallet", "money", "tasks", "today", "trip", "money", "wallet", "today", "money"], times = [];
    var p = Promise.resolve();
    seq.forEach(function (v) {
      p = p.then(function () {
        var t0 = performance.now(); location.hash = v;
        return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { times.push(v + " " + (performance.now() - t0).toFixed(0)); r(); }); }); }).then(function () { return wait(450); });
      });
    });
    return p.then(function () {
      log("tab change to first paint (ms): " + times.join(", "));
      location.hash = "today"; return wait(500);
    }).then(function () { return frames(60); }).then(function (t) { log("idle on Today: " + stats(t)); return dragAcross(document.getElementById("tabs"), 90); })
      .then(function (t) { var fr = t.filter(function (x) { return x > 0; }), h = t.filter(function (x) { return x < 0; }).map(function (x) { return -x; }); log("drag tab lens: frames " + stats(fr) + "\n  handler avg " + (h.reduce(function (a, b) { return a + b; }, 0) / h.length).toFixed(2) + "ms max " + Math.max.apply(null, h).toFixed(2) + "ms"); location.hash = "trip"; return wait(700); })
      .then(function () { var g = document.querySelector(".gseg"); return g ? dragAcross(g, 90) : []; })
      .then(function (t) { var fr = t.filter(function (x) { return x > 0; }), h = t.filter(function (x) { return x < 0; }).map(function (x) { return -x; }); if (fr.length) log("drag Trip switcher: frames " + stats(fr) + "\n  handler avg " + (h.reduce(function (a, b) { return a + b; }, 0) / h.length).toFixed(2) + "ms max " + Math.max.apply(null, h).toFixed(2) + "ms"); return wait(800); })
      .then(function () { var t0 = performance.now(), n = 0; return new Promise(function (res) { var tt = [], last = performance.now(); (function f(now) { tt.push(now - last); last = now; window.scrollBy(0, 14); if (++n < 90) requestAnimationFrame(f); else res(tt); })(last); }); })
      .then(function (t) { log("scroll Trip: " + stats(t)); window.scrollTo(0, 0); log("DONE"); document.title = "BENCH DONE"; });
  }
  window.addEventListener("load", function () { setTimeout(run, 1500); });
})();
