#!/usr/bin/env node
/* 由 assets/icons/icon.svg 產生「加到主畫面」與分享預覽所需的全部圖檔。
   改了 icon.svg 之後重跑一次即可：

     node tools/make-icons.mjs
     node tools/make-icons.mjs --og     只重做分享預覽圖（曲目數變了的時候）

   分享預覽圖上的曲目數、版本數直接從資料檔數出來，不用手改。

   需要 Playwright（與測試共用：npm install）。分享預覽圖的中文用 Google Fonts，
   所以這一步要能連網。產出的檔案都會進版控，網站本身執行時不需要這支腳本。 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = (p) => path.join(root, "assets", p);
const svg = fs.readFileSync(out("icons/icon.svg"), "utf8");

// 全幅版本（iOS 與 Android 自適應圖示會自己裁圓角）：背景鋪滿，
// 音符縮小到安全區內——Android 可能把圖示裁成圓形，只保證中央 80% 看得到。
const fullBleed = (scale) => svg
  .replace('rx="112"', 'rx="0"')
  .replace(/<g fill="#f7f5f1" transform="([^"]+)">/,
    (_, t) => `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><g fill="#f7f5f1" transform="${t}">`)
  .replace("</svg>", "</g></svg>");

const ogOnly = process.argv.includes("--og");

// 照 index.html 的順序載入全部資料檔，數出四個區塊的曲目與版本
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const win = { COURSES: {} };
for (const m of html.matchAll(/<script src="(assets\/[^"]+)"><\/script>/g)) {
  if (/app\.js$|vendor\//.test(m[1])) continue;
  new Function("window", fs.readFileSync(path.join(root, m[1]), "utf8"))(win);
}
const allWorks = [win.WORKS, ...["taiwan", "jazz", "kids"].map((c) => (win.COURSES[c] || {}).works || {})];
const nWorks = allWorks.reduce((a, w) => a + Object.keys(w).length, 0);
const nVers = allWorks.reduce((a, w) => a + Object.values(w).reduce((b, x) => b + (x.versions || []).length, 0), 0);
const K = win.COURSES.kids;
const nKidsUnits = K.weeks.length;
console.log(`資料：${nWorks} 首曲目、${nVers} 個版本；學齡前專區 ${nKidsUnits} 個單元`);

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();

async function png(markup, size, file, transparent) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`);
  await page.screenshot({ path: out(file), omitBackground: !!transparent });
  console.log("  " + file);
}

if (!ogOnly) {
  console.log("圖示：");
  await png(svg, 32, "icons/favicon-32.png", true);
  await png(svg, 192, "icons/icon-192.png", true);
  await png(svg, 512, "icons/icon-512.png", true);
  await png(fullBleed(0.78), 512, "icons/maskable-512.png");
  await png(fullBleed(0.84), 180, "icons/apple-touch-icon.png");
}

// 分享預覽圖（LINE、Facebook 貼網址時出現的那張卡片），1200×630 是兩者共通的比例。
// 字要大：LINE 聊天室裡這張圖常常只顯示成手機寬度的一半。
console.log("分享預覽：");
await page.setViewportSize({ width: 1200, height: 630 });
const FONTS = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700&family=Noto+Serif+TC:wght@700&display=swap">`;
const CSS = `
  html,body{margin:0}
  body{width:1200px;height:630px;background:#f7f5f1;color:#22201d;display:flex;align-items:center;
    gap:64px;padding:0 90px;box-sizing:border-box;font-family:"Noto Sans TC",sans-serif;
    border-bottom:14px solid #8a5a2b}
  .ic{flex:none;width:220px;height:220px}
  .ic svg{width:100%;height:100%;display:block}
  h1{font-family:"Noto Serif TC",serif;font-weight:700;font-size:100px;line-height:1.1;margin:0 0 20px;color:#22201d}
  .sub{font-size:38px;font-weight:700;color:#8a5a2b;line-height:1.38}
  .meta{font-size:29px;font-weight:500;color:#6d6760;margin-top:20px;line-height:1.4}`;
async function og(body, file) {
  await page.setContent(FONTS + "<style>" + CSS + "</style>" + body);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  await page.screenshot({ path: out(file) });
  console.log("  " + file);
}
await og(`<div class="ic">${svg}</div>
<div>
  <h1>聆聽課程</h1>
  <div class="sub">古典音樂 24 週 · 台灣傳統音樂 8 單元<br>爵士樂 12 單元 · 學齡前專區 ${nKidsUnits} 單元</div>
  <div class="meta">${nWorks} 首曲目 · ${nVers} 個版本推薦<br>KKBOX／YouTube 一鍵開啟 · 免費、免註冊</div>
</div>`, "og-image.png");
// 專區自己的分享圖：傳到家族群組時，阿公阿嬤第一眼看到的是「給小小孩的」，不是古典音樂課
await og(`<div class="ic">${svg}</div>
<div>
  <h1>學齡前<br>音樂專區</h1>
  <div class="sub">0–6 歲 · 大人陪著一起唱、一起玩</div>
  <div class="meta">${nKidsUnits} 個單元 · 每天 10 分鐘 · 不用懂音樂<br>阿公阿嬤也能用 · 免費、免註冊</div>
</div>`, "og-kids.png");

await browser.close();
