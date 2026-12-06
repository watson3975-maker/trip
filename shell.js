/* Home screen app shell for EOY Trip 2.0. Unlocks the encrypted trip bundle (vault.bin),
   then runs the trip app with a small stand-in for the Claude artifact runtime:
   window.claude.use("db") and use("assets") are backed by storage on this phone.
   Nothing personal lives in this file. */
(function () {
  "use strict";
  var DBNAME = "eoytrip", FILES = "eoytrip-files";
  var bootEl = document.getElementById("boot");

  /* ---------- IndexedDB: keys (non-extractable CryptoKey) and docs (changes made on this phone) ---------- */
  var dbp = null;
  function idb() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DBNAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("keys"); r.result.createObjectStore("docs"); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode), st = t.objectStore(store), out = fn(st);
        t.oncomplete = function () { res(out && "result" in out ? out.result : undefined); };
        t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error("aborted")); };
      });
    });
  }
  function allDocs() {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var o = {}, q = db.transaction("docs").objectStore("docs").openCursor();
        q.onsuccess = function () { var c = q.result; if (c) { o[c.key] = c.value; c.continue(); } else res(o); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  function keyGet() { return tx("keys", "readonly", function (s) { return s.get("k"); }).catch(function () { return null; }); }
  function keyPut(k) { return tx("keys", "readwrite", function (s) { s.put(k, "k"); }).catch(function () {}); }
  function keyDel() { return tx("keys", "readwrite", function (s) { s.delete("k"); }).catch(function () {}); }

  /* ---------- crypto ---------- */
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function derive(pass, cfg) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(cfg.salt), iterations: cfg.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    });
  }
  function openVault(key, buf) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12)).then(function (plain) {
      var ds = new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip")));
      return ds.text();
    }).then(JSON.parse);
  }
  function fetchBoth() {
    return Promise.all([fetch("config.json", { cache: "no-cache" }), fetch("vault.bin", { cache: "no-cache" })]).then(function (r) {
      if (!r[0].ok || !r[1].ok) throw new Error("load");
      return Promise.all([r[0].json(), r[1].arrayBuffer()]);
    }).then(function (x) { return { cfg: x[0], buf: new Uint8Array(x[1]) }; });
  }

  /* ---------- unlock screen ---------- */
  function lockScreen(files, msg) {
    bootEl.hidden = true;
    var wrap = document.createElement("div"); wrap.className = "lock";
    wrap.innerHTML = '<div class="lock-card"><img src="icon-180.png" alt=""><h1>EOY Trip 2.0</h1><p>Type your passphrase to open it.</p>' +
      '<form autocomplete="on"><input type="text" name="username" value="trip" autocomplete="username" hidden>' +
      '<input type="password" name="password" autocomplete="current-password" placeholder="Passphrase" aria-label="Passphrase" required>' +
      '<label><input type="checkbox" checked> Remember on this phone</label><button type="submit">Open</button></form><p class="lock-err" hidden></p></div>';
    document.body.appendChild(wrap);
    var form = wrap.querySelector("form"), input = form.querySelector("input[type=password]"), btn = form.querySelector("button"),
        err = wrap.querySelector(".lock-err"), remember = form.querySelector("input[type=checkbox]");
    if (msg) { err.textContent = msg; err.hidden = false; }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault(); btn.disabled = true; btn.textContent = "Opening…"; err.hidden = true;
      var key;
      derive(input.value, files.cfg).then(function (k) { key = k; return openVault(k, files.buf); }).then(function (bundle) {
        return (remember.checked ? keyPut(key) : Promise.resolve()).then(function () { wrap.remove(); start(bundle, files.cfg); });
      }).catch(function () {
        btn.disabled = false; btn.textContent = "Open";
        err.textContent = "That passphrase did not work. Please try again."; err.hidden = false; input.select();
      });
    });
    setTimeout(function () { input.focus(); }, 50);
  }

  function boot() {
    fetchBoth().then(function (files) {
      return keyGet().then(function (key) {
        if (!key) return lockScreen(files);
        return openVault(key, files.buf).then(function (b) { start(b, files.cfg); }, function () {
          return keyDel().then(function () { lockScreen(files, "The passphrase changed. Please type the new one."); });
        });
      });
    }).catch(function () { bootEl.textContent = "Could not load. Check your internet and open the app again."; });
  }

  /* ---------- local stand-in for the artifact database ---------- */
  var listeners = { edits: [], added: [] }, docs = {}; // path -> { data, at, deleted }
  function now() { return new Date().toISOString(); }
  function snapshot(name) {
    var out = [];
    Object.keys(docs).forEach(function (p) {
      var i = p.indexOf("/"); if (p.slice(0, i) !== name || docs[p].deleted) return;
      var d = docs[p].data; out.push({ id: p.slice(i + 1), data: function () { return JSON.parse(JSON.stringify(d)); } });
    });
    return { docs: out, metadata: { fromCache: false } };
  }
  function emit(name) { var s = snapshot(name); listeners[name].forEach(function (cb) { try { cb(s); } catch (e) { console.error(e); } }); }
  function write(path, rec) {
    docs[path] = rec;
    return tx("docs", "readwrite", function (s) { s.put(rec, path); }).then(function () { emit(path.split("/")[0]); });
  }
  function rid() { var a = new Uint8Array(10); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  var localDb = {
    collection: function (name) {
      return {
        onSnapshot: function (cb) { listeners[name] = listeners[name] || []; listeners[name].push(cb); setTimeout(function () { cb(snapshot(name)); }, 0); return function () {}; },
        add: function (data) { var id = rid(); return write(name + "/" + id, { data: data, at: now() }).then(function () { return { id: id }; }); }
      };
    },
    doc: function (path) {
      return {
        set: function (data) { return write(path, { data: data, at: now() }); },
        update: function (patch) {
          var cur = docs[path] && !docs[path].deleted ? docs[path].data : {}, next = {}, k;
          for (k in cur) next[k] = cur[k]; for (k in patch) next[k] = patch[k];
          return write(path, { data: next, at: now() });
        },
        delete: function () { return write(path, { data: null, at: now(), deleted: true }); }
      };
    }
  };

  /* ---------- files: kept in Cache Storage, served by sw.js at _blob/<id> ---------- */
  function blobUrl(id) { return new URL("_blob/" + id, location.href).href; }
  var localAssets = {
    upload: function (file, opt) {
      var id = rid(), type = (opt && opt.type) || file.type || "application/octet-stream";
      return caches.open(FILES).then(function (c) {
        return c.put(blobUrl(id), new Response(file, { headers: { "Content-Type": type, "Content-Length": String(file.size) } }));
      }).then(function () { return { id: id, contentType: type, sizeBytes: file.size }; }, function (e) { var err = new Error("quota"); err.code = "quota_or_state"; throw err; });
    },
    delete: function (id) { return caches.open(FILES).then(function (c) { return c.delete(blobUrl(id)); }); }
  };

  /* ---------- merge what Claude baked into the bundle with changes made on this phone ---------- */
  function seed(bundle) {
    var baked = bundle.docs || {};
    return allDocs().then(function (local) {
      docs = local; var w = [];
      Object.keys(baked).forEach(function (p) {
        var b = baked[p], l = local[p];
        if (!l || (b.at || "") > (l.at || "")) { docs[p] = b; w.push(p); }
      });
      if (!w.length) return;
      return tx("docs", "readwrite", function (s) { w.forEach(function (p) { s.put(docs[p], p); }); });
    }).then(function () {
      var files = bundle.files || {}, ids = Object.keys(files);
      if (!ids.length || !window.caches) return;
      return caches.open(FILES).then(function (c) {
        return Promise.all(ids.map(function (id) {
          return c.match(blobUrl(id)).then(function (m) {
            if (m) return;
            var f = files[id];
            return c.put(blobUrl(id), new Response(new Blob([b64(f.b64)], { type: f.type }), { headers: { "Content-Type": f.type } }));
          });
        }));
      });
    });
  }

  /* ---------- "Send to Claude", update and lock buttons (shown in Info, About this app) ---------- */
  var BUILD = "", BAKED = {};
  function changes() {
    var out = { app: "EOY Trip 2.0", build: BUILD, sent: now(), changes: {} };
    Object.keys(docs).forEach(function (p) {
      var d = docs[p], b = BAKED[p];
      if (b && b.at === d.at) return; // unchanged since Claude's last update
      out.changes[p] = d.deleted ? { deleted: true, at: d.at } : { data: d.data, at: d.at };
    });
    return out;
  }
  function sendToClaude(btn) {
    var c = changes(), n = Object.keys(c.changes).length;
    var text = "Changes from my trip app (" + n + "):\n" + JSON.stringify(c);
    var done = function (msg) { var t = btn.textContent; btn.textContent = msg; setTimeout(function () { btn.textContent = t; }, 2500); };
    if (navigator.share) {
      navigator.share({ title: "Trip app changes", text: text }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () { done("Copied. Paste it to Claude"); }, function () { done("Could not copy"); });
    }
  }
  function checkUpdate(btn) {
    btn.textContent = "Checking…";
    var reg = navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve(null);
    reg.then(function (r) { return r && r.update(); }).then(function () { return fetch("config.json", { cache: "no-store" }); })
      .then(function (r) { return r.json(); }).then(function (c) {
        if (c.build !== BUILD) location.reload();
        else { btn.textContent = "You have the latest"; setTimeout(function () { btn.textContent = "Check for update"; }, 2500); }
      }).catch(function () { btn.textContent = "No internet right now"; setTimeout(function () { btn.textContent = "Check for update"; }, 2500); });
  }
  window.TRIPAPP = {
    aboutButtons: function (h) {
      var b1 = h("button", { type: "button", class: "pri", onclick: function (e) { sendToClaude(e.currentTarget); } }, "Send my changes to Claude");
      var b2 = h("button", { type: "button", onclick: function (e) { checkUpdate(e.currentTarget); } }, "Check for update");
      var b3 = h("button", { type: "button", onclick: function () { keyDel().then(function () { location.reload(); }); } }, "Lock");
      return h("div", null, h("p", { class: "sec-t" }, "Trip data from " + (BUILD ? BUILD.slice(0, 10) : "?") + ". Changes you make are kept on this phone."), h("div", { class: "app-btns" }, b1, b2, b3));
    },
    changes: changes
  };

  /* ---------- start the trip app ---------- */
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s); }); }
  function start(bundle, cfg) {
    BUILD = bundle.built || cfg.build || ""; BAKED = bundle.docs || {};
    (new Function(bundle.dataJs))(); // defines window.TRIP
    seed(bundle).catch(function (e) { console.error(e); }).then(function () {
      window.claude = { use: function (what) {
        if (what === "db") return Promise.resolve(localDb);
        if (what === "assets") return Promise.resolve(window.caches ? localAssets : null);
        return Promise.resolve(null);
      } };
      bootEl.hidden = true; document.getElementById("shell").hidden = false;
      return loadScript("app.js?v=" + (cfg.v || ""));
    }).catch(function () { bootEl.hidden = false; bootEl.textContent = "Something went wrong. Close the app and open it again."; });
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  boot();
})();
