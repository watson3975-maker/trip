// Release guard: CSS braces balance, and every class the app sets has a style rule (or is on the hook list).
import fs from "fs";
const dir = process.argv[2] || decodeURIComponent(new URL("..", import.meta.url).pathname);
const html = fs.readFileSync(dir + "/index.html", "utf8");
const js = fs.readFileSync(dir + "/app.js", "utf8") + fs.readFileSync(dir + "/shell.js", "utf8") + (fs.existsSync(dir + "/wrapped.js") ? fs.readFileSync(dir + "/wrapped.js", "utf8") : "") + (fs.existsSync(dir + "/ct-ui.js") ? fs.readFileSync(dir + "/ct-ui.js", "utf8") : "") + (fs.existsSync(dir + "/td.js") ? fs.readFileSync(dir + "/td.js", "utf8") : "");
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join("\n");
// CSS that app.js puts in by itself (plan and guide styles): every string inside st.textContent = [ ... ].join
const injected = [...js.matchAll(/st\.textContent = \[([\s\S]*?)\]\.join\("\\n"\)/g)].map(m => [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]).join("\n")).join("\n");
let bad = 0, d = 0, line = 1;
const noCom = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "));
for (const c of noCom) { if (c == "\n") line++; if (c == "{") d++; if (c == "}") { d--; if (d < 0) { console.log("CSS: extra } near style line", line); bad++; d = 0; } } }
if (d) { console.log("CSS: " + d + " unclosed {"); bad++; }
const allCss = noCom + "\n" + injected;
const sel = new Set([...allCss.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(m => m[1]));
const used = new Set();
const add = s => s.split(/\s+/).forEach(c => { if (/^[a-z][\w-]*[a-z0-9]$/i.test(c)) used.add(c); });
for (const m of js.matchAll(/class(?:Name)?\s*[:=]\s*"([^"]*)"/g)) add(m[1]);
for (const m of js.matchAll(/el\(\s*"[a-z0-9]+"\s*,\s*"([^"]*)"/g)) add(m[1]);
for (const m of js.matchAll(/classList\.(?:add|toggle|remove)\(\s*"([^"]*)"/g)) add(m[1]);
for (const m of html.replace(/<style[\s\S]*?<\/style>/g, "").matchAll(/class="([^"]*)"/g)) add(m[1]);
let hooks = [];
// classes used only as hooks for scripts or state, styled through a parent, or in unused helpers
hooks = "card-h chip count g-on good has has-pics lg-f off-b ready scrub-m sp-none sync-set tk-qr".split(" ");
const miss = [...used].filter(c => !sel.has(c) && !hooks.includes(c)).sort();
if (miss.length) { console.log("CSS: no style rule for class: " + miss.join(" ")); bad++; }
if (bad) { console.log("CSS check FAILED"); process.exit(1); }
console.log("CSS check ok: " + used.size + " classes, braces balanced");
