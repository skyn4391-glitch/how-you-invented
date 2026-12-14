// Headless renderer for a Short page (three.js + captions in one HTML page). Run it under scripts/watch.sh.
//   node run.mjs <page.html> views <outdir> name1,name2 [query]   one still per test view (?view=name), with ms/frame
//   node run.mjs <page.html> stills <outdir> 0.5,2.3,...            stills of the Short at those times
//   node run.mjs <page.html> film <out.mp4> [f0 f1]                 frames f0..f1-1 at FPS -> silent mp4
//   node run.mjs <page.html> shotstills <outdir> [1,5,9]           3 stills per shot (needs window.__SHOTS), or only those shots
//   node run.mjs <page.html> events <out.json>                      the page's SFX event list (window.SFX_EVENTS) + duration
//   node run.mjs <page.html> check <out.json> [step]                the checkers (check.js) over the whole Short every step s
//                                                                    (default 0.05): prints the problems, exit 1 if any
// FPS defaults to 30 (env FPS). Every step has a timeout, so a hung page fails loudly instead of stalling.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
// --q=<query> adds to the page's address (same as env Q=..., but works in every shell: PowerShell and cmd too)
const argv = process.argv.slice(2), qArg = argv.find((a) => a.startsWith('--q='));
const Q = qArg ? qArg.slice(4) : process.env.Q || '';
const [pageArg, mode, out, arg, arg2] = argv.filter((a) => !a.startsWith('--q='));
const FPS = +(process.env.FPS || 30);
const page0 = path.resolve(pageArg);
const SLOW = 6;    // every per-frame time limit x6 (30 s -> 3 min): a computer with no usable graphics card draws on the CPU, 10-60 s a frame
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT ' + what)), ms))]);
// the browser: env CHROME=<path to a Chrome/Chromium>, else Playwright's own Chromium (npx --no-install playwright-core install chromium: the
// build that matches engine/node_modules; the plain playwright package fetches a newer build the engine cannot find),
// else the Google Chrome installed on this computer
// --enable-unsafe-swiftshader: a computer with no usable graphics card (many Linux boxes, virtual machines) still gets
// WebGL, drawn by the CPU (slower, same picture); newer Chrome turns that fallback off unless asked
const args = ['--allow-file-access-from-files', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])];
let browser;
for (const how of [process.env.CHROME && { executablePath: process.env.CHROME }, {}, { channel: 'chrome' }].filter(Boolean)) {
  try { browser = await chromium.launch({ ...how, args }); break; } catch (e) { if (!how.channel) continue;
    console.log('FAILED no browser: run "npx --no-install playwright-core install chromium" in engine/, or install Google Chrome, or set CHROME=<path>'); process.exit(1); }
}
let code = 0, gpuSaid = false;
try {
  const page = await browser.newPage({ viewport: process.env.WIDE ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { console.log('pageerror:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' || /^LOG/.test(m.text())) console.log('page:', m.text()); });
  const open = async (qs) => {
    await within(page.goto(pathToFileURL(page0).href + qs), 60000, 'goto');   // C:\\... on Windows needs a real file URL
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 180000 * 2 });
    if (!gpuSaid) { gpuSaid = true;
      const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'none';
        const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); });
      console.log('GPU:', gpu);
      if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(gpu)) console.log('NOTE software rendering: no graphics card in use, so every frame is drawn by the CPU (10-60 s a frame). Stills and checks work; a whole film can take hours. On a computer with a graphics card, update its driver.'); }
  };
  const shot = async (t, f) => { await within(page.evaluate((t) => window.renderAt(t), t), 30000 * SLOW, 'render ' + t); await within(page.screenshot({ path: f, timeout: 0 }), 30000 * SLOW, 'screenshot ' + t); };
  if (mode === 'views') {
    fs.mkdirSync(out, { recursive: true });
    for (const v of arg.split(',')) {
      await open('?view=' + v + (arg2 ? '&' + arg2 : ''));
      const t0 = Date.now(); await shot(0, path.join(out, `v_${v}.png`));
      console.log('WROTE', path.join(out, `v_${v}.png`), Date.now() - t0, 'ms');
    }
  } else if (mode === 'stills') {
    fs.mkdirSync(out, { recursive: true }); await open('?film=1' + (Q ? '&' + Q : ''));
    for (const t of arg.split(',').map(Number)) { const f = path.join(out, `t_${t.toFixed(2)}.png`); console.log('still', t); await shot(t, f); console.log('WROTE', f); }
  } else if (mode === 'shotstills') {
    // 3 stills per shot (just after the cut, the middle, just before the next cut), from window.__SHOTS = [start times]
    fs.mkdirSync(out, { recursive: true }); await open('?film=1');
    const starts = await page.evaluate(() => window.__SHOTS || []), dur = await page.evaluate(() => window.DURATION);
    const only = arg ? arg.split(',').map(Number) : null;
    for (let i = 0; i < starts.length; i++) { if (only && !only.includes(i + 1)) continue;
      const a = starts[i], b = i + 1 < starts.length ? starts[i + 1] : dur;
      for (const [tag, t] of [['a', a + 0.04], ['b', (a + b) / 2], ['c', b - 0.05]]) { const f = path.join(out, `s${String(i + 1).padStart(2, '0')}${tag}_${t.toFixed(2)}.png`); await shot(t, f); }
      console.log('shot', i + 1, a.toFixed(2), '-', b.toFixed(2)); }
  } else if (mode === 'events') {
    await open('?film=1');
    const ev = await page.evaluate(() => ({ dur: window.DURATION, events: window.SFX_EVENTS || [] }));
    fs.writeFileSync(out, JSON.stringify(ev, null, 1)); console.log('WROTE', out, ev.events.length, 'events');
  } else if (mode === 'check') {
    await open('?film=1&check=1' + (Q ? '&' + Q : ''));
    const dur = await page.evaluate(() => window.DURATION), step = +(arg || 0.05), n = Math.floor(dur / step + 1e-6);
    let said = Date.now(); const runs = new Map(), motion = [], t0 = Date.now(), fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
    for (let i = 0; i <= n; i++) {
      const t = +(i * step).toFixed(3), r = await within(page.evaluate((t) => window.checkAt(t), t), 30000 * SLOW, 'check ' + t);
      motion.push({ t, ...r.motion });
      for (const h of r.hits) { const key = `${h.kind}|${h.a}|${h.b}|${h.ok || ''}`; let e = runs.get(key);
        if (!e) runs.set(key, (e = { ...h, times: [], max: 0, at: h.p }));
        e.times.push(t); if (h.d > e.max) { e.max = h.d; e.at = h.p; } }
      if (i % 100 === 0 || Date.now() - said > 20000) { said = Date.now(); console.log(`check t ${t.toFixed(2)} / ${dur.toFixed(2)}  ${((Date.now() - t0) / (i + 1)).toFixed(0)} ms/step`); }
    }
    const events = await page.evaluate(() => window.SFX_EVENTS || []);
    const hook = await page.evaluate(([m, e]) => window.hookCheck(m, e), [motion, events]);
    const rep = [...runs.values()].map((e) => { const r = []; for (const t of e.times) { const l = r[r.length - 1]; if (l && t - l[1] <= step * 1.5 + 1e-6) l[1] = t; else r.push([t, t]); }
      return { kind: e.kind, a: e.a, b: e.b, ok: e.ok, max_cm: +(e.max * 100).toFixed(1), at: e.at, ranges: r.map(([a, b]) => [a, b + step]) }; })
      .sort((x, y) => x.ranges[0][0] - y.ranges[0][0]);
    const bad = rep.filter((r) => !r.ok);
    fs.writeFileSync(out, JSON.stringify({ step, duration: dur, hook, problems: bad, allowed: rep.filter((r) => r.ok) }, null, 1));
    const ORDER = ['HOOK', 'GRIP', 'TOOL', 'HOLE', 'GAP', 'FACE', 'BODY', 'SELF', 'PROP', 'FLOOR', 'GLIDE', 'FLOAT', 'POP', 'VANISH'];
    console.log(`\nCHECK ${path.basename(page0)}: ${n + 1} steps every ${step} s, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const h of hook) console.log(`  FAIL HOOK   ${h}`);
    for (const k of ORDER) for (const r of bad.filter((r) => r.kind === k))
      console.log(`  FAIL ${k.padEnd(5)}  ${(r.a + '  ~  ' + r.b).padEnd(44)} ${r.kind === 'HOLE' || r.kind === 'FACE' ? '         ' : r.kind === 'TOOL' ? String(Math.round(Math.acos(Math.max(-1, 1 - r.max_cm / 100)) * 180 / Math.PI)).padStart(5) + ' deg' : String(r.max_cm).padStart(5) + ' cm'}   at ${r.ranges.map(([a, b]) => fmt(a) + (b - a > step * 1.01 ? '-' + fmt(b) : '')).join(', ')}`);
    for (const r of rep.filter((r) => r.ok)) console.log(`  ok   ${r.kind.padEnd(5)}  ${r.a}  ~  ${r.b}  (${r.ok})`);
    console.log(`${bad.length + hook.length} problem(s). WROTE ${out}`);
    if (bad.length + hook.length) code = 1;
  } else if (mode === 'film') {
    await open('?film=1' + (Q ? '&' + Q : ''));
    const n = Math.round(await page.evaluate(() => window.DURATION) * FPS);
    const f0 = arg ? +arg : 0, f1 = arg2 ? Math.min(+arg2, n) : n;
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const start = Date.now(); let said = Date.now();
    for (let i = f0; i < f1; i++) {
      await within(page.evaluate((t) => window.renderAt(t), i / FPS), 30000 * SLOW, 'frame ' + i);
      const buf = await within(page.screenshot({ type: 'png', timeout: 0 }), 30000 * SLOW, 'screenshot ' + i);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if ((i - f0) % 60 === 0 || Date.now() - said > 20000) { said = Date.now(); console.log(`frame ${i} (${f0}-${f1}) ${((Date.now() - start) / Math.max(1, i - f0)).toFixed(0)} ms/frame`); }
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    console.log('WROTE', out, f1 - f0, 'frames');
  }
} catch (e) { console.log('FAILED', e.message); code = 1; }
finally { await browser.close(); }
process.exit(code);
