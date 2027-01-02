#!/usr/bin/env node
/* 把 index.html + assets/* 內聯成單一 dist/index.html
   用途：離線收藏、寄給別人、或丟到任何靜態空間。無外部相依。 */
const fs = require("fs");
const path = require("path");

const root = __dirname;
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let html = read("index.html");

// 驗證 data-links.js 的 key 都對得上實際版本的搜尋字串，
// 打錯字的 key 會靜默失效，這裡先擋下來。
{
  const sandbox = { window: {} };
  for (const f of ["data-works-a.js", "data-works-b.js", "data-links.js"]) {
    new Function("window", read("assets/" + f))(sandbox.window);
  }
  const valid = new Set();
  for (const w of Object.values(sandbox.window.WORKS)) {
    valid.add(w.q);
    for (const v of w.versions) valid.add(v.q);
  }
  const bad = Object.keys(sandbox.window.PINNED || {}).filter((k) => !valid.has(k));
  if (bad.length) {
    console.error("data-links.js 有對不上任何搜尋字串的 key：");
    bad.forEach((k) => console.error("  " + JSON.stringify(k)));
    process.exit(1);
  }

  // 課程 §2.1 的搜尋原則是「作曲家 + 作品 + 演奏者」三段式。
  // 缺作曲家會讓搜尋落到同名作品上，缺演奏者則每個版本會搜到同一批結果。
  const fold = (s) =>
    (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const surname = (c) =>
    (c || "").replace(/（.*?）/g, "").replace(/\(.*?\)/g, "").trim()
      .split(/\s+/).filter((x) => !/^[A-Z]\.$/.test(x)).pop() || "";
  const problems = [];
  for (const [id, w] of Object.entries(sandbox.window.WORKS)) {
    const sn = fold(surname(w.composer));
    const seen = new Map();
    for (const v of w.versions) {
      const q = fold(v.q);
      if (sn && !q.includes(sn)) problems.push(`${id} / ${v.p}：搜尋字串缺作曲家「${surname(w.composer)}」→ "${v.q}"`);
      if (seen.has(q)) problems.push(`${id}：兩個版本的搜尋字串相同 → "${v.q}"（${seen.get(q)} / ${v.p}）`);
      seen.set(q, v.p);
    }
  }

  // 古典課的音質標記規則（README〈音質標記怎麼判定〉）。原本同是單聲道，有的標 Hi-Fi、有的標歷史；
  // 同樣寫著「有 24bit 重製」，有的標 Hi-Res、有的標 Hi-Fi——這裡把規則寫死，標錯就擋下來。
  for (const [id, w] of Object.entries(sandbox.window.WORKS)) for (const v of w.versions) {
    const t = (v.w || "") + " " + (v.l || "");
    const mono = /單聲道|mono/i.test(t);
    if (mono && v.qa !== "historic")
      problems.push(`${id} / ${v.p}：寫了單聲道，音質標記卻是 ${v.qa}（單聲道一律標「歷史錄音」）`);
    if (v.qa === "historic" && v.y >= 1955 && !mono)
      problems.push(`${id} / ${v.p}：${v.y} 年的錄音標為歷史錄音，說明要寫明「單聲道」（立體聲應標 Hi-Fi）`);
    if (v.qa === "hifi" && /24 ?bit/i.test(t))
      problems.push(`${id} / ${v.p}：寫了有 24bit 發行卻標 Hi-Fi（應標 Hi-Res，或拿掉這句）`);
    // 1980–90 年代的數位錄音是 16bit：2000 年以前的錄音要標 Hi-Res，說明必須寫明確認過的 24bit 發行
    if (v.qa === "hires" && v.y && v.y < 2000 && !/24 ?bit/i.test(t))
      problems.push(`${id} / ${v.p}：${v.y} 年的錄音標 Hi-Res，說明要寫明確認過的 24bit 發行（否則標 Hi-Fi）`);
    if ((v.t || []).includes("first") && !(v.t || []).includes("ref"))
      problems.push(`${id} / ${v.p}：固定排第一（first）的版本也要是公認代表版（ref）`);
  }
  for (const [id, w] of Object.entries(sandbox.window.WORKS)) {
    const n = w.versions.filter((v) => (v.t || []).includes("first")).length;
    if (n > 1) problems.push(`${id}：有 ${n} 個版本標了 first，只能有一個`);
  }

  // 台灣傳統音樂課程：多數曲目沒有個人作者，所以「搜尋字串含作曲家姓氏」的規則
  // 不適用。改為驗證：每個版本要有搜尋字串、同一曲目下不得重複、且必須包含
  // 樂種關鍵字之一——否則「將軍令」之類的曲牌名會搜到完全不同的音樂。
  {
    const tw = { window: { COURSES: {} } };
    for (const f of ["data-tw-core.js", "data-tw-works.js", "data-tw-units.js", "data-tw-pages.js"]) {
      new Function("window", read("assets/tw/" + f))(tw.window);
    }
    const T = tw.window.COURSES.taiwan;
    if (!T || !T.works || !T.weeks || !T.pages) {
      console.error("台灣傳統音樂課程資料不完整");
      process.exit(1);
    }
    const GENRE = ["南管", "北管", "陳達", "恆春", "歌仔戲", "客家", "布農", "阿美", "排灣", "泰雅", "卑南",
                   "口簧", "鼻笛", "月琴", "八音", "漢唐樂府", "王心心", "民族樂手", "黑澤隆朝", "郭英男",
                   "Difang", "Pasibutbut", "陸森寶", "賴碧霞", "邱火榮", "楊麗花", "明華園", "唐美雲", "美濃", "陳家班", "春城小唱", "Polyphonies"];
    for (const [id, w] of Object.entries(T.works)) {
      const seen = new Map();
      if (!w.versions || !w.versions.length) problems.push(`taiwan/${id}：沒有任何版本`);
      for (const v of w.versions || []) {
        if (!v.q) { problems.push(`taiwan/${id} / ${v.p}：缺搜尋字串`); continue; }
        if (!GENRE.some((g) => v.q.includes(g)))
          problems.push(`taiwan/${id} / ${v.p}：搜尋字串缺樂種／人名關鍵字 → "${v.q}"`);
        if (seen.has(v.q)) problems.push(`taiwan/${id}：兩個版本的搜尋字串相同 → "${v.q}"`);
        seen.set(v.q, v.p);
      }
    }
    // 單元引用的曲目必須存在
    for (const u of T.weeks) {
      for (const id of [].concat(u.works || [], u.extraWorks || [])) {
        if (!T.works[id]) problems.push(`taiwan/單元 ${u.n}：引用了不存在的曲目 "${id}"`);
      }
      // tw（任務→曲目對應）的長度要與 tasks 一致，否則就地任務會錯位
      if (u.tw && u.tw.length !== (u.tasks || []).length)
        problems.push(`taiwan/單元 ${u.n}：tw 長度 ${u.tw.length} 與 tasks 長度 ${(u.tasks || []).length} 不符`);
      for (const ids of u.tw || []) for (const id of ids) {
        if (!T.works[id]) problems.push(`taiwan/單元 ${u.n}：tw 指向不存在的曲目 "${id}"`);
      }
    }
    for (const pg of T.pages) {
      for (const b of pg.blocks || []) for (const id of b.works || []) {
        if (!T.works[id]) problems.push(`taiwan/${pg.id}：引用了不存在的曲目 "${id}"`);
      }
    }
  }

  // 爵士課：原則同台灣課。另外檢查每個版本的搜尋字串含有演奏者名字裡的某個字——
  // 爵士的同一首曲子有上百個版本，搜尋字串沒有演奏者，就會搜到別人的錄音。
  {
    const jz = { window: { COURSES: {} } };
    for (const f of ["data-jazz-core.js", "data-jazz-works.js", "data-jazz-units.js", "data-jazz-pages.js"]) {
      new Function("window", read("assets/jazz/" + f))(jz.window);
    }
    const J = jz.window.COURSES.jazz;
    if (!J || !J.works || !J.weeks || !J.pages) {
      console.error("爵士樂課程資料不完整");
      process.exit(1);
    }
    const tokens = (p) => (p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]{4,}/g) || [])
      .filter((t) => !["with", "orchestra", "quintet", "quartet", "trio", "band", "live"].includes(t));
    for (const [id, w] of Object.entries(J.works)) {
      const seen = new Set();
      if (!w.versions || !w.versions.length) problems.push(`jazz/${id}：沒有任何版本`);
      for (const v of w.versions || []) {
        if (!v.q) { problems.push(`jazz/${id} / ${v.p}：缺搜尋字串`); continue; }
        const q = v.q.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const tk = tokens(v.p);
        if (tk.length && !tk.some((t) => q.includes(t)))
          problems.push(`jazz/${id} / ${v.p}：搜尋字串沒有演奏者名字 → "${v.q}"`);
        if (seen.has(v.q)) problems.push(`jazz/${id}：兩個版本的搜尋字串相同 → "${v.q}"`);
        seen.add(v.q);
      }
    }
    for (const u of J.weeks) {
      for (const id of [].concat(u.works || [], u.extraWorks || [])) {
        if (!J.works[id]) problems.push(`jazz/單元 ${u.n}：引用了不存在的曲目 "${id}"`);
      }
      if ((u.tw || []).length !== (u.tasks || []).length)
        problems.push(`jazz/單元 ${u.n}：tw 長度 ${(u.tw || []).length} 與 tasks 長度 ${(u.tasks || []).length} 不符`);
      for (const ids of u.tw || []) for (const id of ids) {
        if (!J.works[id]) problems.push(`jazz/單元 ${u.n}：tw 指向不存在的曲目 "${id}"`);
      }
    }
    for (const m of J.core.modules) for (const n of m.weeks) {
      if (!J.weeks.some((u) => u.n === n)) problems.push(`jazz/${m.label}：列了不存在的單元 ${n}`);
    }

    // ★ 重聽區跨課程共用，以曲目 id 查找——各課之間 id 重複，就會顯示成別門課的曲子
    const tw = { window: { COURSES: {} } };
    new Function("window", read("assets/tw/data-tw-core.js") + "\n" + read("assets/tw/data-tw-works.js"))(tw.window);
    const kd = { window: { COURSES: {} } };
    new Function("window", read("assets/kids/data-kids-core.js") + "\n" + read("assets/kids/data-kids-works.js"))(kd.window);
    const owner = {};
    for (const [cid, works] of [["classical", sandbox.window.WORKS], ["taiwan", tw.window.COURSES.taiwan.works], ["jazz", J.works], ["kids", kd.window.COURSES.kids.works]]) {
      for (const id of Object.keys(works)) {
        if (owner[id]) problems.push(`曲目 id "${id}" 同時出現在 ${owner[id]} 與 ${cid}——重聽區會分不清`);
        owner[id] = cid;
      }
    }
  }

  // 學齡前專區：曲目有古典、台灣童謠、爵士三類，沒有單一的「作曲家」或「樂種」規則可套。
  // 改為要求搜尋字串至少含曲名裡連續兩個字、作曲家姓氏或演出者名字之一——
  // 只寫「兒歌」「搖籃曲」這種泛稱，會搜到一整片不相干的東西。
  {
    const kb = { window: { COURSES: {} } };
    for (const f of ["data-kids-core.js", "data-kids-works.js", "data-kids-units.js", "data-kids-pages.js"]) {
      new Function("window", read("assets/kids/" + f))(kb.window);
    }
    const K = kb.window.COURSES.kids;
    if (!K || !K.works || !K.weeks || !K.pages || !K.zone) {
      console.error("學齡前專區資料不完整（works／weeks／pages，或缺 zone: true）");
      process.exit(1);
    }
    const lat = (x) => (x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const cjk = (x) => (x || "").replace(/<[^>]+>/g, "").replace(/[^\u4e00-\u9fff]/g, " ").split(/\s+/).filter((t) => t.length >= 2);
    const words = (x) => (lat(x).match(/[a-z]{4,}/g) || [])
      .filter((t) => !["with", "orchestra", "quintet", "quartet", "trio", "band", "live", "choir", "versions", "various"].includes(t));
    for (const [id, w] of Object.entries(K.works)) {
      if (!/^k-/.test(id)) problems.push(`kids/${id}：曲目 id 要以 k- 開頭（避免和其他課撞名）`);
      if (!w.versions || !w.versions.length) problems.push(`kids/${id}：沒有任何版本`);
      const seen = new Set();
      const keysCJK = cjk(w.title);
      for (const v of w.versions || []) {
        if (!v.q) { problems.push(`kids/${id} / ${v.p}：缺搜尋字串`); continue; }
        if (!K.core.quality[v.qa]) problems.push(`kids/${id} / ${v.p}：音質標記「${v.qa}」不存在`);
        const q = lat(v.q);
        const byTitle = keysCJK.some((t) => [...Array(t.length - 1).keys()].some((i) => v.q.includes(t.slice(i, i + 2))));
        const byName = words(w.composer).concat(words(v.p), words(w.title), words(w.en)).some((t) => q.includes(t));
        if (!byTitle && !byName) problems.push(`kids/${id} / ${v.p}：搜尋字串沒有曲名、作曲家或演出者 → "${v.q}"`);
        if (seen.has(q)) problems.push(`kids/${id}：兩個版本的搜尋字串相同 → "${v.q}"`);
        seen.add(q);
        if ((v.t || []).includes("first") && !(v.t || []).includes("ref"))
          problems.push(`kids/${id} / ${v.p}：固定排第一（first）的版本也要是公認代表版（ref）`);
      }
      if ((w.versions || []).filter((v) => (v.t || []).includes("first")).length > 1)
        problems.push(`kids/${id}：有兩個以上的版本標了 first`);
    }
    for (const u of K.weeks) {
      for (const id of [].concat(u.works || [], u.extraWorks || [])) {
        if (!K.works[id]) problems.push(`kids/單元 ${u.n}：引用了不存在的曲目 "${id}"`);
      }
      if ((u.tw || []).length !== (u.tasks || []).length)
        problems.push(`kids/單元 ${u.n}：tw 長度 ${(u.tw || []).length} 與 tasks 長度 ${(u.tasks || []).length} 不符`);
      for (const ids of u.tw || []) for (const id of ids) {
        if (!K.works[id]) problems.push(`kids/單元 ${u.n}：tw 指向不存在的曲目 "${id}"`);
      }
      for (const c of u.concept || []) if (!/^[史析選]+$/.test(c.tier || "")) problems.push(`kids/單元 ${u.n}：概念段落缺 tier（史／析／選）`);
      // 單元最上面的「先做這個」與每項活動「要不要放音樂」（家長檢視後加的）：漏了就會有單元沒有入口
      if (!u.quick) problems.push(`kids/單元 ${u.n}：缺 quick（單元最上面「先做這個」的一句話）`);
      if ((u.how || []).length !== (u.tasks || []).length)
        problems.push(`kids/單元 ${u.n}：how 長度 ${(u.how || []).length} 與 tasks 長度 ${(u.tasks || []).length} 不符`);
      (u.how || []).forEach((h, i) => {
        const m = typeof h === "string" ? h : (h && h.m);
        if (!["sing", "quiet", "play", "either", "elder"].includes(m))
          problems.push(`kids/單元 ${u.n}：第 ${i + 1} 項活動的 how「${m}」不是 sing／quiet／play／either／elder`);
        // 要放音樂的活動，一定要有對應的曲子，播放鈕才出得來
        if (["play", "either", "elder"].includes(m) && !((u.tw || [])[i] || []).length)
          problems.push(`kids/單元 ${u.n}：第 ${i + 1} 項活動標了要放音樂（${m}），tw 卻沒有曲子`);
      });
      // 活動平常只顯示一句話（tt），完整做法收在「怎麼玩」：少了 tt，畫面上就只剩一個空白的勾選框
      if ((u.tt || []).length !== (u.tasks || []).length)
        problems.push(`kids/單元 ${u.n}：tt 長度 ${(u.tt || []).length} 與 tasks 長度 ${(u.tasks || []).length} 不符`);
      (u.tt || []).forEach((t, i) => {
        if (i === 0 ? !(t === null || (typeof t === "string" && t.trim())) : !(typeof t === "string" && t.trim()))
          problems.push(`kids/單元 ${u.n}：第 ${i + 1} 項活動的 tt 要是一句話${i === 0 ? "（或 null＝沿用 quick）" : ""}`);
        // 以畫面寬度算：中文一個字算 1，英文字母、數字、空白大約半個字寬
        else if (t && [...t.replace(/<[^>]+>/g, "")].reduce((w, c) => w + (c.charCodeAt(0) < 0x2e80 ? 0.55 : 1), 0) > 30)
          problems.push(`kids/單元 ${u.n}：第 ${i + 1} 項活動的 tt 超過 30 個中文字寬——平常看得到的就是這一句，要短`);
      });
      if (!u.key) problems.push(`kids/單元 ${u.n}：缺 key（單元標題底下的第一句話）`);
      if (!/^<b>必做・[^<]+<\/b>[：:]/.test((u.tasks || [])[0] || ""))
        problems.push(`kids/單元 ${u.n}：第 1 項活動要以「<b>必做・N 分鐘</b>：」開頭（畫面上拆成「先做這個」標籤和時間）`);
    }
    for (const m of K.core.modules) for (const n of m.weeks) {
      if (!K.weeks.some((u) => u.n === n)) problems.push(`kids/${m.label}：列了不存在的單元 ${n}`);
    }
    const inMod = new Set(K.core.modules.flatMap((m) => m.weeks));
    for (const u of K.weeks) if (!inMod.has(u.n)) problems.push(`kids/單元 ${u.n}：不在任何一個年齡段（模組）裡，側邊欄會漏掉它`);
    for (const a of [].concat((K.core.home || {}).ages || [], (K.core.home || {}).agesMore || [])) {
      const m = /^unit-(\d+)$/.exec(a[0]);
      if (m ? !K.weeks.some((u) => u.n === Number(m[1])) : !K.pages.some((p) => p.id === a[0]))
        problems.push(`kids 首頁年齡按鈕「${a[1]}」指向不存在的「${a[0]}」`);
    }
    // 頁面裡的 data-go 按鈕（參考資料「→ 單元 3」、兩個孩子那一頁）指到不存在的地方，點了只會回首頁
    const goOK = (v) => v === "home" || K.pages.some((p) => p.id === v) ||
      (/^unit-(\d+)$/.test(v) && K.weeks.some((u) => "unit-" + u.n === v));
    const walkGo = (x, where) => {
      const t = typeof x === "string" ? x : JSON.stringify(x);
      for (const m of t.matchAll(/data-go=\\?"([^"\\]+)\\?"/g)) if (!goOK(m[1])) problems.push(`kids/${where}：按鈕指向不存在的「${m[1]}」`);
    };
    for (const pg of K.pages) walkGo(pg.blocks, pg.id);
    // 參考資料每一條後面的「→ 單元 N、放音樂前先看」會變成按鈕：名稱要對得上
    const refNames = ["放音樂前先看", "常見說法", "先從這裡開始"];
    const walkRef = (blocks) => (blocks || []).forEach((b) => {
      for (const item of b.ul || []) {
        const m = /\s*→\s*([^→]*)$/.exec(item);
        if (m) for (const x of m[1].split("、").map((y) => y.trim())) {
          const n = /^單元\s*(\d+)$/.exec(x);
          if (n ? !K.weeks.some((u) => u.n === Number(n[1])) : !refNames.includes(x))
            problems.push(`kids/參考資料：「→ ${x}」對不上任何單元或頁面`);
        }
      }
      (b.folds || []).forEach((f) => walkRef(f.blocks));
    });
    for (const pg of K.pages) if (pg.linkRefs) walkRef(pg.blocks);
    // 單元裡提到的官方單位與研究（「Hugh 等人，2014」），最下面「這個單元的出處」都要找得到。
    // 2027 年 1 月核對時發現單元 1、9、12 提到官方建議，參考資料卻沒有標到那個單元。
    const refText = {};
    for (const pg of K.pages) if (pg.linkRefs) for (const b of pg.blocks) for (const item of b.ul || []) {
      const m = /\s*→\s*([^→]*)$/.exec(item);
      if (m) for (const x of m[1].matchAll(/單元\s*(\d+)/g)) refText[x[1]] = (refText[x[1]] || "") + item;
    }
    const orgs = [/美國兒科醫學會/, /NIDCD/, /ASHA/, /標準檢驗局/, /衛福部|國民健康署|國健署/, /世界衛生組織/];
    for (const u of K.weeks) {
      const t = JSON.stringify([u.concept, u.tasks, u.note]), r = refText[u.n] || "";
      for (const re of orgs) if (re.test(t) && !re.test(r)) problems.push(`kids/單元 ${u.n}：提到「${re.source}」，參考資料卻沒有標「→ 單元 ${u.n}」的出處`);
      for (const m of t.matchAll(/（([A-Z][A-Za-z]+)[^（）]{0,60}?，(\d{4})）/g))
        if (!r.includes(m[1]) || !r.includes(m[2])) problems.push(`kids/單元 ${u.n}：引用「${m[0]}」，參考資料卻沒有標「→ 單元 ${u.n}」的出處`);
    }
    const walkW = (blocks, where) => (blocks || []).forEach((b) => {
      for (const id of b.works || []) if (!K.works[id]) problems.push(`kids/${where}：引用了不存在的曲目 "${id}"`);
      (b.folds || []).forEach((f) => walkW(f.blocks, where + " › " + f.t));
    });
    for (const pg of K.pages) walkW(pg.blocks, pg.id);
  }

  // 作答欄（data-asks.js）以「週次:任務序號」掛在任務底下。任務在中間被插入或刪掉時
  // 編號會位移，作答欄就會默默掛到別的任務上——所以每一筆都帶一小段任務原文，這裡逐一比對。
  {
    const box = { window: { COURSES: {} } };
    new Function("window", read("assets/data-weeks.js"))(box.window);
    new Function("window", read("assets/tw/data-tw-core.js") + "\n" + read("assets/tw/data-tw-units.js"))(box.window);
    new Function("window", read("assets/jazz/data-jazz-core.js") + "\n" + read("assets/jazz/data-jazz-units.js"))(box.window);
    new Function("window", read("assets/kids/data-kids-core.js") + "\n" + read("assets/kids/data-kids-units.js"))(box.window);
    new Function("window", read("assets/data-asks.js"))(box.window);
    const weeksOf = { classical: box.window.WEEKS, taiwan: (box.window.COURSES.taiwan || {}).weeks, jazz: (box.window.COURSES.jazz || {}).weeks,
      kids: (box.window.COURSES.kids || {}).weeks };
    const strip = (s) => String(s).replace(/<[^>]+>/g, "");
    for (const [cid, asks] of Object.entries(box.window.ASKS || {})) {
      const weeks = weeksOf[cid];
      if (!weeks) { problems.push(`data-asks.js：沒有「${cid}」這門課`); continue; }
      for (const [key, a] of Object.entries(asks)) {
        const [n, i] = key.split(":").map(Number);
        const wk = weeks.find((w) => w.n === n);
        const task = wk && (wk.tasks || [])[i];
        if (!task) { problems.push(`data-asks.js ${cid} ${key}：找不到這一項任務`); continue; }
        if (!a.ask) problems.push(`data-asks.js ${cid} ${key}：缺少 ask（要寫什麼）`);
        if (!a.match || !strip(task).includes(a.match))
          problems.push(`data-asks.js ${cid} ${key}：任務原文裡找不到「${a.match}」——任務編號可能位移了。這一項目前是：「${strip(task).slice(0, 40)}…」`);
      }
    }

    // AI 歌單指令（data-ai.js）：和作答欄一樣以「週次:任務序號」掛在任務底下，同樣核對任務原文
    new Function("window", read("assets/data-ai.js"))(box.window);
    for (const [cid, tasks] of Object.entries((box.window.AI || {}).tasks || {})) {
      const weeks = weeksOf[cid];
      if (!weeks) { problems.push(`data-ai.js：沒有「${cid}」這門課`); continue; }
      for (const [key, a] of Object.entries(tasks)) {
        const [n, i] = key.split(":").map(Number);
        const wk = weeks.find((w) => w.n === n);
        const task = wk && (wk.tasks || [])[i];
        if (!task) { problems.push(`data-ai.js ${cid} ${key}：找不到這一項任務`); continue; }
        if (!a.match || !strip(task).includes(a.match))
          problems.push(`data-ai.js ${cid} ${key}：任務原文裡找不到「${a.match}」——任務編號可能位移了。這一項目前是：「${strip(task).slice(0, 40)}…」`);
        if (!a.prompt || !a.label) problems.push(`data-ai.js ${cid} ${key}：缺少 prompt（指令）或 label（清單名稱）`);
        else if (/[\r\n]/.test(a.prompt)) problems.push(`data-ai.js ${cid} ${key}：指令不能換行（手機輸入框可能把換行當成送出）`);
      }
    }

    // 認識演奏家（data-artists.js）：名字拼錯就會對不到任何版本、默默失效，所以每一位都要對得到
    new Function("window", read("assets/data-artists.js"))(box.window);
    {
      const wb = { window: {} };
      for (const f of ["assets/data-works-a.js", "assets/data-works-b.js"]) new Function("window", read(f))(wb.window);
      // 比對範圍：每個版本的演奏者欄位，加上週次裡「指定比較」的版本標籤（第 22 週寫的是德文團名）
      const performers = Object.values(wb.window.WORKS || {}).flatMap((w) => (w.versions || []).map((v) => v.p))
        .concat((box.window.WEEKS || []).flatMap((w) => ((w.compare || {}).picks || []).map((p) => p.label)));
      const seen = new Set();
      for (const g of ((box.window.ARTISTS || {}).classical || {}).groups || []) {
        for (const a of g.list) {
          if (seen.has(a.id)) problems.push(`data-artists.js：id「${a.id}」重複`);
          seen.add(a.id);
          if (!a.n || !a.d || !(a.m || []).length) problems.push(`data-artists.js ${a.id}：缺少名字（n）、介紹（d）或比對字串（m）`);
          for (const s of a.m || []) if (!performers.some((p) => p.includes(s)))
            problems.push(`data-artists.js ${a.id}：「${s}」對不到任何一個版本的演奏者或指定比較——名字拼錯了嗎？`);
          if ((String(a.d).match(/<b>/g) || []).length !== (String(a.d).match(/<\/b>/g) || []).length)
            problems.push(`data-artists.js ${a.id}：<b> 沒有成對關閉`);
        }
      }
    }

    // 深入一點（data-deep.js）：以單元編號掛在單元底下。編號寫錯會默默不顯示，所以逐一核對
    new Function("window", read("assets/data-deep.js"))(box.window);
    for (const [cid, units] of Object.entries(box.window.DEEP || {})) {
      const weeks = weeksOf[cid];
      if (!weeks) { problems.push(`data-deep.js：沒有「${cid}」這門課`); continue; }
      for (const [n, items] of Object.entries(units)) {
        if (!weeks.some((w) => w.n === Number(n))) problems.push(`data-deep.js ${cid}：沒有第 ${n} 單元`);
        (items || []).forEach((d, i) => {
          if (!d.h || !d.t) problems.push(`data-deep.js ${cid} ${n}-${i + 1}：缺少小標（h）或內文（t）`);
          if (d.tier && !/^[史析選]+$/.test(d.tier)) problems.push(`data-deep.js ${cid} ${n}-${i + 1}：tier 只能是「史／析／選」的組合`);
          if ((String(d.t).match(/<b>/g) || []).length !== (String(d.t).match(/<\/b>/g) || []).length)
            problems.push(`data-deep.js ${cid} ${n}-${i + 1}：<b> 沒有成對關閉`);
        });
      }
    }

    // 「另外兩門課的同一件事」（cross）：連結指到不存在的單元或頁面，點下去只會落回首頁，所以逐一核對。
    // 對照頁的 cmp 一定要同時寫「像在哪裡」與「不像在哪裡」——只寫像的，又會回到「就是同一件事」的老毛病。
    new Function("window", read("assets/tw/data-tw-pages.js"))(box.window);
    new Function("window", read("assets/jazz/data-jazz-pages.js"))(box.window);
    new Function("window", read("assets/kids/data-kids-pages.js"))(box.window);
    // 古典課的參考頁多半是 app.js 裡的函式頁，不在資料檔裡，這裡列出來；p-live 是各課共用的頁
    const CLASSICAL_PAGES = ["p-orch", "p-artists", "p-hires", "p-method", "p-kkbox", "p-geo", "p-inst", "p-tiers", "p-glossary", "p-caveats"];
    const viewOK = (cid, v) => {
      if (v === "p-live" && (cid === "classical" || box.window.COURSES[cid])) return true;
      const c = cid === "classical" ? { weeks: box.window.WEEKS, pages: CLASSICAL_PAGES.map((id) => ({ id })) } : box.window.COURSES[cid];
      if (!c) return false;
      const m = /^(?:week|unit)-(\d+)$/.exec(v);
      if (m) return (c.weeks || []).some((w) => w.n === Number(m[1]));
      return (c.pages || []).some((p) => p.id === v);
    };
    for (const [cid, weeks] of Object.entries(weeksOf)) {
      for (const w of weeks || []) for (const x of w.cross || []) {
        if (!x.c || !x.v || !x.to || !x.t) problems.push(`${cid} 第 ${w.n} 單元 cross：缺少 c／v／to／t`);
        else if (x.c === cid) problems.push(`${cid} 第 ${w.n} 單元 cross：連到自己這門課（應該是其他課）`);
        else if (!viewOK(x.c, x.v)) problems.push(`${cid} 第 ${w.n} 單元 cross：「${x.c}/${x.v}」不存在`);
      }
    }
    const walk = (blocks, where) => (blocks || []).forEach((b) => {
      if (b.cmp && (!b.cmp.same || !b.cmp.diff)) problems.push(`${where}：cmp 要同時有 same（像在哪裡）與 diff（不像在哪裡）`);
      (b.folds || []).forEach((f) => walk(f.blocks, where + " › " + f.t));
    });
    for (const cid of ["taiwan", "jazz", "kids"]) for (const pg of (box.window.COURSES[cid] || {}).pages || []) walk(pg.blocks, `${cid}/${pg.id}`);
  }

  if (problems.length) {
    console.error("搜尋字串檢查未通過：");
    problems.forEach((x) => console.error("  " + x));
    process.exit(1);
  }
}

