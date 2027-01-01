#!/usr/bin/env node
/* 回歸測試：在真的瀏覽器裡把整個網站點過一遍。

     npm install          # 第一次：裝 Playwright（只有測試用得到，網站本身零相依）
     npx playwright install chromium
     npm test

   已經有 Chromium 的環境可以用 CHROME_PATH 指定，不必另外下載：
     CHROME_PATH=/path/to/chrome npm test

   全部通過時結束碼為 0，任何一項失敗為 1。每一項都寫成「使用者會遇到什麼」，
   失敗時看名稱就知道哪裡壞了。

   為什麼要自己起一個伺服器：離線快取（sw.js）只能在 http(s) 上運作，
   用 file:// 直接開檔測不到「加到主畫面之後斷網還能用」這件事。 */
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
let section = "";
const ok = (name, pass, detail) => {
  results.push({ section, name, pass: !!pass, detail: detail === undefined ? "" : String(detail) });
};
const group = (s) => { section = s; };

/* ---------- 靜態伺服器 ---------- */
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon"
};
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const U = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36"
};
async function page(opts = {}) {
  const ctx = await browser.newContext(Object.assign(
    { viewport: { width: 1180, height: 900 }, serviceWorkers: "block" }, opts.mobile
      ? { viewport: { width: opts.width || 390, height: 844 }, isMobile: true, hasTouch: true } : {},
    opts.ctx || {}));
  const p = await ctx.newPage();
  p.errors = [];
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") p.errors.push(m.text()); });
  if (opts.state) await ctx.addInitScript((s) => {
    if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("cmc.v1", JSON.stringify(s)); sessionStorage.setItem("__seeded", "1"); }
  }, opts.state);
  return p;
}
async function go(p, hash) {
  await p.goto(U + (hash || ""));
  await p.waitForSelector("#content .card");
  await p.waitForTimeout(120);
}
const visible = (sel) => [...document.querySelectorAll(sel)]
  .filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })).length;

/* ---------- A. 資料與打包 ---------- */
group("資料與打包");
try {
  const out = execFileSync(process.execPath, [path.join(ROOT, "build.js")], { cwd: ROOT, encoding: "utf8" });
  ok("build.js 通過全部資料驗證並產出單一檔案版", /dist\/index\.html/.test(out));
} catch (e) {
  ok("build.js 通過全部資料驗證並產出單一檔案版", false, (e.stdout || "") + (e.stderr || ""));
}

/* ---------- B. 每一頁都能正常顯示 ---------- */
group("每一頁都能正常顯示");
{
  const p = await page();
  await go(p, "");
  // 課程清單從切換器讀，不寫死——以後再加一門課，這段測試不用改
  const courses = await p.$$eval(".cswitch [data-course]", (b) => b.map((x) => x.getAttribute("data-course")));
  // 專區（學齡前）不在三門課的切換列上，另有一顆按鈕——每一頁照樣要走過
  const zones = await p.$$eval(".zbtn[data-course]", (b) => b.map((x) => x.getAttribute("data-course")));
  const views = [], navCount = {};
  for (const cid of courses.concat(zones)) {
    const base = cid === "classical" ? "#" : "#" + cid + "/";
    await go(p, cid === "classical" ? "" : "#" + cid);
    const nav = await p.$$eval("#nav [data-go]", (b) => b.map((x) => x.getAttribute("data-go")));
    navCount[cid] = nav.length;
    [...new Set(nav)].forEach((v) => views.push(v === "home" ? (cid === "classical" ? "" : "#" + cid) : base + v));
  }
  ok(`三門課都在：${courses.join("、")}`, courses.join() === "classical,taiwan,jazz", courses.join());
  ok(`學齡前專區在切換列下方另有一顆按鈕：${zones.join("、")}`, zones.join() === "kids", zones.join());
  ok("每門課的導覽列都列出頁面", navCount.classical > 30 && navCount.taiwan > 12 && navCount.jazz > 16 && navCount.kids > 12, JSON.stringify(navCount));

  const blank = [], literal = [];
  for (const v of views) {
    await p.goto(U + v);
    const has = await p.waitForSelector("#content .card", { timeout: 4000 }).then(() => true).catch(() => false);
    if (!has) { blank.push(v); continue; }
    // 資料裡的 <b> 被跳脫成字面文字時，畫面上會直接看到 "<b>"
    if (await p.evaluate(() => /<\/?(b|i|br|code|span|div)>/i.test(document.querySelector("#content").innerText))) literal.push(v);
  }
  ok(`全部 ${views.length} 個檢視都有內容`, !blank.length, blank.join(" "));
  ok("沒有任何頁面把 HTML 標籤當成文字顯示出來", !literal.length, literal.join(" "));
  ok("瀏覽全部頁面時沒有任何程式錯誤", !p.errors.length, p.errors.slice(0, 3).join(" | "));

  const m = await page({ mobile: true });
  const over = [];
  for (const v of views) {
    await m.goto(U + v); await m.waitForSelector("#content .card");
    const o = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (o > 1) over.push(`${v}:${o}px`);
  }
  ok("手機（390px）上每一頁都不會左右晃", !over.length, over.slice(0, 5).join(" "));
  await p.context().close(); await m.context().close();
}

/* ---------- C. 曲目卡片：簡單版先、細節點開 ---------- */
group("曲目卡片");
{
  const p = await page();
  await go(p, "#week-1");
  await p.click(".work .ttl"); await p.waitForTimeout(150);
  const card = await p.evaluate(() => {
    const w = document.querySelector(".work.open") || document.querySelector(".work");
    const vis = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    let chars = 0;
    const tw = document.createTreeWalker(w.querySelector(".workbd") || w, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) if (vis(tw.currentNode.parentElement)) chars += tw.currentNode.textContent.replace(/\s+/g, "").length;
    return {
      top: w.querySelectorAll(".vlist.top > li").length,
      plays: [...w.querySelectorAll("a.play")].filter(vis).length,
      folds: [...w.querySelectorAll(":scope .workbd > details.fold > summary")].map((s) => s.innerText.replace(/\s+/g, " ").trim()),
      open: w.querySelectorAll(".workbd > details.fold[open]").length,
      vmore: w.querySelectorAll("details.vmore [data-copy]").length,
      chars
    };
  });
  ok("展開曲目後只看到一個建議首選版本", card.top === 1, card.top);
  ok("預設可見的播放按鈕只有兩個（KKBOX＋YouTube）", card.plays === 2, card.plays);
  ok("任務、背景、其他版本、對照表四個摺疊列都在", card.folds.length >= 4, card.folds.join(" / "));
  ok("摺疊列預設全部收起", card.open === 0, card.open);
  ok("任務摺疊列直接寫出還剩幾項", /還有 \d+ 項/.test(card.folds[0] || ""), card.folds[0]);
  ok("展開一首曲目時畫面上的字 ≤ 320 字", card.chars <= 320, card.chars + " 字");
  ok("搜尋字串與複製按鈕降級到 ⋯ 裡，但沒有消失", card.vmore > 0, card.vmore);

  const sumAfter = async () => p.$eval(".work .workbd > details.f-task > summary", (s) => s.innerText.replace(/\s+/g, " "));
  await p.$$eval(".work .workbd > details.f-task input[type=checkbox]", (bs) => bs.forEach((b) => { if (!b.checked) b.click(); }));
  ok("勾完全部任務後，摺疊列變成「已完成」", /已完成/.test(await sumAfter()), await sumAfter());
  await p.$$eval(".work .workbd > details.f-task input[type=checkbox]", (bs) => bs[0].click());
  ok("取消勾選後恢復「還有 N 項」", /還有 1 項/.test(await sumAfter()), await sumAfter());
  ok("在曲目卡片上勾的任務，與本週任務總覽同步", await p.evaluate(() => {
    const k = document.querySelector(".work .workbd > details.f-task input[data-task]:checked").getAttribute("data-task");
    return [...document.querySelectorAll(`input[data-task="${k}"]`)].every((x) => x.checked);
  }));

  await go(p, "");
  const tw = await p.evaluate(() => {
    const c = document.querySelector(".thisweek");
    const vis = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    let chars = 0;
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) if (vis(w.currentNode.parentElement)) chars += w.currentNode.textContent.replace(/\s+/g, "").length;
    const f = c.querySelector("details.f-task");
    return { fold: !!f, open: f && f.open, sum: f && f.querySelector("summary").innerText, plays: [...c.querySelectorAll("a.play")].filter(vis).length, chars };
  });
  ok("首頁「本週」卡片的任務也收成摺疊列，預設收起", tw.fold && !tw.open);
  ok("「本週」卡片摺疊列寫出還剩幾項", /還有 1 項/.test(tw.sum || ""), tw.sum);
  ok("「本週」卡片有兩個播放按鈕、字數 ≤ 200", tw.plays === 2 && tw.chars <= 200, `${tw.plays} 個、${tw.chars} 字`);
  await p.context().close();
}

/* ---------- D. 參考頁 ---------- */
group("參考頁");
{
  const p = await page({ mobile: true });
  for (const [h, n] of [["#taiwan/p-search", 9], ["#taiwan/p-cross", 6], ["#taiwan/p-manner", 5], ["#p-kkbox", 4], ["#p-inst", 5]]) {
    await go(p, h);
    const c = await p.$$eval("#content details.fold", (d) => d.length);
    ok(`${h} 有 ${n} 個以上的摺疊列`, c >= n, c);
  }
  await go(p, "#p-orch");
  const orch = await p.evaluate(() => ({
    families: [...document.querySelectorAll("#p-orch > .fold > summary")].map((s) => s.innerText),
    shown: [...document.querySelectorAll("#p-orch .instrow")].filter((e) => e.checkVisibility({ checkVisibilityCSS: true })).length,
    h: document.body.scrollHeight
  }));
  ok("樂器圖鑑：摘要列寫出組內樂器名，可以當目錄用", /小提琴、中提琴、大提琴、低音提琴/.test(orch.families[0] || ""), orch.families[0]);
  ok("樂器圖鑑：收起時看不到任何樂器說明，整頁 < 2000px", orch.shown === 0 && orch.h < 2000, `${orch.shown} 列、${orch.h}px`);
  await p.evaluate(() => { document.querySelector("#p-orch > .fold").open = true; });
  await p.waitForTimeout(100);
  ok("樂器圖鑑：點開弦樂後出現四件樂器各三列說明", await p.evaluate(() =>
    [...document.querySelectorAll("#p-orch .instrow")].filter((e) => e.checkVisibility({ checkVisibilityCSS: true })).length === 12));
  ok("樂器圖鑑：說明列沒有被另一頁的樣式加上邊框（類名衝突）", await p.evaluate(() =>
    getComputedStyle(document.querySelector("#p-orch .instcard .instrow")).borderTopWidth === "0px"));
  await go(p, "#taiwan/p-inst");
  ok("樂器辨識：七件樂器各自收合，線稿留在外面當索引", await p.evaluate(() =>
    document.querySelectorAll("#p-inst .instfold").length === 7 &&
    [...document.querySelectorAll("#p-inst .instfold > summary .instfig")].every((e) => e.checkVisibility())));
  await go(p, "#taiwan/unit-8");
  ok("單元 8 的「沒有涵蓋的東西」收起來了", await p.evaluate(() =>
    [...document.querySelectorAll("details.fold")].some((f) => /沒有涵蓋/.test(f.querySelector("summary").innerText) && !f.open)));
  await p.context().close();
}

/* ---------- E. 網址與上一頁 ---------- */
group("網址與上一頁");
{
  const p = await page();
  const h2s = () => p.$$eval("#content .card h2", (h) => h.map((x) => x.textContent).join(" ／ "));
  for (const [h, want] of [["#taiwan/p-inst", "樂器辨識"], ["#p-inst", "樂器的演變"], ["#taiwan", "台灣傳統音樂聆聽課程"], ["#p-inst", "樂器的演變"]]) {
    await go(p, h);
    ok(`兩門課同名的頁面切換正確：${h}`, (await h2s()).includes(want), (await h2s()).slice(0, 30));
  }
  // 直接從台灣課的網址開啟，再換到古典課的同名頁（啟動時沒記錄所屬課程會失敗）
  const q = await page();
  await go(q, "#taiwan/p-inst");
  await q.evaluate(() => { location.hash = "#p-inst"; }); await q.waitForTimeout(250);
  ok("從台灣課網址直接開啟後，換到古典課同名頁會重新顯示", (await q.$eval("#content .card h2", (e) => e.textContent)).includes("樂器的演變"));
  await go(p, "#no-such-page");
  ok("不存在的網址回到首頁，不會白畫面", await p.$$eval(".thisweek", (x) => x.length === 1));
  await go(p, "#week-3"); await go(p, "#week-7");
  await p.goBack(); await p.waitForTimeout(250);
  ok("瀏覽器的「上一頁」回到前一週", (await p.$eval("#content .card h2", (e) => e.textContent)).includes("第 3 週"));
  await p.context().close(); await q.context().close();
}

/* ---------- F. 字級 ---------- */
group("字級");
{
  const STEPS = [[1, "15.5px"], [1.15, "17.825px"], [1.3, "20.15px"], [1.5, "23.25px"], [1.75, "27.125px"]];
  for (const [f, want] of STEPS) {
    const p = await page({ state: { fs: f } });
    await go(p, "");
    const got = await p.evaluate(() => getComputedStyle(document.body).fontSize);
    ok(`字級 ×${f}：內文 ${want}`, got === want, got);
    await p.context().close();
  }
  const bad = [];
  for (const w of [320, 390]) for (const [f] of STEPS) {
    const p = await page({ mobile: true, width: w, state: { fs: f } });
    for (const v of ["", "#week-1", "#week-4", "#p-orch", "#taiwan/unit-1", "#p-glossary", "#jazz", "#jazz/unit-3", "#jazz/p-inst", "#p-live", "#p-artists"]) {
      await go(p, v);
      const o = await p.evaluate(() => {
        const de = document.documentElement;
        const wide = [...document.querySelectorAll("body *")].filter((e) => {
          if (e.closest(".tw,.drawer,.scrim,.side,.skip")) return false;
          const b = e.getBoundingClientRect();
          return b.width > 0 && b.right > de.clientWidth + 1;
        }).length;
        return de.scrollWidth - de.clientWidth + wide;
      });
      if (o > 1) bad.push(`${w}px×${f}${v}`);
    }
    await p.context().close();
  }
  ok("五個字級在 320／390px 手機上都不會撐破版面", !bad.length, bad.slice(0, 5).join(" "));

  const p = await page({ mobile: true, state: { fs: 1.3 } });
  await go(p, "");
  await p.click("#setBtn"); await p.waitForTimeout(300);
  const s = await p.evaluate(() => ({
    n: document.querySelectorAll(".fsbtn").length,
    first: document.querySelector("#drawer h3").textContent.trim(),
    on: (document.querySelector(".fsbtn.on") || {}).textContent,
    tall: [...document.querySelectorAll(".fsbtn")].every((e) => e.getBoundingClientRect().height >= 48)
  }));
  ok("設定面板第一項就是字級，五顆按鈕", s.n === 5 && s.first === "字級", `${s.first}／${s.n}`);
  ok("目前的字級有標記出來", (s.on || "").trim() === "特大", s.on);
  ok("字級按鈕觸控範圍 ≥ 48px", s.tall);
  await p.click('.fsbtn[data-fs="1.75"]'); await p.waitForTimeout(150);
  ok("按下去立刻生效", (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === "27.125px");
  await p.reload(); await p.waitForSelector(".card");
  ok("重新整理後字級還在", (await p.evaluate(() => getComputedStyle(document.body).fontSize)) === "27.125px");
  await p.context().close();
}

/* ---------- G. 鍵盤與觸控 ---------- */
group("鍵盤與觸控");
{
  const p = await page();
  await go(p, "");
  await p.keyboard.press("Tab");
  ok("第一下 Tab 出現「跳到主內容」", (await p.evaluate(() => document.activeElement.textContent)) === "跳到主內容");
  await p.keyboard.press("Enter"); await p.waitForTimeout(150);
  const after = await p.evaluate(() => ({ id: document.activeElement.id, hash: location.hash, home: !!document.querySelector(".thisweek") }));
  ok("按下去焦點移到主內容，而且不會被當成換頁", after.id === "content" && after.hash === "" && after.home, JSON.stringify(after));
  await go(p, "#week-2");
  // 從頁首一路按 Tab，看會不會停在摺疊列上（而不是被跳過）
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) {
    await p.keyboard.press("Tab");
    reached = await p.evaluate(() => document.activeElement.tagName === "SUMMARY" && !!document.activeElement.closest("#content"));
  }
  ok("摺疊列可以用鍵盤 Tab 到", reached);
  const before = await p.evaluate(() => document.activeElement.parentElement.open);
  await p.keyboard.press("Enter"); await p.waitForTimeout(100);
  ok("按 Enter 可以展開／收起摺疊列", (await p.evaluate(() => document.activeElement.parentElement.open)) !== before);
  await p.context().close();

  const m = await page({ mobile: true });
  const small = [];
  for (const v of ["#week-1", "#taiwan/unit-1", "#taiwan/p-search", "#p-orch", "#jazz/p-inst", "#jazz/p-listen"]) {
    await go(m, v);
    const n = await m.evaluate(() => [...document.querySelectorAll("details.fold > summary")]
      .filter((e) => { const h = e.getBoundingClientRect().height; return h > 0 && h < 40; }).length);
    if (n) small.push(`${v}:${n}`);
  }
  ok("手機上每一條摺疊列的觸控高度都 ≥ 40px", !small.length, small.join(" "));
  await m.context().close();
}

