#!/usr/bin/env node
/**
 * Deterministic 1080x1920 @ 60fps 9:16 Promo Video Capture for Chop the Tree (砍树).
 * Runs the real live Three.js game in Playwright Chromium with Apple Metal GPU,
 * steps exact 1/60s frames, and pipes lossless PNGs directly to ffmpeg.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/homebrew/lib/node_modules/playwright/index.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(HERE, '..');
const OUT_DIR = path.join(HERE, 'output');
const KEYFRAMES_DIR = path.join(OUT_DIR, 'keyframes');
fs.mkdirSync(KEYFRAMES_DIR, { recursive: true });

const CSS_W = 540;
const CSS_H = 960;
const DPR = 2; // 1080 x 1920 crisp 9:16
const FPS = 60;
const DT = 1 / FPS;
const PORT = 5218;
const VIDEO_RAW = path.join(OUT_DIR, 'video-raw.mp4');
const EVENTS_JSON = path.join(OUT_DIR, 'events.json');
const THUMB_PNG = path.join(OUT_DIR, 'thumbnail-1080x1920.png');

function startViteServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn('npx', ['vite', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
      cwd: PROJECT_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let started = false;
    const onOut = (chunk) => {
      const s = chunk.toString();
      if (!started && (s.includes(`:${PORT}`) || s.includes('ready in'))) {
        started = true;
        setTimeout(() => resolve(proc), 350);
      }
    };
    proc.stdout.on('data', onOut);
    proc.stderr.on('data', onOut);
    proc.on('exit', (code) => {
      if (!started) reject(new Error(`Vite exited early with code ${code}`));
    });
    setTimeout(() => {
      if (!started) resolve(proc);
    }, 5000);
  });
}

function startFfmpeg(outPath) {
  const args = [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(FPS), '-i', '-',
    '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '13', '-profile:v', 'high', '-level', '4.2',
    '-movflags', '+faststart', '-an', outPath,
  ];
  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'pipe'] });
  let err = '';
  proc.stderr.on('data', (d) => (err += d.toString()));
  const done = new Promise((resolve) => proc.on('close', (code) => resolve({ code, err })));
  return { proc, done };
}

async function writeFrameToFfmpeg(proc, buf) {
  if (!proc.stdin.write(buf)) {
    await new Promise((r) => proc.stdin.once('drain', r));
  }
}

const OVERLAY_CSS = `
#promo-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 40;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", sans-serif;
}
.promo-opening {
  position: absolute;
  top: 10%;
  left: 50%;
  transform: translate(-50%, 0) scale(1.1);
  opacity: 0;
  text-align: center;
  width: 86%;
}
.promo-opening-card {
  display: inline-block;
  padding: 15px 28px 16px;
  border-radius: 18px;
  border: 1.5px solid rgba(244, 214, 152, 0.52);
  background: rgba(18, 26, 17, 0.72);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.45);
}
.promo-opening-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.34em;
  color: #e9c983;
  margin-bottom: 5px;
}
.promo-opening-title {
  font-size: 36px;
  font-weight: 900;
  letter-spacing: 0.16em;
  text-indent: 0.16em;
  color: #fff8ea;
  text-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
  line-height: 1.15;
}
.promo-opening-sub {
  margin-top: 7px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: rgba(242, 233, 212, 0.88);
}
.promo-caption {
  position: absolute;
  top: 8.5%;
  left: 50%;
  transform: translate(-50%, 0);
  opacity: 0;
  padding: 10px 22px;
  border-radius: 999px;
  border: 1.5px solid rgba(244, 214, 152, 0.48);
  background: rgba(18, 26, 17, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #fff8ea;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-indent: 0.1em;
  white-space: nowrap;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.4);
}
.promo-caption.climax {
  border-color: rgba(242, 176, 86, 0.78);
  background: rgba(34, 22, 12, 0.8);
  color: #ffefc8;
}
.promo-bottom-pill {
  position: absolute;
  bottom: 7%;
  left: 50%;
  transform: translate(-50%, 0);
  opacity: 0;
  padding: 8px 18px;
  border-radius: 999px;
  background: rgba(16, 23, 15, 0.56);
  border: 1px solid rgba(255, 246, 224, 0.22);
  color: rgba(255, 249, 234, 0.9);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  white-space: nowrap;
}
.promo-endcard {
  position: absolute;
  inset: 0;
  opacity: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 26px;
  background: radial-gradient(circle at 50% 40%, #2b3a24 0%, #141c12 72%, #0c120b 100%);
  text-align: center;
}
.promo-end-badge {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.32em;
  color: #dfc17f;
  margin-bottom: 12px;
}
.promo-end-title {
  font-size: 48px;
  font-weight: 900;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  color: #fff8ea;
  text-shadow: 0 6px 24px rgba(0, 0, 0, 0.55);
  line-height: 1.15;
}
.promo-end-en {
  margin-top: 8px;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.3em;
  color: #dfc17f;
}
.promo-end-line {
  width: 68%;
  height: 2px;
  margin: 22px 0;
  background: linear-gradient(90deg, transparent, rgba(235, 202, 134, 0.78), transparent);
}
.promo-end-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
  max-width: 88%;
}
.promo-end-tag {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(235, 202, 134, 0.45);
  background: rgba(235, 202, 134, 0.11);
  color: #f6ebd4;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
}
.promo-end-cta {
  margin-top: 26px;
  padding: 13px 22px;
  border-radius: 12px;
  border: 1.5px solid #e6c680;
  background: rgba(230, 198, 128, 0.16);
  color: #fff8e8;
  font-family: ui-monospace, Menlo, monospace;
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
}
.promo-end-hint {
  margin-top: 12px;
  font-size: 13px;
  color: rgba(238, 228, 206, 0.78);
  letter-spacing: 0.12em;
}
`;

const OVERLAY_HTML = `
<div id="promo-overlay">
  <div id="promo-opening" class="promo-opening">
    <div class="promo-opening-card">
      <div class="promo-opening-kicker">FIRST-PERSON ZEN CHOPPING</div>
      <div class="promo-opening-title">砍 树</div>
      <div class="promo-opening-sub">无积分 · 纯解压 · 第一人称伐木</div>
    </div>
  </div>
  <div id="promo-caption" class="promo-caption"></div>
  <div id="promo-bottom" class="promo-bottom-pill"></div>
  <div id="promo-endcard" class="promo-endcard">
    <div class="promo-end-badge">WEB 3D · 手机电脑直玩</div>
    <div class="promo-end-title">砍 树</div>
    <div class="promo-end-en">CHOP THE TREE</div>
    <div class="promo-end-line"></div>
    <div class="promo-end-tags">
      <span class="promo-end-tag">左右任意高度横砍</span>
      <span class="promo-end-tag">真实切口与木刺断裂</span>
      <span class="promo-end-tag">长按连砍 · 震动晃动</span>
      <span class="promo-end-tag">无积分纯解压</span>
    </div>
    <div class="promo-end-cta">wantlvm-lab.github.io/chop-the-tree</div>
    <div class="promo-end-hint">打开链接 · 挥斧开砍</div>
  </div>
</div>
`;

async function main() {
  console.log('[promo] Starting local Vite server...');
  const vite = await startViteServer();

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--ignore-gpu-blocklist',
      '--enable-gpu',
      '--use-angle=metal',
      '--autoplay-policy=no-user-gesture-required',
      '--hide-scrollbars',
    ],
  });

  const ff = startFfmpeg(VIDEO_RAW);
  const customEvents = [];

  try {
    const ctx = await browser.newContext({
      viewport: { width: CSS_W, height: CSS_H },
      deviceScaleFactor: DPR,
      isMobile: false,
      hasTouch: false,
      locale: 'zh-CN',
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('[pageerror]', e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') console.error('[console.error]', m.text());
    });

    await page.goto(`http://127.0.0.1:${PORT}/?promo=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__promoApi && window.__promoApi.ready), { timeout: 60000 });
    console.log('[promo] Game ready in deterministic 9:16 promo mode!');

    await page.addStyleTag({ content: OVERLAY_CSS });
    await page.evaluate((html) => {
      const wrap = document.createElement('div');
      wrap.innerHTML = html;
      document.body.appendChild(wrap.firstElementChild);
    }, OVERLAY_HTML);

    const cdp = await ctx.newCDPSession(page);
    let frame = 0;
    let simTime = 0;

    async function setOverlay(s) {
      await page.evaluate((st) => {
        const opening = document.getElementById('promo-opening');
        const cap = document.getElementById('promo-caption');
        const bot = document.getElementById('promo-bottom');
        const end = document.getElementById('promo-endcard');
        if (opening) {
          opening.style.opacity = String(st.openingOpacity ?? 0);
          opening.style.transform = `translate(-50%, 0) scale(${st.openingScale ?? 1})`;
        }
        if (cap) {
          cap.style.opacity = String(st.captionOpacity ?? 0);
          if (st.captionText !== undefined) cap.textContent = st.captionText;
          cap.classList.toggle('climax', Boolean(st.climax));
        }
        if (bot) {
          bot.style.opacity = String(st.bottomOpacity ?? 0);
          if (st.bottomText !== undefined) bot.textContent = st.bottomText;
        }
        if (end) {
          end.style.opacity = String(st.endOpacity ?? 0);
        }
      }, s);
    }

    async function capturePng() {
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        clip: { x: 0, y: 0, width: CSS_W, height: CSS_H, scale: DPR },
      });
      return Buffer.from(shot.data, 'base64');
    }

    async function runFrames(count, perFrameFn = null) {
      let st = null;
      for (let i = 0; i < count; i++) {
        if (perFrameFn) await perFrameFn(i, count, simTime);
        st = await page.evaluate((dt) => window.__promoApi.step(dt), DT);
        simTime += DT;
        const buf = await capturePng();
        await writeFrameToFfmpeg(ff.proc, buf);
        frame++;
        if (frame % 120 === 0) {
          console.log(`[promo] frame ${frame} (t=${simTime.toFixed(2)}s) tree=${st.species} phase=${st.phase}`);
        }
      }
      return st;
    }

    async function doChop(side, hitY, waitFrames = 26, saveKey = null, saveThumb = false) {
      await page.evaluate(({ s, y }) => window.__promoApi.chop(s, y), { s: side, y: hitY });
      let lastSt = null;
      for (let i = 0; i < waitFrames; i++) {
        lastSt = await page.evaluate((dt) => window.__promoApi.step(dt), DT);
        simTime += DT;
        const buf = await capturePng();
        await writeFrameToFfmpeg(ff.proc, buf);
        if (saveKey && i === 12) fs.writeFileSync(path.join(KEYFRAMES_DIR, `${saveKey}.png`), buf);
        if (saveThumb && i === 12) fs.writeFileSync(THUMB_PNG, buf);
        frame++;
      }
      return lastSt;
    }

    async function waitUntilChopping(maxFrames = 220, caption = '', bottom = '', climax = false, saveKeyOnFall = null) {
      let savedFall = false;
      for (let i = 0; i < maxFrames; i++) {
        const st = await page.evaluate((dt) => window.__promoApi.step(dt), DT);
        simTime += DT;
        const fade = Math.min(1, i / 18);
        await setOverlay({
          openingOpacity: 0,
          captionOpacity: caption ? fade : 0,
          captionText: caption,
          climax,
          bottomOpacity: bottom ? fade : 0,
          bottomText: bottom,
          endOpacity: 0,
        });
        const buf = await capturePng();
        await writeFrameToFfmpeg(ff.proc, buf);
        if (saveKeyOnFall && !savedFall && st.severed && st.fallAngle >= 0.48) {
          savedFall = true;
          fs.writeFileSync(path.join(KEYFRAMES_DIR, `${saveKeyOnFall}.png`), buf);
        }
        frame++;
        if (st.phase === 'chopping' && !st.severed && i > 20) return st;
      }
      return null;
    }

    // =========================================================================
    // SHOT 1 (0.0s - 5.2s): OPENING TITLE + SUNLIT PINE 3-CHOP FELL!
    // =========================================================================
    customEvents.push({ t: 0.05, type: 'titleIn' });
    await runFrames(54, async (i) => {
      const t = Math.min(1, i / 12);
      const scale = 1.12 - 0.12 * (1 - Math.pow(1 - t, 3));
      await setOverlay({
        openingOpacity: t,
        openingScale: scale,
        bottomOpacity: t,
        bottomText: '← 左右横滑 · 点按或长按砍树 →',
      });
    });

    // Fade opening softly while landing first left->right and right->left chops
    await setOverlay({ openingOpacity: 0, captionOpacity: 1, captionText: '左右横砍 · 真实 V 型切口', bottomOpacity: 0.9, bottomText: '从左往右 / 从右往左 皆可下斧' });
    await doChop('left', 1.04, 24, '01_pine_left');
    await doChop('right', 1.04, 24);
    await doChop('left', 1.04, 22); // Severs pine!

    // Watch pine crack, topple, crash, and stride naturally up to Woodland Oak!
    await waitUntilChopping(240, '大树小树各不相同', '顺着林间小路走近下一棵', false, '02_pine_fall');

    // =========================================================================
    // SHOT 2: WOODLAND OAK — ARBITRARY HEIGHT MULTI-NOTCH CHOPPING!
    // =========================================================================
    await setOverlay({ captionOpacity: 1, captionText: '任意高度自由下斧', bottomOpacity: 0.92, bottomText: '高处留缺口 · 低处直接砍断' });
    await doChop('left', 1.62, 23);  // High left notch!
    await doChop('right', 1.62, 23, '03_oak_high_notch'); // High right notch!
    await doChop('left', 0.72, 22);  // Now chop LOW!
    await doChop('right', 0.72, 22);
    await doChop('left', 0.72, 22);
    await doChop('right', 0.72, 22);
    await doChop('left', 0.72, 22);
    await doChop('right', 0.72, 20); // Snaps cleanly at LOW cut while high notch stays on falling trunk!

    await waitUntilChopping(240, '一斧到底 · 断口木刺崩裂', '细树两三斧即断', false, '04_oak_fall');

    // =========================================================================
    // SHOT 3: SLENDER SILVER BIRCH — 2-HIT WHIPPY SNAP!
    // =========================================================================
    await setOverlay({ captionOpacity: 1, captionText: '细白桦 · 两斧利落砍断', bottomOpacity: 0.9, bottomText: '树干弹性晃动 · 震落漫天枝叶' });
    await doChop('right', 1.06, 23);
    await doChop('left', 1.06, 20); // Instant 2-hit snap!

    await waitUntilChopping(240, '巨型古杉 · 长按连砍震撼倒地', '重斧咬木顿帧 + 机身震感', true, '05_birch_fall');

    // =========================================================================
    // SHOT 4: CLIMAX — ANCIENT REDWOOD RAPID LONG-PRESS COMBO & EARTHQUAKE CRASH!
    // =========================================================================
    await setOverlay({ captionOpacity: 1, captionText: '巨型古杉 · 长按连砍', climax: true, bottomOpacity: 0.92, bottomText: '按住任意一侧即可持续挥斧' });
    for (let k = 0; k < 10; k++) {
      const side = k < 4 ? 'left' : k < 8 ? 'right' : k % 2 === 0 ? 'left' : 'right';
      const st = await doChop(side, 1.04, 21, k === 7 ? '06_redwood_deep' : null, k === 7);
      if (st && st.severed) break;
    }

    // Watch the colossal redwood groan, snap, topple dramatically, and crash with huge dust & leaves!
    let redwoodFallSaved = false;
    for (let i = 0; i < 125; i++) {
      const st = await page.evaluate((dt) => window.__promoApi.step(dt), DT);
      simTime += DT;
      const fadeCap = i > 75 ? Math.max(0, 1 - (i - 75) / 28) : 1;
      await setOverlay({
        captionOpacity: fadeCap,
        captionText: '轰 然 倒 地',
        climax: true,
        bottomOpacity: 0,
        endOpacity: 0,
      });
      const buf = await capturePng();
      await writeFrameToFfmpeg(ff.proc, buf);
      if (!redwoodFallSaved && st.fallAngle >= 0.55) {
        redwoodFallSaved = true;
        fs.writeFileSync(path.join(KEYFRAMES_DIR, '07_redwood_fall.png'), buf);
        // Also use dramatic redwood snap frame as hero thumbnail if crisp!
        fs.writeFileSync(THUMB_PNG, buf);
      }
      frame++;
    }

    // =========================================================================
    // SHOT 5: CLEAN WOODLAND END CARD CTA (2.4s)
    // =========================================================================
    customEvents.push({ t: simTime, type: 'endCard' });
    await runFrames(144, async (i) => {
      const fadeIn = Math.min(1, i / 26);
      await setOverlay({
        openingOpacity: 0,
        captionOpacity: 0,
        bottomOpacity: 0,
        endOpacity: fadeIn,
      });
      if (i === 90) {
        const buf = await capturePng();
        fs.writeFileSync(path.join(KEYFRAMES_DIR, '08_endcard.png'), buf);
      }
    });

    const gameEvents = await page.evaluate(() => window.__promoApi.getEvents());
    const allEvents = [...gameEvents, ...customEvents].sort((a, b) => a.t - b.t);
    fs.writeFileSync(
      EVENTS_JSON,
      JSON.stringify({ fps: FPS, totalFrames: frame, durationSec: frame / FPS, events: allEvents }, null, 2)
    );
    console.log(`[promo] Captured ${frame} frames (${(frame / FPS).toFixed(2)}s), ${allEvents.length} audio events.`);
  } finally {
    ff.proc.stdin.end();
    const res = await ff.done;
    if (res.code !== 0) {
      console.error('[promo] ffmpeg failed:', res.err);
      process.exitCode = 1;
    } else {
      console.log('[promo] Raw video encoded:', VIDEO_RAW);
    }
    await browser.close();
    vite.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