// 每一支 script 都要能解析：少一個引號，整個網站就是一片空白，而上面的資料檢查不會跑到 app.js。
// new Function 只編譯、不執行，所以不會有副作用。
{
  const bad = [];
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
    try { new Function(read(m[1])); } catch (e) { bad.push(m[1] + "：" + e.message); }
  }
  if (bad.length) { console.error("有 script 無法解析（語法錯誤）：\n  " + bad.join("\n  ")); process.exit(1); }
}

// 離線快取（sw.js）的預存清單必須涵蓋 index.html 載入的每一支 script 與樣式表，
// 而且清單裡的每個檔案都要真的存在——漏一個，裝到主畫面之後一斷網就是白畫面。
{
  const sw = read("sw.js");
  const list = (sw.match(/var PRECACHE = \[([\s\S]*?)\];/) || [])[1];
  if (!list) { console.error("sw.js 找不到 PRECACHE 清單"); process.exit(1); }
  const pre = new Set([...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  const need = [...html.matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map((m) => m[1]);
  const missing = need.filter((f) => !pre.has(f));
  const ghost = [...pre].filter((f) => f !== "./" && !fs.existsSync(path.join(root, f)));
  if (missing.length || ghost.length) {
    if (missing.length) console.error("sw.js 的 PRECACHE 少了：\n  " + missing.join("\n  "));
    if (ghost.length) console.error("sw.js 的 PRECACHE 列了不存在的檔案：\n  " + ghost.join("\n  "));
    process.exit(1);
  }
}

// 單一檔案版旁邊沒有圖檔與 manifest：拿掉標了 data-pwa 的那幾行，SVG 圖示改為內嵌
html = html.replace(/^.*\sdata-pwa>\r?\n/gm, "");
html = html.replace('href="assets/icons/icon.svg"',
  'href="data:image/svg+xml,' + encodeURIComponent(read("assets/icons/icon.svg").trim()) + '"');

html = html.replace(
  /<link rel="stylesheet" href="(assets\/[^"]+)">/g,
  (_, p) => "<style>\n" + read(p) + "\n</style>"
);

html = html.replace(
  /<script src="(assets\/[^"]+)"><\/script>/g,
  // </script> 出現在字串中會提前結束 script 標籤，故轉義
  (_, p) => "<script>\n" + read(p).replace(/<\/script>/gi, "<\\/script>") + "\n</script>"
);

fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist", "index.html"), html);

/* Artifact 版本：託管平台會自行包上 <!doctype>/<html>/<head>/<body>，
   故剝掉外層標籤，只留 <title> 與頁面內容。 */
const artifact =
  html.match(/<title>[\s\S]*?<\/title>/)[0] + "\n" +
  html.match(/<style>[\s\S]*?<\/style>/)[0] + "\n" +
  html.slice(html.indexOf("<body>") + 6, html.lastIndexOf("</body>")).trim();
fs.writeFileSync(path.join(root, "dist", "artifact.html"), artifact);

const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0);
console.log(`dist/index.html     ${kb(html)} KB`);
console.log(`dist/artifact.html  ${kb(artifact)} KB`);