/* ---------- H. 加到主畫面 ---------- */
group("加到主畫面");
{
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const mHref = (html.match(/<link rel="manifest" href="([^"]+)"/) || [])[1];
  ok("index.html 有 manifest", !!mHref);
  let man = {};
  try { man = JSON.parse(fs.readFileSync(path.join(ROOT, mHref), "utf8")); ok("manifest 是合法的 JSON", true); }
  catch (e) { ok("manifest 是合法的 JSON", false, e.message); }
  ok("manifest 有名稱、主畫面上的短名稱、獨立視窗模式", man.name && man.short_name && man.display === "standalone" && man.start_url,
    `${man.short_name}／${man.display}`);
  ok("主畫面上的名字夠短，不會被截斷（≤ 6 個字）", [...(man.short_name || "")].length <= 6, man.short_name);
  const png = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); return b.slice(1, 4).toString() === "PNG" ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
  const icons = man.icons || [];
  const badIcons = icons.filter((i) => {
    if (!fs.existsSync(path.join(ROOT, i.src))) return true;
    if (i.type !== "image/png") return false;
    const d = png(i.src); return !d || `${d[0]}x${d[1]}` !== i.sizes;
  }).map((i) => i.src);
  ok("manifest 列的每個圖示都存在、尺寸與宣告相符", icons.length && !badIcons.length, badIcons.join(" "));
  ok("有 192 與 512 兩種尺寸，以及 Android 自適應用的 maskable 版", ["192x192", "512x512"].every((s) => icons.some((i) => i.sizes === s)) &&
    icons.some((i) => /maskable/.test(i.purpose || "")));
  const apple = (html.match(/<link rel="apple-touch-icon" href="([^"]+)"/) || [])[1];
  ok("iPhone 主畫面圖示 180×180", apple && JSON.stringify(png(apple)) === "[180,180]", apple && JSON.stringify(png(apple)));
  ok("瀏覽器分頁上有網站圖示", /<link rel="icon" href="[^"]+\.svg"/.test(html) && fs.existsSync(path.join(ROOT, "assets/icons/icon.svg")));
  ok("有 theme-color（手機網址列跟著變色）", /<meta name="theme-color" content="#[0-9a-f]{6}">/i.test(html));

  // 離線：需要真的讓 service worker 跑起來
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(U); await p.waitForSelector(".card");
  const reg = await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.reload(); await p.waitForSelector(".card");
  ok("離線快取有註冊，並接管了頁面", reg && (await p.evaluate(() => !!navigator.serviceWorker.controller)));
  await ctx.setOffline(true);
  const off = [];
  // 每次換一個 ?n= 讓瀏覽器真的重新載入文件，而不是只換 # 後面那段
  for (const [i, v] of ["", "#week-8", "#taiwan/unit-3", "#p-orch", "#jazz/unit-5"].entries()) {
    await p.goto(U + "?n=" + i + v).catch(() => {});
    if (!(await p.waitForSelector("#content .card", { timeout: 6000 }).then(() => true).catch(() => false))) off.push(v || "首頁");
  }
  ok("斷網時首頁、週次、台灣課、參考頁、爵士課都打得開", !off.length, off.join(" "));
  const hasStyle = await p.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Noto Sans TC"));
  ok("斷網時樣式也在（不是一片沒排版的白底黑字）", hasStyle);
  ok("斷網瀏覽時沒有程式錯誤", !errs.length, errs.slice(0, 2).join(" | "));
  await ctx.close();

  const kinds = [
    ["iphone", { userAgent: UA.iphone }, /分享按鈕[\s\S]*加入主畫面/],
    ["android", { userAgent: UA.android }, /⋮[\s\S]*加到主畫面/],
    ["電腦", {}, null]
  ];
  for (const [label, ctxo, re] of kinds) {
    const q = await page({ mobile: label !== "電腦", ctx: ctxo });
    await go(q, "");
    await q.click('.devhelp [data-open="install"]'); await q.waitForTimeout(200);
    const t = await q.$eval("#drawer", (d) => ({ text: d.innerText, qr: d.querySelectorAll(".qr svg").length }));
    if (re) ok(`${label}：照該平台的步驟一步一步教`, re.test(t.text), t.text.slice(0, 80).replace(/\n/g, " "));
    else ok("電腦：給一個 QR code，用手機掃了直接開", t.qr === 1);
    await q.context().close();
  }
  const st = await page({ mobile: true });
  await st.context().addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) => (/display-mode: standalone/.test(q) ? { matches: true, media: q, addListener() {}, addEventListener() {} } : mm(q));
  });
  await go(st, "");
  ok("已經從主畫面打開時，不再顯示「加到主畫面」按鈕", !(await st.$('.devhelp [data-open="install"]')));
  await st.context().close();
}

/* ---------- I. 分享預覽 ---------- */
group("LINE／Facebook 分享預覽");
{
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const meta = (prop) => (html.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`)) || [])[1];
  ok("有分享標題與描述", meta("og:title") && meta("og:description"), meta("og:title"));
  const img = meta("og:image") || "";
  ok("預覽圖是完整網址（LINE 不吃相對路徑）", /^https:\/\/.+\/assets\/og-image\.png$/.test(img), img);
  const local = path.join(ROOT, "assets/og-image.png");
  const d = fs.existsSync(local) ? fs.readFileSync(local) : null;
  ok("預覽圖檔案存在，尺寸 1200×630", d && d.readUInt32BE(16) === 1200 && d.readUInt32BE(20) === 630);
  ok("og:url 與預覽圖在同一個網站底下", meta("og:url") && img.startsWith(meta("og:url")), meta("og:url"));
  ok("宣告大圖卡片樣式", meta("twitter:card") === "summary_large_image");
  ok("搬家連結用的正式網址與 og:url 一致", (fs.readFileSync(path.join(ROOT, "assets/app.js"), "utf8")
    .match(/var SITE_URL = "([^"]+)"/) || [])[1] === meta("og:url"));
}

/* ---------- J. 搬到另一台裝置 ---------- */
group("搬到另一台裝置");
{
  const A = { done: { 1: true, 2: true, "taiwan:1": true }, tasks: { "1:0": true, "1:2": true, "3:1": true, "taiwan:2:0": true },
    checks: { "1:0": true }, fav: { "britten-ypg": true, "miles-sowhat": true }, links: { "Britten Young Person's Guide Rattle": "https://www.kkbox.com/tw/tc/album/TEST" }, fs: 1.3, theme: "dark" };
  const a = await page({ mobile: true, state: A });
  await go(a, "");
  await a.click('.devhelp [data-open="sync"]'); await a.waitForTimeout(200);
  const out = await a.evaluate(() => ({
    url: (document.querySelector("#syncUrl") || {}).value || "",
    qr: document.querySelectorAll("#drawer .qr svg").length,
    sum: (document.querySelector("#drawer .sumlist") || {}).innerText || ""
  }));
  ok("產生搬家連結與 QR code", out.url.includes("?sync=") && out.qr === 1, out.url.length + " 字元");
  ok("畫面寫出連結裡有哪些進度", /古典音樂.*完成 2 週.*任務 3 項/.test(out.sum.replace(/\n/g, " ")) && /台灣傳統音樂/.test(out.sum) && /重聽區/.test(out.sum),
    out.sum.replace(/\n/g, " | "));

  const B = { done: { 5: true }, tasks: { "9:1": true, "1:0": true }, fav: {}, links: {}, fs: 1, theme: "light" };
  const b = await page({ mobile: true, state: B });
  await go(b, "#taiwan");
  await b.goto(out.url.replace(/^https?:\/\/[^/]+\/(classical-music\/)?/, U));
  await b.waitForSelector(".card"); await b.waitForTimeout(200);
  ok("另一台裝置打開連結時，先問要不要合併", (await b.$eval("#drawer", (d) => d.getAttribute("data-which") + (d.classList.contains("open") ? "+open" : ""))) === "syncin+open");
  ok("網址列上的搬家資料隨即拿掉（重新整理不會再問一次）", !(await b.evaluate(() => location.search)));
  await b.click("#syncMerge"); await b.waitForTimeout(200);
  const s = await b.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")));
  ok("合併後兩邊的完成週次都在", ["1", "2", "5", "taiwan:1"].every((k) => s.done[k]), Object.keys(s.done).join(","));
  ok("合併後兩邊勾過的任務都在，沒有重複", ["1:0", "1:2", "3:1", "9:1", "taiwan:2:0"].every((k) => s.tasks[k]) && Object.keys(s.tasks).length === 5,
    Object.keys(s.tasks).join(","));
  ok("★ 重聽區（含爵士課的收藏）與釘選連結也搬過來了", s.fav["britten-ypg"] && s.fav["miles-sowhat"] && Object.keys(s.links).length === 1,
    Object.keys(s.fav).join(","));
  ok("字級、主題是這台裝置自己的，不被覆蓋", s.fs === 1 && s.theme === "light", `fs=${s.fs} theme=${s.theme}`);
  ok("合併後畫面告訴你新增了幾項", /已合併，新增 \d+ 項/.test(await b.$eval("#toast", (t) => t.textContent)), await b.$eval("#toast", (t) => t.textContent));

  const c = await page({ mobile: true, state: { done: { 7: true } } });
  await c.goto(U + "?sync=abc-not-valid#week-2"); await c.waitForSelector(".card"); await c.waitForTimeout(150);
  ok("壞掉的連結：說明原因與解法，不會當掉", /讀不出來[\s\S]*重新產生/.test(await c.$eval("#drawer", (d) => d.innerText)) && !c.errors.length);
  ok("壞掉的連結：原本的進度完全沒動", await c.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("cmc.v1")).done) === '{"7":true}'));
  await c.goto(out.url.replace(/^https?:\/\/[^/]+\/(classical-music\/)?/, U)); await c.waitForSelector(".card"); await c.waitForTimeout(150);
  await c.click("#syncSkip"); await c.waitForTimeout(100);
  ok("按「不要」就什麼都不改", await c.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("cmc.v1")).done).join() === "7"));

  const e = await page({ mobile: true });
  await go(e, "");
  await e.click('.devhelp [data-open="sync"]'); await e.waitForTimeout(150);
  ok("還沒有進度時，直接告訴你沒有東西可以搬", /還沒有任何進度/.test(await e.$eval("#drawer", (d) => d.innerText)));

  // 最壞情況：三門課全部勾完、每一首都收藏。QR code 要還能畫得出來，
  // 而且另一台裝置要一首不差地收到——收藏在連結裡是 4 字元雜湊，這同時驗證沒有撞號
  const total = await e.evaluate(() => {
    const s = { done: {}, tasks: {}, checks: {}, fav: {}, links: {} };
    for (const id of Object.keys(window.COURSES)) {
      const C = window.COURSES[id], pre = id === "classical" ? "" : id + ":";
      C.weeks.forEach((w) => {
        s.done[pre + w.n] = true;
        (w.tasks || []).forEach((_, i) => { s.tasks[pre + w.n + ":" + i] = true; });
        (w.checks || []).forEach((_, i) => { s.checks[pre + w.n + ":" + i] = true; });
      });
      Object.keys(C.works).forEach((k) => { s.fav[k] = true; });
    }
    localStorage.setItem("cmc.v1", JSON.stringify(s));
    return { done: Object.keys(s.done).length, tasks: Object.keys(s.tasks).length, checks: Object.keys(s.checks).length, fav: Object.keys(s.fav).length };
  });
  await e.reload(); await e.waitForSelector(".card");
  await e.click('.devhelp [data-open="sync"]'); await e.waitForTimeout(200);
  const full = await e.evaluate(() => ({ url: document.querySelector("#syncUrl").value, qr: document.querySelectorAll("#drawer .qr svg").length }));
  ok(`四個區塊全部完成＋全部 ${total.fav} 首收藏，連結仍 < 1600 字元、QR code 畫得出來（${full.url.length} 字元）`, full.url.length < 1600 && full.qr === 1, full.url.length + " 字元");
  const f2 = await page({ mobile: true });
  await f2.goto(full.url.replace(/^https?:\/\/[^/]+\/(classical-music\/)?/, U)); await f2.waitForSelector(".card"); await f2.waitForTimeout(150);
  await f2.click("#syncMerge"); await f2.waitForTimeout(150);
  const got = await f2.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("cmc.v1"));
    return { done: Object.keys(s.done).length, tasks: Object.keys(s.tasks).length, checks: Object.keys(s.checks).length, fav: Object.keys(s.fav).length };
  });
  ok("另一台裝置一項不差地收到：週次、任務、檢核、每一首收藏", JSON.stringify(got) === JSON.stringify(total), `寄出 ${JSON.stringify(total)}　收到 ${JSON.stringify(got)}`);
  await f2.context().close();

  // 舊版網站產生的連結（每門課寫成 {d, t, k} 陣列）改版後照樣要讀得懂
  const legacy = Buffer.from(JSON.stringify({ v: 1, c: { "": { d: [3], t: [3, 5], k: [3, 1] }, jazz: { d: [2], t: [], k: [] } } })).toString("base64")
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const f3 = await page({ mobile: true });
  await f3.goto(U + "?sync=" + legacy); await f3.waitForSelector(".card"); await f3.waitForTimeout(150);
  await f3.click("#syncMerge"); await f3.waitForTimeout(150);
  const old = await f3.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("cmc.v1"));
    return [Object.keys(s.done).sort().join(), Object.keys(s.tasks).sort().join(), Object.keys(s.checks).sort().join()].join(" | ");
  });
  ok("舊格式的搬家連結照樣讀得懂", old === "3,jazz:2 | 3:0,3:2 | 3:0", old);
  await f3.context().close();
  for (const x of [a, b, c, e]) await x.context().close();
}

/* ---------- J2. 作答欄 ---------- */
group("作答欄");
{
  const p = await page({ mobile: true });
  await go(p, "#week-1");
  ok("第 1 週兩項要作答的任務都有作答欄（曲目卡片與本週總覽各一份）", await p.$$eval(".askbox", (b) => b.length) === 4);
  ok("還沒寫時，按鈕上直接寫出要寫什麼", /寫下答案[\s\S]*依出場順序/.test(await p.$eval('.askbox[data-ask="1:0"]', (b) => b.innerText)));
  ok("不需要作答的任務沒有作答欄", !(await p.$('.askbox[data-ask="1:2"]')));

  await p.click(".work .ttl"); await p.waitForTimeout(100);
  await p.evaluate(() => { document.querySelector(".work details.ans").open = true; });
  ok("還沒寫就打開對照表：最上面先提醒「先寫再看」", /先寫再看/.test(await p.$eval(".work .yours", (y) => y.innerText)));
  await p.click(".work .yours [data-askgo]"); await p.waitForTimeout(150);
  const st = await p.evaluate(() => ({
    ans: document.querySelector(".work details.ans").open,
    task: document.querySelector(".work details.f-task").open,
    focus: document.activeElement.getAttribute("data-askta")
  }));
  ok("按「先寫下來」：對照表收起、任務展開、游標直接在輸入框裡", !st.ans && st.task && st.focus === "1:0", JSON.stringify(st));
  await p.keyboard.type("弦、木管\n銅管");
  await p.waitForTimeout(500);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")).answers);
  ok("邊打邊存（不用按儲存）", saved && saved["1:0"] === "弦、木管\n銅管", JSON.stringify(saved));
  ok("同一項任務在本週總覽裡的那一份同步更新", /弦、木管[\s\S]*銅管/.test(await p.evaluate(() =>
    [...document.querySelectorAll('.askbox[data-ask="1:0"]')].filter((b) => !b.classList.contains("editing")).map((b) => b.innerText).join(""))));
  await p.click('.work [data-askdone="1:0"]'); await p.waitForTimeout(100);
  await p.evaluate(() => { document.querySelector(".work details.ans").open = true; });
  const y = await p.evaluate(() => {
    const body = document.querySelector(".work details.ans .foldbd");
    return { text: body.querySelector(".yours").innerText, first: body.firstElementChild.className };
  });
  ok("打開對照表：你寫的答案在最上面，緊接著才是標準答案", y.first === "yours" && /你寫的答案[\s\S]*弦、木管[\s\S]*銅管/.test(y.text), y.text.replace(/\n/g, " | "));
  await p.reload(); await p.waitForSelector(".card");
  ok("重新整理後答案還在", /弦、木管/.test(await p.$eval('.askbox[data-ask="1:0"]', (b) => b.innerText)));

  // 版面：任務列的「必做」標籤不能波及作答欄；做過的任務不劃線、不變淡，改標「✓ 做過了」
  // （家長檢視：一手抱孩子時點到文字就勾上、整段變淡劃線，正要照著做的步驟反而看不清楚）
  await p.evaluate(() => localStorage.setItem("cmc.v1", JSON.stringify({ tasks: { "1:0": true }, checks: { "1:0": true }, answers: { "1:0": "弦" } })));
  await p.reload(); await p.waitForSelector(".card");
  const look = await p.evaluate(() => {
    const deco = (e) => getComputedStyle(e).textDecorationLine;
    const li = document.querySelector(".chk li.dn input[data-task]").closest("li");
    const cli = document.querySelector(".chk li.dn input[data-check]").closest("li");
    return {
      badges: document.querySelectorAll(".askbox .mustb").length,
      mustOnTask: !!li.querySelector(".cktx .mustb"),
      struck: [...document.querySelectorAll(".chk li.dn *")].filter((e) => deco(e).includes("line-through")).length,
      faded: getComputedStyle(li.querySelector(".cktx")).opacity,
      tag: getComputedStyle(li.querySelector(".dntag")).display,
      check: getComputedStyle(cli.querySelector(".dntag")).display,
      // 只有方框能勾：文字不在 <label> 裡
      textInLabel: !!document.querySelector(".chk .cktx").closest("label")
    };
  });
  ok("「必做」標籤只出現在任務文字上，不會蓋到作答欄裡", look.badges === 0 && look.mustOnTask, JSON.stringify(look));
  ok("勾完的任務不劃線、不變淡（你寫的答案也不會被劃掉），前面標「✓ 做過了」", look.struck === 0 && look.faded === "1" && look.tag !== "none", JSON.stringify(look));
  ok("自我檢核勾完時一樣標「✓ 做過了」", look.check !== "none");
  ok("只有方框能勾，點到文字不會誤勾", !look.textInLabel);

  // 切到 KKBOX／YouTube（頁面進背景）時，還在等待中的內容要立刻存
  // 用本週總覽裡那一份（曲目卡片裡的那份在收起的摺疊列中，看不到也點不到）
  const box = p.locator('.askbox[data-ask="1:0"]').last();
  await box.locator("[data-askedit]").click();
  await box.locator(".askta").fill("剛打完還沒停");
  await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  ok("頁面進背景的瞬間就存好，不必等", (await p.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")).answers["1:0"])) === "剛打完還沒停");
  await box.locator(".askta").fill("   ");
  await p.waitForTimeout(500);
  ok("清空內容等於刪掉這則答案", !(await p.evaluate(() => "1:0" in JSON.parse(localStorage.getItem("cmc.v1")).answers)));

  // 搬家連結是別人傳來的資料：答案內容必須一律當文字顯示，不能變成網頁元素
  const evil = '<img src=x onerror="window.__pwned=1"><b>粗體</b>';
  await p.evaluate((v) => localStorage.setItem("cmc.v1", JSON.stringify({ answers: { "1:0": v } })), evil);
  await p.reload(); await p.waitForSelector(".card");
  await p.click(".work .ttl");
  await p.evaluate(() => { document.querySelector(".work details.ans").open = true; });
  await p.waitForTimeout(150);
  const safe = await p.evaluate(() => ({
    pwned: !!window.__pwned,
    imgs: document.querySelectorAll(".askbox img, .yours img").length,
    shown: document.querySelector(".yours .yqa").textContent
  }));
  ok("答案裡的 HTML 原樣顯示成文字，不會被執行", !safe.pwned && safe.imgs === 0 && safe.shown.includes("<img"), JSON.stringify(safe));

  // 每一筆作答設定都真的出現在畫面上（不會掛在一個不存在或不顯示的任務底下）
  const asks = await p.evaluate(() => window.ASKS);
  const missing = [];
  for (const [cid, map] of Object.entries(asks)) {
    for (const key of Object.keys(map)) {
      const [n] = key.split(":");
      const hash = cid === "classical" ? `#week-${n}` : `#${cid}/unit-${n}`;
      const full = (cid === "classical" ? "" : cid + ":") + key;
      await p.goto(U + hash); await p.waitForSelector("#content .card");
      if (!(await p.$(`.askbox[data-ask="${full}"]`))) missing.push(cid + " " + key);
    }
  }
  const total = Object.values(asks).reduce((a, m) => a + Object.keys(m).length, 0);
  ok(`全部 ${total} 個作答欄都出現在對應的${"週次／單元"}裡`, !missing.length, missing.join(" "));

  await p.emulateMedia({ media: "print" });
  await p.evaluate(() => localStorage.setItem("cmc.v1", "{}"));
  await go(p, "#week-1"); await p.reload(); await p.waitForSelector(".card");
  const pr = await p.evaluate(() => {
    const b = document.querySelector(".askbox.empty");
    return { btn: getComputedStyle(b.querySelector(".askbtn")).display, h: b.getBoundingClientRect().height };
  });
  ok("列印時沒寫過的作答欄變成幾條空白橫線，可以直接在紙上寫", pr.btn === "none" && pr.h > 40, JSON.stringify(pr));
  await p.context().close();

  // 搬家：答案跟著搬；兩邊都寫過不同內容時兩份都留
  const a = await page({ mobile: true, state: { answers: { "1:0": "A 寫的", "3:0": "主題 6 次" }, done: { 1: true } } });
  await go(a, "");
  await a.click('.devhelp [data-open="sync"]'); await a.waitForTimeout(150);
  const link = await a.$eval("#syncUrl", (e) => e.value);
  ok("搬家內容列出寫下的答案", /寫下的答案\s*2 則/.test(await a.$eval("#drawer .sumlist", (e) => e.innerText)));
  const b2 = await page({ mobile: true, state: { answers: { "1:0": "B 寫的" } } });
  await go(b2, "");
  await b2.goto(link.replace(/^https?:\/\/[^/]+\/(classical-music\/)?/, U)); await b2.waitForSelector(".card"); await b2.waitForTimeout(150);
  await b2.click("#syncMerge"); await b2.waitForTimeout(150);
  const merged = await b2.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")).answers);
  ok("另一台沒寫過的答案直接搬過來", merged["3:0"] === "主題 6 次");
  ok("兩邊都寫過不一樣的內容：兩份都留下，不替你決定哪份算數", /B 寫的[\s\S]*另一台裝置[\s\S]*A 寫的/.test(merged["1:0"] || ""), merged["1:0"]);

  const long = {};
  for (let i = 0; i < 3; i++) long[`${[1, 3, 8][i]}:0`] = "這段答案寫得很長".repeat(40);
  const c2 = await page({ mobile: true, state: { answers: long } });
  await go(c2, "");
  await c2.click('.devhelp [data-open="sync"]'); await c2.waitForTimeout(150);
  const big = await c2.evaluate(() => ({ qr: document.querySelectorAll("#drawer .qr").length, msg: /QR code 放不下/.test(document.querySelector("#drawer").innerText), url: document.querySelector("#syncUrl").value.length }));
  ok("答案寫很多、QR code 放不下時，改說明用傳送或複製", big.qr === 0 && big.msg, JSON.stringify(big));
  for (const x of [a, b2, c2]) await x.context().close();
}

