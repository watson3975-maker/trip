/* Home screen app shell for World Tour (the EOY trip app). Unlocks the encrypted trip bundle (vault.bin),
   then runs the trip app with a small stand-in for the Claude artifact runtime:
   window.claude.use("db") and use("assets") are backed by storage on this phone.
   Nothing personal lives in this file. */
(function () {
  "use strict";
  var DBNAME = "eoytrip", FILES = "eoytrip-files";
  var bootEl = document.getElementById("boot"), bootIc = bootEl.querySelector(".boot-ic"), bootBg = bootEl.querySelector(".boot-bg");
  /* The page's first frame is a copy of the iPhone launch screen. Once that copy is on screen, the iPhone app takes
     its own launch picture away (TripBridgeViewController), so the logo never blinks out between the two. */
  (function painted() {
    var told = false;
    function dec(img) { return img && img.decode ? img.decode().catch(function () {}) : Promise.resolve(); }
    function tell() {
      if (told) return; told = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        try { window.webkit.messageHandlers.launch.postMessage(1); } catch (e) { /* not in the iPhone app, or an older build */ }
      }); });
    }
    Promise.all([dec(bootBg), dec(bootIc)]).then(tell); setTimeout(tell, 1500);
  })();
  function bootMsg(text) { bootEl.hidden = false; bootEl.className = "boot boot-msg"; bootEl.textContent = text; }
  /* the splash fades into whatever comes next instead of vanishing */
  function bootOut() {
    if (bootEl.hidden || bootEl.classList.contains("boot-out")) return;
    bootEl.classList.add("boot-out"); setTimeout(function () { bootEl.hidden = true; bootEl.classList.remove("boot-out"); }, 480);
  }

  /* ---------- IndexedDB: keys (non-extractable CryptoKey) and docs (changes made on this phone) ---------- */
  /* Two profiles: Philipp's ("main") and Sam's ("sam"). Each has its own vault and passphrase.
     The saved key and profile live in the "eoytrip" database; each profile keeps its changes in its own database. */
  var dbs = {}, PROFILE = "main";
  function idb(name) {
    name = name || DBNAME;
    if (!dbs[name]) dbs[name] = new Promise(function (res, rej) {
      var r = indexedDB.open(name, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("keys"); r.result.createObjectStore("docs"); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return dbs[name];
  }
  function docDb() { return PROFILE === "main" ? DBNAME : DBNAME + "-" + PROFILE; }
  function tx(store, mode, fn) {
    return idb(store === "docs" ? docDb() : DBNAME).then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode), st = t.objectStore(store), out = fn(st);
        t.oncomplete = function () { res(out && "result" in out ? out.result : undefined); };
        t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error("aborted")); };
      });
    });
  }
  function allDocs() {
    return idb(docDb()).then(function (db) {
      return new Promise(function (res, rej) {
        var o = {}, q = db.transaction("docs").objectStore("docs").openCursor();
        q.onsuccess = function () { var c = q.result; if (c) { o[c.key] = c.value; c.continue(); } else res(o); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  /* Each profile can be remembered on this phone separately ("k:<profile>"); Log out forgets only that one. */
  function kget(name) { return tx("keys", "readonly", function (s) { return s.get(name); }); }
  function keyGet() {
    // an earlier version kept one key as "k" + "p": move it to "k:<profile>"
    return Promise.all([kget("k"), kget("p")]).then(function (old) {
      if (!old[0]) return;
      return tx("keys", "readwrite", function (s) { s.put(old[0], "k:" + (old[1] || "main")); s.delete("k"); s.delete("p"); });
    }).then(function () { return Promise.all([kget("k:main"), kget("k:sam")]); }).then(function (ks) {
      var out = {}; if (ks[0]) out.main = ks[0]; if (ks[1]) out.sam = ks[1]; return out;
    }).catch(function () { return {}; });
  }
  function keyPut(k, p) { return tx("keys", "readwrite", function (s) { s.put(k, "k:" + p); }).catch(function () {}); }
  function keyDel(p) { return tx("keys", "readwrite", function (s) { s.delete("k:" + p); }).catch(function () {}); }

  /* ---------- crypto ---------- */
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  /* derive() returns the vault key plus its raw bytes (kept only in memory, to set up Face ID right after unlocking) */
  function derive(pass, cfg) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64(cfg.salt), iterations: cfg.iter, hash: "SHA-256" }, base, 256);
    }).then(function (raw) {
      return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]).then(function (k) { k.raw = new Uint8Array(raw); return k; });
    });
  }

  /* Extra passcodes. A wrap { salt, iv, ct } holds the vault key's raw bytes, AES-GCM encrypted under a key
     derived from another passcode: cfg.alt in config.json (a universal code), or "o:<profile>" on this phone
     (the passcode Sam chose himself). */
  function codeUnwrap(code, w, iter) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(code.normalize("NFC")), "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64(w.salt), iterations: iter, hash: "SHA-256" }, base, 256);
    }).then(function (bits) {
      return crypto.subtle.importKey("raw", bits, { name: "AES-GCM" }, false, ["decrypt"]);
    }).then(function (wk) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(w.iv) }, wk, b64(w.ct));
    }).then(function (raw) {
      return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]).then(function (k) { k.raw = new Uint8Array(raw); return k; });
    });
  }
  function codeWrap(code, raw, iter) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    function enc(u) { return btoa(String.fromCharCode.apply(null, new Uint8Array(u))); }
    return crypto.subtle.importKey("raw", new TextEncoder().encode(code.normalize("NFC")), "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base, 256);
    }).then(function (bits) {
      return crypto.subtle.importKey("raw", bits, { name: "AES-GCM" }, false, ["encrypt"]);
    }).then(function (wk) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, wk, raw);
    }).then(function (ct) { return { salt: enc(salt), iv: enc(iv), ct: enc(ct) }; });
  }
  function ownGet(p) { return kget("o:" + p).catch(function () { return null; }); }
  function ownPut(p, w) { return tx("keys", "readwrite", function (s) { s.put(w, "o:" + p); }); }
  /* Try every way this code could open the profile, all at once. Once Sam has chosen his own passcode on this
     phone, the starter code no longer opens it here. Resolves { key, bundle, kind: "own" | "alt" | "main" }. */
  function unlockAny(code, p) {
    return ownGet(p.id).then(function (own) {
      var tries = [];
      function add(kp, kind) { tries.push(kp.then(function (k) { return openVault(k, p.buf).then(function (b) { return { key: k, bundle: b, kind: kind }; }); })); }
      if (own) add(codeUnwrap(code, own, p.cfg.iter), "own");
      (p.cfg.alt || []).forEach(function (w) { add(codeUnwrap(code, w, p.cfg.iter), "alt"); });
      if (!own) add(derive(code, p.cfg), "main");
      return new Promise(function (res, rej) {
        var left = tries.length;
        tries.forEach(function (t) { t.then(res, function () { if (--left === 0) rej(new Error("wrong")); }); });
      });
    });
  }

  /* ---------- Face ID: a passkey on this phone with the PRF extension gives a secret only Face ID releases.
     That secret encrypts the vault key, stored as "f:<profile>" = { id, iv, ct }. The password always still works. ---------- */
  /* The same feature is called Touch ID on a Mac and Face ID on an iPhone (an iPad reports itself as a Mac but has touch points) */
  var IS_MAC = /Macintosh|Mac OS X/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1) && !/iPhone|iPad|iPod/.test(navigator.userAgent);
  var BIO = IS_MAC ? "Touch ID" : "Face ID", DEVICE = IS_MAC ? "this Mac" : "this phone";
  var FID_SALT = new TextEncoder().encode("eoytrip-faceid-v1");
  function u8(b) { return b instanceof Uint8Array ? b : new Uint8Array(b); }
  /* In the iPhone app (the TestFlight build) passkeys don't work inside the app, so Face ID uses the iPhone's keychain:
     the vault key is saved there behind Face ID, and "f:<profile>" only records { native: true }. */
  var NAT = (function () {
    var C = window.Capacitor;
    if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null;
    return function (method, opts) {
      var P = C.Plugins && C.Plugins.NativeBiometric;
      return P && P[method] ? P[method](opts || {}) : C.nativePromise("NativeBiometric", method, opts || {});
    };
  })();
  function natServer(p) { return "eoytrip.vault." + p; }
  function natCancelled(e) { return !!e && (e.code === "16" || /cancel/i.test(e.message || "")); }
  function fidAvailable() {
    if (NAT) return NAT("isAvailable").then(function (r) { return !!(r && r.isAvailable); }, function () { return false; });
    if (!window.PublicKeyCredential || !PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return Promise.resolve(false);
    return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(function () { return false; });
  }
  function fidGet(p) { return tx("keys", "readonly", function (s) { return s.get("f:" + p); }).catch(function () { return null; }); }
  function fidDel(p) {
    var nat = NAT ? NAT("deleteCredentials", { server: natServer(p) }).catch(function () {}) : null;
    return Promise.all([nat, tx("keys", "readwrite", function (s) { s.delete("f:" + p); }).catch(function () {})]);
  }
  function toast(msg) {
    setTimeout(function () {
      var t = document.getElementById("toast"); if (!t) return;
      t.textContent = msg; setTimeout(function () { if (t.textContent === msg) t.textContent = ""; }, 4500);
    }, 600);
  }
  function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function wrapKey(prf) {
    return crypto.subtle.importKey("raw", prf, "HKDF", false, ["deriveKey"]).then(function (b) {
      return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: FID_SALT, info: new TextEncoder().encode("vault-key") }, b, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function prfOf(cred) {
    var r = cred && cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
    return r.prf && r.prf.results && r.prf.results.first ? u8(r.prf.results.first) : null;
  }
  function fidAssert(id) {
    return navigator.credentials.get({ publicKey: {
      challenge: rnd(32), allowCredentials: [{ type: "public-key", id: id }], userVerification: "required", timeout: 60000,
      extensions: { prf: { eval: { first: FID_SALT } } }
    } }).then(function (c) { var s = prfOf(c); if (!s) throw new Error("noprf"); return s; });
  }
  /* Step 1 (needs a tap): make the passkey. Returns { id, prf } where prf may be null; then step 2 is fidAssert(id). */
  function fidCreate(p) {
    var name = NAMES[p] || p;
    return navigator.credentials.create({ publicKey: {
      rp: { name: "World Tour" }, user: { id: rnd(16), name: name + " (EOY Trip)", displayName: name },
      challenge: rnd(32), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
      timeout: 60000, extensions: { prf: { eval: { first: FID_SALT } } }
    } }).then(function (c) {
      var r = c.getClientExtensionResults ? c.getClientExtensionResults() : {};
      if (r.prf && r.prf.enabled === false) throw new Error("noprf");
      return { id: u8(c.rawId), prf: prfOf(c) };
    });
  }
  function fidSave(p, id, prf, raw) {
    var iv = rnd(12);
    return wrapKey(prf).then(function (w) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, w, raw); }).then(function (ct) {
      return tx("keys", "readwrite", function (s) { s.put({ id: id, iv: iv, ct: new Uint8Array(ct) }, "f:" + p); s.delete("k:" + p); });
    });
  }
  function fidUnlock(rec, p) {
    if (rec && rec.native) {
      if (!NAT) return Promise.reject(new Error("nonative"));
      return NAT("getSecureCredentials", { server: natServer(p), reason: "Open the trip app" }).then(function (c) {
        return crypto.subtle.importKey("raw", b64(c.password), { name: "AES-GCM" }, false, ["decrypt"]);
      });
    }
    return fidAssert(rec.id).then(wrapKey).then(function (w) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: rec.iv }, w, rec.ct); })
      .then(function (raw) { return crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]); });
  }
  function openVault(key, buf) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12)).then(function (plain) {
      var ds = new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip")));
      return ds.text();
    }).then(JSON.parse);
  }
  /* files.profiles: [{ id, cfg: { salt, iter, build, v }, buf }] — Philipp's first, then Sam's */
  function fetchBoth() {
    return fetch("config.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("load"); return r.json(); }).then(function (cfg) {
      var list = [{ id: "main", cfg: cfg, file: "vault.bin" }];
      Object.keys(cfg.profiles || {}).forEach(function (id) {
        var pc = cfg.profiles[id], c = {}, k;
        for (k in cfg) if (k !== "profiles") c[k] = cfg[k];
        for (k in pc) c[k] = pc[k];
        list.push({ id: id, cfg: c, file: pc.vault });
      });
      return Promise.all(list.map(function (p) {
        return fetch(p.file, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("load"); return r.arrayBuffer(); })
          .then(function (ab) { p.buf = new Uint8Array(ab); return p; });
      }));
    }).then(function (list) { return { profiles: list }; });
  }
  function profileOf(files, id) { return files.profiles.filter(function (p) { return p.id === id; })[0] || null; }

  /* Opening the app: the profile screen stays until the first page is fully drawn underneath (the app sets
     data-ready on <html>), then only the profile screen fades and grows slightly. The page under it does not move,
     so the phone animates one flat layer instead of redrawing the glass on every frame. */
  function leave(wrap) {
    var t0 = Date.now(), root = document.documentElement;
    wrap.classList.add("lock-hold");
    (function wait() {
      var v = document.getElementById("view"), ready = root.hasAttribute("data-ready");
      var drawn = v && v.children.length, t = Date.now() - t0;
      if (!ready && !(drawn && t > 900) && t < 3000) { requestAnimationFrame(wait); return; }
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        wrap.classList.add("lock-out");
        setTimeout(function () { wrap.remove(); root.classList.remove("booting"); }, 560);
      }); });
    })();
  }
  /* ---------- unlock screen: pick a profile, then type its password ---------- */
  var NAMES = { main: "Phil", sam: "Sam" };
  /* how many digits each profile's passcode has; a profile not listed types a word passcode */
  var PIN = { main: 4, sam: 4 };
  function lockScreen(files, msg, pick, saved, fids) {
    saved = saved || {}; fids = fids || {};
    var old = document.querySelector(".lock"); if (old) old.remove();
    var wrap = document.createElement("div"); wrap.className = "lock";
    document.body.appendChild(wrap);
    var card = document.createElement("div"); card.className = "lock-card"; wrap.appendChild(card);
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
    function head(sub) {
      card.replaceChildren(); card.classList.remove("pin", "busy", "shake", "choose");
      var img = el("img"); img.src = "icon-180.png"; img.alt = "";
      card.append(img, el("h1", null, "World Tour"), el("p", null, sub));
    }
    function chooser() {
      head("Who's travelling?"); card.classList.add("choose");
      card.insertBefore(el("span", "lock-eyebrow", "EOY 2026"), card.children[1]);
      var row = el("div", "lock-profs");
      files.profiles.forEach(function (p) {
        var name = NAMES[p.id] || p.id, b = el("button", "lock-prof"); b.type = "button";
        b.append(el("span", "av av-" + p.id, name.charAt(0)), el("span", "nm", name));
        if (fids[p.id]) b.appendChild(el("span", "rm", BIO));
        else if (saved[p.id]) b.appendChild(el("span", "rm", "Remembered"));
        b.addEventListener("click", function () {
          if (fids[p.id]) {
            var rec = fids[p.id], fk;
            return fidUnlock(rec, p.id).then(function (k) { fk = k; return openVault(k, p.buf); }).then(function (bundle) {
              PROFILE = p.id; leave(wrap); start(bundle, p.cfg, fk);
            }, function (e) {
              if (fk) { delete fids[p.id]; fidDel(p.id); msg = "Your password changed. Please type the new one, then turn " + BIO + " on again."; }
              else if (rec.native && e && e.code === "21") { delete fids[p.id]; fidDel(p.id); msg = BIO + " needs setting up again. Type your password first."; }
              else msg = BIO + " didn't open it. Type your password instead.";
              ask(p);
            });
          }
          if (!saved[p.id]) return ask(p);
          b.disabled = true;
          var sk = saved[p.id];
          openVault(sk, p.buf).then(function (bundle) { PROFILE = p.id; leave(wrap); start(bundle, p.cfg, sk); }, function () {
            delete saved[p.id]; keyDel(p.id); msg = "Your password changed. Please type the new one."; ask(p);
          });
        });
        row.appendChild(b);
      });
      card.appendChild(row);
      if (msg) { var e = el("p", "lock-err", msg); card.appendChild(e); msg = null; }
    }
    /* iPhone style passcode: a number pad for numeric codes, a passcode field for word codes */
    function ask(p) {
      var name = NAMES[p.id] || p.id, n = PIN[p.id], busy = false, code = "", rm, dots, mode = "enter", onFull;
      card.replaceChildren(); card.classList.add("pin");
      var av = el("span", "av av-" + p.id, name.charAt(0));
      var title = el("h1", "pin-t", "Enter Passcode");
      var sub = el("p", "pin-s", name + "'s profile");
      var err = el("p", "lock-err pin-err"); err.hidden = true;
      if (msg) { err.textContent = msg; err.hidden = false; msg = null; }
      function opened(key, bundle) {
        PROFILE = p.id;
        return fidAvailable().then(function (ok) {
          if (ok && !fids[p.id]) return offerFaceId(p, bundle, key);
          return keyPut(key, p.id).then(function () { leave(wrap); start(bundle, p.cfg, key); });
        });
      }
      function check(value, fail) {
        busy = true; err.hidden = true; card.classList.add("busy");
        // let the last dot paint before the key derivation takes over the phone for a moment
        setTimeout(function () {
          unlockAny(value, p).then(function (r) {
            busy = false; card.classList.remove("busy");
            if (r.kind === "main" && p.cfg.choose && n) return choose(r, value);
            card.classList.remove("pin"); document.removeEventListener("keydown", onKey); return opened(r.key, r.bundle);
          }).catch(function () { busy = false; card.classList.remove("busy"); fail(); });
        }, 60);
      }
      /* opened with the starter code: choose your own passcode (twice), kept on this phone */
      function choose(r, starter) {
        var first = null;
        mode = "new"; back.hidden = true; err.hidden = true;
        title.textContent = "Create a Passcode"; sub.textContent = "Choose your own " + n + "-digit passcode for " + name + "'s profile";
        code = ""; paint();
        onFull = function (c) {
          if (first === null) {
            if (c === starter) { bad("Choose a different passcode from the one you were given."); return; }
            first = c; title.textContent = "Verify Passcode"; sub.textContent = "Type the same passcode again"; err.hidden = true;
            setTimeout(function () { code = ""; paint(); }, 150); return;
          }
          if (c !== first) { first = null; title.textContent = "Create a Passcode"; sub.textContent = "Choose your own " + n + "-digit passcode for " + name + "'s profile"; bad("Passcodes didn't match. Try again."); return; }
          busy = true; card.classList.add("busy");
          setTimeout(function () {
            codeWrap(c, r.key.raw, p.cfg.iter).then(function (w) { return ownPut(p.id, w); }).then(function () {
              busy = false; card.classList.remove("busy", "pin"); document.removeEventListener("keydown", onKey);
              toast("Your passcode is set. Use it to open " + name + "'s profile.");
              return opened(r.key, r.bundle);
            }).catch(function (e) { console.error("passcode save", e); busy = false; card.classList.remove("busy"); first = null; title.textContent = "Create a Passcode"; sub.textContent = "Choose your own " + n + "-digit passcode for " + name + "'s profile"; bad("That didn't save. Try again."); });
          }, 60);
        };
      }
      function bad(text) {
        dots.classList.remove("shake"); void dots.offsetWidth; dots.classList.add("shake");
        if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
        err.textContent = text; err.hidden = false;
        setTimeout(function () { code = ""; paint(); }, 380);
      }
      var back = el("button", "lock-back pin-back", "Choose another profile"); back.type = "button";
      back.hidden = files.profiles.length < 2;
      back.addEventListener("click", function () { document.removeEventListener("keydown", onKey); card.classList.remove("pin"); chooser(); });
      function onKey(e) {
        if (!n || !document.body.contains(wrap) || e.metaKey || e.ctrlKey) return;
        if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
        else if (e.key === "Backspace") { e.preventDefault(); del(); }
      }
      if (!n) {
        // word passcode (like iOS "Custom Alphanumeric Code")
        var form = el("form", "pin-word"); form.setAttribute("autocomplete", "on");
        var user = el("input"); user.type = "text"; user.name = "username"; user.value = name; user.autocomplete = "username"; user.hidden = true;
        var input = el("input"); input.type = "password"; input.name = "password"; input.autocomplete = "current-password"; input.placeholder = "Passcode"; input.setAttribute("aria-label", "Passcode"); input.required = true;
        input.autocapitalize = "off"; input.setAttribute("autocorrect", "off"); input.spellcheck = false; input.enterKeyHint = "go";
        var go = el("button", "pin-go"); go.type = "submit"; go.setAttribute("aria-label", "Open");
        go.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
        form.append(user, input, go);
        form.addEventListener("submit", function (ev) {
          ev.preventDefault(); if (busy || !input.value) return;
          check(input.value, function () {
            card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
            err.textContent = "Wrong passcode. Try again."; err.hidden = false; input.select();
          });
        });
        card.append(av, title, sub, form, err, back);
        setTimeout(function () { input.focus(); }, 50);
        return;
      }
      dots = el("div", "pin-dots"); dots.setAttribute("aria-hidden", "true");
      for (var i = 0; i < n; i++) dots.appendChild(el("i"));
      var live = el("span", "pin-live"); live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite");
      function paint() {
        Array.prototype.forEach.call(dots.children, function (d, j) { d.classList.toggle("on", j < code.length); });
        rm.textContent = code.length ? "Delete" : "Cancel";
        rm.style.visibility = code.length || (mode === "enter" && files.profiles.length > 1) ? "visible" : "hidden";
        live.textContent = code.length + " of " + n + " digits";
      }
      function press(d) {
        if (busy || code.length >= n) return;
        code += d; paint();
        if (code.length === n) onFull(code);
      }
      onFull = function (c) { check(c, function () { bad("Wrong passcode. Try again."); }); };
      function del() { if (busy) return; if (!code) { if (mode === "enter" && files.profiles.length > 1) back.click(); return; } code = code.slice(0, -1); paint(); }
      var pad = el("div", "pin-pad"), LET = ["", "", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];
      [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, "rm"].forEach(function (k) {
        if (k === null) { pad.appendChild(el("span")); return; }
        if (k === "rm") { rm = el("button", "pin-rm", "Cancel"); rm.type = "button"; rm.addEventListener("click", del); pad.appendChild(rm); return; }
        var b = el("button", "pin-key"); b.type = "button"; b.dataset.k = String(k); b.setAttribute("aria-label", String(k));
        b.append(el("b", null, String(k)), el("small", null, LET[k]));
        b.addEventListener("click", function () { press(String(k)); });
        pad.appendChild(b);
      });
      card.append(av, title, sub, dots, live, err, pad);
      paint();
      document.addEventListener("keydown", onKey);
    }
    /* After a password unlock: offer Face ID for next time. Each Face ID prompt needs its own tap on iPhone. */
    function offerFaceId(p, bundle, key) {
      var name = NAMES[p.id] || p.id, raw = key.raw;
      function go() { leave(wrap); start(bundle, p.cfg, key); }
      function plain(note) { return keyPut(key, p.id).then(function () { if (note) toast(note); go(); }); }
      head("Open " + name + "'s profile with " + BIO + " next time?");
      var on = el("button", null, "Use " + BIO); on.type = "button";
      var no = el("button", "lock-back", "Not now (just remember me)"); no.type = "button";
      var err = el("p", "lock-err"); err.hidden = true;
      card.append(el("p", null, "Your password still works too."), on, no, err);
      no.addEventListener("click", function () { plain(); });
      on.addEventListener("click", function () {
        on.disabled = true; no.disabled = true;
        if (NAT) {
          var server = natServer(p.id), sraw = btoa(String.fromCharCode.apply(null, raw));
          // save the key behind Face ID, then read it back once so Face ID is set up and known to work
          NAT("setCredentials", { server: server, username: p.id, password: sraw, accessControl: 2 })
            .then(function () { return NAT("getSecureCredentials", { server: server, reason: "Turn on Face ID for the trip app" }); })
            .then(function (c) {
              if (!c || c.password !== sraw) throw new Error("mismatch");
              return tx("keys", "readwrite", function (s) { s.put({ native: true }, "f:" + p.id); s.delete("k:" + p.id); });
            })
            .then(function () { toast(BIO + " is on for " + name + "."); go(); }, function (e) {
              NAT("deleteCredentials", { server: server }).catch(function () {});
              if (natCancelled(e)) { on.disabled = false; no.disabled = false; err.textContent = BIO + " was cancelled. Try again, or tap Not now."; err.hidden = false; return; }
              plain(BIO + " couldn't be set up on " + DEVICE + ", so the app will just remember you.");
            });
          return;
        }
        fidCreate(p.id).then(function (c) {
          if (c.prf) return fidSave(p.id, c.id, c.prf, raw).then(function () { toast(BIO + " is on for " + name + "."); go(); });
          // this phone gave no secret while making the passkey: one more Face ID to finish
          head("One more " + BIO + " to finish.");
          var fin = el("button", null, "Finish with " + BIO); fin.type = "button";
          var skip = el("button", "lock-back", "Skip"); skip.type = "button";
          card.append(fin, skip, err);
          skip.addEventListener("click", function () { plain(); });
          fin.addEventListener("click", function () {
            fin.disabled = true;
            fidAssert(c.id).then(function (s) { return fidSave(p.id, c.id, s, raw); }).then(function () { toast(BIO + " is on for " + name + "."); go(); }, function () {
              plain(BIO + " couldn't be set up on " + DEVICE + ", so the app will just remember you.");
            });
          });
        }, function (e) {
          if (e && e.name === "NotAllowedError") { on.disabled = false; no.disabled = false; err.textContent = BIO + " was cancelled. Try again, or " + (IS_MAC ? "click" : "tap") + " Not now."; err.hidden = false; return; }
          plain(BIO + " couldn't be set up on " + DEVICE + ", so the app will just remember you.");
        });
      });
    }
    var pre = pick && profileOf(files, pick);
    if (pre) ask(pre); else chooser();
    bootToLock(wrap);
  }

  /* Opening to the profile screen: the launch logo glides into the logo's place on that screen while the launch
     picture fades away behind it. One move of about half a second. */
  function bootToLock(wrap) {
    if (bootEl.hidden) return;
    var target = wrap.querySelector(".lock-card > img:first-child");
    if (!target || !bootIc || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { bootOut(); return; }
    wrap.classList.add("from-boot");
    requestAnimationFrame(function () {
      var a = bootIc.getBoundingClientRect(), b = target.getBoundingClientRect();
      if (!a.width || !b.width) { wrap.classList.add("landed"); bootOut(); return; }
      var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
      bootEl.classList.add("boot-fly");
      bootIc.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0) scale(" + (b.width / a.width).toFixed(4) + ")";
      setTimeout(function () {
        wrap.classList.add("landed"); bootEl.hidden = true; bootEl.classList.remove("boot-fly"); bootIc.style.transform = "";
      }, 520);
    });
  }
  /* Opening straight into the app: the app draws underneath the launch picture, then the logo swells and fades
     while the picture lifts away. The app itself stays still, so the phone only animates one flat layer. */
  /* after a background update: no opening screen; once the page is drawn, back to where you were */
  function quietIn() {
    var root = document.documentElement, y = QUIET ? QUIET.y : 0, t0 = Date.now();
    bootEl.hidden = true; root.classList.remove("booting");
    (function wait() {
      var v = document.getElementById("view"), ready = root.hasAttribute("data-ready");
      if (!ready && !(v && v.children.length) && Date.now() - t0 < 4000) { requestAnimationFrame(wait); return; }
      requestAnimationFrame(function () { if (y) window.scrollTo(0, y); root.classList.remove("quiet"); });
    })();
  }
  /* which version is running, small in the top left: the web version, and the iPhone build where the app tells it */
  function versionTag(cfg) {
    var el = document.getElementById("vtag");
    if (!el) { el = document.createElement("span"); el.id = "vtag"; el.setAttribute("aria-hidden", "true"); document.body.appendChild(el); }
    var nb = "";
    try { nb = window.__nativeBuild || ""; } catch (e) { /* ignore */ }
    el.textContent = "v" + String(cfg.v || "").slice(0, 6) + (nb ? " · " + nb : "");
  }
  function revealApp() {
    var t0 = Date.now(), root = document.documentElement;
    (function wait() {
      var v = document.getElementById("view"), ready = root.hasAttribute("data-ready");
      var drawn = v && v.children.length, t = Date.now() - t0;
      if (!ready && !(drawn && t > 900) && t < 4000) { requestAnimationFrame(wait); return; }
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        if (PLANE_ON && flyOut()) return;
        bootEl.classList.add("boot-go");
        setTimeout(function () { bootEl.hidden = true; bootEl.classList.remove("boot-go"); root.classList.remove("booting"); }, 580);
      }); });
    })();
  }
  /* The opening flight (Dec 13 2026): the little plane on the logo takes off. It leaves the logo, swings out and
     climbs off the top right of the screen, growing as it comes closer, with a dotted trail behind it like the one
     on the logo. The launch picture lifts away while it flies, so the app is there when the plane has gone.
     About 0.9 s, all on the phone's graphics layer, after Face ID and after the app has drawn. */
  var PLANE_ON = true; /* switched on once the flight is tuned */
  var PLANE = "M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z";
  function flyOut() {
    var root = document.documentElement;
    if (!bootIc || !bootEl.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return false;
    var r = bootIc.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    if (!r.width || !W) return false;
    var NS = "http://www.w3.org/2000/svg", T = 900;
    function el(tag, at) { var n = document.createElementNS(NS, tag); for (var k in at) n.setAttribute(k, at[k]); return n; }
    // the plane on the logo sits right of the globe, a little below the middle, flying up and to the right
    var x0 = r.left + r.width * .83, y0 = r.top + r.height * .47;
    var P = [[x0, y0], [x0 + W * .24, y0 + H * .06], [W * .92, H * .2], [W * 1.22, -H * .12]];
    function at(u) {
      var v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
      return [a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1]];
    }
    var N = 36, pts = [], lens = [0];
    for (var i = 0; i <= N; i++) { pts.push(at(i / N)); if (i) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    var L = lens[N], d = "M" + pts.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L");
    var sky = el("svg", { class: "boot-sky", width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });
    var mask = el("mask", { id: "boot-trail-m", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H });
    var reveal = el("path", { d: d, fill: "none", stroke: "#fff", "stroke-width": 14, "stroke-linecap": "round", "stroke-dasharray": L + " " + L, "stroke-dashoffset": L });
    mask.appendChild(reveal); sky.appendChild(mask);
    var trail = el("path", { class: "boot-trail", d: d, fill: "none", mask: "url(#boot-trail-m)" });
    sky.appendChild(trail);
    var size = r.width * .2, plane = el("g", { class: "boot-plane" });
    var shape = el("path", { d: PLANE, transform: "translate(-12 -12)" });
    plane.appendChild(shape); sky.appendChild(plane);
    document.body.appendChild(sky);
    // the plane: faster and faster along the curve, turning with it, from logo size to about four times that
    var ease = function (t) { return .22 * t + .78 * t * t; }, frames = [], trailFrames = [];
    for (var k = 0; k <= 24; k++) {
      var t = k / 24, u = ease(t), j = Math.min(N - 1, Math.floor(u * N)), f = u * N - j;
      var x = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, y = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
      var ang = Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]) * 180 / Math.PI + 90;
      var sc = size / 24 * (1 + 4 * Math.pow(u, 1.2));
      frames.push({ offset: t, transform: "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + ang.toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")" });
      trailFrames.push({ offset: t, strokeDashoffset: (L - (lens[j] + (lens[j + 1] - lens[j]) * f)).toFixed(1) });
    }
    plane.style.transformOrigin = "0 0";
    var flight = plane.animate(frames, { duration: T, fill: "forwards" });
    reveal.animate(trailFrames, { duration: T, fill: "forwards" });
    trail.animate([{ opacity: 1 }, { opacity: 1, offset: .62 }, { opacity: 0 }], { duration: T + 150, fill: "forwards" });
    // The logo lets go of its plane and sinks back softly into the dark (Dec 13 2026, Bob: no more logo pop), while the
    // screen opens behind the plane: a round window that follows it and widens until the whole app shows, edged
    // with a faint lime ring. The app itself settles from a touch larger into place underneath.
    bootEl.style.pointerEvents = "none";
    bootIc.animate([{ transform: "scale(1)", opacity: 1, filter: "blur(0px)" }, { transform: "scale(.9)", opacity: 0, filter: "blur(10px)" }],
      { duration: 560, easing: "cubic-bezier(.33,0,.2,1)", fill: "forwards" });
    var wait = bootEl.querySelector(".boot-wait");
    if (wait) wait.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: "forwards" });
    var shellEl = document.getElementById("shell");
    if (shellEl && shellEl.animate) shellEl.animate([{ transform: "scale(1.04)", opacity: .55 }, { transform: "scale(1)", opacity: 1 }],
      { duration: 1050, delay: 120, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
    var st = bootEl.style, canMask = "webkitMaskImage" in st || "maskImage" in st, lift = null;
    var ring = el("circle", { class: "boot-ring", cx: x0, cy: y0, r: 0, fill: "none" });
    sky.insertBefore(ring, trail);
    var D = Math.hypot(W, H), RT = 1100, t0 = performance.now(), ox = r.left + r.width / 2, oy = r.top + r.height / 2;
    var inOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    function iris() {
      if (gone) return;
      var t = Math.min(1, (performance.now() - t0) / RT), e = t < .1 ? 0 : inOut((t - .1) / .9), u = ease(Math.min(1, t * 1.1));
      var j = Math.min(N - 1, Math.floor(u * N)), f = u * N - j;
      var px = pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, py = pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f;
      var cx = Math.max(0, Math.min(W, ox + (px - ox) * .55)), cy = Math.max(0, Math.min(H, oy + (py - oy) * .55));
      var rad = e * D * 1.1, soft = 40 + 90 * e;
      var g = "radial-gradient(circle at " + cx.toFixed(1) + "px " + cy.toFixed(1) + "px, transparent " + rad.toFixed(1) + "px, #000 " + (rad + soft).toFixed(1) + "px)";
      if (canMask) { st.webkitMaskImage = g; st.maskImage = g; }
      ring.setAttribute("cx", cx.toFixed(1)); ring.setAttribute("cy", cy.toFixed(1)); ring.setAttribute("r", (rad + soft * .35).toFixed(1));
      ring.style.opacity = (e > 0 ? Math.min(1, e * 6) * (1 - e) : 0).toFixed(3);
      if (t < 1) requestAnimationFrame(iris); else lifted();
    }
    // the boot screen has its own dark fill, so the page's own background can show through the opening at once
    if (canMask) { root.classList.remove("booting"); requestAnimationFrame(iris); }
    else lift = bootEl.animate([{ opacity: 1 }, { opacity: 1, offset: .4 }, { opacity: 0 }], { duration: 820, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    // tidy up when each part has played, with a timer as a backstop in case the phone drops a finish
    var gone = false, over = false;
    function lifted() { if (gone) return; gone = true; bootEl.hidden = true; bootEl.style.pointerEvents = ""; st.webkitMaskImage = st.maskImage = ""; root.classList.remove("booting");
      bootEl.getAnimations && bootEl.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); }); }
    function landed() { if (!over) { over = true; sky.remove(); } }
    if (lift) lift.onfinish = lifted;
    flight.onfinish = function () { setTimeout(landed, 150); };
    setTimeout(lifted, 2500); setTimeout(landed, 3000);
    return true;
  }
  /* Which profile opens without the profile screen: the one used last on this phone, if it is remembered here
     (saved, or behind Face ID in the iPhone app). With nothing saved about the last one, the only remembered profile. */
  function straightIn(files, saved, fids, last) {
    function ok(id) { return !!(profileOf(files, id) && (saved[id] || (fids[id] && fids[id].native && NAT))); }
    if (last && ok(last)) return last;
    var can = files.profiles.map(function (p) { return p.id; }).filter(ok);
    return can.length === 1 ? can[0] : null;
  }

  function boot() {
    var choose = false; // "Switch profile" asks for the profile screen once
    try { choose = sessionStorage.getItem("wt-choose") === "1"; sessionStorage.removeItem("wt-choose"); } catch (e) { /* ignore */ }
    fetchBoth().then(function (files) {
      if (QUIET && QUIET.quiet) {
        return takeHand().then(function (hd) {
          var p = hd && profileOf(files, hd.p);
          if (!p) { QUIET = null; document.documentElement.classList.remove("quiet"); document.documentElement.classList.add("booting"); return boot2(files); }
          return openVault(hd.key, p.buf).then(function (bundle) { PROFILE = hd.p; start(bundle, p.cfg, hd.key, "quiet"); },
            function () { QUIET = null; document.documentElement.classList.remove("quiet"); document.documentElement.classList.add("booting"); return boot2(files); });
        });
      }
      return boot2(files);
    }).catch(function () { bootMsg("Could not load. Check your internet and open the app again."); });
    function boot2(files) {
      return Promise.all([keyGet(), fidGet("main"), fidGet("sam"), kget("last").catch(function () { return null; })]).then(function (r) {
        var saved = r[0], fids = {}; if (r[1]) fids.main = r[1]; if (r[2]) fids.sam = r[2];
        var id = choose ? null : straightIn(files, saved, fids, r[3]), p = id && profileOf(files, id), key = null;
        if (!p) return lockScreen(files, null, null, saved, fids);
        return (saved[id] ? Promise.resolve(saved[id]) : fidUnlock(fids[id], id)).then(function (k) { key = k; return openVault(k, p.buf); }).then(function (bundle) {
          PROFILE = id; start(bundle, p.cfg, key, true);
        }, function (e) {
          // the same answers as tapping the profile on the profile screen
          var msg = null;
          if (key && saved[id]) { delete saved[id]; keyDel(id); msg = "Your password changed. Please type the new one."; }
          else if (key) { delete fids[id]; fidDel(id); msg = "Your password changed. Please type the new one, then turn " + BIO + " on again."; }
          else if (e && e.code === "21") { delete fids[id]; fidDel(id); msg = BIO + " needs setting up again. Type your password first."; }
          lockScreen(files, msg, msg ? id : null, saved, fids); // Face ID cancelled: the profile screen, tap to try again
        });
      });
    }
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
    }).then(function () { loadFiles(bundle); });
  }
  function loadFiles(bundle) {
    function dec(n) {
      return fetch(n).then(function (r) { if (!r.ok) throw new Error("file"); return r.arrayBuffer(); }).then(function (ab) {
        var buf = new Uint8Array(ab);
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, VKEY, buf.slice(12));
      });
    }
    function put(c, url, data, type) { return c.put(url, new Response(new Blob([data], { type: type }), { headers: { "Content-Type": type } })); }
    return Promise.resolve().then(function () {
      var files = bundle.files || {}, ids = Object.keys(files);
      if (!ids.length || !window.caches) return;
      return caches.open(FILES).then(function (c) {
        return Promise.all(ids.map(function (id) {
          var f = files[id];
          var main = c.match(blobUrl(id)).then(function (m) {
            if (m) return;
            if (f.b64) return put(c, blobUrl(id), b64(f.b64), f.type);
            if (!f.n || !VKEY) return;
            return dec(f.n).then(function (plain) { return put(c, blobUrl(id), plain, f.type); });
          });
          // ticket pages as images, so a ticket shows full screen and sharp
          var pages = !(f.pages && f.pages.length && VKEY) ? null : c.match(blobUrl(id + "/meta")).then(function (m) {
            if (m) return;
            return Promise.all(f.pages.map(function (n, i) {
              return dec(n).then(function (plain) { return put(c, blobUrl(id + "/p" + (i + 1)), plain, "image/jpeg"); });
            })).then(function () { return put(c, blobUrl(id + "/meta"), JSON.stringify({ n: f.pages.length, links: f.links || [] }), "application/json"); });
          });
          return Promise.all([main, pages]).catch(function () { console.warn("file not loaded yet", id); });
        }));
      });
    });
  }

  /* ---------- AI guide: Claude API, called straight from this phone with Bob's own key ---------- */
  var MODEL = "claude-opus-5-5";
  function apiKeyGet() { return tx("keys", "readonly", function (s) { return s.get("apikey"); }).catch(function () { return null; }); }
  function apiKeySet(k) { return tx("keys", "readwrite", function (s) { if (k) s.put(k, "apikey"); else s.delete("apikey"); }); }
  function fail(code, text, detail) { var e = new Error(code); e.code = code; if (text) e.text = text; if (detail) e.detail = String(detail).slice(0, 240); return e; }
  /* the reason a call failed, in words the app can show (Dec 13 2026: failures only said "try again", so nobody could tell why) */
  function said(status, msg) { return "Claude said: " + (msg || "error " + status) + (msg ? " (" + status + ")" : ""); }
  function unreached(e) { return "The question didn't reach Claude" + (e && e.message ? " (" + e.message + ")" : "") + ". Check the internet connection, then try again."; }
  function nowLine() {
    var f = function (tz) { try { return new Date().toLocaleTimeString("en-AU", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }); } catch (e) { return ""; } };
    var here = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    return "Current time: " + f("Australia/Sydney") + " in Sydney" + (here && here !== "Australia/Sydney" ? ", " + f(here) + " on this phone (" + here + ")" : "") + ".";
  }
  function sample(convo, opt) {
    opt = opt || {};
    return apiKeyGet().then(function (key) {
      if (!key) throw fail("no_key");
      if (!navigator.onLine) throw fail("offline");
      var body = {
        model: MODEL, max_tokens: 4000, stream: true,
        output_config: { effort: "low" },
        fallbacks: "default",
        system: [{ type: "text", text: String(convo[0].content), cache_control: { type: "ephemeral" } }, { type: "text", text: nowLine() }],
        messages: convo.slice(2).reduce(function (out, m) {
          var last = out[out.length - 1];
          if (last && last.role === m.role) last.content += "\n\n" + m.content; else out.push({ role: m.role, content: String(m.content) });
          return out;
        }, [])
      };
      return fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", signal: opt.signal,
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01",
          "anthropic-beta": "server-side-fallback-2026-07-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify(body)
      }).then(function (r) {
        if (!r.ok) {
          return r.text().then(function (t) {
            var msg = ""; try { msg = JSON.parse(t).error.message || ""; } catch (e) { /* not json */ }
            var d = said(r.status, msg);
            if (r.status === 401 || r.status === 403) throw fail("bad_key", "", d);
            if (r.status === 429 || r.status === 529) throw fail("rate_limited", "", d);
            if (/credit|balance|billing/i.test(msg)) throw fail("no_credit", "", d);
            if (r.status === 413 || /too long|prompt is too long/i.test(msg)) throw fail("prompt_too_large", "", d);
            console.error("guide", r.status, msg); throw fail("error", "", d);
          });
        }
        var reader = r.body.getReader(), dec = new TextDecoder(), buf = "", text = "", stop = null;
        function handle(ev) {
          if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") { text += ev.delta.text; if (opt.onText) opt.onText({ text: text }); }
          else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
          else if (ev.type === "error") throw fail(ev.error && ev.error.type === "overloaded_error" ? "rate_limited" : "error", text);
        }
        function pump() {
          return reader.read().then(function (x) {
            if (x.done) return;
            buf += dec.decode(x.value, { stream: true });
            var lines = buf.split("\n"); buf = lines.pop();
            lines.forEach(function (ln) { if (ln.indexOf("data:") === 0) { var d = ln.slice(5).trim(); if (d) { try { handle(JSON.parse(d)); } catch (e) { if (e.code) throw e; } } } });
            return pump();
          });
        }
        return pump().then(function () {
          if (stop === "refusal") throw fail("refused", text);
          return { text: text, truncated: stop === "max_tokens" };
        });
      }, function (e) {
        if (e && e.name === "AbortError") throw fail("cancelled");
        throw fail(navigator.onLine ? "error" : "offline", "", unreached(e));
      });
    }).catch(function (e) {
      if (e && e.name === "AbortError") throw fail("cancelled");
      throw e;
    });
  }
  /* One question with a picture or text, answered as JSON in a fixed shape (receipt reading, taxi addresses).
     Uses the same key from Tools > Settings > Claude key as the guide; nothing leaves the phone without it. */
  function askJson(o) {
    return apiKeyGet().then(function (key) {
      if (!key) throw fail("no_key");
      if (!navigator.onLine) throw fail("offline");
      var content = [], m = o.image ? /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(o.image) : null;
      if (m) content.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
      content.push({ type: "text", text: String(o.text) });
      return fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01",
          "anthropic-beta": "server-side-fallback-2026-07-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model: MODEL, max_tokens: o.max || 3000, fallbacks: "default",
          output_config: { effort: "low", format: { type: "json_schema", schema: o.schema } },
          messages: [{ role: "user", content: content }] })
      }).then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ }
          if (!r.ok) {
            var msg = (j && j.error && j.error.message) || "", d = said(r.status, msg);
            if (r.status === 401 || r.status === 403) throw fail("bad_key", "", d);
            if (r.status === 429 || r.status === 529) throw fail("rate_limited", "", d);
            if (/credit|balance|billing/i.test(msg)) throw fail("no_credit", "", d);
            console.error("askJson", r.status, msg); throw fail("error", "", d);
          }
          if (!j || j.stop_reason === "refusal") throw fail("refused");
          var txt = (j.content || []).filter(function (b) { return b.type === "text"; }).map(function (b) { return b.text; }).join("");
          try { return JSON.parse(txt); } catch (e) { throw fail("error"); }
        });
      }, function (e) { throw fail(navigator.onLine ? "error" : "offline", "", unreached(e)); });
    });
  }
  /* a tiny question to check the saved key works from this phone, with the exact reason when it doesn't */
  function testKey() {
    return apiKeyGet().then(function (key) {
      if (!key) return { ok: false, text: "No key saved on this phone yet." };
      if (!navigator.onLine) return { ok: false, text: "No internet right now." };
      return fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({ model: MODEL, max_tokens: 200, output_config: { effort: "low" }, messages: [{ role: "user", content: "Reply with the single word OK." }] })
      }).then(function (r) {
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ }
          if (r.ok) return { ok: true, text: "The key works. The sparkle button, taxi cards and receipt scan can use Claude now." };
          var msg = (j && j.error && j.error.message) || "";
          if (r.status === 401 || r.status === 403) return { ok: false, text: "Claude refused this key. Copy it again from platform.claude.com and save it. " + said(r.status, msg) };
          if (/credit|balance|billing/i.test(msg)) return { ok: false, text: "The key is fine, but the Claude API account has no credit. Add some at platform.claude.com. " + said(r.status, msg) };
          return { ok: false, text: said(r.status, msg) };
        });
      }, function (e) { return { ok: false, text: unreached(e) }; });
    });
  }
  /* Is everything for travelling without signal saved on this phone? Ticket files, their page images, the app itself. */
  var BUNDLE = null, APPV = "", RELV = 0, CFG = null;
  /* every file the app needs to open and work with no signal; the last two are this profile's trip data */
  function coreList() {
    return [["./", "the app"], ["index.html", "the app"], ["shell.js?v=" + APPV, "the app"], ["app.js?v=" + APPV, "the app"],
      ["d3.min.js", "the map"], ["topojson-client.min.js", "the map"], ["countries-50m.json", "the map"],
      ["boot.jpg", "the app"], ["icon-512.png", "the app"], ["config.json", "trip data"], [PROFILE === "main" ? "vault.bin" : "vault-sam.bin", "trip data"]]
      .map(function (x) { return [new URL(x[0], location.href).href, x[1]]; });
  }
  function offlineCheck() {
    if (!window.caches) return Promise.resolve({ total: 0, missing: [], app: false, parts: ["the app"] });
    var files = (BUNDLE && BUNDLE.files) || {}, ids = Object.keys(files), list = coreList(), core = list.map(function (x) { return x[0]; });
    return caches.open(FILES).then(function (c) {
      return Promise.all(ids.map(function (id) {
        var f = files[id], need = [blobUrl(id)].concat(f.pages && f.pages.length ? [blobUrl(id + "/meta")] : []);
        return Promise.all(need.map(function (u) { return c.match(u); })).then(function (ms) { return ms.every(Boolean) ? null : id; });
      }));
    }).then(function (miss) {
      return Promise.all(core.map(function (u) { return caches.match(u, { ignoreVary: true }); })).then(function (ms) {
        var parts = list.filter(function (x, i) { return !ms[i]; }).map(function (x) { return x[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
        return { total: ids.length, missing: miss.filter(Boolean), app: ms.every(Boolean), parts: parts };
      });
    }).catch(function () { return { total: ids.length, missing: [], app: false, err: true }; });
  }
  function offlineFix() {
    return Promise.all([BUNDLE ? Promise.resolve(loadFiles(BUNDLE)).catch(function () {}) : null, swAsk("save", 25000)]).then(saveCore).then(offlineCheck);
  }
  /* a question to the service worker, answered on its own channel; null if there is none or it takes too long */
  function swAsk(t, ms) {
    var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw || !window.MessageChannel) return Promise.resolve(null);
    return new Promise(function (res) {
      var ch = new MessageChannel(), done = setTimeout(function () { res(null); }, ms || 8000);
      ch.port1.onmessage = function (e) { clearTimeout(done); res(e.data || null); };
      try { sw.postMessage({ t: t }, [ch.port2]); } catch (e) { clearTimeout(done); res(null); }
    });
  }
  /* saved by itself: a minute after opening, whenever signal comes back, and after each update */
  var autoSaving = false;
  function autoSave() {
    if (autoSaving || !navigator.onLine || !BUNDLE) return;
    autoSaving = true;
    offlineFix().catch(function () {}).then(function (r) { autoSaving = false; if (r && window.__offlineSaved) try { window.__offlineSaved(r); } catch (e) { /* ignore */ } });
  }
  window.addEventListener("online", function () { setTimeout(autoSave, 3000); });
  /* Download now also saves any part of the app itself that this phone's copy lacks (Dec 13 2026: the check could say
     "part of the app isn't saved" while Download now only fetched ticket files, so it never went away). It fetches each
     missing piece and puts it in the app's own saved copy, the one for this version, or the newest there is. */
  function saveCore() {
    if (!window.caches) return null;
    var core = coreList().map(function (x) { return x[0]; });
    return caches.keys().then(function (ks) {
      var mine = ks.filter(function (k) { return k.indexOf("eoytrip-") === 0 && k !== FILES; });
      var name = mine.filter(function (k) { return APPV && k.indexOf("eoytrip-" + APPV) === 0; })[0] || mine[mine.length - 1] || "eoytrip-" + (APPV || "app");
      return caches.open(name).then(function (c) {
        return Promise.all(core.map(function (u) {
          return caches.match(u, { ignoreVary: true }).then(function (m) {
            if (m) return null;
            return fetch(u, { cache: "reload" }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
          });
        }));
      });
    }).catch(function () {});
  }
  /* other keys kept on this phone only, by name */
  var OTHER_KEYS = { flightkey: 1 };
  var keyStore = {
    get: function (n) { return OTHER_KEYS[n] ? tx("keys", "readonly", function (s) { return s.get("x:" + n); }).catch(function () { return null; }) : Promise.resolve(null); },
    set: function (n, v) { return OTHER_KEYS[n] ? tx("keys", "readwrite", function (s) { if (v) s.put(String(v), "x:" + n); else s.delete("x:" + n); }) : Promise.reject(new Error("name")); }
  };
  function keyForm(h) {
    var status = h("span", { class: "sec-t" }, "");
    apiKeyGet().then(function (k) { status.textContent = k ? "Key saved on this phone (ends " + k.slice(-4) + ")." : "No key yet."; });
    var input = h("input", { type: "password", placeholder: "sk-ant-…", autocomplete: "off", "aria-label": "Claude API key", class: "keyin" });
    var save = h("button", { type: "button", class: "pri", onclick: function () {
      var v = input.value.trim();
      if (!/^sk-ant-/.test(v)) { status.textContent = "That doesn't look like a Claude API key (it starts with sk-ant-)."; return; }
      apiKeySet(v).then(function () { input.value = ""; status.textContent = "Saved. Checking it…"; return testKey(); }).then(function (r) { if (r) status.textContent = r.ok ? "Saved, and it works. Tap the sparkle button at the top to ask." : "Saved, but: " + r.text; });
    } }, "Save key");
    var del = h("button", { type: "button", onclick: function () { apiKeySet(null).then(function () { status.textContent = "Key removed."; }); } }, "Remove key");
    var test = h("button", { type: "button", onclick: function (e) {
      var b = e.currentTarget; b.disabled = true; status.textContent = "Asking Claude…";
      testKey().then(function (r) { b.disabled = false; status.textContent = r.text; });
    } }, "Test key");
    return h("div", { class: "keybox" }, h("p", null, h("b", null, "Claude key. "), "Needed for taxi cards written by Claude, reading receipt photos, and answers right here from the sparkle button. Without it, a question opens in the Claude app instead. Get a key at platform.claude.com. It stays only on this phone."), input, h("div", { class: "app-btns" }, save, test, del), status);
  }

  /* ---------- "Send to Claude", update and lock buttons (shown in Tools, Settings, About this app) ---------- */
  var BUILD = "", BUILD_ID = "", BAKED = {}, VKEY = null;
  function changes() {
    var out = { app: "World Tour", build: BUILD, sent: now(), changes: {} };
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
  /* Get the newest version: the new files are saved on this phone first, and only then the app reloads.
     Dec 14 2026: right after an update goes live, GitHub's servers can hand out old and new files mixed for a few
     minutes. The phone then saw "new version" on one request, saved old files on the next, reloaded into the old
     version and started over: a blink every few seconds and no update. Now the app only ever moves forward
     (each release stamps config.json with rel), and it reloads only once the files the reload will open really
     are the new ones. Otherwise it waits and tries again a little later, without reloading. */
  function relOf(c) { return +(c && c.rel) || 0; }
  function newer(c, cfg) {
    if (!c || !cfg) return false;
    var a = relOf(c), b = relOf(cfg);
    if (a !== b) return a > b;          // never back to an older release, whatever a server hands out
    if (c.v !== cfg.v) return !a;       // two copies from before the stamp: any change counts
    var pc = PROFILE !== "main" && c.profiles && c.profiles[PROFILE] ? c.profiles[PROFILE] : c;
    return pc.build !== BUILD_ID;        // same release, new trip data
  }
  // what the reload will open: the saved page and config, through the offline helper, as a normal opening reads them
  function landed(target) {
    var page = location.href.split("#")[0];
    return Promise.all([fetch("config.json").then(function (r) { return r.json(); }), fetch(page).then(function (r) { return r.text(); })])
      .then(function (x) { return x[0].v === target.v && x[1].indexOf("shell.js?v=" + target.v) >= 0; })
      .catch(function () { return false; });
  }
  function prepareOnce(target) {
    var reg = navigator.serviceWorker ? navigator.serviceWorker.getRegistration().catch(function () { return null; }) : Promise.resolve(null);
    return swAsk("save", 15000).then(function () { return reg; }).then(function (r) {
      if (!r) return;
      // only ask for the new helper when the server's copy of it is the new one; an old copy would take the phone back
      return fetch("sw.js", { cache: "no-store" }).then(function (x) { return x.text(); }).then(function (code) {
        if (target && target.v && code.indexOf(target.v) < 0) return;
        return Promise.resolve(r.update()).catch(function () {}).then(function () {
          var w = r.installing || r.waiting;
          if (!w) return;
          return new Promise(function (res) {
            var t = setTimeout(res, 15000);
            function look() { if (w.state === "activated" || w.state === "redundant") { clearTimeout(t); res(); } }
            w.addEventListener("statechange", look); look();
          });
        });
      }).catch(function () {});
    }).catch(function () {}).then(function () {
      // with no offline helper (a plain browser tab) a reload simply asks the server, as before
      if (!target || !navigator.serviceWorker || !navigator.serviceWorker.controller) return true;
      return landed(target);
    });
  }
  function prepareUpdate(target) {
    return prepareOnce(target).then(function (ok) {
      if (ok) return true;
      return new Promise(function (res) { setTimeout(res, 4000); }).then(function () { return prepareOnce(target); });
    });
  }
  /* a safety net: if the app still opens an older version after updating, it stops reloading by itself for 5 minutes */
  function mayReload(v) {
    var g = null;
    try { g = JSON.parse(sessionStorage.getItem("wt-upd") || "null"); } catch (e) { /* ignore */ }
    if (!g || g.v !== v || Date.now() - g.at > 300000) g = { v: v, n: 0, at: Date.now() };
    if (g.n >= 2) return false;
    g.n++;
    try { sessionStorage.setItem("wt-upd", JSON.stringify(g)); } catch (e) { /* ignore */ }
    return true;
  }
  function hardUpdate(btn) {
    var label = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "Updating…"; }
    if (!navigator.onLine) { if (btn) { btn.disabled = false; btn.textContent = "No internet right now"; } return Promise.resolve(false); }
    return fetch("config.json", { cache: "no-store" }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (c) {
      var target = c && (newer(c, { v: APPV, rel: RELV }) || c.v === APPV) ? c : { v: APPV };
      return prepareUpdate(target);
    }).then(function (ok) {
      if (ok) { quietReload(true); return true; }
      if (btn) { btn.disabled = false; btn.textContent = "Almost there. Try again in a minute"; setTimeout(function () { btn.textContent = label; }, 4000); }
      return false;
    });
  }
  /* Reload into the same tab, page and scroll position. quiet: no opening screen, and no Face ID or password,
     because the vault key is handed to the next load through this phone's own storage for a few seconds. */
  function quietReload(quiet) {
    var st = { at: Date.now(), y: window.scrollY || 0, quiet: !!quiet };
    var hand = quiet && VKEY ? tx("keys", "readwrite", function (s) { s.put({ key: VKEY, at: Date.now(), p: PROFILE }, "q:hand"); }).catch(function () {}) : Promise.resolve();
    hand.then(function () {
      try { sessionStorage.setItem("wt-quiet", JSON.stringify(st)); } catch (e) { /* ignore */ }
      location.reload();
    });
  }
  function quietState() {
    try { var q = JSON.parse(sessionStorage.getItem("wt-quiet") || "null"); sessionStorage.removeItem("wt-quiet"); return q && Date.now() - q.at < 20000 ? q : null; } catch (e) { return null; }
  }
  var QUIET = quietState();
  /* the key handed over by quietReload, used once and deleted at once; older than 20 seconds it is ignored */
  function takeHand() {
    return kget("q:hand").catch(function () { return null; }).then(function (h) {
      tx("keys", "readwrite", function (s) { s.delete("q:hand"); }).catch(function () {});
      return h && Date.now() - h.at < 20000 ? h : null;
    });
  }
  function checkUpdate(btn) {
    btn.textContent = "Checking…";
    fetch("config.json", { cache: "no-store" })
      .then(function (r) { return r.json(); }).then(function (c) {
      if (newer(c, CFG)) hardUpdate(btn);
        else { btn.textContent = "You have the latest"; setTimeout(function () { btn.textContent = "Check for update"; }, 2500); }
      }).catch(function () { btn.textContent = "No internet right now"; setTimeout(function () { btn.textContent = "Check for update"; }, 2500); });
  }
  /* Log out: forget this profile on this phone, back to the profile chooser; its password is needed again */
  function logOut() { Promise.all([keyDel(PROFILE), fidDel(PROFILE)]).then(function () { location.reload(); }); }
  window.TRIPAPP = {
    keyForm: function (h) { return keyForm(h); },
    aboutButtons: function (h, noKey) {
      var b1 = h("button", { type: "button", class: "pri", onclick: function (e) { sendToClaude(e.currentTarget); } }, "Send my changes to Claude");
      var b2 = h("button", { type: "button", onclick: function (e) { hardUpdate(e.currentTarget); } }, "Update app");
      var b3 = h("button", { type: "button", onclick: logOut }, "Log out of " + (NAMES[PROFILE] || PROFILE));
      return h("div", null, noKey ? null : keyForm(h), h("p", { class: "sec-t" }, (PROFILE === "main" ? "Phil" : "Sam") + "'s profile. App version " + String(APPV).slice(0, 6) + (window.__nativeBuild ? ", iPhone build " + window.__nativeBuild : "") + ". Bookings from " + (BUILD ? BUILD.slice(0, 10) : "?") + "; changes since then are kept on this phone and synced."), h("div", { class: "app-btns" }, PROFILE === "main" ? b1 : null, b2, b3));
    },
    changes: changes,
    version: function () { return APPV; },
    testKey: testKey,
    update: hardUpdate,
    logout: logOut,
    lock: function () { try { sessionStorage.setItem("wt-choose", "1"); } catch (e) { /* ignore */ } location.reload(); } // back to the profile chooser; a remembered profile opens without its password, a Face ID one with Face ID
  };

  /* ---------- start the trip app ---------- */
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s); }); }
  /* Pull down from the top of any page to check for an update, like Mail. A new app version or new trip data
     reloads the app (same as "Get the newest version"); otherwise it says you are up to date. */
  function pullToUpdate(cfg) {
    if (pullToUpdate.on) return; pullToUpdate.on = true;
    var ind = document.createElement("div"); ind.className = "ptr"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<i class="ptr-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="pa" d="M12 5v13M6 12l6 6 6-6"/><path class="ps" d="M20 12a8 8 0 1 1-3-6.2"/><path class="pk" d="M5 12.5l4.5 4.5L19 7.5"/></svg></i><span class="ptr-t">Pull to update</span>';
    document.body.appendChild(ind);
    var live = document.createElement("span"); live.className = "pin-live"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); document.body.appendChild(live);
    var t = ind.querySelector(".ptr-t"), y0 = null, x0 = 0, pull = 0, busy = false, armed = false, MAX = 120, GO = 72;
    function blocked(el) {
      if (document.querySelector("dialog[open], .lock") || document.getElementById("shell").hidden) return true;
      return !!(el && el.closest && el.closest(".mapbox, .g-dock, .g-log, input, textarea, select, .tabs, .dests, .chips, [data-noptr]"));
    }
    // the page itself follows the finger, and the pill sits in the gap it opens above, like Mail
    var page = [document.getElementById("view"), document.querySelector(".top")];
    function movePage(p, anim) {
      page.forEach(function (el) {
        if (!el) return;
        el.classList.toggle("ptr-back", !!anim);
        el.style.transform = p > 0 ? "translate3d(0," + p.toFixed(1) + "px,0)" : "";
      });
    }
    function show(p, still) {
      if (!still) movePage(p, ind.classList.contains("back"));
      ind.style.transform = "translate3d(-50%," + (still ? p - 56 : Math.max(p / 2 - 20, p - 56)).toFixed(1) + "px,0)";
      ind.style.opacity = String(Math.min(1, p / 40));
      ind.style.setProperty("--turn", Math.min(1, p / GO) * 180 + "deg");
      var a = p >= GO; if (a !== armed) { armed = a; ind.classList.toggle("armed", a); t.textContent = a ? "Release to update" : "Pull to update"; if (a && navigator.vibrate) navigator.vibrate(8); }
    }
    function reset() { ind.classList.add("back"); ind.classList.remove("armed", "spin", "ok"); armed = false; show(0); setTimeout(function () { ind.classList.remove("back"); t.textContent = "Pull to update"; }, 300); }
    document.addEventListener("touchstart", function (e) {
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; pull = 0;
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (y0 === null) return;
      var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
      if (pull === 0 && (dy <= 0 || dx > dy || window.scrollY > 0)) { if (dy < 0 || dx > 10) y0 = null; return; }
      if (e.cancelable) e.preventDefault(); // stop the page bouncing while pulling
      pull = Math.min(MAX, dy * 0.55); show(pull);
    }, { passive: false });
    function end() {
      if (y0 === null) return; y0 = null;
      if (!armed) { reset(); return; }
      busy = true; ind.classList.add("spin", "back"); show(GO); t.textContent = "Checking…"; live.textContent = "Checking for updates";
      var reg = navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve(null);
      reg.then(function (r) { return r && r.update(); }).catch(function () {})
        .then(function () { return fetch("config.json", { cache: "no-store" }); })
        .then(function (r) { return r.json(); })
        .then(function (c) {
          if (newer(c, cfg)) {
            t.textContent = "Updating…"; live.textContent = "Updating";
            hardUpdate().then(function (ok) { if (!ok) { ind.classList.remove("spin"); t.textContent = "Almost there. Try again in a minute"; setTimeout(function () { busy = false; reset(); }, 1800); } });
            return;
          }
          ind.classList.remove("spin"); ind.classList.add("ok"); t.textContent = "You're up to date"; live.textContent = "You're up to date";
          setTimeout(function () { busy = false; reset(); }, 1100);
        })
        .catch(function () { ind.classList.remove("spin"); t.textContent = "No internet right now"; setTimeout(function () { busy = false; reset(); }, 1400); });
    }
    /* Every 5 seconds while the app is open and has signal, a look at config.json (under 1 KB) for a new version or
       new trip data. When there is one, it is saved on this phone first, then put in place the next moment you
       aren't doing anything: no card or sheet open, no typing, no touch for 3 seconds. You stay on the same page
       at the same spot, with no opening screen and no Face ID. */
    var lastTouch = Date.now(), pending = false, polling = false;
    ["touchstart", "keydown", "pointerdown", "scroll"].forEach(function (n) { document.addEventListener(n, function () { lastTouch = Date.now(); }, { passive: true, capture: true }); });
    function idle() {
      if (Date.now() - lastTouch < 3000 || busy || y0 !== null) return false;
      if (document.querySelector("dialog[open], .lock, .pg-wrap, .sheet.open, .menu.open, [data-busy]")) return false;
      var a = document.activeElement;
      return !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && !(a && a.isContentEditable);
    }
    function applyWhenIdle(v) {
      if (document.visibilityState === "visible" && idle()) { if (mayReload(v)) quietReload(true); else pending = false; return; }
      setTimeout(function () { applyWhenIdle(v); }, 1000);
    }
    var nextTry = 0, wait = 20000;
    setInterval(function () {
      if (pending || polling || Date.now() < nextTry || document.visibilityState !== "visible" || !navigator.onLine) return;
      polling = true;
      fetch("config.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (c) {
        if (!newer(c, cfg)) return;
        pending = true;
        return prepareUpdate(c).then(function (ok) {
          if (ok) { wait = 20000; applyWhenIdle(c.v); return; }
          // the new files aren't all out yet: no reload, look again a little later (20 s, then 40 s, up to 5 minutes)
          pending = false; nextTry = Date.now() + wait; wait = Math.min(wait * 2, 300000);
        });
      }).catch(function () {}).then(function () { polling = false; });
    }, 5000);
    // coming back to the app: quietly check for a new version and offer it on the same pill
    var lastCheck = Date.now();
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "visible" || busy || Date.now() - lastCheck < 60000 || !navigator.onLine) return;
      lastCheck = Date.now();
      fetch("config.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (c) {
        if (!newer(c, cfg)) return;
        busy = true; ind.classList.add("back", "avail", "armed"); show(GO, true); t.textContent = "Update ready · tap to load";
        ind.onclick = function () { t.textContent = "Updating…"; ind.classList.add("spin"); hardUpdate().then(function (ok) { if (!ok) { ind.classList.remove("spin", "avail"); ind.onclick = null; t.textContent = "Almost there. Try again in a minute"; setTimeout(function () { busy = false; reset(); }, 1800); } }); };
        setTimeout(function () { if (!ind.classList.contains("spin")) { ind.classList.remove("avail"); ind.onclick = null; busy = false; reset(); } }, 8000);
      }).catch(function () {});
    });
    document.addEventListener("touchend", end, { passive: true });
    document.addEventListener("touchcancel", function () { if (y0 !== null) { y0 = null; reset(); } }, { passive: true });
  }
  function start(bundle, cfg, key, quick) {
    VKEY = key; delete key.raw;
    tx("keys", "readwrite", function (s) { s.put(PROFILE, "last"); }).catch(function () {});
    BUILD = bundle.built || cfg.build || ""; BUILD_ID = cfg.build || ""; BAKED = bundle.docs || {};
    BUNDLE = { files: bundle.files || {} }; APPV = cfg.v || ""; RELV = relOf(cfg); CFG = cfg;
    (new Function(bundle.dataJs))(); // defines window.TRIP
    seed(bundle).catch(function (e) { console.error(e); }).then(function () {
      window.claude = { use: function (what) {
        if (what === "db") return Promise.resolve(localDb);
        if (what === "assets") return Promise.resolve(window.caches ? localAssets : null);
        if (what === "sample") return Promise.resolve(sample);
        if (what === "haskey") return apiKeyGet().then(function (k) { return !!k; });
        if (what === "askjson") return Promise.resolve(askJson);
        if (what === "offline") return Promise.resolve({ check: offlineCheck, fix: offlineFix });
        if (what === "keystore") return Promise.resolve(keyStore);
        return Promise.resolve(null);
      } };
      if (quick === "quiet") quietIn(); else if (quick) revealApp(); else bootOut();
      document.getElementById("shell").hidden = false;
      pullToUpdate(cfg);
      versionTag(cfg);
      setTimeout(autoSave, quick === "quiet" ? 2000 : 60000);
      return loadScript("app.js?v=" + (cfg.v || ""));
    }).catch(function () { bootMsg("Something went wrong. Close the app and open it again."); });
  }

  /* The offline helper is set up once. Later versions of it come only through an update the app has checked
     (prepareUpdate), so a server handing out an old copy for a few minutes can't take the phone back a version. */
  if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then(function (r) {
    if (!r || !r.active) return navigator.serviceWorker.register("sw.js");
  }).catch(function () { return navigator.serviceWorker.register("sw.js").catch(function () {}); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  boot();
})();
