/* Villa studio runner. The villa in the home hero is modelled in villa.js and lit ahead of time here:
     1. node studio.mjs sky [width] [pictures] [seed]   paints the dusk sky, then: python make_textures.py sky
     2. node studio.mjs bake [paths] [atlas size]        geometry and light, then: python encode.py [atlas size]
     3. node studio.mjs look out.jpg p,p,p [w] [h]       reflection probes and pictures, then: python encode.py probes
   Quick try: bake 8 1024 (3 minutes). The real one: sky 4096 3 1.2, bake 64 2048.
   Also: probes | shots | cost, page.mjs (pictures and speed on the real page), behave.mjs (buttons, fallbacks).
   Serves the project, opens it in headless Chrome on the real graphics card and stores raw results in output/villa-bake. */
import http from "node:http";
import {createReadStream, statSync, mkdirSync, writeFileSync} from "node:fs";
import {join, extname, dirname, normalize} from "node:path";
import {fileURLToPath} from "node:url";
import {launch, sleep} from "./cdp.mjs";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", ".."), OUT = join(ROOT, "output", "villa-bake");
const MIME = {".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".gltf": "model/gltf+json", ".webp": "image/webp", ".avif": "image/avif", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2"};
// hook(name, data) may take a file before it is written: true means it is done with it.
export function serve(port = 0, hook = null) {
  return new Promise(res => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]);
    const to = q.method !== "POST" ? "" : u.startsWith("/__save/") ? OUT : u.startsWith("/__film/") ? join(ROOT, "output", "villa-film") : ""; if (to) { const parts = []; q.on("data", d => parts.push(d)); q.on("end", async () => { const b = Buffer.concat(parts), n = u.slice(8).replace(/[^\w.-]/g, "_"); if (hook && await hook(n, b)) return r.end("ok"); mkdirSync(to, {recursive: true}); writeFileSync(join(to, n), b); r.end("ok"); }); return; }
    let f = normalize(join(ROOT, u)); if (!f.startsWith(normalize(ROOT))) { r.statusCode = 403; return r.end(); } try { if (statSync(f).isDirectory()) f = join(f, "index.html"); const st = statSync(f); r.setHeader("content-type", MIME[extname(f)] || "application/octet-stream"); r.setHeader("content-length", st.size); createReadStream(f).pipe(r); } catch { r.statusCode = 404; r.end("not found"); } }); s.listen(port, "127.0.0.1", () => res({port: s.address().port, close: () => s.close()})); });
}
if (process.argv[2] === "bake") {
  const spp = +process.argv[3] || 64, quality = +process.argv[4] || 2048, steps = 480, s = await serve(), b = await launch({w: 900, h: 600}); let seen = 0; const flush = () => { while (seen < b.logs.length) console.log(b.logs[seen++].slice(0, 900)); };
  try {
    await b.goto(`http://127.0.0.1:${s.port}/scripts/villa-studio/bake.html`); await b.until("window.villaReady", 20000).catch(e => { flush(); throw e; });
    for (const step of ["prepare()", `cull(${steps})`, `layout(${quality})`, "samples()"]) { await b.evalJs(`villa.${step}`, 600000); flush(); }
    await b.evalJs(`window.job = villa.light(${spp}).then(() => window.lit = 1, e => window.lit = String(e.stack || e)); 1`); let lp = 0; while (true) { await sleep(700); const [l, p] = await b.evalJs("[window.lit || 0, villa.W.progress || 0]"); if (p - lp > .05) { lp = p; console.log(`  light ${(p * 100).toFixed(0)}%`); } if (l) { if (l !== 1) throw new Error(l); break; } } flush();
    if (await b.evalJs("!!villa.exportAll")) { await b.evalJs("villa.exportAll()", 900000); flush(); }
  } catch (e) { flush(); console.error(String(e).slice(0, 1500)); process.exitCode = 1; } finally { await b.close(); s.close(); }
}