/* ---------- J3. 爵士課與三門課的串接 ---------- */
group("爵士課與三門課的串接");
{
  const p = await page({ mobile: true });
  await go(p, "#jazz");
  const home = await p.evaluate(() => ({
    h2: [...document.querySelectorAll("#content .card h2")].map((e) => e.textContent).join(" ／ "),
    units: document.querySelectorAll("#nav [data-week]").length,
    mods: [...document.querySelectorAll("#nav .navmod")].map((e) => e.textContent).filter((t) => /模組/.test(t)).length,
    others: [...document.querySelectorAll(".others .oc [data-course]")].map((b) => b.getAttribute("data-course")).join(),
    tab: (document.querySelector(".cbtn.on") || {}).textContent
  }));
  ok("爵士課首頁、12 個單元、4 個模組", /爵士樂聆聽課程/.test(home.h2) && home.units === 12 && home.mods === 4, JSON.stringify(home));
  ok("爵士課首頁列出另外兩門課，各有切換按鈕", home.others === "classical,taiwan", home.others);
  ok("課程切換器標示目前在爵士樂", /爵士樂/.test(home.tab || ""), home.tab);
  // （網址沒有 # 時會回到上次用的那門課，所以古典課首頁要明確寫 #classical）
  for (const [h, want] of [["#classical", "taiwan,jazz"], ["#taiwan", "classical,jazz"]]) {
    await go(p, h);
    const o = await p.$$eval(".others .oc [data-course]", (b) => b.map((x) => x.getAttribute("data-course")).join());
    ok(`${h === "#classical" ? "古典課" : h}首頁也列出另外兩門課`, o === want, o);
  }
  await go(p, "#jazz");
  await p.click('.others [data-course="classical"]'); await p.waitForTimeout(200);
  ok("從爵士課首頁按「切換到古典音樂」就切過去", /古典音樂系統聆聽課程/.test(await p.$$eval("#content .card h2", (h) => h.map((x) => x.textContent).join())));

  // 三顆課程按鈕在側邊欄裡並排，最大字級下也不能有字被切掉
  for (const f of [1, 1.75]) {
    const d = await page({ state: { fs: f } });
    await go(d, "");
    const clip = await d.$$eval(".cbtn", (bs) => bs.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent));
    ok(`字級 ×${f}：三個課程按鈕的名稱都完整顯示`, !clip.length, clip.join(" "));
    await d.context().close();
  }

  // 預設：爵士課用 KKBOX，而且不依音質重排（原始錄音放最上面）
  const q = await page({ mobile: true });
  await go(q, "#taiwan");
  ok("（前提）台灣課預設 YouTube", (await q.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")).platform)) === "youtube");
  await q.evaluate(() => { document.querySelector('.cbtn[data-course="jazz"]').click(); });
  await q.waitForTimeout(200);
  const st = await q.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")));
  ok("切到爵士課：主要平台回到 KKBOX、不做 Hi-Res 優先排序", st.platform === "kkbox" && st.hiresFirst === false, `platform=${st.platform} hiresFirst=${st.hiresFirst}`);
  await go(q, "#jazz/unit-3");
  await q.evaluate(() => document.querySelector('.work[data-work="hawkins-bodysoul"] .ttl').click());
  await q.waitForTimeout(100);
  ok("〈Body and Soul〉最上面就是 1939 年 Hawkins 的原始錄音", /Coleman Hawkins/.test(await q.$eval('.work[data-work="hawkins-bodysoul"] .vlist.top', (e) => e.innerText)));

  // 樂器辨識：兩個家族收成摺疊列、三組對照
  await go(q, "#jazz/p-inst");
  const inst = await q.evaluate(() => {
    document.querySelectorAll("#p-inst > details.fold").forEach((d) => { d.open = true; });
    return {
      folds: [...document.querySelectorAll("#p-inst > details.fold > summary")].map((s) => s.innerText.replace(/\s+/g, " ")),
      figs: document.querySelectorAll("#p-inst .instcard .instfig svg").length,
      titled: [...document.querySelectorAll("#p-inst .instfig svg")].every((s) => (s.querySelector("title") || {}).textContent),
      cmp: document.querySelectorAll("#p-inst .cmpbody").length
    };
  });
  ok("樂器辨識：前排與節奏組兩組，摘要列寫出全部樂器名",
    inst.folds.some((t) => /中音薩克斯風、次中音薩克斯風、高音薩克斯風/.test(t)) && inst.folds.some((t) => /鋼琴、低音提琴、爵士鼓、吉他/.test(t)), inst.folds.join(" | "));
  ok("11 件樂器都有線稿（沿用古典課的 4 張也在）、每張都有無障礙標題", inst.figs === 11 && inst.titled, `${inst.figs} 張`);
  ok("三組最容易搞混的樂器對照", inst.cmp === 3, inst.cmp);

  // 三門課有同名的頁面（p-inst、p-start、p-glossary…），切換時要換成對的那一頁
  const r = await page();
  const look = async (h) => { await go(r, h); return r.evaluate(() => document.querySelector("#content").innerText); };
  ok("#taiwan/p-inst 是台灣課的樂器辨識", /What Am I Hearing/.test(await look("#taiwan/p-inst")));
  ok("#jazz/p-inst 是爵士課的樂器辨識", /Who Is Playing/.test(await look("#jazz/p-inst")));
  ok("#p-inst 是古典課的樂器的演變", /樂器的演變/.test(await look("#p-inst")));
  ok("#jazz/p-start 是爵士課的入門十首", /Take Five/.test(await look("#jazz/p-start")));
  ok("#taiwan/p-start 是台灣課的入門十首", /思想起/.test(await look("#taiwan/p-start")));
  ok("#jazz/p-glossary 是爵士課的名詞速查", /walking bass/.test(await look("#jazz/p-glossary")));

  // 搜尋：在古典課搜爵士樂手，要告訴你另一門課有結果
  await go(r, "#classical");
  await r.fill("#q", "Coltrane"); await r.waitForTimeout(400);
  ok("在古典課搜「Coltrane」，提示爵士課有結果", !!(await r.$('#content .banner [data-course="jazz"]')));
  await r.fill("#q", ""); await r.waitForTimeout(300);

  // 重聽區：三門課的收藏分組顯示
  const f = await page({ state: { fav: { "britten-ypg": true, "nk-meihua": true, "miles-sowhat": true } } });
  await go(f, "");
  await f.click("#favBtn"); await f.waitForTimeout(200);
  const groups = await f.$$eval("#drawer .navmod", (g) => g.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
  ok("重聽區依三門課分組", groups.length === 3 && /爵士樂/.test(groups.join()), groups.join(" | "));

  // 作答欄：〈So What〉的兩項作答出現在它的段落地圖上方
  await go(r, "#jazz/unit-3");
  await r.evaluate(() => document.querySelector('.work[data-work="miles-sowhat"] .ttl').click());
  await r.evaluate(() => { document.querySelector('.work[data-work="miles-sowhat"] details.ans').open = true; });
  ok("爵士課的作答欄也接上對照表", (await r.$eval('.work[data-work="miles-sowhat"] .yours', (y) => y.getAttribute("data-yours"))) === "jazz:3:1 jazz:3:2");

  // 全部完成時，首頁換成爵士課自己的收尾文字
  const done = {}; for (let n = 1; n <= 12; n++) done["jazz:" + n] = true;
  const z = await page({ state: { done } });
  await go(z, "#jazz");
  ok("爵士課全部完成：首頁顯示這門課自己的下一步", /全部完成了[\s\S]*偏向哪一個時期/.test(await z.$eval(".thisweek", (e) => e.innerText)));
  for (const x of [p, q, r, f, z]) await x.context().close();
}

/* ---------- J2. 閱讀寬度、深色主題、深入一點 ---------- */
group("版面與內容深度");
{
  // 一行的中文字數＝段落寬度 ÷ 字級。超過 48 字就很難換行找到下一行的開頭
  const perLine = () => {
    const el = [...document.querySelectorAll("#content p")].find((x) => x.offsetParent && x.textContent.length > 120);
    const fs = parseFloat(getComputedStyle(el).fontSize);
    return { chars: el.getBoundingClientRect().width / fs, main: document.querySelector(".main").getBoundingClientRect().width };
  };
  for (const w of [1440, 1920]) {
    const p = await page({ ctx: { viewport: { width: w, height: 900 } } });
    await go(p, "#week-12");
    const m = await p.evaluate(perLine);
    ok(`${w}px 寬螢幕：一行不超過 48 個字`, m.chars <= 48, m.chars.toFixed(1));
    await p.context().close();
  }
  {
    // 字調到最大時欄位跟著變寬，一行的字數不會被擠到剩十幾個
    const p = await page({ ctx: { viewport: { width: 1920, height: 900 } }, state: { fs: 1.75 } });
    await go(p, "#week-12");
    const m = await p.evaluate(perLine);
    ok("最大字級：欄位跟著變寬，一行仍有 30 字以上", m.chars >= 30 && m.main > 1000, `${m.chars.toFixed(1)} 字／欄寬 ${Math.round(m.main)}`);
    await p.context().close();
  }

  {
    const p = await page({ mobile: true, state: { fs: 1.5 } });
    await go(p, "");
    const s = await p.evaluate(() => {
      const t = [...document.querySelectorAll(".stats .stat")].map((e) => e.getBoundingClientRect());
      return { n: t.length, row: Math.round(t[0].top) === Math.round(t[1].top), fs: getComputedStyle(document.querySelector(".stat b")).fontSize };
    });
    ok("手機首頁的數字方塊兩兩一排，不再四個疊成一長條", s.n === 4 && s.row);
    ok("數字方塊跟著字級放大（原本寫死 26px）", s.fs === "39px", s.fs);
    await p.context().close();
  }

  {
    // 深色主題：強調色是淺金色，上面的字要用深色，否則 KKBOX 按鈕幾乎看不清楚
    const p = await page({ ctx: { colorScheme: "dark" } });
    await go(p, "#week-1");
    await p.evaluate(() => document.querySelector(".work .ttl").click());
    const c = await p.evaluate(() => {
      const lum = (s) => {
        const [r, g, b] = s.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (e) => { const cs = getComputedStyle(e); const a = lum(cs.color), b = lum(cs.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
      return {
        theme: document.documentElement.getAttribute("data-theme"),
        play: ratio(document.querySelector(".work .play:not(.alt)")),
        tab: ratio(document.querySelector(".cbtn.on"))
      };
    });
    ok("深色主題：主要播放按鈕的字與底色對比 ≥ 4.5", c.theme === "dark" && c.play >= 4.5, c.play.toFixed(2));
    ok("深色主題：目前課程的分頁按鈕對比 ≥ 4.5", c.tab >= 4.5, c.tab.toFixed(2));
    await p.click("#setBtn"); await p.waitForTimeout(300);
    const gap = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelectorAll("#drawer h3")[1]).marginTop));
    ok("設定面板的段落標題和上一段之間有留白", gap >= 20, gap);
    await p.context().close();
  }

  {
    const p = await page();
    await go(p, "#week-8");
    const d = await p.evaluate(() => {
      const f = document.querySelector(".theory details.f-deep");
      return f && { open: f.open, n: f.querySelectorAll(".deep").length, label: f.querySelector("summary").textContent, h4: !!f.querySelector(".deep h4 .tier") };
    });
    ok("古典課每週的概念區底下有「深入一點」", d && d.n >= 3 && /深入一點/.test(d.label), d && d.label);
    ok("「深入一點」預設收起，不加長預設畫面", d && d.open === false);
    ok("每則筆記都有小標與史／析／選標記", d && d.h4);
    const weeks = [];
    for (let n = 1; n <= 24; n++) {
      await go(p, "#week-" + n);
      if (!(await p.evaluate(() => document.querySelectorAll(".theory .deep").length))) weeks.push(n);
    }
    ok("24 週全部都有「深入一點」", !weeks.length, weeks.join(","));
    for (const v of ["#jazz/unit-10", "#taiwan/unit-7"]) {
      await go(p, v);
      ok(`另外兩門課也有：${v}`, (await p.evaluate(() => document.querySelectorAll(".theory .deep").length)) >= 2);
    }
    // 搜得到「深入一點」裡的詞：搜 rubato 應該找到講彈性速度的第 12 週
    await go(p, "#classical");
    await p.fill("#q", "rubato"); await p.waitForTimeout(400);
    ok("搜尋也涵蓋「深入一點」的內容", !!(await p.$('#content [data-go="week-12"]')));
    await p.fill("#q", ""); await p.waitForTimeout(300);

    // 首頁的使用說明原本叫人找「播放前先讀」那一格，但那一格早就改名成「本週任務」了
    const guide = await p.evaluate(() => document.querySelector("#content .banner").textContent);
    await go(p, "#week-1");
    await p.evaluate(() => document.querySelector(".work .ttl").click());
    const fold = await p.evaluate(() => document.querySelector(".work details.f-task summary").textContent);
    ok("首頁說明提到的格子名稱，曲目裡真的找得到", !/播放前先讀/.test(guide) && /本週任務/.test(guide) && /本週任務/.test(fold), guide.slice(0, 40));
    await p.context().close();
  }
}

/* ---------- J3. KKBOX AI 歌單、第一次去現場聽 ---------- */
group("KKBOX AI 歌單與現場指南");
{
  const p = await page();
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: U.replace(/\/$/, "") });
  // 只有三項需要隨機曲目的練習有 AI 指令；其他任務、另外兩門課都沒有
  const where = [];
  for (let n = 1; n <= 24; n++) {
    await go(p, "#week-" + n);
    for (const k of await p.$$eval(".aibox .aibtn", (b) => b.map((x) => x.getAttribute("data-aicopy")))) where.push(k);
  }
  ok("古典課只有第 2、3、4 週的隨機練習有 AI 歌單指令", where.join(",") === "2:2,3:2,4:2", where.join(","));
  let others = 0;
  for (const v of ["#jazz/unit-1", "#jazz/unit-3", "#taiwan/unit-2", "#taiwan/unit-7"]) {
    await go(p, v); others += await p.$$eval(".aibox", (b) => b.length);
  }
  ok("爵士、台灣課還沒實測，先不放 AI 指令", others === 0, others);

  await go(p, "#week-4");
  const order = await p.$eval('.aibtn[data-aicopy="4:2"]', (b) => {
    const li = b.closest("li"), kids = [...li.children].map((c) => c.className);
    return { label: /判定大調或小調/.test(li.querySelector(".cktx").textContent), ai: kids.indexOf("aibox"), ask: kids.findIndex((c) => /askbox/.test(c)) };
  });
  ok("AI 指令掛在對的任務底下，排在作答欄前面（先做清單、再寫答案）", order.label && order.ai > -1 && order.ai < order.ask, JSON.stringify(order));
  ok("指令內容預設收起", await p.$eval('.aibtn[data-aicopy="4:2"] ~ details.aimore', (d) => !d.open));
  await p.click('.aibtn[data-aicopy="4:2"]'); await p.waitForTimeout(250);
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  const want = await p.evaluate(() => window.AI.tasks.classical["4:2"].prompt);
  ok("按一下就複製整段指令", clip === want && /大調 10 首、小調 10 首/.test(clip), clip.slice(0, 30));
  // 第二次實測：AI 把大小調交替排列、還選了課程裡聽過的曲子（Mozart 第 40 號就是這一週的曲目）
  ok("大小調指令要求完全打亂、避開課程裡聽過的曲子", /不要大調小調一首一首交替/.test(clip) && /第 40 號/.test(clip) && /給愛麗絲/.test(clip));
  ok("使用說明提醒：先別看 AI 的回覆、用隨機播放", await p.$eval('.aibtn[data-aicopy="4:2"] ~ details.aimore', (d) => /先別細看 AI 的回覆/.test(d.textContent) && /隨機播放/.test(d.textContent)));
  ok("複製後提示要貼到哪裡", /AI 歌單/.test(await p.$eval("#toast", (t) => t.textContent)));
  ok("指令都寫成一段（手機輸入框可能把換行當成送出）", await p.evaluate(() =>
    Object.values(window.AI.tasks.classical).every((a) => !/[\r\n]/.test(a.prompt))));
  await p.emulateMedia({ media: "print" });
  ok("列印時不印 AI 指令", await p.evaluate(() => [...document.querySelectorAll(".aibox")].every((b) => getComputedStyle(b).display === "none")));
  await p.emulateMedia({ media: "screen" });

  await go(p, "#p-kkbox");
  const g = await p.evaluate(() => {
    const d = [...document.querySelectorAll("details.f-page")].find((x) => /AI 歌單/.test(x.querySelector("summary").textContent));
    return d && { tips: d.querySelectorAll("ol li").length, table: !!d.querySelector("table") };
  });
  ok("〈KKBOX 操作實務〉有 AI 歌單一段：適合／不適合、六個訣竅", g && g.tips === 6 && g.table, JSON.stringify(g));

  // 第一次去現場聽：三門課的側邊欄都有，網址各自帶課程前綴
  for (const [c, home, last] of [["", "", "#week-24"], ["jazz/", "#jazz", "#jazz/unit-12"], ["taiwan/", "#taiwan", "#taiwan/unit-8"]]) {
    await go(p, home);
    ok(`${c || "classical/"}：側邊欄有「第一次去現場聽」`, !!(await p.$('#nav .navitem[data-go="p-live"]')));
    await go(p, last);
    await p.click('#content .iconbtn[data-go="p-live"]'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ hash: location.hash, rows: document.querySelectorAll("#p-live .tw.fit tbody tr").length }));
    ok(`${c || "classical/"}：最後一個單元的按鈕帶到 #${c}p-live`, r.hash === "#" + c + "p-live" && r.rows === 6, JSON.stringify(r));
  }
  await go(p, "#all");
  ok("「顯示全部」也包含現場指南（列印用）", (await p.$$eval("#content #p-live", (x) => x.length)) === 1);
  await p.context().close();

  const m = await page({ mobile: true });
  await go(m, "#jazz/p-live");
  const fit = await m.evaluate(() => { const w = document.querySelector("#p-live .tw.fit"); return w.scrollWidth - w.clientWidth; });
  ok("手機上「什麼時候拍手」整張表看得到，不必左右滑", fit <= 1, fit);
  await m.context().close();
}

