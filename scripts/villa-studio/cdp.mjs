// Tiny Chrome DevTools client: launch headless Chrome on the real GPU, drive it, take shots.
import {spawn} from "node:child_process";
import {writeFileSync, mkdtempSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch({w = 1366, h = 768, dpr = 1, mobile = false, args = []} = {}) {
  const dir = mkdtempSync(join(tmpdir(), "gxlab-"));
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--no-default-browser-check",
    "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu", "--mute-audio", "--disable-extensions", "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding", "--force-color-profile=srgb", `--window-size=${w},${h}`, ...args, "about:blank"], {stdio: ["ignore", "ignore", "pipe"]});
  const url = await new Promise((res, rej) => {
    let buf = ""; const to = setTimeout(() => rej(new Error("chrome start timeout")), 20000);
    proc.stderr.on("data", d => { buf += d; const m = buf.match(/ws:\/\/\S+/); if (m) { clearTimeout(to); res(m[0]); } });
  });
  const bye = () => { try { proc.kill(); } catch {} };
  process.on("exit", bye); process.on("uncaughtException", e => { console.error(e); bye(); process.exit(1); });
  const ws = new WebSocket(url);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const wait = new Map(), logs = [], subs = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const p = wait.get(m.id); wait.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === "Runtime.consoleAPICalled") logs.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? "").join(" "));
    if (m.method === "Runtime.exceptionThrown") logs.push("[exception] " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    if (m.method === "Log.entryAdded" && m.params.entry.level === "error") logs.push("[log] " + m.params.entry.text + " " + (m.params.entry.url || ""));
    subs.forEach(f => f(m));
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; wait.set(i, {res, rej}); ws.send(JSON.stringify({id: i, method, params, sessionId})); });
  const {targetInfos} = await send("Target.getTargets");
  const t = targetInfos.find(x => x.type === "page");
  const {sessionId: s} = await send("Target.attachToTarget", {targetId: t.targetId, flatten: true});
  const cmd = (m, p) => send(m, p, s);
  await cmd("Page.enable"); await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Network.enable");
  await cmd("Network.setCacheDisabled", {cacheDisabled: true});
  const view = (W, H, D = 1, M = false) => cmd("Emulation.setDeviceMetricsOverride", {width: W, height: H, deviceScaleFactor: D, mobile: M});
  await view(w, h, dpr, mobile);
  const evalJs = async (expression, timeout = 60000) => {
    const r = await cmd("Runtime.evaluate", {expression, awaitPromise: true, returnByValue: true, timeout});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    cmd, evalJs, view, logs, proc, on: f => subs.push(f),
    goto: async u => { await cmd("Page.navigate", {url: u}); },
    until: async (expr, ms = 45000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await evalJs(expr)) return Date.now() - t0; } catch {} await sleep(150); } throw new Error("timeout: " + expr); },
    shot: async (file, q = 88) => { const r = await cmd("Page.captureScreenshot", {format: file.endsWith("png") ? "png" : "jpeg", ...(file.endsWith("png") ? {} : {quality: q})}); writeFileSync(file, Buffer.from(r.data, "base64")); return file; },
    close: async () => { try { await Promise.race([send("Browser.close"), sleep(3000)]); } catch {} await sleep(500); try { proc.kill(); } catch {} try { rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 300}); } catch {} }
  };
}