// The dusk sky with cloud volumes: node studio.mjs sky [width] [pictures per pixel] [seed], then make_textures.py sky
if (process.argv[2] === "sky") {
  const W = +process.argv[3] || 4096, s = await serve(), b = await launch({w: 300, h: 200}); try { await b.goto(`http://127.0.0.1:${s.port}/scripts/villa-studio/sky.html`); await b.until("window.skyReady", 20000); await b.evalJs(`window.job = paint(${W}, ${W / 4}, ${+process.argv[4] || 4}, ${+process.argv[5] || 0}).then(() => window.done = 1, e => window.done = String(e.stack || e)); 1`); while (true) { await sleep(400); const d = await b.evalJs("window.done || 0"); if (d) { console.log(d === 1 ? "sky painted" : d); break; } } } catch (e) { console.error(String(e).slice(0, 1500)); process.exitCode = 1; } finally { for (const l of b.logs) console.log(l.slice(0, 900)); await b.close(); s.close(); }
}

const view = async (w, h, q = "", o = {}) => { const s = await serve(), b = await launch({w, h, ...o}); let n = 0; const flush = () => { while (n < b.logs.length) console.log(b.logs[n++].slice(0, 1200)); }; const t = Date.now(); await b.goto(`http://127.0.0.1:${s.port}/scripts/villa-studio/view.html${q}`); try { await b.until("window.stage==='ready'||window.stage==='error'", 60000); } catch (e) { console.log(String(e)); } flush(); console.log("loaded in", Date.now() - t, "ms", await b.evalJs("window.stage")); return {b, flush, close: async () => { flush(); await b.close(); s.close(); }}; };
if (process.argv[2] === "probes") {
  const V = await view(700, 500); try { for (const round of [1, 2]) for (const n of ["ext", "gf", "gk", "st", "f1"]) await V.b.evalJs(`probe("${n}")`); console.log("probes done"); } catch (e) { console.error(String(e).slice(0, 1500)); process.exitCode = 1; } finally { await V.close(); }
}
if (process.argv[2] === "shots") {
  const [, , , out, list, w = 1366, h = 768, extra = ""] = process.argv, V = await view(+w, +h, extra); try { let i = 0; for (const p of list.split(",")) { const r = p.startsWith("[") || p.includes(";") ? await V.b.evalJs(`free(${p.split(";").map(a => "[" + a.split("/").join(",") + "]").slice(0, 2).join(",")}, ${p.split(";")[2] || 55}, ${p.split(";")[3] || "{}"})`) : await V.b.evalJs(`shot(${p})`); await sleep(120); await V.b.shot(out.replace(/\.(\w+)$/, `-${i++}.$1`), 90); console.log(p, JSON.stringify(r)); } } catch (e) { console.error(String(e).slice(0, 1500)); process.exitCode = 1; } finally { await V.close(); }
}
if (process.argv[2] === "cost") {
  const [, , , list, w = 1366, h = 768, extra = "", o = "{}"] = process.argv, V = await view(+w, +h, extra); try { for (const p of list.split(",")) console.log("p", p, "ms/frame", await V.b.evalJs(`cost(${p}, 10, ${o})`), JSON.stringify(await V.b.evalJs("[v.stats.draws, Math.round(v.stats.tris / 1000) + 'k tris']"))); } finally { await V.close(); }
}

// Probes, pictures and frame times in one go: node studio.mjs look out.jpg p,p,p [w] [h] [query] [noprobes]
if (process.argv[2] === "look") {
  const [, , , out, list, w = 1366, h = 768, extra = "", np = ""] = process.argv, V = await view(+w, +h, extra); try { if (!np) { for (const round of [1, 2]) for (const n of ["ext", "gf", "gk", "st", "f1"]) await V.b.evalJs(`probe("${n}")`); } let i = 0; const res = []; for (const p of list.split(",")) { const ms = await V.b.evalJs(`cost(${p}, 5)`), r = await V.b.evalJs(`shot(${p})`); await sleep(60); await V.b.shot(out.replace(/\.(\w+)$/, `-${i++}.$1`), 90); res.push(`${p}: ${ms} ms ${r[0]} draws ${Math.round(r[1] / 1000)}k`); } console.log(res.join("\n")); } catch (e) { console.error(String(e).slice(0, 1500)); process.exitCode = 1; } finally { await V.close(); }
}