/* ---------- J4. 認識演奏家 ---------- */
group("認識演奏家");
{
  const p = await page();
  await go(p, "");
  ok("古典課側邊欄有「認識演奏家」", !!(await p.$('#nav .navitem[data-go="p-artists"]')));
  await go(p, "#p-artists");
  const pg = await p.evaluate(() => {
    const m = document.querySelector("#p-artists .banner").textContent.match(/(\d+) 個版本裡，有 (\d+) 個/);
    return { groups: document.querySelectorAll("#p-artists details.agroup").length, cards: document.querySelectorAll("#p-artists .artist").length,
      closed: [...document.querySelectorAll("#p-artists details.agroup")].every((d) => !d.open),
      pct: m ? +m[2] / +m[1] : 0,
      norecs: [...document.querySelectorAll("#p-artists .artist")].filter((a) => !a.querySelector(".arecs")).map((a) => a.id) };
  });
  ok("七組、七十位以上，預設全部收起", pg.groups === 7 && pg.cards >= 70 && pg.closed, JSON.stringify({ g: pg.groups, c: pg.cards }));
  ok("推薦版本裡七成以上的演奏者在這一頁找得到", pg.pct >= 0.7, Math.round(pg.pct * 100) + "%");
  ok("每一位都列出他在本站的錄音", !pg.norecs.length, pg.norecs.join(","));

  // 從版本清單出發：第 1 週 Britten 的首選版本是 Rattle
  await go(p, "#week-1");
  await p.evaluate(() => document.querySelector('.work[data-work="britten-ypg"] .ttl').click());
  const who = await p.$eval('.work[data-work="britten-ypg"] .vlist.top .who', (d) => ({ open: d.open, text: d.textContent }));
  ok("版本清單裡有「👤 演奏者是誰」，預設收起", !who.open && /演奏者是誰/.test(who.text) && /Rattle/.test(who.text));
  await p.evaluate(() => { const d = document.querySelector('.work[data-work="britten-ypg"] .vlist.top .who'); d.open = true; d.querySelector('[data-artist="rattle"]').click(); });
  await p.waitForTimeout(250);
  const j = await p.evaluate(() => { const a = document.querySelector("#a-rattle"); return { hash: location.hash, open: a.closest("details").open, flash: a.classList.contains("flash"), top: Math.round(a.getBoundingClientRect().top) }; });
  ok("點「其他錄音」跳到〈認識演奏家〉、打開那一組、捲到那一位", j.hash === "#p-artists" && j.open && j.flash, JSON.stringify(j));
  ok("跳過去之後卡片沒有被頂端搜尋列蓋住", j.top >= 60, j.top);

  // 從演奏家出發：打開 Karajan 的 Beethoven 第 5 號，應該到第 8 週並展開那首曲子
  await p.evaluate(() => { const a = document.querySelector("#a-karajan"); a.closest("details").open = true; a.querySelector(".arecs").open = true; });
  await p.click('#a-karajan [data-gowork="beethoven-5"]'); await p.waitForTimeout(250);
  const w = await p.evaluate(() => ({ hash: location.hash, open: !!document.querySelector('.work[data-work="beethoven-5"].open') }));
  ok("點錄音清單裡的曲目：到那一週、直接展開那首曲子", w.hash === "#week-8" && w.open, JSON.stringify(w));

  // 第 22 週的指定比較：先認識三位指揮
  await go(p, "#week-22");
  const btns = await p.$$eval(".whorow [data-artist]", (b) => b.map((x) => x.getAttribute("data-artist")));
  ok("第 22 週的版本比較旁有「先認識他們」", ["ckleiber", "karajan", "gardiner"].every((x) => btns.includes(x)), btns.join(","));

  await p.emulateMedia({ media: "print" });
  ok("列印時不印版本旁的演奏者介紹", await p.evaluate(() => [...document.querySelectorAll(".who,.whorow")].every((e) => getComputedStyle(e).display === "none")));
  await p.emulateMedia({ media: "screen" });

  await go(p, "#all");
  ok("「顯示全部」也包含〈認識演奏家〉", (await p.$$eval("#content #p-artists", (x) => x.length)) === 1);
  await go(p, "#jazz/unit-3");
  ok("爵士課沒有這一頁，版本清單也不出現演奏者介紹", !(await p.$('#nav [data-go="p-artists"]')) && !(await p.$(".who")));
  await p.context().close();
}

/* ---------- J5. 五位檢視者之後的第一批修正 ---------- */
group("檢視後修正：手機選單、搜尋、對答案的地方");
{
  const m = await page({ mobile: true });
  await go(m, "#week-3");
  const st = () => m.evaluate(() => ({ open: document.querySelector("#side").classList.contains("open"),
    scrim: document.querySelector("#scrim").classList.contains("on"), exp: document.querySelector("#menuBtn").getAttribute("aria-expanded") }));
  ok("☰ 有無障礙名稱", (await m.getAttribute("#menuBtn", "aria-label")) === "開啟選單");
  await m.click("#menuBtn"); await m.waitForTimeout(350);
  const o = await st();
  ok("打開選單時蓋上遮罩", o.open && o.scrim && o.exp === "true", JSON.stringify(o));
  const wk = await m.evaluate(() => {
    const b = document.querySelector('#nav [data-go="week-3"]').getBoundingClientRect();
    const w1 = document.querySelector('#nav [data-go="week-1"]'), ref = document.querySelector('#nav [data-go="p-orch"]');
    return { top: b.top, bottom: b.bottom, order: !!(w1.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING) };
  });
  ok("選單打開時，目前所在的那一週就在畫面上", wk.top >= 0 && wk.bottom <= 844, JSON.stringify(wk));
  ok("週次排在參考頁前面", wk.order);
  await m.mouse.click(370, 400); await m.waitForTimeout(350);
  ok("點遮罩就關起來", !(await st()).open);
  await m.click("#menuBtn"); await m.waitForTimeout(350);
  await m.keyboard.press("Escape"); await m.waitForTimeout(350);
  ok("按 Esc 也能關", !(await st()).open);
  await m.click("#menuBtn"); await m.waitForTimeout(350);
  await m.click("#sideClose"); await m.waitForTimeout(350);
  const c = await st();
  ok("選單裡有「✕ 關閉」", !c.open && !c.scrim && c.exp === "false");

  // 觸控目標：展開曲目後，版本旁的 👤／⋯ 摘要至少 44px 高
  await go(m, "#week-1");
  await m.evaluate(() => document.querySelector(".work .ttl").click());
  const hs = await m.$$eval(".work.open .vmore>summary", (x) => x.filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().height)));
  ok("手機上 👤／⋯ 的觸控高度 ≥ 44px", hs.length && hs.every((h) => h >= 44), hs.join(","));
  await m.context().close();

  const p = await page();
  await go(p, "#week-8");
  ok("分頁標題跟著頁面變", /第 8 週｜奏鳴曲式｜古典音樂｜聆聽課程/.test(await p.title()), await p.title());
  await go(p, "#jazz/unit-3");
  ok("換到爵士課，標題也標出課程", /爵士樂｜聆聽課程/.test(await p.title()), await p.title());

  // 中文名搜得到（原本「巴哈」「卡拉揚」都是 0 筆）
  await go(p, "#week-2");
  // 演奏者名字在收起的曲目卡片裡看不到，所以比對每張卡片的搜尋索引（data-search，已轉小寫）
  for (const [q, key] of [["巴哈", "bach"], ["卡拉揚", "karajan"], ["貝多芬", "beethoven"]]) {
    await p.fill("#q", q); await p.waitForTimeout(400);
    const r = await p.evaluate((k) => {
      const cards = [...document.querySelectorAll("#content .work")];
      // 背景說明提到這個人的曲目也算命中（例如 Brahms 第 4 號的說明提到巴赫），所以只要求「有」他本人的曲目
      return { n: cards.length, all: cards.some((w) => w.getAttribute("data-search").includes(k)) };
    }, key);
    ok(`搜「${q}」找得到曲目`, r.n > 0 && r.all, r.n);
  }
  // 中文名換成原文時要從字首比對：聖桑那首提到 Offenbach，不該因為裡面有「bach」就跑出來
  await p.fill("#q", "巴哈"); await p.waitForTimeout(400);
  ok("搜「巴哈」不會找到 Offenbach（聖桑《動物狂歡節》）",
    !(await p.$('#content .work[data-work="saintsaens-carnival"]')));
  await p.click("#searchClear"); await p.waitForTimeout(500);
  const back = { hash: await p.evaluate(() => location.hash), q: await p.inputValue("#q") };
  ok("搜尋結果頁的「✕ 清除」回到原本那一週", back.hash === "#week-2" && back.q === "", JSON.stringify(back));

  // 自我檢核：方框（含周圍的觸控範圍）勾得起來；點到文字不會誤勾
  // （家長檢視：一手抱孩子、一手滑手機時，常常點到文字就勾上了）
  await go(p, "#week-1");
  await p.evaluate(() => document.querySelector("input[data-check]").closest("li").querySelector(".cktx").click());
  const byText = await p.evaluate(() => document.querySelector("input[data-check]").checked);
  await p.evaluate(() => document.querySelector("input[data-check]").closest("li").querySelector(".ckbox").click());
  ok("自我檢核點方框就能勾；點到文字不會誤勾", !byText && await p.evaluate(() => document.querySelector("input[data-check]").checked));

  // 未收藏的 ☆ 看得見（對比 ≥ 3:1）
  for (const scheme of ["light", "dark"]) {
    const q = await page({ ctx: { colorScheme: scheme } });
    await go(q, "#week-1");
    const ratio = await q.evaluate(() => {
      const lum = (s) => { const [r, g, b] = s.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const star = document.querySelector(".star:not(.on)"), bg = getComputedStyle(document.querySelector(".card")).backgroundColor;
      const a = lum(getComputedStyle(star).color), b = lum(bg);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    ok(`${scheme === "dark" ? "深色" : "淺色"}主題：未收藏的 ☆ 對比 ≥ 3:1`, ratio >= 3, ratio.toFixed(2));
    await q.context().close();
  }

  // 對答案的地方：檢視者指出、兩人以上都發現的錯誤
  const d = await p.evaluate(() => ({
    elise: window.WEEKS.find((w) => w.n === 3).tasks.join(""),
    britten: window.WORKS["britten-ypg"].answer.intro,
    brendel: window.ARTISTS.classical.groups.flatMap((g) => g.list).find((a) => a.id === "brendel").y,
    live: JSON.stringify(window.LIVE),
    sowhat: JSON.stringify(window.COURSES.jazz.weeks.find((w) => w.n === 8)),
    tw7: JSON.stringify(window.COURSES.taiwan.weeks.find((w) => w.n === 7))
  }));
  ok("《給愛麗絲》：主題回來兩次（不是三次）", /回來兩次/.test(d.elise) && !/回來了三次/.test(d.elise));
  ok("Britten 對照表：判斷點 17 個", /÷ 17/.test(d.britten) && !/÷ 19/.test(d.britten));
  ok("Brendel 寫上卒年", d.brendel === "1931–2025", d.brendel);
  ok("〈第一次去現場聽〉提醒貝五第三、四樂章不停頓", /只有兩次停頓/.test(d.live));
  ok("〈So What〉：前兩個 A 段共 16 小節", /前兩個 A 段一共 16 小節/.test(d.sowhat));
  ok("原住民族：17 族、五個入口", /17 族/.test(d.tw7) && /五個入口/.test(d.tw7));
  await p.context().close();
}

/* ---------- 第二批檢視修正 ---------- */
group("第二批：跨課程比較、拍與小節、手機表格、摺疊、設定、音質標記");
{
  const p = await page();
  // 古典課原本 24 週沒有一處連到另外兩門課
  await go(p, "#week-2");
  const w2 = await p.evaluate(() => ({
    links: [...document.querySelectorAll("#week-2 .cross a.xlink")].map((a) => a.getAttribute("href")),
    table: document.querySelector("#week-2 .tw").textContent
  }));
  ok("古典第 2 週有「另外兩門課的同一件事」，連到南管、Pasibutbut、紐奧良",
    ["#taiwan/unit-1", "#taiwan/unit-7", "#jazz/unit-4"].every((h) => w2.links.includes(h)), w2.links.join(" "));
  ok("第 2 週的織體表多了第四種「支聲」（南管就是）", /支聲/.test(w2.table) && /Heterophony/.test(w2.table));
  await p.click('#week-2 .cross a.xlink[href="#taiwan/unit-1"]'); await p.waitForTimeout(400);
  const sw = await p.evaluate(() => ({ hash: location.hash, brand: document.querySelector(".brand").textContent, h2: document.querySelector("#content h2").textContent, title: document.title }));
  ok("點連結就換到台灣課那一單元，側邊欄標題也一起換", sw.hash === "#taiwan/unit-1" && /台灣傳統音樂/.test(sw.brand) && /南管/.test(sw.h2) && /台灣傳統/.test(sw.title), JSON.stringify(sw));
  ok("南管單元說明上四管是「支聲」：琵琶彈骨幹、洞簫加花", await p.evaluate(() => /支聲/.test(document.querySelector("#content .theory").textContent) && /骨譜/.test(document.querySelector("#content .theory").textContent)));

  // 對照頁：每一組都寫「像在哪裡／不像在哪裡」
  for (const [v, n] of [["#taiwan/p-cross", 6], ["#jazz/p-cross", 7]]) {
    await go(p, v);
    const r = await p.evaluate(() => ({ folds: document.querySelectorAll("#content .fold").length, cmp: document.querySelectorAll("#content .cmp").length,
      ok: [...document.querySelectorAll("#content .cmp")].every((c) => /像在哪裡/.test(c.textContent) && /不像在哪裡/.test(c.textContent)) }));
    ok(`${v.split("/")[0].slice(1)} 課的對照頁 ${n} 組都寫了「像在哪裡／不像在哪裡」`, r.folds === n && r.cmp === n && r.ok, JSON.stringify(r));
  }
  const words = await p.evaluate(() => JSON.stringify([window.WEEKS, window.WORKS, window.COURSES]));
  ok("不再說 Pasibutbut「連旋律都沒有」、也不再說別的傳統和古典「是同一個概念」",
    !/連旋律都沒有/.test(words) && !/是同一個概念/.test(words) && !/一模一樣的原理/.test(words));
  ok("七字調不再說成「旋律骨架幾乎不動」", !/旋律骨架幾乎不動/.test(words));

  // 拍與小節
  await go(p, "#p-glossary");
  const gl = await p.evaluate(() => document.querySelector("#p-glossary").textContent);
  ok("古典名詞表有拍、小節、樂章、聲部、和弦、支聲", ["拍", "小節", "樂章", "聲部", "和弦", "支聲"].every((t) => gl.includes(t)));
  await go(p, "#jazz/p-glossary");
  const jg = await p.evaluate(() => document.querySelector("#content").textContent);
  ok("爵士名詞表有拍、小節、和弦，以及 stop-time 與 break 的區別", ["拍", "小節（bar）", "和弦（chord）", "停頓伴奏（stop-time）", "break"].every((t) => jg.includes(t)));
  ok("stop-time 不再叫「斷奏」（中文的斷奏是 staccato）", !/斷奏（stop-time）|斷奏獨奏/.test(words));
  await go(p, "#jazz/unit-2");
  ok("爵士單元 2 教怎麼數小節", await p.evaluate(() => /怎麼數小節/.test(document.querySelector("#content .theory").textContent)));
  await go(p, "#jazz/unit-11");
  ok("clave 拍手附格子圖，Ipanema 提醒找專輯版", await p.evaluate(() => /■□□■□□■□/.test(document.body.textContent) && /專輯版/.test(document.body.textContent)));

  // 爵士單元 1：先聽低音聽得清楚的 1955 年錄音
  await go(p, "#jazz/unit-1");
  ok("爵士單元 1 的第一首是〈April in Paris〉（1955），1937 年那首排第二",
    await p.$$eval("#content .work", (w) => w.map((x) => x.getAttribute("data-work")).join(",")) === "basie-aprilparis,basie-oneoclock");
  await go(p, "#jazz");
  ok("爵士課首頁的「從這裡開始」也是〈April in Paris〉", await p.evaluate(() => /April in Paris/.test(document.querySelector(".thisweek").textContent)));

  // ▶ 只在主要平台那一顆
  await go(p, "#week-1");
  const pl = await p.evaluate(() => ({ kk: document.querySelector(".play.kkbox").textContent, yt: document.querySelector(".play.yt").textContent }));
  ok("KKBOX 為主時，▶ 在 KKBOX 鈕上、不在 YouTube 鈕上", /^▶/.test(pl.kk) && !/▶/.test(pl.yt), JSON.stringify(pl));

  // 摺疊列：同一個箭頭，打開會轉；文字裡不再寫死「▸」
  await p.click("#content .work .ttl"); await p.waitForTimeout(200);
  const rotA = await p.evaluate(() => {
    const d = document.querySelector("#content .work.open details.fold");
    const a = getComputedStyle(d.querySelector("summary"), "::before").transform; d.open = true; return a;
  });
  await p.waitForTimeout(350);   // 箭頭轉向有 0.15 秒的動畫，等它跑完再量
  const rot = await p.evaluate((a) => {
    const s = document.querySelector("#content .work.open details.fold summary");
    const hard = [...document.querySelectorAll("#content summary")].filter((x) => /^\s*▸/.test(x.textContent)).length;
    return { a, b: getComputedStyle(s, "::before").transform, hard };
  }, rotA);
  ok("摺疊列的箭頭打開時會轉向", rot.a !== rot.b && rot.a !== "none", rot.a + " → " + rot.b);
  ok("摘要文字裡不再寫死「▸」", rot.hard === 0, rot.hard);

  // 音質標記規則
  const qa = await p.evaluate(() => {
    const f = (id, re) => window.WORKS[id].versions.find((v) => re.test(v.p)).qa;
    return { beecham: f("puccini-boheme", /Beecham/), gould: f("bach-wtc1-fugue", /Gould/), reiner: f("rimsky-scheherazade", /Reiner/), munch: f("berlioz-fantastique", /Munch/) };
  });
  ok("音質標記照同一套規則：單聲道＝歷史、立體聲＝Hi-Fi、確認有 24bit＝Hi-Res",
    qa.beecham === "historic" && qa.gould === "hifi" && qa.reiner === "hires" && qa.munch === "hifi", JSON.stringify(qa));
  await p.context().close();

  // 手機：表格、版本列、設定面板
  const m = await page({ mobile: true });
  await go(m, "#week-2");
  await m.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const tb = await m.evaluate(() => { const t = document.querySelector("#week-2 .tw.c3"); return t.scrollWidth - t.clientWidth; });
  ok("手機上三欄的表直接放得下，不必左右滑", tb <= 1, tb);
  await go(m, "#p-geo");
  ok("五欄的表（音樂地圖）仍可左右滑，並有提示", await m.evaluate(() => document.querySelector("#p-geo .tw.wide").classList.contains("scrollable") && !!document.querySelector("#p-geo .twhint")));
  await go(m, "#week-8");
  await m.click("#content .work .ttl"); await m.waitForTimeout(200);
  const push = await m.evaluate(() => {
    const li = document.querySelector("#content .work.open .vlist.top > li"), play = li.querySelector(".acts .play");
    const y0 = play.getBoundingClientRect().top; const who = li.querySelector("details.who");
    if (who) who.open = true;
    return { has: !!who, moved: Math.round(play.getBoundingClientRect().top - y0), after: !!li.querySelector(".acts ~ .vx") };
  });
  ok("手機上展開「👤 演奏者是誰」，播放鈕不會被往下推", push.has && push.moved === 0 && push.after, JSON.stringify(push));
  await m.click("#setBtn,[data-open=settings]"); await m.waitForTimeout(350);
  const st = await m.evaluate(() => {
    const d = document.querySelector("#drawer"), adv = d.querySelector(".f-adv");
    const outside = [...d.children].filter((c) => !c.classList.contains("f-adv")).map((c) => c.textContent).join(" ");
    return { adv: !!adv && !adv.open, danger: d.querySelector("#setReset").classList.contains("danger"),
      jargon: /push|data-links\.js|JSON|localStorage/.test(outside), focus: document.activeElement && document.activeElement.id,
      label: /隱藏歷史錄音（單聲道）/.test(d.textContent) };
  });
  ok("設定面板：維護者用的說明收進「進階設定」，外面沒有 push／JSON／程式檔名", st.adv && !st.jargon, JSON.stringify(st));
  ok("「清除全部進度」是紅框，和其他按鈕分開", st.danger);
  ok("打開設定時，焦點移到抽屜裡的「✕ 關閉」", st.focus === "drawerClose", st.focus);
  await m.keyboard.press("Escape"); await m.waitForTimeout(400);
  ok("抽屜關上後整個藏起來：Tab 不會跑進看不見的抽屜，右緣也不留陰影",
    await m.evaluate(() => getComputedStyle(document.querySelector("#drawer")).visibility === "hidden"));
  ok("手機選單關著時也藏起來，Tab 不會跑進去", await m.evaluate(() => getComputedStyle(document.querySelector("#side")).visibility === "hidden"));
  ok("提示訊息讀螢幕軟體唸得到（aria-live）", await m.evaluate(() => document.querySelector("#toast").getAttribute("aria-live") === "polite"));
  await m.context().close();

  // 字調「最大」：兩欄的表改成上下排
  const big = await page({ mobile: true, state: { fs: 1.75 } });
  await go(big, "#jazz/p-glossary");
  const st2 = await big.evaluate(() => { const t = document.querySelector("#content .tw.c2"); return { d: getComputedStyle(t.querySelector("tr")).display, over: t.scrollWidth - t.clientWidth, cls: document.documentElement.classList.contains("bigtext") }; });
  ok("字調「最大」時，兩欄的表在手機上改成上下排、不必左右滑", st2.cls && st2.d === "block" && st2.over <= 1, JSON.stringify(st2));
  await big.context().close();

  // AI 歌單：按下去看得出已經複製了
  const a = await page();
  await a.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: U.replace(/\/$/, "") });
  await go(a, "#week-3");
  await a.click('#content > .card .chk .aibtn[data-aicopy="3:2"]'); await a.waitForTimeout(300);
  const ab = await a.evaluate(() => { const b = document.querySelector('#content > .card .chk .aibtn[data-aicopy="3:2"]');
    return { txt: b.querySelector("b").textContent, ok: b.classList.contains("ok"), open: b.parentNode.querySelector(".aimore").open }; });
  ok("按「複製 AI 歌單指令」後，按鈕顯示「已複製」並攤開下一步", ab.ok && /已複製/.test(ab.txt) && ab.open, JSON.stringify(ab));
  await a.context().close();

  // 深色主題：在 app.js 載入之前就套上，不會先閃一下白畫面
  const dk = await page({ ctx: { colorScheme: "dark" } });
  let release;
  await dk.route("**/assets/app.js", async (r) => { await new Promise((res) => (release = res)); await r.continue(); });
  const nav = dk.goto(U);
  await dk.waitForFunction(() => document.body !== null);
  const early = await dk.evaluate(() => document.documentElement.getAttribute("data-theme"));
  release(); await nav;
  ok("深色主題在程式載入前就套上（不閃白）", early === "dark", early);
  await dk.context().close();
}

/* ---------- 第三批：推薦錄音查核 ---------- */
group("第三批：古典課推薦錄音查核、台灣課的權威錄音");
{
  const p = await page();
  await go(p, "#week-15");
  const d = await p.evaluate(() => {
    const W = window.WORKS, T = window.COURSES.taiwan.works;
    const ps = (id) => (W[id].versions || []).map((v) => v.p).join(" ; ");
    const all = [];
    for (const id in W) for (const v of W[id].versions || []) all.push(Object.assign({ id }, v));
    // 查不到確實存在的 10 筆錄音
    const gone = [["mozart-40", "Currentzis"], ["tchaikovsky-pc1", "Yuja Wang"], ["sibelius-finlandia", "Colin Davis"],
      ["debussy-faune", "Abbado"], ["debussy-clairdelune", "Zimerman"], ["ravel-bolero", "Nézet-Séguin"],
      ["stravinsky-petrushka", "Nézet-Séguin"], ["webern-op10", "Karajan"], ["part-spiegel", "Tasmin Little"],
      ["part-fratres", "Kaljuste"]].filter(([id, s]) => ps(id).includes(s)).map((x) => x.join(":"));
    const firsts = {};
    all.forEach((v) => { if ((v.t || []).includes("first")) firsts[v.id] = (firsts[v.id] || 0) + 1; });
    const karajan = window.ARTISTS.classical.groups.reduce((a, g) => a.concat(g.list), []).find((a) => a.id === "karajan");
    const tv = (id) => T[id].versions;
    return {
      gone,
      britten: all.some((v) => v.id === "britten-ypg" && /Benjamin Britten/.test(v.p) && v.y === 1963),
      goerne: all.some((v) => v.id === "schumann-dichterliebe" && /Goerne \/ Daniil Trifonov/.test(v.p) && v.y === 2022),
      webern: ps("webern-op10"),
      badHires: all.filter((v) => v.qa === "hires" && v.y && v.y < 2000 && !/24\s?bit/i.test(v.w)).map((v) => v.id + ":" + v.p),
      badFirst: all.filter((v) => (v.t || []).includes("first") && !(v.t || []).includes("ref")).map((v) => v.id),
      multiFirst: Object.keys(firsts).filter((k) => firsts[k] > 1),
      stale: all.filter((v) => v.y && v.y <= 2016 && /近年/.test(v.w)).map((v) => v.id + ":" + v.p),
      karajan: karajan ? karajan.d : "",
      tw: {
        pasi: tv("ip-pasibutbut").map((v) => v.p + "｜" + v.q),
        amis: tv("ip-amis-drinking").map((v) => v.q).join(" ; "),
        kongkun: tv("nk-kongkun").map((v) => v.p).join(" ; "),
        bayin: T["hb-pinganxi"].title + "｜" + tv("hb-pinganxi").map((v) => v.q).join(" ; "),
        wukong: tv("hc-wukong").map((v) => v.q).join(" ; "),
        khau: tv("ks-khaudiau")[0].p,
        feng: tv("pk-fengrusong").map((v) => v.p).join(" ; ")
      }
    };
  });
  ok("查不到確實存在的 10 筆錄音已經拿掉", !d.gone.length, d.gone.join(" "));
  ok("《青少年管弦樂入門》補上作曲家 Britten 親自指揮的 1963 年錄音", d.britten);
  ok("《詩人之戀》改成確實存在的 Goerne／Trifonov（2022）", d.goerne);
  ok("魏本 Op. 10 的 Boulez 版寫對樂團（Ensemble Intercontemporain），並補上 Doráti 1962", /Boulez \/ Ensemble Intercontemporain/.test(d.webern) && /Doráti/.test(d.webern) && !/Berlin/.test(d.webern), d.webern);
  ok("2000 年以前的錄音，沒有確認過 24bit 發行就不標 Hi-Res", !d.badHires.length, d.badHires.join(" ; "));
  ok("「編者首選」只給公認代表版，而且每首最多一個", !d.badFirst.length && !d.multiFirst.length, d.badFirst.concat(d.multiFirst).join(" "));
  ok("十年以上的錄音不再寫「近年」", !d.stale.length, d.stale.join(" ; "));
  ok("Karajan 的介紹不再說本站有他的 Webern（那筆錄音不存在）", d.karajan && !/Webern/.test(d.karajan), d.karajan);

  // 編者首選固定排第一：Brahms 4 的 Kleiber（1981，16bit）不會被 Chailly（2013，Hi-Res）擠下去
  const top = (id) => p.$eval(`.work[data-work="${id}"] .vlist.top`, (e) => e.textContent);
  const b4 = await top("brahms-4");
  ok("Brahms 第四號第一個仍是 Kleiber（編者首選），而且畫面上不會出現 first 字樣", /Carlos Kleiber/.test(b4) && !/first/.test(b4), b4.slice(0, 80));
  await go(p, "#week-18");
  ok("牧神午後：高解析優先時，編者首選 Boulez 排在 Roth（Hi-Res）前面", /Boulez/.test(await top("debussy-faune")));
  await p.context().close();
  const off = await page({ state: { hiresFirst: false, touched: { hiresFirst: true } } });
  await go(off, "#week-18");
  const offOrder = await off.$$eval('.work[data-work="debussy-faune"] .vlist li', (l) => l.map((e) => e.textContent.slice(0, 40)));
  ok("關掉高解析優先：編者首選 Boulez 仍排第一，其餘照編者排的順序（Roth 接著）",
    /Boulez/.test(offOrder[0]) && /Roth/.test(offOrder[1]), offOrder.join(" ; "));
  await off.context().close();

  // 台灣課
  ok("Pasibutbut 第一個是吳榮順《布農族之歌》，拿掉了只會搜到觀光表演的「八部合音 錄音」",
    /吳榮順/.test(d.tw.pasi[0]) && !d.tw.pasi.some((x) => /八部合音 錄音/.test(x)), d.tw.pasi.join(" ; "));
  ok("〈老人飲酒歌〉列出 Enigma 取樣的那張 1988 年巴黎錄音專輯", /Polyphonies vocales/.test(d.tw.amis), d.tw.amis);
  ok("南管散曲補上蔡小月（南聲社，Ocora）", /蔡小月/.test(d.tw.kongkun), d.tw.kongkun);
  ok("客家八音改成祭典「三獻禮」的場合（平安戲是酬神演戲，不是儀式本身）", /三獻禮/.test(d.tw.bayin) && /收冬戲/.test(d.tw.bayin), d.tw.bayin);
  ok("恆春〈五孔小調〉補上 2025 年保存者演唱的《春城小唱》", /春城小唱/.test(d.tw.wukong), d.tw.wukong);
  ok("哭調第一個是「台灣第一苦旦」廖瓊枝", d.tw.khau === "廖瓊枝", d.tw.khau);
  ok("北管〈風入松〉補上保存團體彰化梨春園", /梨春園/.test(d.tw.feng), d.tw.feng);
  const t = await page();
  await go(t, "#taiwan/unit-7");
  ok("台灣課預設照編者順序：Pasibutbut 卡片上第一個就是吳榮順", /吳榮順/.test(await t.$eval('.work[data-work="ip-pasibutbut"] .vlist.top', (e) => e.textContent)));
  await go(t, "#taiwan/unit-8");
  ok("「沒有涵蓋的東西」補上車鼓與傀儡戲", await t.evaluate(() => /車鼓/.test(document.body.textContent) && /傀儡戲/.test(document.body.textContent)));
  ok("第三批的頁面沒有程式錯誤", !t.errors.length, t.errors.slice(0, 2).join(" | "));
  await t.context().close();
}

/* ---------- K. 單一檔案版 ---------- */
group("學齡前專區");
{
  const p = await page({ mobile: true });
  await go(p, "#kids");
  const home = await p.evaluate(() => ({
    h2: [...document.querySelectorAll("#content .card h2")].map((e) => e.textContent).join(" ／ "),
    units: document.querySelectorAll("#nav [data-week]").length,
    ages: [...document.querySelectorAll(".agegrid .agebtn")].map((b) => b.getAttribute("data-go") + ":" + b.querySelector("b").textContent).join(),
    mods: [...document.querySelectorAll("#nav .navmod span")].map((e) => e.textContent).join(),
    others: [...document.querySelectorAll(".others .oc [data-course]")].map((b) => b.getAttribute("data-course")).join(),
    othersHd: (document.querySelector(".others .devhelp-hd") || {}).textContent,
    zoneCard: document.querySelectorAll(".others.zones").length,
    cbtns: [...document.querySelectorAll(".cswitch .cbtn")].map((b) => b.getAttribute("data-course")).join(),
    zon: !!document.querySelector('.zbtn.on[data-course="kids"]'),
    homeLabel: [...document.querySelectorAll("#nav a, #nav button")].map((e) => e.textContent).filter((t) => /專區首頁/.test(t)).length,
    live: [...document.querySelectorAll("#nav [data-go], #nav a")].some((e) => /p-live/.test(e.getAttribute("data-go") || e.getAttribute("href") || ""))
  }));
  ok("專區首頁、12 個單元、三個年齡段（0–1、1–3、3–6 歲）",
    /學齡前音樂專區/.test(home.h2) && home.units === 12 && home.mods === "0–1 歲,1–3 歲,3–6 歲", JSON.stringify({ h2: home.h2, units: home.units, mods: home.mods }));
  ok("首頁第一張卡片問「孩子現在幾歲？」，三顆按鈕各帶到該年齡段的第一個單元",
    /孩子現在幾歲/.test(home.h2) && home.ages === "unit-1:0–1 歲,unit-4:1–3 歲,unit-8:3–6 歲", home.ages);
  ok("專區首頁列出「大人自己的三門課」，不再列專區自己", home.others === "classical,taiwan,jazz" && /大人自己的三門課/.test(home.othersHd || "") && !home.zoneCard, `${home.othersHd}：${home.others}`);
  ok("上方的課程切換器仍然只有三門課；專區按鈕另外一顆、亮著", home.cbtns === "classical,taiwan,jazz" && home.zon, home.cbtns);
  ok("選單第一項叫「專區首頁」", home.homeLabel === 1, home.homeLabel);
  ok("專區選單裡沒有「第一次聽音樂會」（那是給大人的）", !home.live);

  await p.click('.agebtn[data-go="unit-4"]'); await p.waitForTimeout(200);
  ok("按「1–3 歲」直接到單元 4", /#kids\/unit-4$/.test(p.url()) && /拍拍手/.test(await p.$eval("#content", (e) => e.innerText)), p.url());

  // 用詞：專區把「本週任務」「自我檢核」換成親子的說法
  await go(p, "#kids/unit-2");
  const words = await p.evaluate(() => {
    document.querySelectorAll("#content details").forEach((d) => { d.open = true; });
    const t = document.querySelector("#content").innerText;
    return {
      theory: (document.querySelector("details.theory > summary") || {}).textContent || "",
      h3: [...document.querySelectorAll("#content h3")].map((h) => h.textContent).join(" | "),
      fold: [...document.querySelectorAll(".f-task > summary")].map((s) => s.textContent).join(" | "),
      cross: (document.querySelector(".cross h4") || {}).textContent || "",
      old: /本週任務|自我檢核|聆聽任務總覽|必聽曲目與版本建議/.test(t)
    };
  });
  ok("單元頁的標題是「三個親子活動」「觀察看看」「這個單元的曲子」",
    /三個親子活動/.test(words.h3) && /觀察看看/.test(words.h3) && /這個單元的曲子/.test(words.h3), words.h3);
  ok("說明區叫「為什麼這樣玩？研究和出處」、曲目上的摺疊列叫「親子活動」",
    /為什麼這樣玩？研究和出處/.test(words.theory) && /親子活動/.test(words.fold), `${words.theory} ／ ${words.fold}`);
  ok("專區頁面上看不到「本週任務」「自我檢核」這類大人課程的用詞", !words.old);
  ok("連到大人課程的區塊標題是「大人想自己多聽一點」", /大人想自己多聽一點/.test(words.cross), words.cross);

  // 從專區點進大人的課，會真的切換到那門課
  await p.evaluate(() => { document.querySelector('.cross a.xlink[href="#jazz/unit-6"]').click(); });
  await p.waitForTimeout(250);
  ok("專區單元 2 的延伸連結帶到爵士樂課單元 6，而且切換器跟著換到爵士樂",
    /#jazz\/unit-6$/.test(p.url()) && /爵士樂/.test(await p.$eval(".cbtn.on", (b) => b.textContent)), p.url());

  // 最後一個單元不出現「第一次聽音樂會」按鈕
  await go(p, "#kids/unit-12");
  ok("專區最後一個單元沒有「買票、座位、什麼時候拍手」按鈕", !(await p.evaluate(() => !!document.querySelector('#content [data-go="p-live"]'))));

  // 大人的課程首頁底下有一張專區的卡片
  for (const h of ["#classical", "#taiwan", "#jazz"]) {
    await go(p, h);
    const z = await p.evaluate(() => {
      const c = document.querySelector(".others.zones");
      return c ? c.innerText.replace(/\s+/g, " ") : "";
    });
    ok(`${h === "#classical" ? "古典課" : h}首頁有「家裡有小小孩？」卡片，可以切到學齡前專區`, /家裡有小小孩/.test(z) && /切換到學齡前專區/.test(z), z.slice(0, 60));
  }
  await p.click('.others.zones [data-course="kids"]'); await p.waitForTimeout(200);
  ok("按了卡片就到專區首頁", /#kids\/?$/.test(p.url()) && /孩子現在幾歲/.test(await p.$eval("#content", (e) => e.innerText)), p.url());
  await p.context().close();

  // 預設：專區用 YouTube（阿公阿嬤不一定有 KKBOX），不做 Hi-Res 優先排序
  const q = await page({ mobile: true });
  await go(q, "#jazz");
  await q.evaluate(() => { document.querySelector('.zbtn[data-course="kids"]').click(); });
  await q.waitForTimeout(200);
  const st = await q.evaluate(() => JSON.parse(localStorage.getItem("cmc.v1")));
  ok("從爵士課切到專區：主要平台換成 YouTube、不做 Hi-Res 優先", st.platform === "youtube" && st.hiresFirst === false, `platform=${st.platform} hiresFirst=${st.hiresFirst}`);
  await q.context().close();

  // 隱藏歷史錄音時，〈A-Tisket, A-Tasket〉仍然有能按的版本（兒歌版）
  const r = await page({ mobile: true, state: { hideHistoric: true } });
  await go(r, "#kids/unit-12");
  await r.evaluate(() => document.querySelector('.work[data-work="k-atisket"] .ttl').click());
  await r.waitForTimeout(100);
  const top = await r.evaluate(() => {
    const t = document.querySelector('.work[data-work="k-atisket"] .vlist.top');
    return t ? t.innerText : "";
  });
  ok("隱藏歷史錄音時，〈A-Tisket, A-Tasket〉最上面換成兒歌版，照樣能播", /童謠版本/.test(top), top.slice(0, 40));
  await r.context().close();

  // 參考資料：周育如教授的文章有出處、有「未經審閱」的說明，外部連結都開新分頁
  const s = await page();
  await go(s, "#kids/p-refs");
  const refs = await s.evaluate(() => {
    const links = [...document.querySelectorAll("#content a[href^='http']")];
    const t = document.querySelector("#content").innerText;
    return {
      n: links.length,
      safe: links.every((a) => a.target === "_blank" && /noopener/.test(a.rel)),
      chou: /周育如教授（國立清華大學幼兒教育學系）/.test(t) && /未經周教授審閱/.test(t) && /不代表她推薦本站/.test(t),
      books: links.filter((a) => /books\.com\.tw|cosmiccare|nthu\.edu\.tw|doaj|ericdata/.test(a.href)).length
    };
  });
  ok(`參考資料頁有 ${refs.n} 個外部連結，全部開新分頁、帶 noopener`, refs.n >= 40 && refs.safe, refs.n);
  ok("周育如教授的書、文章、論文都附連結，並寫明「編者的延伸、未經她審閱」", refs.chou && refs.books >= 6, `連結 ${refs.books} 個`);
  await go(s, "#kids/p-start");
  ok("「先從這裡開始」也寫明專區沒有經過幼教老師、醫師或語言治療師審閱",
    /沒有經過幼教老師、醫師或語言治療師審閱/.test(await s.evaluate(() => { document.querySelectorAll("#content details").forEach((d) => { d.open = true; }); return document.querySelector("#content").innerText; })));
  await s.context().close();

  // 最大字級、最窄的手機：專區按鈕的字不能被切掉、不能擠成直排
  for (const f of [1, 1.75]) {
    const m = await page({ mobile: true, width: 320, state: { fs: f } });
    await go(m, "#kids");
    await m.click("#menuBtn"); await m.waitForTimeout(250);
    const z = await m.$eval('.zbtn[data-course="kids"]', (b) => {
      const label = b.querySelector("b");
      return { clip: b.scrollWidth > b.clientWidth + 1, oneLine: label.getClientRects().length === 1 };
    });
    ok(`字級 ×${f}、320px 寬：專區按鈕「學齡前專區」完整、在同一行`, !z.clip && z.oneLine, JSON.stringify(z));
    await m.context().close();
  }
}

/* ---------- K2. 學齡前專區：家長檢視後的改進 ---------- */
// 五位家長（AI 模擬的不同年齡層角色）檢視專區後，三批修改的回歸測試
group("學齡前專區：家長檢視後的改進");
{
  const hash = (q) => q.evaluate(() => location.hash);
  const p = await page({ mobile: true });

  // 第一批：單元頁一打開就看到「先做這個」
  const rows = [];
  for (let n = 1; n <= 12; n++) {
    await go(p, "#kids/unit-" + n);
    rows.push(await p.evaluate((n) => {
      const q = document.querySelector(".quick"), th = document.querySelector("details.theory"), w = document.querySelector("#content .work"),
        k = document.querySelector("#content .zlead");
      const Y = (e) => (e ? e.getBoundingClientRect().top + scrollY : 1e9);
      return {
        n, ok: !!q && Y(q) < Y(th) && Y(q) < Y(w) && Y(q) < innerHeight && !th.open &&
          !!q.querySelector(".mustb") && q.querySelector(".qk-t").textContent.length > 6 &&
          !!q.querySelector('[data-jump="acts-' + n + '"]') && !!document.getElementById("acts-" + n) &&
          !!k && !k.closest("details") && Y(k) < Y(q) &&
          // 開場那一段話（banner）收進「為什麼這樣玩？」，不擋在「先做這個」前面（第 12 單元最後的「接下來呢」在頁尾，不算）
          [...document.querySelectorAll("#content .banner")].every((b) => b.closest("details.theory") || Y(b) > Y(q))
      };
    }, n));
  }
  const badQ = rows.filter((r) => !r.ok).map((r) => r.n);
  ok("12 個單元：標題底下一句重點，接著就是「先做這個」；開場說明和研究收在「為什麼這樣玩？」", !badQ.length, badQ.join(","));
  await go(p, "#kids/unit-8");
  const how = await p.evaluate(() => {
    const b = document.querySelector(".quick .how .howplay");
    return { t: b && b.textContent, href: b && b.getAttribute("href") };
  });
  ok("要放音樂的活動，旁邊直接有播放鈕（預設 YouTube）", /放〈山魔王的宮殿〉/.test(how.t || "") && /youtube\.com\/results/.test(how.href || ""), JSON.stringify(how));
  await go(p, "#kids/unit-1");
  ok("不用放音樂的活動寫「不用放音樂，你唱就好」，不放播放鈕",
    await p.evaluate(() => /不用放音樂/.test(document.querySelector(".quick .how").textContent) && !document.querySelector(".quick .howplay")));
  await p.tap('.quick [data-jump="acts-1"]'); await p.waitForTimeout(700);
  ok("「看完整做法 ↓」跳到三個親子活動，第一項的「怎麼玩」自動打開", await p.evaluate(() =>
    Math.abs(document.getElementById("acts-1").getBoundingClientRect().top) < 140 &&
    document.querySelector("#acts-1 ~ ul.chk details.tkmore").open));

  // 勾選：只有方框能勾、勾完標「✓ 做過了」；勾了「先做這個」就出現「這個單元做完了」
  const li = "#acts-1 ~ ul.chk li.must";
  await p.tap(`${li} .cktx`);
  ok("點到活動文字不會誤勾", !(await p.$eval(`${li} input`, (i) => i.checked)));
  await p.tap(`${li} .ckbox`);
  const st = await p.$eval(li, (l) => {
    const r = l.querySelector(".ckbox").getBoundingClientRect();
    return { on: l.querySelector("input").checked, tag: getComputedStyle(l.querySelector(".dntag")).display, mk: getComputedStyle(l.querySelector(".mkdone")).display, w: r.width, h: r.height };
  });
  ok("點方框勾起來，標「✓ 做過了」，方框的觸控範圍 ≥ 44px", st.on && st.tag !== "none" && st.w >= 44 && st.h >= 44, JSON.stringify(st));
  ok("勾了「先做這個」之後，旁邊出現「✓ 這個單元做完了」", st.mk !== "none");
  await p.tap(`${li} .mkdone`); await p.waitForTimeout(150);
  const dn = await p.evaluate(() => ({
    btns: [...document.querySelectorAll('[data-done="kids:1"]')].map((b) => b.textContent).join(" / "),
    saved: JSON.parse(localStorage.getItem("cmc.v1")).done["kids:1"],
    prog: (document.querySelector("#nav .navprog") || {}).textContent
  }));
  ok("按了就記成完成，頁面底下那顆一起變「✓ 已完成」，選單上的進度也跟著變", dn.saved === true && dn.btns === "✓ 已完成 / ✓ 已完成" && dn.prog === "1／3", JSON.stringify(dn));

  // 【史】【析】【選】點了有說明
  await go(p, "#kids/unit-2");
  await p.tap("details.theory > summary"); await p.waitForTimeout(150);
  await p.tap(".theory .tierkey .tier"); await p.waitForTimeout(150);
  const tip = await p.evaluate(() => { const t = document.getElementById("tiptip"); return t && t.classList.contains("on") ? t.textContent : ""; });
  ok("點【史】【析】【選】跳出說明", /【史】有出處的事實/.test(tip), tip.slice(0, 30));
  await p.keyboard.press("Escape");
  ok("按 Esc 或點別的地方就收起來", !(await p.evaluate(() => document.getElementById("tiptip").classList.contains("on"))));
  await p.context().close();

  // 第二批：返回鍵先關選單、從大人的課回得來、上一頁回到原本的位置
  const b = await page({ mobile: true });
  await go(b, "#kids/unit-1"); await go(b, "#kids/unit-2");
  await b.tap("#menuBtn"); await b.waitForTimeout(300);
  await b.goBack(); await b.waitForTimeout(300);
  ok("選單打開時按手機的返回鍵：只關選單，還在同一頁", !(await b.$eval("#side", (s) => s.classList.contains("open"))) && (await hash(b)) === "#kids/unit-2", await hash(b));
  await b.tap("#menuBtn"); await b.waitForTimeout(300);
  await b.tap("#sideClose"); await b.waitForTimeout(300);
  await b.goBack(); await b.waitForTimeout(300);
  ok("按 ✕ 關掉選單之後，返回鍵照常回上一頁（不會按了沒反應）", (await hash(b)) === "#kids/unit-1", await hash(b));
  await go(b, "#kids/unit-5");
  await b.tap("#menuBtn"); await b.waitForTimeout(300);
  await b.tap('#nav .navitem[data-go="unit-9"]'); await b.waitForTimeout(300);
  await b.goBack(); await b.waitForTimeout(300);
  ok("從選單換頁之後按返回鍵，回到原本那頁", (await hash(b)) === "#kids/unit-5", await hash(b));
  await b.tap("#setBtn"); await b.waitForTimeout(300);
  await b.goBack(); await b.waitForTimeout(300);
  ok("設定面板打開時按返回鍵：只關面板", !(await b.$eval("#drawer", (d) => d.classList.contains("open"))) && (await hash(b)) === "#kids/unit-5", await hash(b));

  await go(b, "#kids/unit-2");
  await b.evaluate(() => { document.querySelector("details.theory").open = true; });
  const y0 = await b.evaluate(() => { document.querySelector('.cross a.xlink[href="#jazz/unit-6"]').scrollIntoView({ block: "center", behavior: "instant" }); return Math.round(scrollY); });
  await b.tap('.cross a.xlink[href="#jazz/unit-6"]'); await b.waitForTimeout(300);
  const bar = await b.$eval(".zret [data-zret]", (x) => x.textContent).catch(() => "");
  ok("從專區點進大人的課：從最上面開始，最上面有「← 回學齡前專區（第 2 單元）」",
    (await hash(b)) === "#jazz/unit-6" && (await b.evaluate(() => scrollY)) < 5 && /回學齡前專區（第 2 單元）/.test(bar), bar);
  ok("這時不再重複顯示「家裡有 0–6 歲的小小孩？」那一行", !(await b.$(".zline")));
  await go(b, "#jazz/unit-5");
  ok("在大人的課裡換頁，回去的那一條還在", !!(await b.$(".zret")));
  await b.tap(".zret [data-zret]"); await b.waitForTimeout(400);
  const y1 = await b.evaluate(() => Math.round(scrollY));
  ok("點了回到專區第 2 單元、剛才捲到的位置", (await hash(b)) === "#kids/unit-2" && Math.abs(y1 - y0) < 40, `${y0} → ${y1}`);
  await b.tap('.cross a.xlink[href="#jazz/unit-6"]').catch(() => {}); await b.waitForTimeout(300);
  await b.tap(".zret .zretx"); await b.waitForTimeout(150);
  await go(b, "#jazz/unit-2");
  ok("按 ✕ 關掉那一條之後就不再出現", !(await b.$(".zret")));

  await go(b, "#kids/unit-4");
  await b.tap("#content .work .workhd"); await b.waitForTimeout(100);
  await b.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await b.evaluate(() => document.querySelector('[data-go="p-safe"]').click()); await b.waitForTimeout(300);
  const top = await b.evaluate(() => scrollY);
  await b.goBack(); await b.waitForTimeout(400);
  const back = await b.evaluate(() => ({ y: Math.round(scrollY), open: !!document.querySelector(".work.open") }));
  ok("點連結到新的一頁從最上面開始；按上一頁回到剛才的位置，曲目也還展開著", top < 5 && Math.abs(back.y - 900) < 40 && back.open, JSON.stringify(back));
  ok("返回鍵、回專區、回到原位置這些操作沒有程式錯誤", !b.errors.length, b.errors.slice(0, 2).join(" | "));
  await b.context().close();

  // 從主畫面圖示打開（網址沒有 #）：回到上次用的那門課、接著上次的單元
  const r = await page({ mobile: true, state: { lastC: "kids", lastU: { kids: 6 }, done: { "kids:4": true, "kids:5": true } } });
  await r.goto(U); await r.waitForSelector("#content .card"); await r.waitForTimeout(120);
  ok("網址沒有 # 時，打開上次用的學齡前專區", (await hash(r)) === "#kids/", await hash(r));
  const home = await r.evaluate(() => ({
    last: (document.querySelector(".lastu .iconbtn") || {}).textContent || "",
    ages: [...document.querySelectorAll(".agegrid .agebtn")].map((x) => x.getAttribute("data-go") + "|" + ((x.querySelector(".agedone") || {}).textContent || "")),
    more: [...document.querySelectorAll(".agesmore [data-go]")].map((x) => x.getAttribute("data-go")).join()
  }));
  ok("專區首頁：「上次看到：第 6 單元」", /上次看到：第 6 單元/.test(home.last), home.last);
  ok("年齡按鈕帶到還沒做的那個單元，並寫出做過幾個", home.ages[1] === "unit-6|做過 2／4", home.ages.join(" ; "));
  ok("年齡按鈕底下有「兩個孩子」與「阿公阿嬤帶孫」的入口", home.more === "p-together,unit-7", home.more);
  await r.context().close();
  const r2 = await page({ mobile: true, state: { lastC: "jazz" } });
  await go(r2, "#week-3");
  ok("網址有 # 的照舊打開那一頁（不會被帶走）", (await hash(r2)) === "#week-3");
  await r2.context().close();

  // 愛聽的歌：每首歌都能回到它的單元
  const f = await page({ mobile: true, state: { fav: { "k-carnival": true, "saintsaens-carnival": true } } });
  await go(f, "#kids/unit-1");
  await f.tap("#favBtn"); await f.waitForTimeout(300);
  const fv = await f.evaluate(() => ({
    hd: (document.querySelector("#drawer h3") || {}).textContent || "",
    links: [...document.querySelectorAll("#drawer [data-gofav]")].map((x) => x.textContent).join(" ; ")
  }));
  ok("專區裡收藏叫「愛聽的歌」，每首歌有「看玩法：第 N 單元 →」", /愛聽的歌/.test(fv.hd) && /看玩法：第 6 單元/.test(fv.links) && /第 1 週/.test(fv.links), JSON.stringify(fv));
  await f.tap('#drawer [data-gofav="kids|unit-6"]'); await f.waitForTimeout(300);
  ok("點了直接到那個單元", (await hash(f)) === "#kids/unit-6" && !(await f.$eval("#drawer", (d) => d.classList.contains("open"))), await hash(f));
  await f.context().close();

  // 第三批：搜尋找得到活動與說明頁、安全頁、參考資料、大字級
  const s = await page({ mobile: true });
  await go(s, "#kids/");
  const found = [];
  for (const [q, re] of [["螢幕", /說明頁 [1-9]/], ["睡前", /單元 [1-9]/], ["拍手", /單元 [1-9]/], ["音量", /放音樂前先看/]]) {
    await s.fill("#q", q); await s.waitForTimeout(400);
    if (!re.test(await s.$eval("#content", (c) => c.innerText))) found.push(q);
  }
  ok("在專區搜「螢幕」「睡前」「拍手」「音量」，找得到活動和說明頁", !found.length, found.join(","));
  await s.fill("#q", ""); await s.waitForTimeout(300);

  await go(s, "#kids/p-safe");
  const safe = await s.evaluate(() => {
    document.querySelectorAll("#content details").forEach((d) => { d.open = true; });
    const tw = document.querySelector("#content .tw.cards");
    return {
      folds: [...document.querySelectorAll("#content .card > details > summary, #content .card > .fold > summary, #content details.f-page > summary")].length,
      cards: !!tw, fit: tw && tw.scrollWidth <= tw.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth,
      labels: tw && [...tw.querySelectorAll("tbody td")].every((td) => td.getAttribute("data-label")),
      first: tw && tw.querySelector("tbody td:nth-child(2)").getAttribute("data-label")
    };
  });
  ok("「放音樂前先看」：螢幕時間表在手機上變成一張張卡片，不用左右滑", safe.cards && safe.fit && safe.labels, JSON.stringify(safe));
  ok("螢幕時間表最先列的是台灣的衛福部", /衛福部|衛生福利部/.test(safe.first || ""), safe.first);
  ok("選單上「放音樂前先看」排在各年齡段前面", await s.evaluate(() => {
    const items = [...document.querySelectorAll("#nav .navitem")].map((x) => x.getAttribute("data-go"));
    return items.indexOf("p-safe") > -1 && items.indexOf("p-safe") < items.indexOf("unit-1");
  }));

  await go(s, "#kids/p-refs");
  const refs = await s.evaluate(() => ({
    toc: document.querySelectorAll("#content .toc [data-jump]").length,
    h3: document.querySelectorAll("#content h3.jumpto").length,
    tails: [...document.querySelectorAll("#content .reftail [data-go]")].map((x) => x.getAttribute("data-go"))
  }));
  ok("參考資料頁最上面有目錄，點了跳到那一段", refs.toc >= 5 && refs.toc === refs.h3, `${refs.toc}／${refs.h3}`);
  ok("出處後面「用到它的地方」點了就能過去", refs.tails.length >= 20, refs.tails.length);
  await s.tap(`#content .reftail [data-go="${refs.tails[0]}"]`); await s.waitForTimeout(300);
  ok("點了真的到那一頁", (await hash(s)) === "#kids/" + refs.tails[0], await hash(s));

  await s.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await go(s, "#kids/");
  if (!(await s.evaluate(() => !!navigator.share))) {
    await s.tap("[data-share]"); await s.waitForTimeout(300);
    const clip = await s.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    ok("「傳給家人」：沒有系統分享時，複製專區的網址", /\/classical-music\/kids\/$/.test(clip), clip);
  }
  ok("專區沒有程式錯誤", !s.errors.length, s.errors.slice(0, 2).join(" | "));
  await s.context().close();

  // 專區自己的分享網址：有自己的預覽圖，打開就進專區首頁
  const kh = fs.readFileSync(path.join(ROOT, "kids/index.html"), "utf8");
  const km = (prop) => (kh.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`)) || [])[1] || "";
  const kimg = path.join(ROOT, "assets/og-kids.png");
  const kd = fs.existsSync(kimg) ? fs.readFileSync(kimg) : null;
  ok("kids/ 分享頁：標題是專區、預覽圖是完整網址、1200×630",
    /學齡前音樂專區/.test(km("og:title")) && /^https:\/\/.+\/assets\/og-kids\.png$/.test(km("og:image")) && km("og:url").endsWith("/kids/") &&
    kd && kd.readUInt32BE(16) === 1200 && kd.readUInt32BE(20) === 630, km("og:image"));
  const k = await page({ mobile: true });
  await k.goto(U + "kids/"); await k.waitForSelector("#content .card"); await k.waitForTimeout(150);
  ok("打開 kids/ 直接進專區首頁", /\/#kids\/$/.test(k.url()) && /孩子現在幾歲/.test(await k.$eval("#content", (c) => c.innerText)), k.url());
  await k.context().close();

  // 最大字級：搜尋框平常縮成 🔍、☰ 旁邊寫「選單」；點了 🔍 才展開
  const g = await page({ mobile: true, width: 360, state: { fs: 1.75 } });
  await go(g, "#kids/unit-1");
  const t0 = await g.evaluate(() => ({ lbl: getComputedStyle(document.querySelector("#menuBtn .lbl")).display, fav: getComputedStyle(document.querySelector("#favBtn")).display, over: document.documentElement.scrollWidth > innerWidth }));
  await g.tap(".sico"); await g.waitForTimeout(200);
  const t1 = await g.evaluate(() => ({ q: Math.round(document.querySelector("#q").getBoundingClientRect().width), fav: getComputedStyle(document.querySelector("#favBtn")).display, focus: document.activeElement.id }));
  ok("最大字級：☰ 旁邊寫「選單」，上方一列不超出螢幕", t0.lbl !== "none" && t0.fav !== "none" && !t0.over, JSON.stringify(t0));
  ok("最大字級：點 🔍 展開搜尋框、可以直接打字（★ ⚙ 先讓位）", t1.q >= 150 && t1.fav === "none" && t1.focus === "q", JSON.stringify(t1));
  await g.context().close();
}

/* ---------- K3. 學齡前專區：少字版 ---------- */
// 站長覺得「說明文字好多」之後的改版：每件事只說一次、一項活動一句話、細節點開才看、提示說一次就好
group("學齡前專區：少字版");
{
  const p = await page({ mobile: true });
  const chars = () => p.evaluate(() => document.querySelector("#content").innerText.replace(/\s+/g, "").length);

  await go(p, "#kids/");
  const home = await p.evaluate(() => ({
    stats: !!document.querySelector("#content .stats"),
    guide: ((document.querySelector("#content .banner") || {}).innerHTML || "").split(/<br\s*\/?>/).length,
    others: [...document.querySelectorAll(".others.compact [data-course]")].map((b) => b.getAttribute("data-course")).join(),
    otherText: ((document.querySelector(".others.compact") || {}).innerText || "").replace(/\s+/g, ""),
    shareHd: !!document.querySelector(".sharebox .devhelp-hd")
  }));
  const hc = await chars();
  ok("專區首頁：一句介紹、三行重點，沒有數字格", !home.stats && home.guide === 3, JSON.stringify(home));
  ok("「大人自己的三門課」只剩一排按鈕，不附介紹", home.others === "classical,taiwan,jazz" && home.otherText.length < 30 && !home.shareHd, home.otherText);
  // 字數上限：防止之後又慢慢長回去（改版前：首頁約 920 字、單元頁 880–1150、〈先從這裡開始〉1330）
  ok(`專區首頁 ${hc} 字（上限 450）`, hc <= 450, hc);

  const acts = [], unitChars = [];
  for (let n = 1; n <= 12; n++) {
    await go(p, "#kids/unit-" + n);
    unitChars.push(await chars());
    acts.push(await p.evaluate((n) => {
      const ul = document.querySelector("#acts-" + n + " ~ ul.chk");
      const lis = ul ? [...ul.querySelectorAll(":scope > li")] : [];
      const bad = lis.filter((li) => {
        const t = li.querySelector(".cktx .tkt"), m = li.querySelector("details.tkmore"), f = m && m.querySelector(".tkfull");
        // 收起的 <details> 裡的東西，新版 Chromium 仍有版面框，要用 checkVisibility() 判斷看不看得到
        return !t || !m || m.open || !f || f.checkVisibility() || f.textContent.length <= t.textContent.length ||
          !!m.closest("label") || m.querySelector("summary").getBoundingClientRect().height < 44;
      }).length;
      return { n, count: lis.length, bad };
    }, n));
  }
  const badA = acts.filter((a) => a.bad || a.count !== 3).map((a) => a.n);
  ok("12 個單元 × 3 項活動：平常只看到一句話，完整做法收在「怎麼玩」（預設收起、不在勾選框裡、好按）", !badA.length, JSON.stringify(acts.filter((a) => badA.includes(a.n))));
  ok(`單元頁 ${Math.min(...unitChars)}–${Math.max(...unitChars)} 字（上限 750）`, Math.max(...unitChars) <= 750, unitChars.join(","));

  // 收起完整做法之後，要緊的安全提醒還是看得到
  await go(p, "#kids/unit-8");
  const u8 = await p.evaluate(() => (document.querySelector(".quick .pvol") || {}).textContent || "");
  ok("第 8 單元〈山魔王的宮殿〉越來越大聲：「先做這個」裡就有音量提醒", /越來越大聲/.test(u8), u8);
  ok("專區的曲目清單沒有「延伸（深化）」這種大人課的分級用語（活動要用的曲子直接列在一起）",
    await p.evaluate(() => !/深化/.test(document.querySelector("#content").innerText) && !!document.querySelector('#content .work[data-work="k-carnival"]')));
  await go(p, "#kids/unit-12");
  const u12 = await p.evaluate(() => document.querySelector(".quick").innerText);
  ok("第 12 單元做沙鈴：「先做這個」就寫瓶蓋封牢、3 歲以下大人搖", /瓶蓋封牢/.test(u12) && /3 歲以下/.test(u12), u12.slice(0, 80));
  // 完整做法收進「怎麼玩」之後，做之前就該知道的安全要點，不點開也要看得到（innerText 不含收起來的內容）
  const SAFE = {
    2: ["托住頭和脖子", "抱穩"], 4: ["手扶好"], 6: ["先清出一塊空間"], 8: ["原地踏步", "把音量調小"],
    9: ["音量在開頭調好", "不要調大"], 12: ["瓶蓋封牢", "3 歲以下", "玩完收好", "小心手指和臉"]
  };
  const hid = [];
  for (let n = 1; n <= 12; n++) {
    await go(p, "#kids/unit-" + n);
    const t = await p.evaluate(() => document.querySelector("#content").innerText);
    for (const k of ["音量小聲", "手機螢幕朝下", ...(SAFE[n] || [])]) if (!t.includes(k)) hid.push(`單元 ${n}：${k}`);
  }
  ok("12 個單元：音量小聲、螢幕朝下，以及各活動的安全要點，不用點開就看得到", !hid.length, hid.join("；"));

  // 曲名底下只留中文、不重複
  const subs = [];
  for (const n of [1, 3, 6, 7, 11, 12]) {
    await go(p, "#kids/unit-" + n);
    subs.push(...(await p.evaluate(() => [...document.querySelectorAll("#content .work .ttl em")].map((e) => e.textContent))));
  }
  const badSub = subs.filter((t) => (t.match(/[A-Za-z]/g) || []).length > (t.match(/[\u3400-\u9fff]/g) || []).length || /客家念謠 · 客家念謠/.test(t));
  ok("專區曲名底下的副標只留中文（作曲家外文名、英文曲名拿掉），也不重複", subs.length >= 4 && !badSub.length, badSub.join(" ; ") || subs.join(" ; "));

  await go(p, "#kids/p-start");
  const ps = await p.evaluate(() => {
    const f = [...document.querySelectorAll("#content details.f-page")];
    return {
      pr: f.filter((d) => /^[1-5]\. /.test(d.querySelector("summary").textContent.trim())).length,
      open: f.some((d) => d.open),
      dup: /只要記得三件事/.test(document.querySelector("#content").innerText)
    };
  });
  const pc = await chars();
  ok("〈先從這裡開始〉：五個原則一條一句結論，研究和出處點開才看；不再另外重複一次「三件事」", ps.pr === 5 && !ps.open && !ps.dup, JSON.stringify(ps));
  ok(`〈先從這裡開始〉${pc} 字（上限 800）`, pc <= 800, pc);
  ok("少字版的頁面沒有程式錯誤", !p.errors.length, p.errors.slice(0, 2).join(" | "));
  await p.context().close();

  // 「按了會打開搜尋結果…螢幕朝下」這種操作提示只說一次；音量提醒每次都在
  const h = await page({ mobile: true });
  await go(h, "#kids/unit-8");
  await h.evaluate(() => document.querySelector('.work[data-work="k-mountain-king"] .ttl').click()); await h.waitForTimeout(150);
  const b0 = await h.evaluate(() => ({ gen: !!document.querySelector(".work.open .phgen"), vol: !!document.querySelector(".work.open .pvol") }));
  await h.tap(".work.open [data-seen]"); await h.waitForTimeout(150);
  const b1 = await h.evaluate(() => ({ gen: !!document.querySelector(".phgen"), vol: !!document.querySelector(".work.open .pvol"), seen: (JSON.parse(localStorage.getItem("cmc.v1")).seen || {}).playhint === true }));
  await go(h, "#kids/unit-1");
  await h.evaluate(() => document.querySelector("#content .work .ttl").click()); await h.waitForTimeout(150);
  const b2 = await h.evaluate(() => ({ open: !!document.querySelector(".work.open"), gen: !!document.querySelector(".phgen") }));
  ok("曲子底下的操作提示按「知道了」就不再出現（換單元也不會）", b0.gen && !b1.gen && b1.seen && b2.open && !b2.gen, JSON.stringify({ b0, b1, b2 }));
  ok("音量提醒不跟著消失：〈山魔王的宮殿〉越來越大聲的提醒還在", b0.vol && b1.vol);
  ok("按「知道了」沒有程式錯誤", !h.errors.length, h.errors.slice(0, 2).join(" | "));
  await h.context().close();
}

group("單一檔案版（dist/）");
{
  const p = await page({ state: { done: { 1: true } } });
  const go2dist = async (q, h = "") => { await q.goto("file://" + path.join(ROOT, "dist/index.html") + h); await q.waitForSelector("#content .card", { timeout: 4000 }); };
  await p.goto("file://" + path.join(ROOT, "dist/index.html") + "#week-4");
  const shown = await p.waitForSelector("#content .card", { timeout: 4000 }).then(() => true).catch(() => false);
  ok("dist/index.html 直接點兩下就能開", shown);
  ok("單一檔案版沒有程式錯誤", !p.errors.length, p.errors.slice(0, 2).join(" | "));
  await go2dist(p, "#jazz/unit-2");
  ok("單一檔案版也包含爵士課", /藍調：十二小節的骨架/.test(await p.$eval("#content .card h2", (e) => e.textContent)));
  const d = fs.readFileSync(path.join(ROOT, "dist/index.html"), "utf8");
  ok("單一檔案版拿掉了找不到的圖檔連結，網站圖示改為內嵌", !/<[^>]+\sdata-pwa>/.test(d) && /rel="icon" href="data:image\/svg\+xml,/.test(d));
  await go2dist(p);
  await p.click('.devhelp [data-open="sync"]'); await p.waitForTimeout(150);
  ok("從單一檔案版產生的搬家連結指向正式網站（不是 file://）",
    (await p.$eval("#syncUrl", (e) => e.value)).startsWith("https://erich0793.github.io/classical-music/?sync="));
  await p.context().close();
}

await browser.close();
server.close();

/* ---------- 報告 ---------- */
let cur = "";
for (const r of results) {
  if (r.section !== cur) { cur = r.section; console.log("\n" + cur); }
  console.log(`  ${r.pass ? "✓" : "✗"} ${r.name}${r.detail && (!r.pass || process.env.VERBOSE) ? "  — " + r.detail : ""}`);
}
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length} / ${results.length} 通過` + (fail.length ? `，${fail.length} 項失敗` : ""));
process.exit(fail.length ? 1 : 0);
