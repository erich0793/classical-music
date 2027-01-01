(function () {
  "use strict";
  /* ---------------- 課程註冊 ----------------
     三門課共用同一套機制（版本清單、音質分級、雙平台連結、進度、★ 重聽區、
     搜尋、鍵盤操作、摺疊、對照表）。放在同一個網站而非分成三站，真正的理由
     不是省工，而是內容會互相加值：古典課教的四項聆聽工具（音色／織體／曲式／
     調性）正好就是聽台灣傳統音樂與爵士的工具，而 Pasibutbut、七字調、藍調、
     紐奧良的集體即興又反過來是那些概念最好的例子。分開，這些連結就斷了。
     課程本身的文案（首頁介紹、在別門課首頁上的一句話）放在各課的 home 欄位，
     這裡的程式不必知道總共有幾門課。 */
  var COURSES = window.COURSES = window.COURSES || {};
  // data-instruments.js 先載入並掛上 instruments / instCompare / pages，這裡補齊其餘欄位
  COURSES.classical = Object.assign(COURSES.classical || {}, {
    id: "classical", label: "古典音樂", short: "古", icon: "♪",
    unitWord: "週", brand: "古典音樂系統聆聽課程", brandSub: "24 週 · KKBOX 適配版",
    tab: "古典音樂",
    core: window.CORE, works: window.WORKS, weeks: window.WEEKS,
    defaults: { platform: "kkbox", hiresFirst: true },
    foot: "版本推薦與音質標記屬編者判斷，實際曲庫與音質請以 KKBOX App 內顯示為準。",
    home: {
      intro: "24 週、每週 15–90 分鐘可調整的自學路徑。每首曲目都附<b>經過挑選的著名版本</b>，並依 <b>Hi-Res &gt; Hi-Fi &gt; 歷史錄音</b> 排序，可直接連往 KKBOX 或 YouTube。",
      stats: [["24", "週單元"], ["$works", "首曲目"], ["$versions", "個版本推薦"], ["$hires", "個 Hi-Res 優先版本"]],
      guide: "<b>每一週怎麼用（三步驟）</b><br>" +
        "1. 展開曲目 → <b>先打開「本週任務」那一格</b>，知道這次要聽什麼<br>" +
        "2. 版本清單<b>選一個就好</b>（最上面那個是建議首選），點播放連結<br>" +
        "3. 聽完回來勾掉任務。時間不夠就<b>只做每首的第一項「必做」</b>，然後前進到下一週——" +
        "<b>課程的連續性比單週的完整性重要。</b>",
      buttons: [["p-hires", "先開好 Hi-Res 音質設定"], ["p-method", "課程設計原則"], ["all", "顯示全部（一頁瀏覽／列印）"]],
      pitch: "24 週，從巴洛克到當代。<b>這門課教的四項聆聽工具（音色／織體／曲式／調性）</b>，是另外兩門課的共同基礎。",
      done: "接下來是第 24 週規劃的事：檢視 ★ 重聽區，統計哪個時期／作曲家佔比最高——" +
        "<b>那就是你的品味起點</b>——然後選一位作曲家做下一輪 6 個月的深度探索。",
      coreNote: "（15 分鐘最低標準）"
    }
  });
  /* 學齡前專區（kids）也用同一套課程機制，但它不是第四門「課」，而是給家裡有 0–6 歲孩子的大人用的專區：
     對象、用法都不同。所以它標 zone: true，切換列上不跟三門課擠在一起（三顆並排已經很窄），
     另外放一顆自己的按鈕；「另外兩門課」的清單也只列三門課，專區另外介紹。 */
  var ORDER = ["classical", "taiwan", "jazz", "kids"];
  function courseList() { return ORDER.filter(function (id) { return COURSES[id]; }); }
  function adultCourses() { return courseList().filter(function (id) { return !COURSES[id].zone; }); }
  function zoneList() { return courseList().filter(function (id) { return !!COURSES[id].zone; }); }
  /* 畫面用語。三門課共用「本週任務」「自我檢核」這些說法；學齡前專區是大人帶孩子玩，
     改叫「親子活動」「觀察看看」——寫在各課的 words 欄位，沒寫的就用原本的說法。 */
  function L(key, def) { return (COURSE && COURSE.words && COURSE.words[key]) || def; }

  // 目前作用中的課程。CORE / WORKS / WEEKS 隨之切換，其餘程式碼照舊使用它們。
  var COURSE, CORE, WORKS, WEEKS;
  function useCourse(id) {
    COURSE = COURSES[id] || COURSES.classical;
    CORE = COURSE.core; WORKS = COURSE.works; WEEKS = COURSE.weeks;
    buildWorkWeeks();
  }

  /* 進度／勾選／摺疊的儲存鍵必須分課程，否則兩門課的「第 3 單元」會互相覆蓋。
     古典課維持原本的鍵（純數字），既有使用者的進度不會因為新增課程而消失。 */
  function ck(n) { return COURSE.id === "classical" ? String(n) : COURSE.id + ":" + n; }

  // ★ 重聽區跨課程共用（曲目 id 兩門課不重複），所以查詢也要跨課程
  function findWork(id) {
    for (var i = 0; i < ORDER.length; i++) {
      var c = COURSES[ORDER[i]];
      if (c && c.works[id]) return { work: c.works[id], course: c };
    }
    return null;
  }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); };

  /* ---------------- 設定與狀態（localStorage） ---------------- */
  var LS = "cmc.v1";
  var DEFAULTS = {
    region: "tw", lang: "tc",
    hiresFirst: true, hideHistoric: false, theme: "auto",
    // 字級。整站的 font-size 都是 calc(Npx*var(--fs))，這裡只設那一個倍率。
    // 手機上預設的 15.5px 內文對年長者偏小，但直接調大預設會動到所有既有使用者，
    // 所以做成可選的五個級距，選過就記在這台裝置上。
    fs: 1,
    // 主要播放平台："kkbox" 或 "youtube"。兩個按鈕永遠都在，這裡只決定
    // 哪一個排在前面、用實心樣式。沒有 KKBOX 的人可以改成 youtube。
    platform: "kkbox",
    done: {}, tasks: {}, checks: {}, fav: {},
    // 作答欄寫下的內容，鍵與 tasks 相同（「週次:序號」，台灣課加 taiwan: 前綴）
    answers: {},
    // 使用者手動改過哪些設定。改過的就不再被「切換課程時套用該課預設」覆蓋。
    touched: {},
    // 每週的概念區塊是否收起（{ 週次: false } = 已收起）。預設展開，
    // 因為第一次讀概念是課程設計的一部分；重聽時可自行收起。
    theory: {},
    // 使用者從 KKBOX App「分享 → 複製連結」貼回來的正式網址，key = 搜尋字串。
    // 這種連結帶有專輯／歌曲 ID，手機上點擊會由 Universal Link 直接開啟 App。
    links: {},
    // 上次用的是哪門課、各門課上次看到第幾單元。從主畫面圖示打開（網址沒有 #）時回到那門課，
    // 專區首頁顯示「上次看到：第 N 單元」——原本一律打開古典課首頁，家長每次都要重找一遍。
    lastC: "", lastU: {},
    // 按過「知道了」的提示（{ playhint: true }）。同一句操作說明看過一次就夠，不必每張卡片都重講
    seen: {}
  };
  /* 每次都給一份全新的預設值。原本用 Object.assign({}, DEFAULTS) 是淺拷貝，
     S.links／S.answers 會和 DEFAULTS 指向同一個物件——之後寫進去的東西其實寫進了
     DEFAULTS，「清除全部進度」第二次按下去就清不掉了。 */
  function fresh() { return JSON.parse(JSON.stringify(DEFAULTS)); }
  var S = load();
  function load() {
    try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(LS) || "{}")); }
    catch (e) { return fresh(); }
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }

  /* ---------------- KKBOX 連結 ---------------- */
  /* 搜尋網址格式經使用者實測確認：/{region}/{lang}/search?q={關鍵字}
     曾測試並排除：/search/all/{q}/1（404）、/search?word={q}（關鍵字傳不進去）。
     若 KKBOX 日後改版導致連結失效，只需改這一個函式。 */
  function searchUrl(q) {
    return "https://www.kkbox.com/" + S.region + "/" + S.lang + "/search?q=" + encodeURIComponent(q);
  }

  /* 連結解析順序：本機釘選 → 內建（data-links.js，隨網站部署，跨裝置共用）→ 搜尋連結。
     localStorage 綁定單一裝置＋單一瀏覽器，所以電腦上釘的連結手機看不到；
     要跨裝置共用必須放進 data-links.js。 */
  var REPO = window.PINNED || {};
  function pinnedUrl(q) { return S.links[q] || REPO[q] || null; }
  function pinned(q) { return S.links[q] ? "local" : (REPO[q] ? "repo" : false); }
  function kk(q) { return pinnedUrl(q) || searchUrl(q); }

  /* ---------------- YouTube 連結 ----------------
     沒有 KKBOX 的人原本完全用不了這個網站。YouTube 不需要帳號、不需要訂閱，
     而且古典音樂的完整錄音在上面覆蓋率相當高——尤其是 KKBOX 沒有的歷史錄音。
     用搜尋連結而非影片 ID：影片會被下架、會被版權封鎖，搜尋頁不會失效。
     手機上點擊會由 Universal Link 直接開啟 YouTube App。 */
  function ytUrl(q) {
    return "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  }

  /* 兩個平台的播放按鈕。主要平台排在前面並使用實心樣式，次要的用外框樣式。
     哪個是主要由 S.platform 決定（設定裡可切換），預設 KKBOX。 */
  function playLinksHTML(q, opts) {
    opts = opts || {};
    var pin = pinned(q);
    var yt = S.platform === "youtube";
    // ▶ 只標在主要平台（實心）那一顆。原本 ▶ 一律在 YouTube 鈕上，KKBOX 為主時反而是次要那顆帶著播放符號
    var kkLabel = (yt ? "" : "▶ ") + (opts.short ? (pin ? "KKBOX App" : "KKBOX")
                                                 : (pin ? "開啟 KKBOX App" : "在 KKBOX 開啟"));
    var ytLabel = (yt ? "▶ " : "") + (opts.short ? "YouTube" : "在 YouTube 開啟");
    // .alt = 次要平台，用外框樣式。不包 wrapper 元素，否則會打斷外層的 flex／grid。
    var kkBtn = '<a class="play kkbox' + (yt ? " alt" : "") + '" data-q="' + esc(q) + '" href="' + esc(kk(q)) +
      '" target="_blank" rel="noopener">' + kkLabel + "</a>";
    var ytBtn = '<a class="play yt' + (yt ? "" : " alt") + '" data-q="' + esc(q) + '" href="' + esc(ytUrl(q)) +
      '" target="_blank" rel="noopener">' + ytLabel + "</a>";
    return yt ? ytBtn + kkBtn : kkBtn + ytBtn;
  }

  // 只接受看起來像 KKBOX 曲目／專輯／歌單的網址，避免把搜尋頁本身存進來
  function parseKKLink(raw) {
    var s = (raw || "").trim();
    if (!s) return null;
    var m = s.match(/https?:\/\/[^\s"']+/);
    if (!m) return null;
    var u = m[0].replace(/[)\]},.;]+$/, "");
    if (!/^https?:\/\/([a-z0-9-]+\.)*(kkbox\.com|kkbox\.fm)(\/|$)/i.test(u)) return { err: "這不是 KKBOX 的連結" };
    if (/\/search(\/|\?|$)/i.test(u)) return { err: "這是搜尋頁連結，沒有帶曲目 ID。請改用 App 裡專輯或歌曲頁的「分享 → 複製連結」" };
    return { url: u };
  }

  /* ---------------- 小工具 ---------------- */
  function setFavCount() {
    // 專區叫「愛聽的歌」：「重聽區」有家長第一眼讀成耳朵「重聽」
    var nm = L("favName", "重聽區");
    $("#favBtn").innerHTML = '★<span class="lbl"> ' + esc(nm) + "</span> (" + Object.keys(S.fav).length + ")";
    $("#favBtn").setAttribute("aria-label", nm);
  }

  var toastT;
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2800);
  }
  function copyText(txt, btn, after) {
    var done = function () {
      if (btn) { var o = btn.textContent; btn.textContent = "已複製"; btn.classList.add("ok");
        setTimeout(function () { btn.textContent = o; btn.classList.remove("ok"); }, 1400); }
      if (after) after();
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(txt).then(done, function () { fallback(txt, done); });
    } else fallback(txt, done);
  }
  function download(obj, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function fallback(txt, cb) {
    var ta = document.createElement("textarea");
    ta.value = txt; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); cb(); } catch (e) { toast("複製失敗，請手動選取"); }
    document.body.removeChild(ta);
  }
  function tierTags(str) {
    if (!str) return "";
    return String(str).split("").map(function (c) { return '<span class="tier ' + c + '" title="' + esc(CORE.tiers[c] ? CORE.tiers[c].name + "：" + CORE.tiers[c].desc : "") + '">' + c + "</span>"; }).join("");
  }
  var TAGNAME = { ref: "公認代表版", period: "古樂器", modern: "現代樂器", entry: "入門友善", narrated: "附旁白", live: "現場錄音" };

  /* 【史】【析】【選】點一下就跳出白話說明。原本只有滑鼠移上去才看得到 title，
     手機上點了沒反應——檢視時好幾位家長都說看不懂這些小方框。 */
  function tierTip(el) {
    var c = (el.className.match(/\btier\s+(\S+)/) || [])[1];
    var T = c && CORE.tiers && CORE.tiers[c];
    if (!T) return;
    var tip = $("#tiptip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "tiptip"; tip.className = "tiptip"; tip.setAttribute("role", "status");
      document.body.appendChild(tip);
    }
    if (tip.classList.contains("on") && tip._for === el) { hideTip(); return; }
    tip.innerHTML = "<b>【" + esc(c) + "】" + esc(T.name) + "</b>" + esc(T.desc) +
      (T.verify ? '<span class="tipv">' + esc(T.verify) + "</span>" : "");
    tip._for = el;
    var w = Math.min(Math.round(300 * (S.fs || 1)), innerWidth - 24);
    tip.style.width = w + "px";
    var r = el.getBoundingClientRect();
    tip.style.left = (Math.max(12, Math.min(r.left, innerWidth - w - 12)) + scrollX) + "px";
    tip.style.top = (r.bottom + scrollY + 6) + "px";
    tip.classList.add("on");
  }
  function hideTip() {
    var tip = $("#tiptip");
    if (tip && tip.classList.contains("on")) { tip.classList.remove("on"); tip._for = null; }
  }
  // 專區單元裡，說明區最上面的一行圖例（大人課另有〈內容性質分類〉頁）
  function tierKeyHTML() {
    if (!CORE.tiers) return "";
    return '<div class="tierkey">段落前的小方框：' + Object.keys(CORE.tiers).map(function (c) {
      return tierTags(c) + esc(CORE.tiers[c].name);
    }).join("　") + '<span class="hint">（點一下方框，看完整說明）</span></div>';
  }

  /* ---------------- 版本排序 / 過濾 ---------------- */
  var QORDER = { hires: 0, hifi: 1, historic: 2 };
  function sortVersions(vs) {
    var arr = vs.slice();
    if (S.hiresFirst) {
      arr.sort(function (a, b) {
        var d = QORDER[a.qa] - QORDER[b.qa];
        if (d) return d;
        var ar = a.t && a.t.indexOf("ref") > -1 ? 0 : 1, br = b.t && b.t.indexOf("ref") > -1 ? 0 : 1;
        return ar - br;
      });
    }
    /* 編者首選（t 裡有 "first"）不論哪一種排序都固定排第一。1980–90 年代的數位錄音只有 16bit，
       音質標記照實改成 Hi-Fi 之後，Kleiber 的布拉姆斯第四號這類公認首選不該因此被晚近的錄音擠下去。 */
    var fi = -1;
    arr.forEach(function (v, i) { if (fi < 0 && v.t && v.t.indexOf("first") > -1) fi = i; });
    if (fi > 0) arr.unshift(arr.splice(fi, 1)[0]);
    if (S.hideHistoric) arr = arr.filter(function (v) { return v.qa !== "historic"; });
    return arr;
  }

  /* ---------------- 渲染：版本 ---------------- */
  /* ---------------- 認識演奏家（資料在 data-artists.js） ----------------
     版本的演奏者欄位（"Herbert von Karajan / Berlin Phil"）裡含有 m 的任何一個字串，就算是這一位。 */
  function artistGroups() {
    var A = window.ARTISTS && window.ARTISTS[COURSE.id];
    return (A && A.groups) || [];
  }
  function artistList() {
    return artistGroups().reduce(function (all, g) { return all.concat(g.list); }, []);
  }
  function artistsIn(text) {
    if (!text) return [];
    return artistList().filter(function (a) {
      return a.m.some(function (s) { return text.indexOf(s) > -1; });
    });
  }
  function artistById(id) { return artistList().filter(function (a) { return a.id === id; })[0] || null; }
  function artistName(a) { return a.zh || a.n; }
  /* 版本清單裡的「👤 演奏者是誰」。和「⋯ 搜尋字串與釘選」一樣收起來：
     想知道的人點開，只想按播放的人完全不受影響。 */
  function whoHTML(text) {
    var list = artistsIn(text);
    if (!list.length) return "";
    return '<details class="vmore who"><summary>👤 演奏者是誰</summary>' + list.map(function (a) {
      return '<div class="whoi"><b>' + esc(a.n) + "</b>" + (a.zh ? '<span class="azh">' + esc(a.zh) + "</span>" : "") +
        (a.y || a.from ? '<span class="ameta">' + esc([a.y, a.from].filter(Boolean).join("．")) + "</span>" : "") +
        "<p>" + a.d + "</p>" +
        '<button class="alink" data-artist="' + a.id + '">' + esc(artistName(a)) + " 在本站的其他錄音 →</button></div>";
    }).join("") + "</details>";
  }

  function versionHTML(v) {
    var q = CORE.quality[v.qa];
    var tags = (v.t || []).filter(function (t) { return t !== "first"; })
      .map(function (t) { return '<span class="tag">' + esc(TAGNAME[t] || t) + "</span>"; }).join("");
    var pin = pinned(v.q);
    var pinLabel = pin === "local"
      ? '<span class="tag pinTag" title="本機釘選——只存在這台裝置的瀏覽器，其他裝置看不到">🔗 本機</span>'
      : pin === "repo"
        ? '<span class="tag pinTag repo" title="內建連結——隨網站部署，所有裝置都有">🔗 內建</span>' : "";
    /* 搜尋字串與「複製／貼上釘選連結」是進階功能，一般使用者只會點播放。
       原本每個版本都攤開來，光是搜尋字串那一列全站就佔掉大量篇幅——降級到 ⋯ 裡。 */
    if (COURSE.zone) {
      /* 專區：音質標記只留「老錄音」（提醒會有沙沙聲），「入門友善」這類標籤拿掉；
         「搜尋字串與釘選」改成家長看得懂的「找不到這首歌？」，不放 KKBOX 釘選。 */
      return '<li class="v ' + v.qa + '">' +
        "<div>" +
          '<div class="p">' + esc(v.p) + "</div>" +
          '<div class="sub">' + (v.qa === "historic" ? '<span class="qbadge historic" title="' + esc(q.desc) + '">' + esc(q.label) + "</span>" : "") +
            esc(v.l) + (v.y ? " · " + v.y : "") + "</div>" +
          (v.w ? '<div class="why">' + esc(v.w) + "</div>" : "") +
        "</div>" +
        '<div class="acts">' + playLinksHTML(v.q) + "</div>" + zoneFindHTML(v.q) + "</li>";
    }
    return '<li class="v ' + v.qa + (pin ? " pinned" : "") + '">' +
      "<div>" +
        '<div class="p">' + esc(v.p) + " " + pinLabel + "</div>" +
        '<div class="sub"><span class="qbadge ' + v.qa + '" title="' + esc(q.desc) + '">' + esc(q.label) + "</span>" +
          esc(v.l) + (v.y ? " · " + v.y : "") + " " + tags + "</div>" +
        (v.w ? '<div class="why">' + esc(v.w) + "</div>" : "") +
      "</div>" +
      '<div class="acts">' + playLinksHTML(v.q) + "</div>" +
      /* 👤 與搜尋字串放在播放鈕「後面」：原本在說明文字底下，手機上展開 👤，
         播放鈕會被推到 200px 以下。關著的時候兩個摘要排在同一行，打開的那個佔滿整行。 */
      '<div class="vx">' + whoHTML(v.p) +
        '<details class="vmore"><summary>搜尋字串與釘選</summary>' +
          '<div class="qline' + (pin ? " muted" : "") + '">' +
            (pin ? "🔗 KKBOX 直接開啟已釘選連結，不經過搜尋　｜　搜尋字串：" : "🔍 ") +
            "<code>" + esc(v.q) + "</code></div>" +
          '<div class="rowbtns">' +
            '<button class="copy" data-copy="' + esc(v.q) + '">複製搜尋字串</button>' +
            '<button class="copy" data-pin="' + esc(v.q) + '">' + (pin === "local" ? "換／清除連結" : "🔗 貼上分享連結") + "</button>" +
          "</div></details>" +
      "</div></li>";
  }

  /* ---------------- 渲染：曲目 ---------------- */
  /* 曲目卡片。實測展開一首曲目原本有 947 字、16 個按鈕，其中最重要的聆聽任務
     只佔 11%，而「其他三個版本的詳細資料」佔 57%。改為：
       一律可見＝曲名、首選版本、兩個播放鈕
       點開才有＝本週任務、作品背景、其他版本、對照表
     不做全站「精簡／完整」模式——每個區塊各自點開，沒有模式狀態要記。 */
  function foldHTML(cls, summary, body, opts) {
    if (!body) return "";
    opts = opts || {};
    // 箭頭由 CSS 畫（打開會轉向）。呼叫端歷來在文字開頭寫「▸ 」，這裡統一拿掉，免得出現兩個箭頭
    summary = summary.replace(/^▸\s*/, "");
    return '<details class="fold ' + cls + '"' + (opts.open ? " open" : "") + ">" +
      "<summary>" + summary + "</summary><div class=\"foldbd\">" + body + "</div></details>";
  }

  function workHTML(id, wk) {
    var w = WORKS[id];
    if (!w) return '<div class="work"><div class="workhd"><button class="ttl" aria-expanded="false"><b>（缺少資料：' + esc(id) + "）</b></button></div></div>";
    var vs = sortVersions(w.versions || []);
    var top = vs[0], rest = vs.slice(1);
    var fav = !!S.fav[id];

    var metas = [];
    if (w.texture) metas.push("<b>對應織體：</b>" + esc(w.texture));
    if (w.form) metas.push("<b>對應曲式：</b>" + esc(w.form));
    if (w.key) metas.push("<b>重點：</b>" + esc(w.key));
    if (w.country) metas.push("<b>國別：</b>" + esc(w.country));
    if (w.line) metas.push("<b>路線：</b>" + esc(w.line));
    if (w.diff) metas.push("<b>難度：</b>" + esc(w.diff));
    if (w.period) metas.push("<b>分期：</b>" + esc(w.period));

    // 背景層：作品背景、史實註記、生活關聯、編者建議、meta 標籤全部收在一起
    var bgBody =
      (w.bg ? '<div class="bg"><b>作品背景</b>' + tierTags("史析") + w.bg + "</div>" : "") +
      (w.fact ? '<div class="meta">' + tierTags("史") + esc(w.fact) + "</div>" : "") +
      (w.life ? '<div class="life"><b>你可能在哪裡聽過</b>' + w.life + "</div>" : "") +
      (w.pick ? '<div class="meta">' + tierTags("選") + w.pick + "</div>" : "") +
      (w.note ? '<div class="meta">' + esc(w.note) + "</div>" : "") +
      (metas.length ? '<div class="meta">' + metas.join(" ｜ ") + "</div>" : "");

    // 任務層：摺疊列上直接顯示「還有幾項沒做」，不展開也看得到狀態
    var tk = taskStatus(id, wk);
    var taskFold = tk
      ? foldHTML("f-task" + (tk.left ? "" : " done"),
          (tk.left ? "▸ <b>" + L("task", "本週任務") + "</b>　還有 " + tk.left + " 項" : "✓ <b>" + L("task", "本週任務") + "</b>　已完成"),
          taskBoxHTML(id, wk))
      : "";

    var copyAll = '<div class="rowbtns"><button class="iconbtn" data-copy="' + esc(w.q) + '">' +
      esc(L("copyAny", "都找不到？複製通用搜尋字串")) + "</button></div>";
    var restBody = rest.length
      ? '<div class="hint" style="margin-bottom:8px">都是<b>同一首曲子的不同演出</b>，選一個聽就好。</div>' +
        '<ul class="vlist">' + rest.map(versionHTML).join("") + "</ul>" + copyAll
      : copyAll;

    /* 專區：播放鈕底下一行提醒。按鈕打開的是搜尋結果、不是直接播放（家長以為按了就有聲音）；
       螢幕朝下、音量小聲這兩件事，要在按下播放的那一刻看到，而不是埋在「作品背景」裡。
       〈山魔王〉這種越來越大聲的曲子，另外寫出要在開頭就把音量調好（works 的 vol 欄位）。 */
    var phGen = !(S.seen && S.seen.playhint);
    var playHint = COURSE.zone && top && (w.vol || phGen)
      ? '<div class="playhint">' + (w.vol ? '<div class="pvol">🔊 ' + w.vol + "</div>" : "") +
        (phGen ? '<div class="phgen"><span>按了會打開 ' + (S.platform === "youtube" ? "YouTube" : "KKBOX") +
          " 的搜尋結果，挑一支來播。播放之後：<b>手機螢幕朝下、音量小聲</b>。</span>" +
          '<button class="iconbtn sm" data-seen="playhint">知道了</button></div>' : "") + "</div>"
      : "";
    var wsub = COURSE.zone ? zoneSub(w) : (w.en || "") + " · " + w.composer;

    return '<div class="work" data-work="' + esc(id) + '" data-search="' +
        esc((w.title + " " + (w.en || "") + " " + w.composer + " " + w.q + " " + (w.versions || []).map(function (v) { return v.p; }).join(" ")).toLowerCase()) + '">' +
      '<div class="workhd">' +
        '<button class="star' + (fav ? " on" : "") + '" data-fav="' + esc(id) + '" title="加入／移出重聽區">' + (fav ? "★" : "☆") + "</button>" +
        /* .ttl 必須是 button：原本的 <div> 無法聚焦，鍵盤使用者根本展不開曲目。
           不把整個 .workhd 變成 button，否則會嵌套 .star。 */
        '<button class="ttl" aria-expanded="false"><b>' + esc(w.title) + "</b>" + (wsub ? "<em>" + esc(wsub) + "</em>" : "") + "</button>" +
        '<span class="chev" aria-hidden="true"></span>' +
      "</div>" +
      '<div class="workbd">' +
        (top ? '<ul class="vlist top">' + versionHTML(top) + "</ul>" : "") +
        playHint +
        taskFold +
        foldHTML("f-bg", "▸ <b>" + esc(L("bgName", "作品背景")) + "</b>", bgBody) +
        foldHTML("f-ver", "▸ <b>" + (COURSE.zone ? "換一個錄音聽（" + rest.length + " 個）" : "其他 " + rest.length + " 個版本") + "</b>" +
          (S.hiresFirst && rest.length && !COURSE.zone ? '<span class="hint">上面那個是建議首選</span>' : ""), restBody) +
        (w.answer ? answerHTML(w.answer, yoursHTML(id, wk)) : "") +
      "</div></div>";
  }

  /* 這首曲目在本週有幾項任務、還剩幾項沒勾。給摺疊列顯示狀態用。 */
  function taskStatus(workId, wk) {
    if (!wk || !wk.tw) return null;
    var hits = [];
    wk.tw.forEach(function (ids, i) { if (ids.indexOf(workId) > -1) hits.push(i); });
    if (!hits.length) return null;
    var left = hits.filter(function (i) { return !S.tasks[ck(wk.n) + ":" + i]; }).length;
    return { total: hits.length, left: left };
  }

  /* 對照表（答案）。第 1 週的任務要求「不看曲目說明作答，聽完後對照計算正確率」，
     但這份對照表原本站上根本沒有——任務等於做不完。
     預設收起：先看到答案就沒有練習效果了。 */
  function answerHTML(a, yours) {
    if (!a) return "";
    function block(x) {
      return (x.sub ? "<h4>" + esc(x.sub) + "</h4>" : "") +
        (x.intro ? '<div class="hint" style="margin:10px 0">' + x.intro + "</div>" : "") +
        (x.rows ? tableHTML({ head: x.head, rows: x.rows }) : "") +
        (x.text ? "<p>" + x.text + "</p>" : "") +
        (x.note ? '<div class="note">' + x.note + "</div>" : "");
    }
    return '<details class="fold ans"><summary>' + (a.label || "🔒 <b>對照表（答案）</b>") +
      '<span class="hint">' + (a.hint || "聽完再打開") + '</span></summary><div class="foldbd">' +
      (yours || "") + (a.parts ? a.parts.map(block).join("") : block(a)) + "</div></details>";
  }

  /* 把本週指派給這首曲目的聆聽任務，直接放在播放按鈕正上方。
     原本任務統一放在週的最下方，使用者往往點了 KKBOX 就離開，
     根本沒看到「這次要聽什麼」——那等於架空了本課程的核心方法。 */
  /* 專區的曲名副標：只留以中文為主的片段，去掉和曲名、和其他片段重複的。
     外文曲名、作曲家的外文名對阿公阿嬤是雜訊（「客家念謠 · 客家念謠（傳統）」這種重複也是）；
     大人要查，展開曲目有「找不到這首歌？」。 */
  function zoneSub(w) {
    var segs = [];
    [w.en, w.composer].forEach(function (x) { if (x) segs = segs.concat(String(x).split(" · ")); });
    segs = segs.map(function (x) { return x.trim(); }).filter(function (x) {
      var c = (x.match(/[\u3400-\u9fff]/g) || []).length, l = (x.match(/[A-Za-z\u00c0-\u024f]/g) || []).length;
      return c && c >= l && String(w.title).indexOf(x) < 0;
    });
    return segs.filter(function (x, i) {
      return segs.indexOf(x) === i && !segs.some(function (y) { return y !== x && y.indexOf(x) > -1; });
    }).join(" · ");
  }

  // 專區：播放鈕後面的「找不到這首歌？」（大人課是「搜尋字串與釘選」）
  function zoneFindHTML(q) {
    return '<div class="vx"><details class="vmore"><summary>找不到這首歌？</summary>' +
      '<div class="qline">到 YouTube 或 KKBOX 搜尋這幾個字：<code>' + esc(q) + "</code></div>" +
      '<div class="rowbtns"><button class="copy" data-copy="' + esc(q) + '">複製這幾個字</button></div></details></div>';
  }

  function taskBoxHTML(workId, wk) {
    if (!wk || !wk.tw) return "";
    var hits = [];
    wk.tw.forEach(function (ids, i) { if (ids.indexOf(workId) > -1) hits.push(i); });
    if (!hits.length) return "";
    return '<ul class="chk">' +
      hits.map(function (i) {
        var k = ck(wk.n) + ":" + i, sp = i === 0 ? splitMust(wk.tasks[i]) : { text: wk.tasks[i], min: "" };
        var a = actParts(wk, i, sp.text);
        return chkItemHTML("data-task", k, a.text, { on: !!S.tasks[k], must: i === 0, min: sp.min, after: a.more + aiHTML(k) + askHTML(k) });
      }).join("") + "</ul>";
  }
  /* 專區的親子活動：平常只看到一句話（資料裡的 tt；第 1 項沿用「先做這個」的 quick），
     完整做法——孩子可能的反應、沒反應怎麼辦、替代做法——收在「怎麼玩」裡。
     原本每項活動是一段 70–140 字的文字，一個單元三段，「沒關係」在 36 段裡出現 14 次。 */
  function actTitle(wk, i) { return (wk.tt && wk.tt[i]) || (i === 0 ? wk.quick || "" : ""); }
  function actParts(wk, i, full) {
    var tt = COURSE.zone ? actTitle(wk, i) : "";
    if (!tt) return { text: full, more: "" };
    return { text: '<span class="tkt">' + tt + "</span>",
      more: '<details class="vmore tkmore"><summary>怎麼玩</summary><div class="tkfull">' + full + "</div></details>" };
  }

  /* 勾選項目（任務、觀察看看）。原本整段文字包在 <label> 裡，點到文字就勾上、整段變淡劃線——
     一手抱孩子往下滑時最容易誤觸，正要照著做的步驟反而看不清楚。
     現在只有左邊的方框能勾（觸控範圍 44px）；做過的不劃線，只在前面標「✓ 做過了」。 */
  function markDoneLabel() { return L("markDone", "標記" + COURSE.unitWord + "完成"); }
  var ckSeq = 0;
  function chkItemHTML(attr, key, text, o) {
    o = o || {};
    var on = !!o.on, id = "ckt" + (++ckSeq);
    return '<li class="' + (o.must ? "must " : "") + (on ? "dn" : "") + '">' +
      '<div class="ckrow"><label class="ckbox"><input type="checkbox" ' + attr + '="' + esc(key) + '"' + (on ? " checked" : "") +
        ' aria-labelledby="' + id + '"></label>' +
      '<div class="cktx" id="' + id + '">' +
        (o.must ? '<span class="mustb">' + esc(L("must", "必做")) + "</span>" : "") +
        (o.min ? '<span class="ckmin">⏱ ' + esc(o.min) + "</span>" : "") +
        '<span class="dntag">✓ 做過了</span>' + text + "</div></div>" +
      (o.after || "") + "</li>";
  }
  /* 專區的第一項活動開頭寫著「<b>必做・5 分鐘</b>：」。標籤由上面另外畫，時間拆出來放在標籤旁邊，
     免得畫面上同時出現「必做」標籤和「必做・5 分鐘」兩次。 */
  function splitMust(t) {
    var m = String(t).match(/^<b>必做・([^<]*)<\/b>[：:]\s*/);
    return m ? { min: m[1], text: t.slice(m[0].length) } : { min: "", text: t };
  }

  /* 專區：每項活動底下標出「要不要放音樂、放哪一首」，要放的直接給一顆播放鈕——
     原本要滑回上面的曲目卡片找，等找到，寶寶已經哭了。
     各單元的 how 欄位與 tasks 一一對應：sing／quiet＝不用放音樂，play＝要放，
     either＝唱或放都行，elder＝請長輩唱。要放的是哪一首，照 tw 的對應。 */
  var HOWTXT = {
    sing: "🎤 不用放音樂，你唱就好（哼的、念的都算）",
    quiet: "🎤 不用放音樂",
    play: "🎵 要放音樂",
    either: "🎤 你唱或念；不會的話，放音樂跟著唱",
    elder: "👵 請長輩唱或念；沒有的話，放音樂跟著學"
  };
  function playOneHTML(q, label) {
    var yt = S.platform === "youtube";
    return '<a class="play howplay' + (yt ? " yt" : " kkbox") + '" data-q="' + esc(q) + '" href="' + esc(yt ? ytUrl(q) : kk(q)) +
      '" target="_blank" rel="noopener">▶ ' + esc(label) + "</a>";
  }
  function howHTML(wk, i) {
    var hw = wk.how && wk.how[i];
    if (!hw) return "";
    var m = typeof hw === "string" ? hw : hw.m;
    var txt = (typeof hw === "object" && hw.t) || HOWTXT[m] || "";
    var btns = (m === "sing" || m === "quiet") ? "" : (wk.tw[i] || []).map(function (id) {
      var w = WORKS[id];
      if (!w) return "";
      var top = sortVersions(w.versions || [])[0];
      return playOneHTML(top ? top.q : w.q, "放" + w.title);
    }).join("");
    var vols = (m === "sing" || m === "quiet") ? [] : (wk.tw[i] || []).filter(function (id) { return WORKS[id] && WORKS[id].vol; })
      .map(function (id) { return '<div class="pvol">🔊 ' + WORKS[id].vol + "</div>"; });
    return '<div class="how"><div class="howt">' + txt + "</div>" + (btns ? '<div class="howb">' + btns + "</div>" : "") + vols.join("") + "</div>";
  }
  /* 專區單元最上面的「先做這個」：一句話說今天玩什麼、要多久、要不要放音樂。
     檢視時五位家長都卡在同一件事——打開單元先看到一整片研究，要滑兩到五個螢幕才找到要做什麼。 */
  function quickHTML(wk) {
    if (!wk.quick || !wk.tasks || !wk.tasks.length) return "";
    var sp = splitMust(wk.tasks[0]);
    return '<div class="quick"><div class="qk-h"><span class="mustb">' + esc(L("must", "必做")) + "</span>" +
        (sp.min ? '<span class="ckmin">⏱ ' + esc(sp.min) + "</span>" : "") + "</div>" +
      '<div class="qk-t">' + wk.quick + "</div>" + howHTML(wk, 0) +
      '<div class="rowbtns"><button class="iconbtn" data-jump="acts-' + wk.n + '" data-jopen="1">看完整做法 ↓</button></div></div>';
  }

  /* 參考資料頁每一條後面寫著「→ 單元 3、放音樂前先看」。反過來整理成「每個單元用到哪幾條」，
     放在單元最下面——家長想查「今天玩的這個，根據是什麼」，不必從頭滑整頁參考資料。 */
  var REFNAMES = { "放音樂前先看": "p-safe", "常見說法": "p-myth", "先從這裡開始": "p-start" };
  function refTail(item) { return String(item).match(/\s*→\s*([^→]*)$/); }
  function refsByUnit() {
    var map = {};
    (COURSE.pages || []).forEach(function (pg) {
      if (!pg.linkRefs) return;
      (function walk(blocks) {
        (blocks || []).forEach(function (b) {
          (b.ul || []).forEach(function (item) {
            var m = refTail(item);
            if (!m) return;
            m[1].split("、").forEach(function (s) {
              var n = (s.trim().match(/^單元\s*(\d+)$/) || [])[1];
              if (n) (map[n] = map[n] || []).push(item.slice(0, m.index));
            });
          });
          if (b.folds) b.folds.forEach(function (f) { walk(f.blocks); });
        });
      })(pg.blocks);
    });
    return map;
  }
  // 「→ 單元 3、放音樂前先看」裡的每一項都做成可以點的按鈕
  function linkRefTail(item) {
    var m = refTail(item);
    if (!m) return item;
    var links = m[1].split("、").map(function (s) {
      s = s.trim();
      var n = (s.match(/^單元\s*(\d+)$/) || [])[1];
      var go = n ? unitView(+n) : REFNAMES[s];
      return go ? '<button class="wlink" data-go="' + go + '">' + esc(s) + "</button>" : esc(s);
    });
    return item.slice(0, m.index) + ' <span class="reftail">→ ' + links.join(" ") + "</span>";
  }

  /* 任務摺疊列上顯示「還有幾項」，勾選後即時更新——不展開也看得到狀態。
     直接數 DOM 裡的 checkbox，不必回查資料。 */
  function refreshTaskFolds() {
    $$("details.f-task").forEach(function (d) {
      var boxes = $$("input[data-task]", d);
      var left = boxes.filter(function (x) { return !x.checked; }).length;
      var sum = d.querySelector("summary");
      // 沿用原本的名稱（首頁那張寫的是「必做任務」），不要一勾就被改成「本週任務」
      var name = ((sum && sum.querySelector("b")) || {}).textContent || "本週任務";
      if (sum) sum.innerHTML = left
        ? "<b>" + esc(name) + "</b>　還有 " + left + " 項"
        : "✓ <b>" + esc(name) + "</b>　已完成";
      d.classList.toggle("done", !left);
    });
  }

  /* ---------------- 作答欄 ----------------
     不少任務要你「寫下」「記下」聽到什麼，然後打開 🔒 對照表核對——但站上原本
     沒有地方可以寫，只能叫人準備紙筆。這裡補上：寫的東西自動存在這台裝置，
     打開對照表時，你寫的答案會出現在標準答案正上方。
     先自己想、再對答案（retrieval practice），是整個學習迴圈裡效果差最多的一步。
     哪些任務有作答欄、要寫什麼，見 assets/data-asks.js。 */
  var ASK_KEY = /^(?:([a-z]+):)?(\d+):(\d+)$/;
  function askByKey(key) {
    var m = String(key).match(ASK_KEY);
    if (!m) return null;
    return ((window.ASKS || {})[m[1] || "classical"] || {})[m[2] + ":" + m[3]] || null;
  }
  function nl2br(s) { return s.replace(/\n/g, "<br>"); }

  /* KKBOX「AI 歌單」指令（資料在 data-ai.js）。鍵與作答欄相同：「[課程:]週次:任務序號」。
     放在作答欄前面：先用 AI 做出練習清單，再把判斷寫進作答欄。 */
  function aiByKey(key) {
    var m = String(key).match(ASK_KEY);
    if (!m || !window.AI) return null;
    return ((window.AI.tasks || {})[m[1] || "classical"] || {})[m[2] + ":" + m[3]] || null;
  }
  function aiHTML(key) {
    var a = aiByKey(key);
    if (!a) return "";
    return '<div class="aibox">' +
      '<button class="aibtn" data-aicopy="' + key + '"><b>✦ 複製 AI 歌單指令</b><span>用 KKBOX 做一份' + esc(a.label) + "</span></button>" +
      '<details class="aimore"><summary>怎麼用？看指令內容</summary>' +
        "<ol><li>按上面的按鈕，複製指令</li><li>" + esc(window.AI.where) + "</li>" +
        "<li>貼上、送出；滿意的話按「建立歌單」存起來</li></ol>" +
        '<div class="aiq">' + esc(a.prompt) + "</div>" +
        (a.tip ? '<div class="hint">' + a.tip + "</div>" : "") +
        '<div class="hint">AI 每次給的歌都不一樣，不滿意就再做一次。這是練習用的清單，<b>不取代本站推薦的版本</b>。</div>' +
      "</details></div>";
  }

  function askHTML(key) {
    var a = askByKey(key);
    if (!a) return "";
    return '<div class="askbox' + (S.answers[key] ? "" : " empty") + '" data-ask="' + key + '">' +
      askInner(key, false) + "</div>";
  }
  function askInner(key, editing) {
    var a = askByKey(key), v = S.answers[key] || "";
    if (editing) {
      // 包在 <label> 裡，同一項任務同時出現在曲目卡片與本週總覽時也不必處理重複的 id
      return '<label class="askq"><span>✎ ' + esc(a.ask) + "</span>" +
        '<textarea class="askta" data-askta="' + key + '" rows="3" maxlength="2000" placeholder="' +
        esc(a.eg || "寫在這裡") + '">' + esc(v) + "</textarea></label>" +
        '<div class="askfoot"><span class="hint">邊打邊存，存在這台裝置上</span>' +
        '<button class="iconbtn" data-askdone="' + key + '">完成</button></div>';
    }
    if (!v) {
      return '<button class="askbtn" data-askedit="' + key + '"><b>✎ 寫下答案</b><span>' + esc(a.ask) + "</span></button>";
    }
    return '<div class="askval"><span class="askl">你寫的</span>' + nl2br(esc(v)) + "</div>" +
      '<button class="askbtn sm" data-askedit="' + key + '"><b>✎ 修改</b></button>';
  }

  /* 對照表最上方的「你寫的」。只列這首曲目、這一週、有作答欄的任務。 */
  function yoursHTML(workId, wk) {
    if (!wk || !wk.tw) return "";
    var keys = [];
    wk.tw.forEach(function (ids, i) {
      var k = ck(wk.n) + ":" + i;
      if (ids.indexOf(workId) > -1 && askByKey(k)) keys.push(k);
    });
    if (!keys.length) return "";
    return '<div class="yours" data-yours="' + keys.join(" ") + '">' + yoursInner(keys) + "</div>";
  }
  function yoursInner(keys) {
    var any = keys.some(function (k) { return S.answers[k]; });
    if (!any) {
      // 還沒寫就打開了：不擋，但把「先寫」的入口放在答案前面
      return '<div class="yours-hd">先寫再看</div>' +
        '<p class="hint" style="margin:0 0 10px">你還沒寫下答案。<b>先自己寫，再看下面的對照表</b>——直接看答案的話，這個練習就白做了。</p>' +
        '<div class="rowbtns" style="margin-top:0">' + keys.map(function (k) {
          return '<button class="iconbtn on" data-askgo="' + k + '">✎ 先寫下來' +
            (keys.length > 1 ? "：" + esc(askByKey(k).ask) : "") + "</button>";
        }).join("") + "</div>";
    }
    return '<div class="yours-hd">你寫的答案<span class="hint">跟下面的對照表比一比</span></div>' +
      keys.map(function (k) {
        var v = S.answers[k];
        return '<div class="yq"><div class="yql">' + esc(askByKey(k).ask) + "</div>" +
          (v ? '<div class="yqa">' + nl2br(esc(v)) + "</div>"
             : '<div class="yqa none">還沒寫　<button class="askbtn sm" data-askgo="' + k + '"><b>✎ 寫</b></button></div>') +
          "</div>";
      }).join("");
  }

  // 一項任務可能同時出現在好幾個地方（曲目卡片、本週總覽、首頁卡片），全部同步
  function refreshAsk(key, except) {
    $$('.askbox[data-ask="' + key + '"]').forEach(function (b) {
      if (b === except || b.classList.contains("editing")) return;
      b.innerHTML = askInner(key, false);
      b.classList.toggle("empty", !S.answers[key]);
    });
    $$(".yours").forEach(function (y) {
      var keys = y.getAttribute("data-yours").split(" ");
      if (keys.indexOf(key) > -1) y.innerHTML = yoursInner(keys);
    });
  }
  function editAsk(box) {
    var key = box.getAttribute("data-ask");
    box.classList.add("editing");
    box.innerHTML = askInner(key, true);
    var ta = box.querySelector("textarea");
    growTA(ta);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  function closeAsk(box) {
    var key = box.getAttribute("data-ask");
    flushAnswers();
    box.classList.remove("editing");
    box.innerHTML = askInner(key, false);
    box.classList.toggle("empty", !S.answers[key]);
    refreshAsk(key, box);
  }
  function growTA(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight + 2, 420) + "px"; }
  var answerT = null;
  function flushAnswers() { if (answerT) { clearTimeout(answerT); answerT = null; save(); } }

  /* ---------------- 渲染：週 ---------------- */
  /* 依欄數給表格分類，手機版面靠這個決定怎麼排（style.css 的「手機上的表格」）：
     c2 兩欄、c3 三欄 → 縮到螢幕寬；wide 四欄以上 → 保留最小寬度、明確地橫向捲動。
     字調到「特大」以上時，c2 改成上下排、c3 改回橫向捲動，免得一欄只剩三四個字。
     t.fit：兩欄表在一般字級下第一欄不換行（短標籤用）。 */
  function tableCls(n) { return n <= 2 ? "c2" : n === 3 ? "c3" : "wide"; }
  /* t.cards：手機上改成「一列一張卡」——第一欄當卡片標題，其餘每格前面標出欄名。
     安全頁的螢幕時間表原本四欄，手機上只看得到兩欄，往右滑時年齡那欄也跟著滑走。 */
  function tableHTML(t) {
    var n = Math.max(t.head.length, (t.rows[0] || []).length);
    var lab = t.head.map(function (x) { return String(x).replace(/<[^>]+>/g, ""); });
    return '<div class="tw ' + (t.cards ? "cards" : tableCls(n)) + (t.fit ? " fit" : "") + '"><table><thead><tr>' + t.head.map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" + t.rows.map(function (r) {
        return "<tr>" + r.map(function (c, i) {
          return "<td" + (t.cards ? ' data-label="' + esc(lab[i] || "") + '"' : "") + ">" + c + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* 表格在窄螢幕一定被切掉，但原本看不出來還有內容——像是資料漏了。
     實際量到溢出時才掛上 .scrollable 並補一行提示；桌機夠寬時兩者都不出現。
     提示由 JS 補而非寫進 HTML，因為地理軸、時期概覽等表格是各自手工組的。 */
  function markScrollables() {
    $$(".tw").forEach(function (el) {
      var over = el.scrollWidth > el.clientWidth + 2;
      el.classList.toggle("scrollable", over);
      // 提示放在表格「上方」——放下面的話，還沒捲到底就看不到了
      var hint = el.previousElementSibling;
      var has = hint && hint.classList.contains("twhint");
      if (over && !has) {
        hint = document.createElement("div");
        hint.className = "twhint";
        hint.textContent = "← 表格可左右滑動 →";
        el.parentNode.insertBefore(hint, el);
      } else if (!over && has) {
        hint.parentNode.removeChild(hint);
      }
    });
  }
  var rzT;
  window.addEventListener("resize", function () {
    clearTimeout(rzT); rzT = setTimeout(markScrollables, 150);
  });

  function deepItems(wk) {
    var D = window.DEEP && window.DEEP[COURSE.id];
    return (D && D[wk.n]) || [];
  }
  function deepCount(wk) { return deepItems(wk).length; }
  function deepFor(wk) {
    var items = deepItems(wk);
    if (!items.length) return "";
    return items.map(function (d) {
      return '<div class="deep"><h4>' + tierTags(d.tier) + esc(d.h) + "</h4><p>" + d.t + "</p></div>";
    }).join("");
  }

  function weekHTML(wk) {
    var mod = CORE.modules.filter(function (m) { return m.id === wk.m; })[0];
    var h = "";
    h += '<div class="card" id="week-' + wk.n + '">';
    h += '<div class="eyebrow">' + esc(mod.label) + " · " + esc(mod.title) + "</div>";
    h += "<h2>第 " + wk.n + " " + COURSE.unitWord + "｜" + esc(wk.title) + (wk.flag ? '<span class="flag">' + esc(wk.flag) + "</span>" : "") + "</h2>";
    // 專區不放英文副標：看到英文，家長通常直接跳過，還以為自己看不懂
    var zone = !!COURSE.zone;
    if (!zone) h += '<div class="enttl">' + esc(wk.en || "") + "</div>";
    /* 專區：開場的一段話和「先做這個」留在外面，研究與出處收進下面預設關著的說明區。
       實測手機標準字級，原本要往下滑 1,656–2,529px 才看到活動，超大字級要滑五個螢幕。 */
    /* 專區：標題底下只有兩樣東西——重點那一句（做法的要領，例如第 2 單元「手一定托住頭和脖子」）
       和「先做這個」。開場的一段話、研究與出處都在下面預設關著的「為什麼這樣玩？」裡。 */
    if (zone) {
      if (wk.key) h += '<p class="zlead">' + wk.key + "</p>";
      h += quickHTML(wk);
    }

    /* 概念與背景放進可摺疊區。課程要求每首曲目重複聽 4–6 次，同一週會回訪多次，
       概念只在第一次要讀；不摺疊的話每次都得滑過最多 1,365px 才看到播放鈕。
       用原生 <details> 而非自製摺疊，因為 <summary> 本身就可聚焦、可用 Enter/Space 開合。 */
    var thy = "";
    if (zone && wk.banner) thy += '<div class="banner">' + wk.banner + "</div>";
    if (zone) thy += tierKeyHTML();
    // 時期概覽（模組首週）
    if (mod.period && mod.weeks[0] === wk.n) thy += periodHTML(CORE.periods[mod.period]);
    if (mod.goal && mod.weeks[0] === wk.n) thy += '<div class="banner"><b>' + esc(L("goal", "本模組目標")) + "：</b>" + esc(mod.goal) + "</div>";
    if (wk.banner && !zone) thy += '<div class="banner">' + wk.banner + "</div>";

    if (wk.concept && wk.concept.length) {
      thy += "<h3>" + L("concept", "本" + COURSE.unitWord + "核心概念") + "</h3>";
      wk.concept.forEach(function (c) { thy += "<p>" + tierTags(c.tier) + c.t + "</p>"; });
    }
    if (wk.table) thy += tableHTML(wk.table);
    if (wk.key && !zone) thy += '<div class="banner">' + wk.key + "</div>";
    if (wk.note) thy += '<div class="note">' + tierTags(wk.note.tier) + wk.note.t + "</div>";
    if (wk.cross) thy += crossHTML(wk.cross);
    // 深入一點：收在概念區最後面的摺疊裡，不加長預設畫面（資料見 data-deep.js）。
    // 這個單元若沒有其他概念內容，就直接攤開，免得「點開概念區，裡面又只有一個要點開的東西」。
    var dp = deepFor(wk);
    if (dp) thy += thy ? foldHTML("f-deep", "▸ <b>深入一點</b>" + '<span class="hint">' + deepCount(wk) + " 則延伸筆記</span>", dp) : dp;
    if (thy) {
      /* 大人的課：預設打開（第一次讀概念是課程的一部分），收起來的記在 S.theory[n] = false。
         專區：預設關著，打開的記在 S.theory[n] = true。 */
      var thOpen = zone ? S.theory[ck(wk.n)] === true : S.theory[ck(wk.n)] !== false;
      h += '<details class="theory' + (zone ? " zt" : "") + '" data-theory="' + ck(wk.n) + '"' + (zone ? ' data-zone="1"' : "") + (thOpen ? " open" : "") + ">" +
        "<summary>" + L("theory", "本" + COURSE.unitWord + "概念與背景") +
          (zone ? "" : "<span class=\"hint\">（重聽時可收起，直接跳到曲目）</span>") + "</summary>" +
        thy + "</details>";
    }

    if (wk.works && wk.works.length) {
      h += "<h3>" + L("works", "必聽曲目與版本建議") + " " + tierTags("選") + "</h3>";
      var wh = (zone ? "" : "點曲名展開。") + (S.hideHistoric ? "已隱藏歷史錄音。" : "");
      if (wh) h += '<div class="hint" style="margin-bottom:8px">' + wh + "</div>";
      h += wk.works.map(function (id) { return workHTML(id, wk); }).join("");
    }
    if (wk.compare) {
      h += "<h3>" + esc(wk.compare.title) + "</h3><ul class=\"vlist\">";
      h += wk.compare.picks.map(function (p) {
        return '<li class="v ' + p.qa + '"><div><div class="p">' + esc(p.label) + "</div>" +
          '<div class="sub"><span class="qbadge ' + p.qa + '">' + esc(CORE.quality[p.qa].label) + "</span></div>" +
          '<details class="vmore"><summary>搜尋字串</summary>' +
            '<div class="qline">🔍 <code>' + esc(p.q) + "</code></div>" +
            '<div class="rowbtns"><button class="copy" data-copy="' + esc(p.q) + '">複製搜尋字串</button></div>' +
          "</details></div>" +
          '<div class="acts">' + playLinksHTML(p.q) + "</div></li>";
      }).join("") + "</ul>";
      // 比較之前先認識他們：指定比較的版本標籤裡認得出的演奏者，各給一顆按鈕
      var who = [];
      wk.compare.picks.forEach(function (p) {
        artistsIn(p.label).forEach(function (a) { if (who.indexOf(a) < 0) who.push(a); });
      });
      if (who.length) {
        h += '<div class="rowbtns whorow"><span class="hint">比較之前，先認識他們：</span>' + who.map(function (a) {
          return '<button class="iconbtn" data-artist="' + a.id + '">👤 ' + esc(artistName(a)) + "</button>";
        }).join("") + "</div>";
      }
    }
    if (wk.extraWorks && wk.extraWorks.length) {
      // 專區的延伸曲目都是活動會用到的，直接接在「這個單元的曲子」後面；「延伸（深化）」是大人課的分級用語
      h += (COURSE.zone ? "" : "<h3>延伸（深化）</h3>") + wk.extraWorks.map(function (id) { return workHTML(id, wk); }).join("");
    }
    if (wk.yt) h += musecowHTML(wk.yt);
    if (wk.tasks && wk.tasks.length) {
      h += '<h3 class="jumpto" id="acts-' + wk.n + '">' + L("tasks", "聆聽任務總覽") + "</h3>";
      h += zone
        ? '<div class="hint" style="margin-bottom:8px">孩子沒反應、不想玩，都沒關係，換一天再試。' +
            '<button class="wlink safelink" data-go="p-safe">⚠ 放音樂：音量小聲、手機螢幕朝下 →</button></div>'
        : '<div class="hint" style="margin-bottom:8px">與各曲目下方的任務是<b>同一份</b>，勾選會同步。這裡列出全部，方便一次檢視本' + COURSE.unitWord + '要做的事。</div>';
      var uDone = !!S.done[ck(wk.n)];
      h += '<ul class="chk">';
      h += wk.tasks.map(function (t, i) {
        var k = ck(wk.n) + ":" + i, sp = i === 0 ? splitMust(t) : { text: t, min: "" };
        // 專區：勾完「先做這個」，旁邊出現「這個單元做完了」——網站自己說做第一個就好，
        // 原本卻要滑到最底按「標記單元完成」才算，選單進度一直是 0
        var mk = zone && i === 0
          ? '<button class="iconbtn mkdone' + (uDone ? " on" : "") + '" data-done="' + ck(wk.n) + '">' + (uDone ? "✓ 已完成" : "✓ 這個單元做完了") + "</button>"
          : "";
        var a = actParts(wk, i, sp.text);
        return chkItemHTML("data-task", k, a.text, { on: !!S.tasks[k], must: i === 0, min: sp.min,
          after: (zone ? howHTML(wk, i) : "") + a.more + mk + aiHTML(k) + askHTML(k) });
      }).join("") + "</ul>";
    }
    if (wk.checks && wk.checks.length) {
      h += "<h3>" + L("checks", "自我檢核") + "</h3><ul class=\"chk\">";
      h += wk.checks.map(function (t, i) {
        var k = ck(wk.n) + ":" + i;
        return chkItemHTML("data-check", k, t, { on: !!S.checks[k] });
      }).join("") + "</ul>";
    }
    // 「沒有涵蓋的東西」講的是課程之外的延伸，不是本單元要做的事——收起來
    if (wk.gaps) {
      h += foldHTML("f-page", "▸ <b>" + esc(wk.gaps.title) + "</b>" +
        '<span class="hint">' + wk.gaps.items.length + " 項延伸方向</span> " + tierTags("選"),
        "<ul>" + wk.gaps.items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul>");
    }
    if (wk.live) h += '<div class="banner">' + wk.live + "</div>";
    if (wk.n === 24) {
      h += "<h3>台灣在地資源 " + tierTags("史選") + "</h3>";
      h += '<div class="note">時效性警示：以下機構與平台資訊可能異動，實際場次與購票方式請於使用時查證。</div>';
      h += tableHTML({ head: ["類型", "資源"], rows: [
        ["主要場館", esc(CORE.local.venues)], ["主要樂團", esc(CORE.local.orchestras)], ["售票平台", esc(CORE.local.tickets)] ] });
    }
    if (wk.after) h += '<div class="banner">' + wk.after + "</div>";
    if (window.LIVE && !COURSE.zone && wk === WEEKS[WEEKS.length - 1]) {
      h += '<div class="rowbtns"><button class="iconbtn on" data-go="' + window.LIVE.id + '">🎫 ' + esc(window.LIVE.title) +
        "：買票、座位、什麼時候拍手 →</button></div>";
    }

    // 專區：這個單元用到的出處（從參考資料頁整理過來）
    if (zone) {
      var refs = refsByUnit()[wk.n] || [];
      if (refs.length) {
        h += foldHTML("f-page f-src", "▸ <b>這個單元的出處</b><span class=\"hint\">" + refs.length + " 條</span>",
          "<ul>" + refs.map(function (r) { return "<li>" + r + "</li>"; }).join("") + "</ul>" +
          '<div class="rowbtns"><button class="wlink" data-go="p-refs">看全部參考資料 →</button></div>');
      }
    }

    // 底部操作
    var done = !!S.done[ck(wk.n)];
    h += '<div class="rowbtns">' +
      '<button class="iconbtn' + (done ? " on" : "") + '" data-done="' + ck(wk.n) + '">' + (done ? "✓ 已完成" : markDoneLabel()) + "</button>" +
      (wk.works && wk.works.length && !zone ?
        '<button class="iconbtn" data-copyweek="' + wk.n + '">複製本' + COURSE.unitWord + '全部搜尋字串' +
          (COURSE.id === "classical" ? "（建 W" + (wk.n < 10 ? "0" : "") + wk.n + " 播放清單用）" : "") + "</button>" : "") +
      "</div>";
    h += "</div>";
    return h;
  }

  /* 延伸影片。古典課用「音樂家的無聊人生 Musecow」的頻道內搜尋；
     台灣傳統音樂沒有對應的單一頻道，改為一般 YouTube 搜尋。
     兩者都用搜尋而非影片 ID——頻道會改名、影片會下架，搜尋不會失效。 */
  function musecowHTML(yt) {
    var M = CORE.musecow || CORE.video;
    if (!M) return "";
    var h = "<h3>延伸影片｜" + esc(M.name) + " " + tierTags("選") + "</h3>";
    h += '<ul class="vlist">';
    h += '<li class="v yt"><div><div class="p">' + esc(M.searchLabel || "在頻道內搜尋本週主題") + "</div>" +
      '<div class="sub">關鍵字：<code>' + esc(yt.q) + "</code></div>" +
      '<div class="why">' + M.why + "</div></div>" +
      '<div class="acts"><a class="play yt" href="' + esc(M.searchBase + encodeURIComponent(yt.q)) +
      '" target="_blank" rel="noopener">▶ 搜尋影片</a></div></li>';
    (yt.v || []).forEach(function (v) {
      h += '<li class="v yt"><div><div class="p">' + esc(v.t) + "</div>" +
        '<div class="sub"><span class="tag">直接連結</span>youtube.com/watch?v=' + esc(v.id) + "</div></div>" +
        '<div class="acts"><a class="play yt" href="https://www.youtube.com/watch?v=' + esc(v.id) +
        '" target="_blank" rel="noopener">▶ 觀看</a></div></li>';
    });
    h += "</ul>";
    if (yt.v) h += '<div class="hint">直接影片連結取自公開搜尋結果，可能被改名或下架。失效的話用上面的搜尋即可。</div>';
    return h;
  }

  function geographyHTML() {
    var G = CORE.geography;
    var h = '<div class="card" id="p-geo"><h2>' + esc(G.title) + "</h2>" +
      '<div class="enttl">地理軸 — 同一段音樂史的另一種切法</div>' +
      "<p>" + G.intro + "</p>";
    h += '<div class="tw wide"><table><thead><tr><th>城市</th><th>時期</th><th>誰在這裡</th><th>發生了什麼</th><th>對應週次</th></tr></thead><tbody>';
    h += G.rows.map(function (r) {
      return "<tr><td><b>" + esc(r.city) + "</b></td><td>" + esc(r.period) + "</td><td>" + esc(r.who) + "</td><td>" + esc(r.what) + "</td><td>" +
        r.weeks.map(function (n) { return '<button class="wlink" data-go="week-' + n + '">W' + n + "</button>"; }).join(" ") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    h += '<div class="note">此頁借鏡焦元溥《37 堂古典音樂課》以「時期／地理／樂器」三軸切入的作法。本課程主幹為時期軸，此表補上地理維度——當你發現維也納一座城市橫跨了本課程七個週次，而巴黎則同時是蕭邦、德布西與《春之祭》的舞台，音樂史的形狀會變得比一條時間線更立體。' + tierTags("選") + "</div></div>";
    return h;
  }

  function instrumentsHTML() {
    var I = CORE.instruments;
    var h = '<div class="card" id="p-inst"><h2>' + esc(I.title) + "</h2>" +
      '<div class="enttl">樂器軸 — 為什麼「時代風格」有一半其實是樂器差異</div>' +
      "<p>" + I.intro + "</p>";
    // 六件樂器各有一段演變史加一項對比聆聽任務，全部攤開是一面文字牆；
    // 摘要列只留樂器名與週次連結，當索引用
    h += I.rows.map(function (r) {
      // 週次做成兩份：摘要列上是純文字（當索引），跳轉按鈕放進展開後的內容裡。
      // 把按鈕塞在 <summary> 裡會讓觸控目標互相打架，摘要列也會被撐成三行。
      return foldHTML("f-page",
        "▸ <b>" + esc(r.inst) + "</b><span class=\"hint\">" +
          r.weeks.map(function (n) { return "W" + n; }).join(" · ") + "</span>",
        '<div class="instarc">' + r.arc + "</div>" +
        '<div class="insttask"><b>對比聆聽</b>' + r.task + "</div>" +
        '<div class="instweeks">' + r.weeks.map(function (n) {
          return '<button class="wlink" data-go="week-' + n + '">第 ' + n + " 週</button>"; }).join("") + "</div>");
    }).join("");
    h += '<div class="note">' + I.note + " " + tierTags("析選") + "</div></div>";
    return h;
  }

  function periodHTML(p) {
    if (!p) return "";
    var h = "<h3>" + esc(p.title) + "</h3>";
    h += '<div class="tw c2"><table><tbody>' + p.rows.map(function (r) {
      return "<tr><th>" + esc(r[0]) + "</th><td>" + tierTags(r[1]) + esc(r[2]) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
    if (p.cue) h += '<div class="banner">' + tierTags(p.cue.tier) + esc(p.cue.text) + "</div>";
    return h;
  }

  /* ---------------- 靜態頁 ---------------- */
  /* 「本週」入口卡片。
     使用者每週回訪一次，原本每次打開都落在瀏覽器還原的隨機位置，
     完全沒有「我現在該做第幾週」的線索。這裡依 done 狀態推算出下一個
     未完成的週次，直接把該週的必聽第一首與必做任務端到眼前。 */
  function thisWeekHTML() {
    var doneCount = WEEKS.filter(function (w) { return S.done[ck(w.n)]; }).length;
    var next = WEEKS.filter(function (w) { return !S.done[ck(w.n)]; })[0];

    var u = COURSE.unitWord, tot = WEEKS.length;
    if (!next) {
      return '<div class="card thisweek"><div class="eyebrow">' + tot + " / " + tot + " " + u + "</div>" +
        "<h2>全部完成了</h2>" +
        (homeSpec().done ? "<p>" + homeSpec().done + "</p>" : "") +
        '<div class="rowbtns"><button class="iconbtn on" data-go="' + unitView(tot) + '">回到第 ' + tot + " " + u + "：" +
          esc(WEEKS[WEEKS.length - 1].title) + "</button>" +
        '<button class="iconbtn" id="favBtn2">★ 檢視重聽區</button></div></div>';
    }

    var mod = CORE.modules.filter(function (m) { return m.id === next.m; })[0];
    var h = '<div class="card thisweek">' +
      '<div class="eyebrow">' + (doneCount ? "接下來 · 已完成 " + doneCount + " / " + tot + " " + u : "從這裡開始") +
        "　·　" + esc(mod.label) + " " + esc(mod.title) + "</div>" +
      "<h2>第 " + next.n + " " + u + "｜" + esc(next.title) +
        (next.flag ? '<span class="flag">' + esc(next.flag) + "</span>" : "") + "</h2>";

    // 必聽第一首 ＝ 課程定義的「核心 15 分鐘」那首
    var id = (next.works || [])[0];
    var w = id && WORKS[id];
    if (w) {
      var top = sortVersions(w.versions || [])[0];
      // 任務與曲目卡片一致：收進摺疊列，列上直接顯示還有沒有事沒做
      var k0 = ck(next.n) + ":0", done0 = !!S.tasks[k0];
      var taskFold = (next.tasks && next.tasks.length)
        ? foldHTML("f-task" + (done0 ? " done" : ""),
            done0 ? "✓ <b>必做任務</b>　已完成" : "▸ <b>必做任務</b>　還有 1 項",
            '<ul class="chk">' + chkItemHTML("data-task", k0, splitMust(next.tasks[0]).text,
              { on: done0, must: true, min: splitMust(next.tasks[0]).min, after: askHTML(k0) }) + "</ul>")
        : "";
      h += '<div class="tw-work"><div class="tw-label">本' + COURSE.unitWord + '核心必聽' +
        (homeSpec().coreNote || "") + "</div>" +
        "<b>" + esc(w.title) + "</b>" +
        (top ? '<div class="tw-ver">' + esc(top.p) + "　" +
          '<span class="qbadge ' + top.qa + '">' + esc(CORE.quality[top.qa].label) + "</span></div>" : "") +
        '<div class="rowbtns" style="margin-top:12px">' + (top ? playLinksHTML(top.q) : "") + "</div>" +
        taskFold +
        '<div class="rowbtns"><button class="iconbtn on" data-go="' + unitView(next.n) + '">進入第 ' + next.n + " " + COURSE.unitWord + "（全部曲目與任務）</button></div>" +
        "</div>";
    } else {
      h += '<div class="rowbtns"><button class="iconbtn on" data-go="' + unitView(next.n) + '">進入第 ' + next.n + " " + COURSE.unitWord + "</button></div>";
    }
    return h + "</div>";
  }

  // 各課的首頁文案。古典課寫在上面的課程註冊裡，台灣課與爵士課寫在各自的 core 資料檔
  function homeSpec(c) {
    c = c || COURSE;
    return c.home || (c.core && c.core.home) || {};
  }

  function homeHTML() {
    var H = homeSpec();
    // stats 裡以 $ 開頭的是即時計算的數字，其餘照寫
    var count = {
      $works: Object.keys(WORKS).length,
      $versions: Object.keys(WORKS).reduce(function (a, k) { return a + (WORKS[k].versions || []).length; }, 0),
      $hires: Object.keys(WORKS).reduce(function (a, k) {
        return a + (WORKS[k].versions || []).filter(function (v) { return v.qa === "hires"; }).length; }, 0)
    };
    /* 大人課首頁最上面一行：家裡有小小孩的人（例如兒子用 LINE 傳來網站首頁的阿嬤），
       第一眼就看得到專區。原本專區卡片在古典課首頁的第 5 個螢幕。 */
    // 剛從專區過來的（最上面已經有「← 回學齡前專區」那一條），就不再重複
    var h = COURSE.zone || zoneReturn() ? "" : zoneList().map(function (id) {
      var z = COURSES[id];
      return '<button class="zline" data-course="' + id + '"><span class="ci">' + z.icon + "</span>" +
        "家裡有 0–6 歲的小小孩？<b>" + esc(z.tab || z.label) + " →</b></button>";
    }).join("");
    h += H.ages ? agesHTML(H.ages) : thisWeekHTML();
    h += '<div class="card"><h2>' + esc(CORE.meta.title) + "</h2>" +
      '<div class="enttl">' + esc(CORE.meta.subtitle) + (COURSE.zone ? "" : " · " + esc(CORE.meta.version)) + "</div>";
    if (H.intro) h += "<p>" + H.intro + "</p>";
    if (H.stats) {
      h += '<div class="stats">' + H.stats.map(function (st) {
        return stat(String(count[st[0]] !== undefined ? count[st[0]] : st[0]), st[1]);
      }).join("") + "</div>";
    }
    if (H.guide) h += '<div class="banner">' + H.guide + "</div>";
    if (H.buttons) {
      h += '<div class="rowbtns">' + H.buttons.map(function (b) {
        return '<button class="iconbtn' + (b[2] ? " on" : "") + '" data-go="' + esc(b[0]) + '">' + esc(b[1]) + "</button>";
      }).join("") + "</div>";
    }
    if (H.note) h += '<div class="note">' + H.note + "</div>";
    if (H.share) h += shareHTML(H.share);
    return h + otherCoursesHTML() + deviceHelpHTML() + "</div>";
  }

  /* 把專區傳給家人。專區有自己的分享網址（kids/），LINE 預覽會顯示專區的標題和圖，
     而不是「古典音樂 24 週」——阿嬤點開才不會以為兒子傳錯。 */
  function shareHTML(sh) {
    return '<div class="sharebox">' + (sh.title ? '<div class="devhelp-hd">' + esc(sh.title) + "</div>" : "") +
      '<div class="rowbtns"><button class="iconbtn on" data-share="' + esc(sh.path) + '">' + esc(sh.btn) + "</button></div>" +
      (sh.hint ? '<div class="hint">' + sh.hint + "</div>" : "") + "</div>";
  }

  /* 其他課程。原本古典課首頁寫死一個「另一門課：台灣傳統音樂」橫幅，
     第三門課加進來時就得在每門課的首頁各補一段——改成依課程清單自動產生，
     每門課只提供自己的一句話（home.pitch）。 */
  function otherCoursesHTML() {
    // 專區首頁列的是「大人自己的課」；課程首頁列另外幾門課，專區另外放一張卡片
    var others = adultCourses().filter(function (id) { return id !== COURSE.id; });
    if (!others.length) return "";
    var num = ["", "一", "兩", "三", "四", "五"][others.length] || String(others.length);
    var hd = COURSE.zone ? "大人自己的" + num + "門課" : (others.length > 1 ? "另外" + num + "門課" : "另一門課");
    var card = function (id, cls) {
      var c = COURSES[id], H = homeSpec(c);
      return '<div class="' + cls + '"><div class="oc-t"><span class="ci">' + c.icon + "</span><b>" + esc(c.label) + "</b></div>" +
        (H.pitch ? '<div class="oc-p">' + H.pitch + "</div>" : "") +
        '<button class="iconbtn" data-course="' + id + '">切換到' + esc(c.label) + " →</button></div>";
    };
    if (COURSE.zone) {
      return '<div class="others compact"><div class="devhelp-hd">' + hd + '</div><div class="rowbtns">' +
        others.map(function (id) {
          var c = COURSES[id];
          return '<span class="oc"><button class="iconbtn" data-course="' + id + '"><span class="ci">' + c.icon + "</span> " + esc(c.label) + "</button></span>";
        }).join("") + "</div></div>";
    }
    var h = '<div class="others"><div class="devhelp-hd">' + hd + "</div>" +
      others.map(function (id) { return card(id, "oc"); }).join("") + "</div>";
    if (!COURSE.zone) {
      h += zoneList().map(function (id) {
        return '<div class="others zones"><div class="devhelp-hd">家裡有小小孩？</div>' + card(id, "zc") + "</div>";
      }).join("");
    }
    return h;
  }

  /* 專區首頁的第一張卡片：問孩子幾歲，直接帶到那個年齡段的第一個單元。
     課程首頁的「接下來：第 N 單元」在這裡不適用——家裡是四歲的孩子，不必從「0–1 歲」走起。 */
  function agesHTML(ages) {
    var H = homeSpec();
    // 上次看到哪個單元：在捷運上先看好、回家打開就接得上
    var last = S.lastU && S.lastU[COURSE.id];
    var lw = last && WEEKS.filter(function (w) { return w.n === last; })[0];
    return '<div class="card thisweek"><h2>孩子現在幾歲？</h2>' +
      (lw ? '<div class="rowbtns lastu"><button class="iconbtn on" data-go="' + unitView(lw.n) + '">上次看到：第 ' + lw.n + " " +
        COURSE.unitWord + "　" + esc(lw.title) + " →</button></div>" : "") +
      agesGridHTML(ages) +
      (H.agesMore ? '<div class="rowbtns agesmore">' + H.agesMore.map(function (b) {
        return '<button class="iconbtn" data-go="' + esc(b[0]) + '">' + esc(b[1]) + "</button>";
      }).join("") + "</div>" : "") +
      (H.agesNote ? '<div class="hint" style="margin-top:10px">' + H.agesNote + "</div>" : "") +
      "</div>";
  }
  /* 年齡按鈕帶到那個年齡段「還沒做過」的第一個單元，按鈕上寫做過幾個。
     原本永遠帶到第一個單元：第 4 單元做完了，按「1–3 歲」還是回到第 4 單元。 */
  function agesGridHTML(ages) {
    return '<div class="agegrid">' + ages.map(function (a) {
      var go = a[0], n = unitNum(a[0]), prog = "";
      var mod = n && CORE.modules.filter(function (m) { return m.weeks.indexOf(n) > -1; })[0];
      if (mod) {
        var done = mod.weeks.filter(function (x) { return S.done[ck(x)]; });
        var next = mod.weeks.filter(function (x) { return !S.done[ck(x)]; })[0];
        if (next) go = unitView(next);
        if (done.length) prog = done.length === mod.weeks.length ? "✓ 全部做過了" : "做過 " + done.length + "／" + mod.weeks.length;
      }
      return '<button class="agebtn" data-go="' + esc(go) + '"><b>' + esc(a[1]) + "</b>" +
        (a[2] ? "<span>" + esc(a[2]) + "</span>" : "") + (prog ? '<span class="agedone">' + prog + "</span>" : "") + "</button>";
    }).join("") + "</div>";
  }
  /* 「在這台裝置上」三顆按鈕：字級、加到主畫面、搬家。
     三件事都跟課程內容無關，卻決定了能不能順手用下去，所以集中放在首頁一處，
     而不是只藏在 ⚙ 設定裡——那個齒輪對很多人來說太隱晦了。 */
  function deviceHelpHTML() {
    return '<div class="devhelp"><div class="devhelp-hd">在這台裝置上</div><div class="rowbtns">' +
      '<button class="iconbtn" data-open="settings">Aa　調整字級</button>' +
      (isStandalone() ? "" : '<button class="iconbtn" data-open="install">📱 加到手機主畫面</button>') +
      '<button class="iconbtn" data-open="sync">⇄ 搬到另一台裝置</button>' +
      "</div></div>";
  }

  function pHiresHTML() {
    var h = '<div class="card" id="p-hires"><h2>Hi-Res / Hi-Fi 版本怎麼挑</h2>' +
      '<div class="enttl">本站所有版本清單都預設把高解析排在最前面</div>' +
      "<ol>" + CORE.practice.hires.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol>" +
      "<h3>本站的音質標記代表什麼</h3><div class=\"tw c2\"><table><thead><tr><th>標記</th><th>意義</th></tr></thead><tbody>" +
      Object.keys(CORE.quality).map(function (k) {
        return '<tr><td><span class="qbadge ' + k + '">' + esc(CORE.quality[k].label) + "</span></td><td>" + esc(CORE.quality[k].desc) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="note">這些標記是<b>依錄音年代與發行廠牌所作的推估</b>，不是 KKBOX 的即時資料。實際請以 App 內顯示的音質標記為準。</div></div>';

    return h;
  }

  function pMethodHTML() {
    var h = '<div class="card" id="p-method"><h2>課程設計原則</h2>' +
      "<h3>核心方法論：重複聆聽優先於廣度覆蓋 " + tierTags("選") + "</h3>" +
      "<p><b>這是本課程最重要、也最違反直覺的設計決定。</b>成人自學古典音樂最常見的失敗模式，是「聽過 100 首、每首聽一次」。此模式無法建立聆聽能力，因為：</p>" +
      "<ul><li>古典音樂的資訊密度高，<b>單次聆聽的注意力頻寬不足以同時處理旋律、和聲、織體、配器與曲式</b>。</li>" +
      "<li>音樂理解高度依賴<b>預期（expectation）</b>——你必須先熟悉一首曲子的走向，才可能察覺作曲家在哪裡偏離了你的預期。第一次聽時，你沒有預期可言。</li></ul>" +
      "<p>因此本課程的設計是：<b>每單元僅 1–3 首核心曲目，反覆聽 4–6 次，但每次的「注意力標的」不同。</b></p>" +
      '<div class="note"><b>打個比方</b>：學讀詩的人，不是靠讀過一千首、每首讀一遍；而是同一首讀好幾遍，第一遍只看它說了什麼，第二遍只聽押韻，第三遍只看意象。聽音樂也一樣：<b>同一首聽好幾遍，每一遍只注意一件事</b>。</div>' +
      "<h3>專注聆聽 vs. 背景聆聽</h3>" +
      tableHTML({ head: ["類型", "定義", "功能", "本課程中的角色"], rows: [
        ["<b>專注聆聽</b><br>Focused listening", "不做其他事，戴耳機或面對喇叭，執行明確的聆聽任務", "<b>建立能力</b>", "每週「聆聽任務」必須以此方式進行，<b>最低 15 分鐘</b>"],
        ["<b>背景聆聽</b><br>Background listening", "通勤、家務、閱讀時播放", "<b>建立熟悉度</b>，為下次專注聆聽提供預期基礎", "用於本週曲目的<b>重複曝光</b>，時數不限"] ] }) +
      "<h3>三級時間結構</h3><ul>" +
      "<li><b>核心（15 分鐘）</b>：僅執行「必聽」第一首 + 聆聽任務第 1 題。<b>這是最低完成標準，不可再壓縮。</b></li>" +
      "<li><b>標準（45 分鐘）</b>：核心 + 全部必聽曲目 + 全部聆聽任務 + 概念說明。</li>" +
      "<li><b>深化（90 分鐘以上）</b>：標準 + 延伸曲目 + 版本比較。</li></ul>" +
      "<p><b>若某週只能做到核心，請照做核心並前進，不要暫停課程。</b> 課程的連續性比單週的完整性重要。</p></div>";

    return h;
  }

  function pKkboxHTML() {
    // 四段都是「需要時才查」的操作說明，不是要一路讀下來的正文——各自收起來
    var h = '<div class="card" id="p-kkbox"><h2>KKBOX 操作實務</h2>' +
      '<div class="enttl">五段都是需要時再查的操作說明，點開即可</div>' +
      foldHTML("f-page", "▸ <b>搜尋策略</b> " + tierTags("選"),
        "<ol>" + CORE.practice.search.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol>") +
      (window.AI ? foldHTML("f-page", "▸ <b>AI 歌單</b><span class=\"hint\">適合做什麼、不適合做什麼、怎麼寫指令</span> " + tierTags("選"),
        blocksHTML(window.AI.guide)) : "") +
      foldHTML("f-page", "▸ <b>播放清單管理</b><span class=\"hint\">W01～W24 ＋ 重聽區</span>",
        "<p><b>建議建立 24 個播放清單</b>，命名為 <code>古典課程 W01</code>～<code>W24</code>，每週開始時先建好當週清單。此舉的價值不在整理，而在於<b>課程結束後，你會擁有一份自己的、有結構的個人曲庫</b>。</p>" +
        "<p>另建一份 <code>古典課程｜重聽區</code>，凡是聽了有感覺的曲目立即丟進去。本站右上角的 <b>★ 重聽區</b> 即對應此用途，可一鍵匯出全部搜尋字串。</p>") +
      foldHTML("f-page", "▸ <b>沒有 KKBOX 怎麼辦</b><span class=\"hint\">用 YouTube 一樣能走完</span> " + tierTags("選"),
        "<p><b>本課程不需要 KKBOX 也能完整走完。</b>每個版本旁邊都有一個 <b>▶ 在 YouTube 開啟</b> 的連結，用同一組搜尋字串，不需要帳號、不需要訂閱。到 <b>⚙ 設定 → 播放平台</b> 把主要平台改成 YouTube，YouTube 的按鈕就會排到前面。</p>" +
        "<p>兩者的差別只有兩點：</p><ul>" +
        "<li><b>音質標記只對 KKBOX 有意義。</b>YouTube 不提供無損或高解析串流，本站的 Hi-Res／Hi-Fi 標示在那邊無法對應。</li>" +
        "<li><b>曲庫互有長短。</b>KKBOX 的正式發行版本較齊全；但 KKBOX 沒有的歷史錄音（單聲道）與早期立體聲反而常常只有 YouTube 找得到——第 22、23 週的版本比較尤其明顯。</li>" +
        "</ul><p>其餘功能（進度、任務、★ 重聽區、複製搜尋字串）與平台無關，兩邊都能用。</p>") +
      foldHTML("f-page", "▸ <b>音質與設備</b><span class=\"hint\">動態範圍差 60 dB 的實務影響</span> " + tierTags("選"),
        "<p>古典音樂的動態範圍（dynamic range）遠大於流行音樂——最弱與最強的音量差距可達 60 dB 以上。實務影響：</p>" +
        "<ul>" + CORE.practice.audio.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul>") +
      "</div>";

    return h;
  }

  /* 每位演奏家在本站的錄音：掃一遍全部曲目的版本，比對演奏者欄位。結果依課程快取。 */
  var ARTIST_RECS = {};
  function artistRecs(a) {
    var key = COURSE.id;
    if (!ARTIST_RECS[key]) {
      var map = {};
      artistList().forEach(function (x) { map[x.id] = []; });
      Object.keys(WORKS).forEach(function (wid) {
        (WORKS[wid].versions || []).forEach(function (v) {
          artistsIn(v.p).forEach(function (x) { map[x.id].push({ work: wid, v: v }); });
        });
      });
      ARTIST_RECS[key] = map;
    }
    return ARTIST_RECS[key][a.id] || [];
  }
  function pArtistsHTML() {
    var A = window.ARTISTS && window.ARTISTS[COURSE.id];
    if (!A) return homeHTML();
    var total = 0, known = 0;
    Object.keys(WORKS).forEach(function (wid) {
      (WORKS[wid].versions || []).forEach(function (v) { total++; if (artistsIn(v.p).length) known++; });
    });
    var h = '<div class="card" id="p-artists"><h2>認識演奏家</h2><div class="enttl">Who\'s Playing</div>' +
      "<p>" + tierTags("選") + A.intro + "</p>" +
      '<div class="banner">本站推薦的 <b>' + total + "</b> 個版本裡，有 <b>" + known + "</b> 個（" + Math.round(known / total * 100) +
        "%）的演奏者在這一頁找得到。在曲目的版本清單裡點 <b>👤 演奏者是誰</b>，也會直接帶你到這裡。</div>";
    h += A.groups.map(function (g) {
      var names = g.list.map(artistName);
      var sum = "▸ <b>" + esc(g.t) + "</b>" + '<span class="hint">' + g.list.length + " 位．" +
        esc(names.slice(0, 5).join("、")) + (names.length > 5 ? "……" : "") + "</span>";
      return foldHTML("f-page agroup", sum, g.list.map(artistCardHTML).join(""));
    }).join("");
    if (A.abbr) h += foldHTML("f-page", "▸ <b>版本名稱裡的縮寫</b><span class=\"hint\">SO、Phil、CO……是什麼意思</span>", tableHTML(A.abbr));
    return h + "</div>";
  }
  function artistCardHTML(a) {
    var recs = artistRecs(a);
    return '<div class="artist" id="a-' + a.id + '">' +
      '<div class="ahd"><b>' + esc(a.n) + "</b>" + (a.zh ? '<span class="azh">' + esc(a.zh) + "</span>" : "") + "</div>" +
      (a.y || a.from ? '<div class="ameta">' + esc([a.y, a.from].filter(Boolean).join("．")) + "</div>" : "") +
      "<p>" + a.d + "</p>" +
      (a.ear ? '<p class="aear"><b>聽的時候</b>' + a.ear + "</p>" : "") +
      (recs.length ? '<details class="vmore arecs"><summary>本站推薦的 ' + recs.length + " 個錄音</summary><ul>" + recs.map(function (r) {
        var w = WORKS[r.work], n = (WORK_WEEKS[r.work] || [])[0];
        return "<li>" + (n ? '<button class="alink" data-gowork="' + esc(r.work) + '">第 ' + n + " " + COURSE.unitWord + "．" : "<span>") +
          esc(w.title) + (r.v.y ? "（" + esc(String(r.v.y)) + "）" : "") + (n ? "</button>" : "</span>") + "</li>";
      }).join("") + "</ul></details>" : "") +
      "</div>";
  }

  function pTiersHTML() {
    var h = '<div class="card" id="p-tiers"><h2>內容性質分類宣告</h2>' +
      '<div class="enttl">Content-Nature Classification Declaration</div>' +
      "<p>站上的每一段說明都標了它是哪一種說法：<b>【史】</b>是查得到出處的事實（年代、人物、事件），<b>【析】</b>是學界常見的解讀、但不是唯一的答案，<b>【選】</b>是編者的選擇（例如推薦哪個版本），沒有對錯。分成三種，是為了讓你知道<b>哪些話可以拿去引用、哪些只是一種看法</b>。</p>" +
      tableHTML({ head: ["標記", "層級", "定義", "可查證性"], rows: Object.keys(CORE.tiers).map(function (k) {
        var t = CORE.tiers[k];
        return ['<span class="tier ' + k + '">' + k + "</span>", "<b>" + esc(t.name) + "</b><br>" + esc(t.en), esc(t.desc), esc(t.verify)];
      }) }) +
      "<p><b>查證基準</b>：【史】層為 <i>Grove Music Online</i>、各作曲家標準作品目錄（BWV、K.、D. 等）及標準校訂樂譜；【析】層為通行音樂理論教材（Kostka &amp; Payne, <i>Tonal Harmony</i>；Burkholder, Grout &amp; Palisca, <i>A History of Western Music</i>）；【選】層無外部基準，即為本課程之教學設計。</p>" +
      "<p><b>本課程中【選】層佔比最高</b>——包含全部 24 週的排序、全部曲目選擇、全部版本推薦、全部聆聽任務設計與難度評估。這是教學設計文件的必然性質：本課程並非唯一正確路徑，僅為一條經過設計、內在一致的路徑。</p></div>";

    return h;
  }

  function pGlossaryHTML() {
    var h = '<div class="card" id="p-glossary"><h2>名詞速查表</h2>' +
      tableHTML({ head: ["中文", "原文／英文", "簡要定義"], rows: CORE.glossary.map(function (g) {
        return [esc(g[0]), "<i>" + esc(g[1]) + "</i>", esc(g[2])]; }) }) + "</div>";

    return h;
  }

  function pCaveatsHTML() {
    var h = '<div class="card" id="p-caveats"><h2>' + esc(CORE.caveats.title) + "</h2>" +
      tableHTML({ head: ["項目", "說明"], rows: CORE.caveats.items.map(function (i) { return ["<b>" + esc(i[0]) + "</b>", esc(i[1])]; }) }) +
      "<h3>存在學術爭議之處</h3>" +
      tableHTML({ head: ["議題", "爭議性質"], rows: CORE.caveats.disputes.map(function (d) { return [esc(d[0]), esc(d[1])]; }) }) +
      "<p><b>本課程對上述爭議一律採平行陳述，不作單一裁定。</b></p></div>";

    return h;
  }
  /* 原本是行內樣式、字級寫死 26px／12px，是全站唯一不跟著「字級」設定放大的地方 */
  function stat(n, l) {
    return '<div class="stat"><b>' + n + "</b><span>" + l + "</span></div>";
  }

  /* ---------------- 導覽列 ---------------- */
  function navHTML() {
    // 課程切換器。一次只看一門課，側邊欄才不會被兩門課的單元灌爆。
    var sw = '<div class="cswitch" role="group" aria-label="切換課程">' +
      adultCourses().map(function (id) {
        var c = COURSES[id];
        return '<button class="cbtn' + (id === COURSE.id ? " on" : "") + '" data-course="' + id + '"' +
          (id === COURSE.id ? ' aria-current="true"' : "") + '><span class="ci">' + c.icon + "</span>" +
          esc(c.tab || c.label) + "</button>";
      }).join("") + "</div>";
    // 專區各一整列：名稱後面帶一句「給誰用」，一眼就知道它和上面三門課不同
    var zb = zoneList().map(function (id) {
      var c = COURSES[id];
      return '<button class="zbtn' + (id === COURSE.id ? " on" : "") + '" data-course="' + id + '"' +
        (id === COURSE.id ? ' aria-current="true"' : "") + '><span class="ci">' + c.icon + "</span>" +
        "<b>" + esc(c.tab || c.label) + "</b>" + (c.tabSub ? "<small>" + esc(c.tabSub) + "</small>" : "") + "</button>";
    }).join("");
    /* 在專區裡，三門大人的課移到選單最下面：原本就在專區按鈕正上方，
       老花眼、一手抱孩子的家長一按錯就整個網站換成大人的課，還看不出來。 */
    var h = COURSE.zone ? zb : sw + zb;

    h += '<button class="navitem" data-go="home"><span class="wn"><span>◎</span></span><span class="tx">' +
      esc(COURSE.homeLabel || "課程總覽") + "</span></button>";
    var dataPages = function (ap) {
      return (COURSE.pages || []).filter(function (pg) { return !!pg.appendix === ap; })
        .map(function (pg) { return [pg.id, pg.icon, pg.nav || pg.title, pg.top]; });
    };
    var navItem = function (r) {
      h += '<button class="navitem" data-go="' + r[0] + '"><span class="wn"><span>' + esc(r[1]) +
        "</span></span><span class=\"tx\">" + esc(r[2]) + "</span></button>";
    };
    /* 週次（單元）排在參考頁前面：手機上打開選單，第一眼就要看到第 1 週，
       而不是先滑過七個參考頁。「先聽這 10 首」本身就是起點，留在最上面。 */
    var refs = COURSE.id === "classical"
      ? [["p-orch", "器", "樂器圖鑑"], ["p-artists", "人", "認識演奏家"], ["p-hires", "HR", "Hi-Res 挑選指南"],
         ["p-method", "法", "課程設計原則"], ["p-kkbox", "K", "KKBOX 操作實務"],
         ["p-geo", "圖", "音樂地圖（地理軸）"], ["p-inst", "演", "樂器的演變（樂器軸）"]]
      : dataPages(false);
    // 「先從這裡開始」和標了 top 的頁面（專區的安全須知）放在單元前面
    refs.filter(function (r) { return r[0] === "p-start" || r[3]; }).forEach(navItem);

    CORE.modules.forEach(function (m) {
      // 專區：每個年齡段後面寫做了幾個（整門課「已完成 0 / 12」對只用得到三個單元的家長沒有意義）
      var prog = "";
      if (COURSE.zone) {
        var dn = m.weeks.filter(function (n) { return S.done[ck(n)]; }).length;
        prog = '<em class="navprog">' + dn + "／" + m.weeks.length + "</em>";
      }
      h += '<div class="navmod"><span>' + esc(m.label) + "</span> " + esc(m.title) + prog + "</div>";
      m.weeks.forEach(function (n) {
        var wk = WEEKS.filter(function (w) { return w.n === n; })[0];
        if (!wk) return;
        h += '<button class="navitem' + (S.done[ck(n)] ? " done" : "") + '" data-go="' + unitView(n) + '" data-week="' + n + '">' +
          '<span class="wn"><span>' + n + "</span></span>" +
          '<span class="tx">' + esc(wk.title) + "</span></button>";
      });
    });

    var more = refs.filter(function (r) { return r[0] !== "p-start" && !r[3]; });
    if (more.length) { h += '<div class="navmod">參考</div>'; more.forEach(navItem); }

    h += '<div class="navmod">附錄</div>';
    (COURSE.id === "classical"
      ? [["p-tiers", "層", "內容性質分類"], ["p-glossary", "詞", "名詞速查表"], ["p-caveats", "限", "限制與缺口"]]
      : dataPages(true)
    ).forEach(function (r) {
      h += '<button class="navitem" data-go="' + r[0] + '"><span class="wn"><span>' + esc(r[1]) +
        "</span></span><span class=\"tx\">" + esc(r[2]) + "</span></button>";
    });
    h += '<div class="navmod">其他</div>';
    if (window.LIVE && !COURSE.zone) h += '<button class="navitem" data-go="' + window.LIVE.id + '"><span class="wn"><span>' + esc(window.LIVE.icon) +
      '</span></span><span class="tx">' + esc(window.LIVE.title) + "</span></button>";
    h += '<button class="navitem" data-go="all"><span class="wn"><span>全</span></span><span class="tx">顯示全部（列印用）</span></button>';
    if (COURSE.zone) h += '<div class="navmod">大人自己的課</div>' + sw;
    return h;
  }

  /* 另外兩門課的同一件事。原本古典課 24 週沒有一處連到另外兩門課——對照只寫在台灣、爵士課那邊，
     而且多半拿古典當尺。現在寫在古典課的概念區裡、可以直接點過去，說法和那兩門課的對照頁一致。 */
  function crossHTML(list) {
    return '<div class="cross"><h4>' + esc(L("cross", "另外兩門課的同一件事")) + '</h4><ul>' + list.map(function (x) {
      var c = COURSES[x.c];
      if (!c) return "";
      // 專區連到大人的課：寫明會離開專區（到了那邊，最上面有一條「← 回學齡前專區」）
      return '<li><a class="xlink" href="#' + x.c + "/" + x.v + '">' + esc(c.icon) + " " + esc(c.label) + "｜" + esc(x.to) + " →" +
        (COURSE.zone ? '<span class="xnote">（到大人的課）</span>' : "") + "</a>" +
        "<div>" + x.t + "</div></li>";
    }).join("") + "</ul></div>";
  }
  /* 跨課程對照一律寫成「像在哪裡／不像在哪裡」，不寫「就是」。檢視時最常被指出的問題，
     就是拿古典當尺、把別的傳統說成「同一個概念」，結果說錯（Pasibutbut、七字調、南管都是）。 */
  function cmpHTML(c) {
    return '<dl class="cmp"><div><dt>像在哪裡</dt><dd>' + c.same + "</dd></div>" +
      "<div><dt>不像在哪裡</dt><dd>" + c.diff + "</dd></div></dl>";
  }

  /* 資料驅動的參考頁渲染器。blocks 可巢狀，讓長篇說明能收進摺疊列。
     pg 是所在的頁面：頁面標了 toc 的，每個 h3 編號當目錄的跳轉點；標了 linkRefs 的，
     清單每一條後面的「→ 單元 3」做成按鈕。 */
  function blocksHTML(arr, pg) {
    var h = "";
    (arr || []).forEach(function (b) {
      if (b.h3) {
        var hid = pg && pg.toc ? ' class="jumpto" id="' + esc(pg.id) + "-s" + (pg._h3 = (pg._h3 || 0) + 1) + '"' : "";
        h += "<h3" + hid + ">" + b.h3 + (b.tier ? " " + tierTags(b.tier) : "") + "</h3>";
      }
      if (b.p) h += "<p>" + (b.tier && !b.h3 ? tierTags(b.tier) : "") + b.p + "</p>";
      if (b.banner) h += '<div class="banner">' + b.banner + "</div>";
      if (b.note) h += '<div class="note">' + b.note + "</div>";
      if (b.ul) h += "<ul" + (b.cls ? ' class="' + esc(b.cls) + '"' : "") + ">" + b.ul.map(function (t) {
        return "<li>" + (pg && pg.linkRefs ? linkRefTail(t) : t) + "</li>"; }).join("") + "</ul>";
      if (b.ol) h += "<ol>" + b.ol.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ol>";
      // 年齡按鈕（專區〈先從這裡開始〉讀完，直接選孩子的年齡）
      if (b.ages && homeSpec().ages) h += agesGridHTML(homeSpec().ages);
      if (b.table) h += tableHTML(b.table);
      if (b.cmp) h += cmpHTML(b.cmp);
      if (b.instcards) h += instCardsHTML();
      if (b.instcompare) h += instCompareHTML();
      if (b.works) h += b.works.map(function (id) { return workHTML(id, null); }).join("");
      if (b.picks) {
        h += '<ul class="vlist">' + b.picks.map(function (k) {
          if (COURSE.zone) return '<li class="v ' + (k.qa || "hifi") + '"><div><div class="p">' + k.label + "</div>" +
            (k.sub ? '<div class="sub">' + k.sub + "</div>" : "") + "</div>" +
            '<div class="acts">' + playLinksHTML(k.q) + "</div>" + zoneFindHTML(k.q) + "</li>";
          return '<li class="v ' + (k.qa || "hifi") + '"><div><div class="p">' + k.label + "</div>" +
            (k.sub ? '<div class="sub">' + k.sub + "</div>" : "") +
            '<details class="vmore"><summary>搜尋字串</summary>' +
            '<div class="qline">🔍 <code>' + esc(k.q) + "</code></div></details></div>" +
            '<div class="acts">' + playLinksHTML(k.q) + "</div></li>";
        }).join("") + "</ul>";
      }
      // 長篇說明收成摺疊列——參考頁原本是一整面文字牆，掃不動
      if (b.folds) h += b.folds.map(function (f) {
        return foldHTML("f-page", "▸ <b>" + esc(f.t) + "</b>" +
          (f.sub ? '<span class="hint">' + f.sub + "</span>" : ""), blocksHTML(f.blocks, pg && { id: pg.id, linkRefs: pg.linkRefs }), { open: f.open });
      }).join("");
    });
    return h;
  }

  function pageHTML(pg) {
    pg._h3 = 0;
    var body = blocksHTML(pg.blocks, pg);
    // 目錄：參考資料這種長頁面，手機上有六千多 px，最上面列出各節，點了直接跳過去
    var toc = "";
    if (pg.toc) {
      var n = 0;
      toc = '<div class="rowbtns toc">' + (pg.blocks || []).filter(function (b) { return b.h3; }).map(function (b) {
        n++;
        return '<button class="wlink" data-jump="' + esc(pg.id) + "-s" + n + '">' + b.h3.replace(/<[^>]+>/g, "") + "</button>";
      }).join("") + "</div>";
    }
    return '<div class="card" id="' + esc(pg.id) + '"><h2>' + esc(pg.title) + "</h2>" +
      (pg.en && !COURSE.zone ? '<div class="enttl">' + esc(pg.en) + "</div>" : "") +
      toc + body + "</div>";
  }

  /* 樂器線稿卡片。改用卡片而非表格：加了圖之後表格在手機上會變成必須橫向捲動
     才看得完的四欄，那反而比沒有圖更難用。 */
  function instCardsHTML() {
    var list = COURSE.instruments || [];
    if (!list.length) return "";
    /* 十四張卡片一路攤到底，這一頁在手機上有八個螢幕高，等於沒有索引可言。
       有分家族的（古典課）就整組收起來，摘要列直接寫出組內樂器名，
       收起來時整頁就是一份四行的目錄；沒分家族的（台灣課七件）
       則讓每張卡片各自收合，線稿與名稱留在外面——圖本身就是索引。 */
    var groups = [], by = {};
    list.forEach(function (i) {
      var g = i.group || "";
      if (!by[g]) { by[g] = { name: g, note: "", items: [] }; groups.push(by[g]); }
      if (i.groupNote) by[g].note = i.groupNote;
      by[g].items.push(i);
    });
    if (groups.length > 1) {
      return groups.map(function (g) {
        return foldHTML("f-page",
          "▸ <b>" + esc(g.name) + "</b><span class=\"hint\">" +
            g.items.map(function (i) { return esc(i.name); }).join("、") + "</span>",
          (g.note ? '<div class="hint" style="display:block;margin-bottom:4px">' + esc(g.note) + "</div>" : "") +
          '<div class="instgrid">' + g.items.map(instCardHTML).join("") + "</div>");
      }).join("");
    }
    return list.map(instCardFoldHTML).join("");
  }
  function instDetailHTML(i) {
    return '<div class="instrow"><b>外觀</b>' + i.look + "</div>" +
      '<div class="instrow"><b>聲音</b>' + i.sound + "</div>" +
      '<div class="instrow mut"><b>出現在</b>' + i.where + "</div>";
  }
  function instCardHTML(i) {
    return '<div class="instcard">' +
      '<div class="instfig">' + i.svg + "</div>" +
      '<div class="instbody">' +
        '<div class="instname">' + esc(i.name) +
          (i.alias ? '<span class="instalias">' + esc(i.alias) + "</span>" : "") + "</div>" +
        instDetailHTML(i) +
      "</div></div>";
  }
  function instCardFoldHTML(i) {
    return foldHTML("f-page instfold",
      '<span class="instfig">' + i.svg + "</span>" +
      '<span class="iname">' + esc(i.name) +
        (i.alias ? '<span class="instalias">' + esc(i.alias) + "</span>" : "") + "</span>",
      instDetailHTML(i));
  }

  /* 對照組：兩張線稿並列。視覺差異（橫抱／豎抱、直吹／橫吹）用文字說不清楚，
     這是這一頁最需要圖的地方。 */
  function instCompareHTML() {
    return (COURSE.instCompare || []).map(function (c) {
      var side = function (x) {
        return '<div class="cmpside"><div class="instfig">' + x.svg + "</div>" +
          '<div class="cmpname">' + esc(x.name) + "</div>" +
          '<div class="cmpd">' + x.d + "</div></div>";
      };
      // 標題本身就寫明了要比什麼（「看頂端」「看管子怎麼繞」），拿來當摘要列剛好
      return foldHTML("f-page", "▸ <b>" + esc(c.title) + "</b>",
        '<div class="cmpbody">' + side(c.a) + '<div class="cmpvs">vs.</div>' + side(c.b) + "</div>" +
        (c.note ? '<div class="cmpnote">' + c.note + "</div>" : ""));
    }).join("");
  }

  /* ---------------- 進度 ---------------- */
  function updateProgress() {
    var tot = WEEKS.length;
    var d = WEEKS.filter(function (w) { return S.done[ck(w.n)]; }).length;
    $("#progTxt").textContent = "已完成 " + d + " / " + tot + " " + COURSE.unitWord;
    $("#progBar").style.width = (tot ? d / tot * 100 : 0) + "%";
  }

  /* ---------------- 檢視與路由 ----------------
     原本 24 週全部渲染在同一份文件裡，實測桌機 44.5 個螢幕高、手機 70.8 個，
     DOM 8944 個節點。一門要用 6 個月、每週只需要一週內容的課程不該這樣。
     改為一次只渲染當前檢視，並以 URL hash 作為單一真實來源——
     因此瀏覽器上一頁／下一頁自動可用，單一週次也能加書籤。 */
  var CLASSICAL_PAGES = {
    home: homeHTML,
    "p-hires": pHiresHTML,
    "p-method": pMethodHTML,
    "p-kkbox": pKkboxHTML,
    "p-artists": pArtistsHTML,
    "p-geo": geographyHTML,
    "p-inst": instrumentsHTML,
    "p-tiers": pTiersHTML,
    "p-glossary": pGlossaryHTML,
    "p-caveats": pCaveatsHTML
  };
  /* 台灣傳統音樂課程的參考頁面寫在資料檔裡（course.pages），由 pageHTML() 統一渲染，
     不必為每一頁各寫一個函式。 */
  /* 兩門課都可以混用「函式頁」與「資料頁」：古典課既有的頁面是函式，
     新加的樂器圖鑑是資料頁，共用 pageHTML() 渲染。 */
  function pagesFor(c) {
    var m = c.id === "classical"
      ? Object.assign({}, CLASSICAL_PAGES)
      : { home: function () { return homeHTML(); } };
    (c.pages || []).forEach(function (pg) {
      m[pg.id] = function () { return pageHTML(pg); };
    });
    // 三門課共用的頁面：每門課的側邊欄都有，網址各自帶課程前綴（#p-live、#jazz/p-live）
    if (window.LIVE) m[window.LIVE.id] = function () { return pageHTML(window.LIVE); };
    return m;
  }
  function PAGE(v) { return pagesFor(COURSE)[v]; }

  var view = "home";
  /* 目前畫面屬於哪一門課。兩門課有同名的檢視（p-inst 在古典課是「樂器的演變」、
     在台灣課是「樂器辨識」，home 與 all 也一樣），只比對 view 字串的話，
     從 #taiwan/p-inst 換到 #p-inst 會被判定為「沒有變動」而不重繪。 */
  var viewCourse = "classical";
  var searchReturn = "home"; // 清空搜尋時要回到哪個檢視

  /* hash 格式：[課程/]檢視。省略課程＝古典音樂，所以既有的 #week-5 書籤照舊有效；
     台灣傳統音樂為 #taiwan/unit-3。兩者都可寫成完整形式 #classical/week-5。 */
  function parseHash() {
    var h = decodeURIComponent((location.hash || "").replace(/^#/, ""));
    var course = "classical", rest = h;
    // 課程前綴可帶或不帶斜線：#taiwan 與 #taiwan/ 與 #taiwan/unit-3 都要能用
    var m = h.match(/^([a-z]+)(?:\/(.*))?$/);
    if (m && COURSES[m[1]]) { course = m[1]; rest = m[2] || ""; }
    return { course: course, view: rest };
  }

  function viewFromHash() {
    var pr = parseHash();
    if (pr.course !== COURSE.id) { noteZoneLeave(pr.course); useCourse(pr.course); applyCourseDefaults(); setBrand(); }
    var h = pr.view, c = COURSE;
    if (!h) return "home";
    if (h === "all") return "all";
    if (PAGE(h)) return h;
    var m = h.match(/^(?:week|unit)-(\d+)$/);
    if (m && WEEKS.some(function (w) { return w.n === +m[1]; })) return unitView(+m[1]);
    return "home"; // 未知的 hash（例如舊書籤）落回首頁，不留白畫面
  }

  // 古典課用 week-N，台灣課用 unit-N，讓網址讀起來符合該課程的用語
  function unitSlug() { return COURSE.id === "classical" ? "week" : "unit"; }
  function unitView(n) { return unitSlug() + "-" + n; }
  function unitNum(v) { var m = v.match(/^(?:week|unit)-(\d+)$/); return m ? +m[1] : null; }

  function hashFor(v, courseId) {
    var cid = courseId || COURSE.id;
    var prefix = cid === "classical" ? "" : cid + "/";
    return (v === "home" && !prefix) ? "" : "#" + prefix + (v === "home" ? "" : v);
  }

  function setView(v, opts) {
    opts = opts || {};
    if (!opts.fromHash) rememberScroll();
    view = v;
    viewCourse = COURSE.id;
    if (!opts.fromHash) goHash(hashFor(v));
    render();
    if (!opts.keepScroll) jumpTo(0);
    closeMenu();
  }
  /* 換頁後直接跳到位置，不要平滑捲動：整頁內容已經換掉了，從舊位置「滑」到新位置，
     看起來像新的那一頁在往上溜。（html 設了 scroll-behavior:smooth，這裡暫時關掉。） */
  function jumpTo(y) {
    var de = document.documentElement, old = de.style.scrollBehavior;
    de.style.scrollBehavior = "auto";
    void getComputedStyle(de).scrollBehavior;   // 先讓樣式生效，否則這一次捲動仍然是平滑的
    window.scrollTo(0, y);
    de.style.scrollBehavior = old;
  }

  /* 換網址的唯一入口。選單或面板開著的時候，歷史紀錄最上面是開啟時多推的那一筆（見 pushOverlay），
     這時候換頁要「取代」那一筆，不能再往上疊——否則之後按上一頁，會先退到一筆同樣的網址，
     看起來像按了沒反應。 */
  function goHash(target) {
    var url = target || location.pathname + location.search;
    var same = (location.hash || "") === (target || "");
    if (overlayPushed) {
      if (same) { popOverlay(); return; }
      overlayPushed = false;
      history.replaceState(null, "", url);
      return;
    }
    if (same) return;
    if (target) location.hash = target.slice(1);
    else history.replaceState(null, "", url);
  }

  // 切換課程：跳到該課程首頁，並套用該課程的預設（例如台灣課預設 YouTube 優先）
  function switchCourse(id) {
    if (!COURSES[id] || id === COURSE.id) return;
    rememberScroll();
    noteZoneLeave(id);
    useCourse(id);
    applyCourseDefaults();
    if ($("#q").value) $("#q").value = "";
    view = "home"; viewCourse = COURSE.id;
    goHash(hashFor("home", id));
    render(); jumpTo(0);
    closeMenu();
    setBrand();
  }

  /* 從專區點到大人的課（單元裡「大人想自己多聽一點」的連結、選單最下面的三門課），
     記下是從專區的哪裡離開的；到了大人的課，每一頁最上面都有一條「← 回學齡前專區」。
     阿嬤點了連結跑到爵士樂，原本只能靠瀏覽器的上一頁回來。 */
  var ZRET = "cmc.zret";
  function noteZoneLeave(to) {
    try {
      if (COURSES[to] && COURSES[to].zone) sessionStorage.removeItem(ZRET);
      else if (COURSE.zone) sessionStorage.setItem(ZRET, JSON.stringify({ c: COURSE.id, v: view }));
    } catch (e) {}
  }
  function zoneReturn() {
    try { var z = JSON.parse(sessionStorage.getItem(ZRET) || "null"); return z && COURSES[z.c] ? z : null; }
    catch (e) { return null; }
  }
  function zretHTML() {
    var z = !COURSE.zone && zoneReturn();
    if (!z) return "";
    var zc = COURSES[z.c], n = unitNum(z.v || "");
    return '<div class="zret"><button class="iconbtn on" data-zret="1">← 回' + esc(zc.tab || zc.label) +
      (n ? "（第 " + n + " " + esc(zc.unitWord) + "）" : "") + "</button>" +
      '<button class="iconbtn zretx" data-zretx="1" aria-label="不用了，關掉這一條">✕</button></div>';
  }

  /* 按上一頁回到剛才那一頁時，回到剛才捲到的位置、剛才展開的曲目也展開。
     原本一律回到最上面，曲目全部收起——在單元和「放音樂前先看」之間來回，每次都要重找。
     點連結、點選單換頁則照舊從最上面開始。 */
  var scrollMem = {};
  function rememberScroll() {
    var c = $("#content");
    if (!c || !view) return;
    scrollMem[viewCourse + "/" + view] = {
      y: window.scrollY || window.pageYOffset || 0,
      works: $$(".work.open", c).map(function (w) { return w.getAttribute("data-work"); }),
      det: $$("details", c).map(function (d, i) { return d.open ? i : -1; }).filter(function (i) { return i > -1; })
    };
  }
  function restoreScroll() {
    var m = scrollMem[COURSE.id + "/" + view];
    if (!m) { jumpTo(0); return; }
    var c = $("#content"), ds = $$("details", c);
    m.det.forEach(function (i) { if (ds[i] && !ds[i].open) ds[i].open = true; });
    m.works.forEach(function (id) {
      var w = c.querySelector('.work[data-work="' + id + '"]');
      if (w) { w.classList.add("open"); var tt = w.querySelector(".ttl"); if (tt) tt.setAttribute("aria-expanded", "true"); }
    });
    markScrollables();
    jumpTo(m.y);
  }

  /* 每門課的合理預設不同，但使用者改過的就不再覆蓋（記在 S.touched）。
     台灣傳統音樂在 KKBOX 上曲庫很薄，YouTube 才是主力；而且這門課最重要的錄音
     常常是 1943／1971 年的歷史錄音，「Hi-Res 優先」在這裡是錯的預設。 */
  function applyCourseDefaults() {
    var d = COURSE.defaults || {};
    var changed = false;
    Object.keys(d).forEach(function (k) {
      if (!S.touched[k] && S[k] !== d[k]) { S[k] = d[k]; changed = true; }
    });
    if (changed) save();
  }

  function setBrand() {
    var el = $(".brand");
    if (el) el.innerHTML = esc(COURSE.brand) + "<small>" + esc(COURSE.brandSub) + "</small>";
  }

  function FOOT() {
    return '<div class="foot">' + esc(COURSE.brand) + (COURSE.zone ? "" : " · " + esc(CORE.meta.version)) +
      "<br>" + COURSE.foot + "</div>";
  }

  function weekNavHTML(n) {
    var u = COURSE.unitWord;
    var prev = WEEKS.filter(function (w) { return w.n === n - 1; })[0];
    var next = WEEKS.filter(function (w) { return w.n === n + 1; })[0];
    return '<div class="weeknav">' +
      (prev ? '<button class="iconbtn" data-go="' + unitView(prev.n) + '">← 第 ' + prev.n + " " + u + "　" + esc(prev.title) + "</button>" : "<span></span>") +
      (next ? '<button class="iconbtn" data-go="' + unitView(next.n) + '">第 ' + next.n + " " + u + "　" + esc(next.title) + " →</button>" : "<span></span>") +
      "</div>";
  }

  /* ---------------- 主渲染 ---------------- */
  function render() {
    $("#nav").innerHTML = navHTML();
    $("#nav").classList.toggle("znav", !!COURSE.zone);
    var body;
    if (view === "search") {
      body = searchHTML();
    } else if (view === "all") {
      var pages = pagesFor(COURSE);
      var dp = (COURSE.pages || []).map(function (pg) { return pageHTML(pg); }).join("");
      var extras = COURSE.id === "classical"
        ? [homeHTML(), dp, pArtistsHTML(), geographyHTML(), instrumentsHTML(), pHiresHTML(), pMethodHTML(), pKkboxHTML()].join("")
        : homeHTML() + dp;
      var tail = (COURSE.id === "classical" ? pTiersHTML() + pGlossaryHTML() + pCaveatsHTML() : "") +
        (window.LIVE ? pageHTML(window.LIVE) : "");
      body = '<div class="banner" style="margin-bottom:16px"><b>顯示全部</b>：整門課程在同一頁，適合一路瀏覽或列印。' +
        // 「單元次」不是中文，手機上選單也不在左側
        (COURSE.id === "classical" ? "要回到一次只看一週，從選單點任一週就可以。" :
          "要回到一次只看一個" + COURSE.unitWord + "，從選單點任一個" + COURSE.unitWord + "就可以。") + "</div>" +
        extras + WEEKS.map(weekHTML).join("") + tail;
    } else if (unitNum(view) !== null) {
      var n = unitNum(view);
      var wk = WEEKS.filter(function (w) { return w.n === n; })[0];
      body = weekHTML(wk) + weekNavHTML(n);
    } else {
      body = (PAGE(view) || homeHTML)();
    }
    hideTip();
    $("#content").innerHTML = zretHTML() + body + FOOT();
    updateProgress();
    noteLast();
    setFavCount();
    fitSearch();
    $$(".navitem").forEach(function (el) {
      el.classList.toggle("active", el.getAttribute("data-go") === view);
    });
    markScrollables();
    setTitle();
  }

  function noteLast() {
    var n = unitNum(view), ch = false;
    if (S.lastC !== COURSE.id) { S.lastC = COURSE.id; ch = true; }
    if (n !== null && view !== "all") {
      S.lastU = S.lastU || {};
      if (S.lastU[COURSE.id] !== n) { S.lastU[COURSE.id] = n; ch = true; }
    }
    if (ch) save();
  }

  /* 分頁標題跟著頁面變：書籤、瀏覽紀錄、分頁列上才分得出是哪一週、哪一門課 */
  function setTitle() {
    var t = "", n = unitNum(view);
    if (view === "search") t = "搜尋";
    else if (view === "all") t = "顯示全部";
    else if (n !== null) {
      var wk = WEEKS.filter(function (w) { return w.n === n; })[0];
      if (wk) t = "第 " + n + " " + COURSE.unitWord + "｜" + wk.title;
    } else if (view !== "home") {
      var it = document.querySelector('#nav .navitem[data-go="' + view + '"] .tx');
      if (it) t = it.textContent;
    }
    document.title = (t ? t + "｜" : "") + (COURSE.tab || COURSE.label) + "｜聆聽課程";
  }

  /* ---------------- 搜尋 ----------------
     原本是對已渲染的 DOM 加 .hidden，單週檢視下 DOM 只有一週，那種做法會失效。
     改為對資料本身搜尋並產生結果檢視——順便解決了原本「找到了卻不知道在第幾週」
     的問題：每個結果都標明所屬週次，可直接跳過去。 */

  // 每首曲目出現在哪幾週（同一首可能跨週複用，例如 mozart-40 在第 4、8 週）
  var WORK_WEEKS = {};
  function buildWorkWeeks() {
    var map = {};
    WEEKS.forEach(function (w) {
      [].concat(w.works || [], w.extraWorks || []).forEach(function (id) {
        (map[id] = map[id] || []).push(w.n);
      });
    });
    // 資料頁（course.pages）裡直接嵌入的曲目也要能被搜尋定位
    (COURSE.pages || []).forEach(function (pg) {
      (pg.blocks || []).forEach(function (b) {
        (b.works || []).forEach(function (id) { if (!map[id]) map[id] = []; });
      });
    });
    WORK_WEEKS = map;
  }

  function searchIndex(id) {
    var w = WORKS[id];
    return [w.title, w.en, w.composer, w.q, w.bg, w.fact, w.life, w.pick,
            (w.versions || []).map(function (v) { return v.p + " " + v.l + " " + v.q; }).join(" ")]
      .filter(Boolean).join(" ").toLowerCase();
  }

  /* 中文名也搜得到：資料裡作曲家與演奏家多半只寫原文，原本搜「巴哈」「卡拉揚」是 0 筆。
     查詢裡出現已知的中文名，就多試一個換成原文的版本（data-core.js 的 SEARCH_ALIASES，
     加上〈認識演奏家〉裡每一位的中文名）。 */
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  // 換成原文的那一段要從一個字的開頭比起：搜「巴哈」不該找到 Offen「bach」（聖桑那首引用了他）
  function aliasRe(q, zh, en) {
    var src = "";
    q.split(zh).forEach(function (p, i) {
      if (i > 0) src += (src === "" ? "(?:^|[^a-z])" : "") + reEsc(en);
      src += reEsc(p);
    });
    return new RegExp(src);
  }
  function searchVariants(q) {
    var out = [q], A = window.SEARCH_ALIASES || {};
    Object.keys(A).forEach(function (zh) { if (q.indexOf(zh) > -1) out.push(aliasRe(q, zh, A[zh])); });
    artistList().forEach(function (a) {
      if (a.zh && q.indexOf(a.zh) > -1) out.push(aliasRe(q, a.zh, a.m[0].toLowerCase()));
    });
    return out;
  }
  function searchHit(qs, t) {
    return qs.some(function (v) { return typeof v === "string" ? t.indexOf(v) > -1 : v.test(t); });
  }
  function runSearch(q) {
    q = q.trim().toLowerCase();
    var qs = searchVariants(q);
    var works = Object.keys(WORKS)
      .filter(function (id) { return searchHit(qs, searchIndex(id)); })
      .sort(function (a, b) { return (WORK_WEEKS[a] || [99])[0] - (WORK_WEEKS[b] || [99])[0]; });
    var weeks = WEEKS.filter(function (w) {
      // 「深入一點」也搜得到：搜 rubato、卡農這類詞，應該找到講它的那一週
      var t = (w.title + " " + (w.en || "") + " " +
        (w.concept || []).map(function (c) { return c.t; }).join(" ") + " " +
        deepItems(w).map(function (d) { return d.h + " " + d.t; }).join(" ") +
        (COURSE.zone ? " " + zoneUnitText(w) : "")).toLowerCase();
      return searchHit(qs, t);
    });
    // 專區的說明頁（放音樂前先看、常見說法…）也搜得到：原本搜「螢幕」「安全」只找到單元，找不到安全須知
    var pages = COURSE.zone ? (COURSE.pages || []).filter(function (pg) {
      return searchHit(qs, (pg.title + " " + pageText(pg.blocks)).toLowerCase());
    }) : [];
    return { works: works, weeks: weeks, pages: pages };
  }
  function strip(h) { return String(h || "").replace(/<[^>]+>/g, " "); }
  // 專區單元：活動、觀察看看、開場那段話也搜得到（家長搜的是「睡前」「拍手」，不是曲名）
  function zoneUnitText(w) {
    var mod = CORE.modules.filter(function (m) { return m.id === w.m; })[0];
    return strip([w.banner, w.key, w.quick, (w.tasks || []).join(" "), (w.checks || []).join(" "),
      mod ? mod.label + " " + mod.title : ""].join(" "));
  }
  function pageText(blocks) {
    return (blocks || []).map(function (b) {
      return strip([b.h3, b.p, b.banner, b.note, (b.ul || []).join(" "), (b.ol || []).join(" "),
        b.table ? b.table.head.join(" ") + " " + b.table.rows.map(function (r) { return r.join(" "); }).join(" ") : "",
        (b.folds || []).map(function (f) { return f.t + " " + pageText(f.blocks); }).join(" ")].join(" "));
    }).join(" ");
  }

  // 另一門課裡有沒有命中？搜尋是最容易撞見跨課程關聯的地方，不該讓它靜默。
  function otherHits(q) {
    var res = [];
    courseList().forEach(function (cid) {
      if (cid === COURSE.id) return;
      var c = COURSES[cid], lq = q.trim().toLowerCase(), n = 0, qs = searchVariants(lq);
      Object.keys(c.works).forEach(function (id) {
        var w = c.works[id];
        var t = [w.title, w.en, w.composer, w.q, w.bg, w.fact, w.life, w.pick,
                 (w.versions || []).map(function (v) { return v.p + " " + v.l + " " + v.q; }).join(" ")]
          .filter(Boolean).join(" ").toLowerCase();
        if (searchHit(qs, t)) n++;
      });
      if (n) res.push({ course: c, n: n });
    });
    return res;
  }

  function searchHTML() {
    var q = ($("#q").value || "").trim();
    var r = runSearch(q), u = COURSE.unitWord, zone = !!COURSE.zone;
    // 「單元次」不是中文；古典課叫「週次」，其餘就叫「單元」
    var uu = COURSE.id === "classical" ? "週次" : u;
    var h = '<div class="card"><h2>在「' + esc(COURSE.label) + "」中搜尋「" + esc(q) + "」</h2>" +
      '<div class="enttl">' + (zone ? "歌 " : "曲目 ") + r.works.length + " 首　·　" + uu + " " + r.weeks.length + " 個" +
        (r.pages.length ? "　·　說明頁 " + r.pages.length + " 頁" : "") + "</div>" +
      '<div class="rowbtns"><button class="iconbtn" id="searchClear">✕ 清除搜尋，回到原本的頁面</button></div>';
    var other = otherHits(q);
    if (!r.works.length && !r.weeks.length && !r.pages.length) {
      h += zone
        ? '<p class="hint">專區裡沒有符合的結果。試試歌名（小星星、天黑黑）、要做的事（睡前、拍手、走路）、' +
          "或孩子的年齡（1–3 歲）。</p>"
        : '<p class="hint">這門課裡沒有符合的結果。試試作曲家或演奏者姓名、樂種名稱（南管、歌仔戲）、' +
          "或中文曲名關鍵字。</p>";
    }
    if (other.length && zone) {
      // 專區：大人課的結果只用一行小字帶過，不要搶走專區自己的結果
      h += '<div class="hint othr">大人的課裡也找得到：' + other.map(function (o) {
        return '<button class="wlink" data-course="' + o.course.id + '">' + esc(o.course.label) + " " + o.n + " 首</button>";
      }).join(" ") + "</div>";
    } else if (other.length) {
      h += '<div class="banner" style="margin-top:12px"><b>另一門課有結果：</b>' +
        other.map(function (o) {
          return '<button class="iconbtn on" data-course="' + o.course.id + '" style="margin-left:6px">' +
            o.course.icon + " " + esc(o.course.label) + "　" + o.n + " 首 →</button>";
        }).join("") +
        '<div class="hint" style="margin-top:8px">切過去之後再搜一次同一個關鍵字即可。</div></div>';
    }
    if (r.weeks.length) {
      h += "<h3>" + uu + "</h3><div class=\"rowbtns\">" + r.weeks.map(function (w) {
        return '<button class="iconbtn" data-go="' + unitView(w.n) + '">第 ' + w.n + " " + u + "　" + esc(w.title) + "</button>";
      }).join("") + "</div>";
    }
    if (r.pages.length) {
      h += "<h3>說明頁</h3><div class=\"rowbtns\">" + r.pages.map(function (pg) {
        return '<button class="iconbtn" data-go="' + esc(pg.id) + '">' + esc(pg.icon || "") + " " + esc(pg.nav || pg.title) + "</button>";
      }).join("") + "</div>";
    }
    h += "</div>";
    if (r.works.length) {
      h += '<div class="card"><h2>曲目</h2>';
      h += r.works.map(function (id) {
        var wks = WORK_WEEKS[id] || [];
        var wk = WEEKS.filter(function (w) { return w.n === wks[0]; })[0];
        return '<div class="srow">' + (wks.length
          ? wks.map(function (n) { return '<button class="wlink" data-go="' + unitView(n) + '">第 ' + n + " " + u + "</button>"; }).join(" ")
          : '<span class="hint">延伸曲目</span>') + "</div>" + workHTML(id, wk);
      }).join("");
      h += "</div>";
    }
    return h;
  }

  var searchT;   // 輸入防抖，避免每敲一個字就重繪整個結果頁
  function onSearchInput() {
    clearTimeout(searchT);
    searchT = setTimeout(function () {
      var q = ($("#q").value || "").trim();
      if (!q) {
        if (view === "search") setView(searchReturn);
        return;
      }
      if (view !== "search") searchReturn = view;
      view = "search";
      render();
      jumpTo(0);
    }, 160);
  }

  /* ---------------- 重聽區 ---------------- */
  /* ★ 重聽區跨課程共用——收藏是「這首打到我」，不該因為換課程就看不到。
     各課的曲目分組顯示，各自標明課程。 */
  function favHTML() {
    var ids = Object.keys(S.fav).filter(function (k) { return S.fav[k] && findWork(k); });
    if (!ids.length && COURSE.zone && L("favEmpty")) return '<p class="hint">' + L("favEmpty") + "</p>";
    if (!ids.length) return '<p class="hint">還沒有收藏。點任一曲目左邊的 ☆ 就會加進來。<br><br>建議用法：課程進行中凡是聽了有感覺的曲目立即收藏，最後統計哪個時期／樂種／作曲家佔比最高——那就是你的品味起點。<br><br><b>所有課程的收藏會放在一起</b>，所以你可以直接看出自己在' + adultCourses().map(function (id) { return COURSES[id].label; }).join('、') + '之間偏向哪一邊。</p>';
    var h = '<div class="rowbtns"><button class="iconbtn" id="favCopy">複製全部搜尋字串（' + ids.length + " 首）</button>" +
      '<button class="iconbtn" id="favClear">清空</button></div>';
    courseList().forEach(function (cid) {
      var c = COURSES[cid];
      var mine = ids.filter(function (id) { return c.works[id]; });
      if (!mine.length) return;
      h += '<div class="navmod" style="margin-top:18px"><span>' + c.icon + "</span> " +
        esc(c.label) + "　" + mine.length + " 首</div>";
      h += '<ul class="vlist">' + mine.map(function (id) {
        var w = c.works[id], top = sortVersions(w.versions || [])[0];
        // 收藏的歌一鍵回到它所在的單元：家長收的是「孩子愛聽的歌」，要玩的時候得知道怎麼玩
        var un = firstUnitOf(c, id);
        return '<li class="v ' + (top ? top.qa : "hifi") + '"><div>' +
          '<div class="p">' + esc(w.title) + "</div>" +
          '<div class="sub">' + esc(w.composer) + (top ? " ｜ 推薦：" + esc(top.p) : "") + "</div>" +
          (un ? '<button class="wlink" data-gofav="' + cid + "|" + (cid === "classical" ? "week-" : "unit-") + un + '">' +
            (c.zone ? "看玩法：" : "") + "第 " + un + " " + esc(c.unitWord) + " →</button>" : "") + "</div>" +
          '<div class="acts">' + playLinksHTML(top ? top.q : w.q, { short: true }) +
          '<button class="copy" data-unfav="' + esc(id) + '">移除</button></div></li>';
      }).join("") + "</ul>";
    });
    return h;
  }
  function firstUnitOf(c, id) {
    var w = (c.weeks || []).filter(function (x) { return [].concat(x.works || [], x.extraWorks || []).indexOf(id) > -1; })[0];
    return w ? w.n : null;
  }
  function favText() {
    return Object.keys(S.fav).filter(function (k) { return S.fav[k] && findWork(k); }).map(function (k) {
      var w = findWork(k).work, top = sortVersions(w.versions || [])[0];
      return (top ? top.q : w.q);
    }).join("\n");
  }

  /* ---------------- 設定面板 ---------------- */
  var advOpen = false;   // 「進階設定」開著的話，設定面板重繪（例如換字級）之後也保持開著
  function settingsHTML() {
    var opt = function (v, cur, txt) { return '<option value="' + v + '"' + (v === cur ? " selected" : "") + ">" + txt + "</option>"; };
    /* 字級放在設定面板最上面：需要放大字的人，多半也不方便在一長串設定裡找。
       用大按鈕而不是下拉選單——下拉選單本身的字就是小的，要放大字的人先看不到它。
       每個按鈕用自己那一級的字級顯示，所見即所得。 */
    var fsCur = fsIndex();
    return "<h3>字級</h3>" +
      '<div class="fsrow" role="group" aria-label="選擇字級">' +
        FS_STEPS.map(function (s, i) {
          return '<button class="fsbtn' + (i === fsCur ? " on" : "") + '" data-fs="' + s.v + '"' +
            (i === fsCur ? ' aria-current="true"' : "") +
            ' style="font-size:calc(15.5px*' + s.v + ')">' + esc(s.label) + "</button>";
        }).join("") + "</div>" +
      '<div class="fsprev"><b>看得清楚嗎？</b>這一段就是本文的實際大小。' +
        "選一個看起來最舒服的，之後<b>整個網站都會照這個字級顯示</b>，換頁也不會跑掉。</div>" +
      '<div class="hint">目前：<b>' + esc(FS_STEPS[fsCur].label) + "</b>（" + esc(FS_STEPS[fsCur].note) + "）。" +
        "設定記在<b>這台裝置的這個瀏覽器</b>裡，換裝置要再設一次。<br>" +
        "手機系統本身的「顯示大小／字體大小」設定也會一起作用，兩邊可以疊加。</div>" +
      // 緊接在字級之後：這兩件事跟字級一樣是「每個人都用得到」的，不該埋在連結格式設定後面
      "<h3>在手機上使用</h3>" +
      '<div class="rowbtns">' +
        (isStandalone() ? "" : '<button class="iconbtn big" data-open="install">📱 加到手機主畫面</button>') +
        '<button class="iconbtn big" data-open="sync">⇄ 搬到另一台裝置</button></div>' +
      '<div class="hint">進度只存在這台裝置上。換手機、或想在電腦上接著用，按「搬到另一台裝置」。</div>' +
      "<h3>播放平台</h3>" +
      '<div class="fld"><label>主要平台</label><select id="setPlatform">' +
        opt("kkbox", S.platform, "KKBOX") + opt("youtube", S.platform, "YouTube") + "</select>" +
        '<div class="hint"><b>兩個平台的連結永遠都在</b>，這裡只決定哪一個排在前面、用明顯的按鈕樣式。<br>' +
        // 專區的家長不需要知道音質標記；一句話說清楚就好
        (COURSE.zone ? "沒有 KKBOX 的話選 YouTube，不需要帳號就能聽；這個專區的歌用 YouTube 就夠了。</div></div>" :
        "沒有 KKBOX 訂閱的話選 YouTube——不需要帳號就能聽，古典音樂的完整錄音覆蓋率相當高，" +
        "<b>KKBOX 沒有的歷史錄音反而常常只有 YouTube 有</b>。<br>" +
        "代價是 YouTube 沒有音質標記，本站的 Hi-Res／Hi-Fi 標示只對 KKBOX 有意義。</div></div>") +
      // 版本排序是大人課的事（Hi-Res、單聲道），專區的家長用不到，也看不懂
      (COURSE.zone ? "" :
      "<h3>版本排序</h3>" +
      '<div class="fld"><label><input type="checkbox" id="setHires"' + (S.hiresFirst ? " checked" : "") + '> 高解析優先排序（Hi-Res → Hi-Fi → 歷史錄音）</label>' +
        '<div class="hint">少數曲目的編者首選（例如 Kleiber 的布拉姆斯第四號）不論怎麼排都在第一個。關閉後，其餘版本照編者推薦的順序排列。</div></div>' +
      '<div class="fld"><label><input type="checkbox" id="setHideH"' + (S.hideHistoric ? " checked" : "") + '> 隱藏歷史錄音（單聲道）</label>' +
        '<div class="hint">歷史錄音的音質先天受限，但多為詮釋史上的關鍵版本。若你只在意音質，可以關掉它們。</div></div>') +
      "<h3>外觀</h3>" +
      '<div class="fld"><label>主題</label><select id="setTheme">' +
        opt("auto", S.theme, "跟隨系統") + opt("light", S.theme, "淺色") + opt("dark", S.theme, "深色") + "</select></div>" +
      "<h3>資料</h3>" +
      '<div class="rowbtns"><button class="iconbtn" id="setExport">匯出進度</button>' +
      '<button class="iconbtn" id="setImport">匯入進度</button></div>' +
      '<div class="hint">進度、收藏與設定都存在這台裝置的瀏覽器裡，不會上傳。清除瀏覽器資料會遺失——' +
        "換裝置前先用上面的<b>「搬到另一台裝置」</b>，或在這裡匯出一份備份。</div>" +
      '<div class="rowbtns"><button class="iconbtn danger" id="setReset">清除全部進度</button></div>' +
      /* 只有網站維護者才用得到的東西（KKBOX 地區與語言、釘選連結的匯出匯入）原本攤給所有人看，
         說明裡還有 push、JSON、程式檔名。收進預設關著的「進階設定」，說法也改成一般人看得懂的。 */
      foldHTML("f-page f-adv", "<b>進階設定</b><span class=\"hint\">一般不必動：KKBOX 地區與語言、App 連結</span>",
      "<h3>KKBOX 地區與語言</h3>" +
      '<div class="fld"><label>KKBOX 地區</label><select id="setRegion">' +
        opt("tw", S.region, "台灣 tw") + opt("hk", S.region, "香港 hk") + opt("sg", S.region, "新加坡 sg") +
        opt("my", S.region, "馬來西亞 my") + opt("jp", S.region, "日本 jp") + "</select></div>" +
      '<div class="fld"><label>介面語言</label><select id="setLang">' +
        opt("tc", S.lang, "繁體中文 tc") + opt("sc", S.lang, "簡體中文 sc") + opt("en", S.lang, "English en") + opt("ja", S.lang, "日本語 ja") + "</select></div>" +
      '<div class="fld"><label>搜尋連結格式</label>' +
        '<div class="hint">已固定為 <code>www.kkbox.com/' + esc(S.region) + "/" + esc(S.lang) + '/search?q=…</code>（經實測確認可用）。<br>' +
        "若日後 KKBOX 改版導致連結失效，仍可用每個版本旁的「複製搜尋字串」，或用「🔗 貼上分享連結」把 App 的正式網址釘上去。</div></div>" +
      "<h3>已釘選的 App 連結</h3>" +
      '<div class="tw c2"><table><tbody>' +
        '<tr><th>🔗 本機</th><td><b>' + Object.keys(S.links).length + "</b> 個<br>" +
          '<span class="hint">存在<b>這台裝置的這個瀏覽器</b>裡。換手機、換瀏覽器、清除瀏覽資料都會不見，' +
          "而且<b>電腦上釘的手機看不到</b>。</span></td></tr>" +
        '<tr><th>🔗 內建</th><td><b>' + Object.keys(REPO).length + "</b> 個<br>" +
          '<span class="hint">內建在網站裡，<b>所有裝置都有</b>。</span></td></tr>' +
      "</tbody></table></div>" +
      '<div class="hint">釘選過的版本在手機上點「開啟 App」會直接跳進 KKBOX App 播放，不再經過搜尋。<br>' +
        "做法：KKBOX App 找到專輯 → 分享 → 複製連結 → 回到這裡按該版本的「🔗 貼上分享連結」。</div>" +
      '<div class="hint" style="margin-top:8px"><b>想讓每一台裝置都有這些連結</b>：按「複製全部」，把內容交給網站維護者加進網站裡。' +
        "（只想搬到自己的另一台裝置，用上面的「搬到另一台裝置」就好。）</div>" +
      '<div class="rowbtns"><button class="iconbtn" id="linkCopy">複製全部</button>' +
      '<button class="iconbtn" id="linkExport">下載成檔案</button>' +
      '<button class="iconbtn" id="linkImport">貼上匯入</button>' +
      (Object.keys(S.links).length ? '<button class="iconbtn danger" id="linkClear">清除本機釘選</button>' : "") + "</div>",
      { open: advOpen });
  }

  /* ---------------- 主題 ---------------- */
  function applyTheme() {
    var t = S.theme;
    if (t === "auto") t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", t);
  }

  /* 字級級距。名稱寫得直白（「大」「特大」），不用 A／AA／AAA 這種只有設計師懂的標示。
     倍率之間至少差 15%——差太少的話按了看不出變化，反而讓人以為壞了。 */
  var FS_STEPS = [
    { v: 1,    label: "標準",   note: "內文 15.5px" },
    { v: 1.15, label: "大",     note: "內文 18px" },
    { v: 1.3,  label: "特大",   note: "內文 20px" },
    { v: 1.5,  label: "超大",   note: "內文 23px" },
    { v: 1.75, label: "最大",   note: "內文 27px" }
  ];
  function fsIndex() {
    for (var i = 0; i < FS_STEPS.length; i++) if (Math.abs(FS_STEPS[i].v - S.fs) < 0.01) return i;
    return 0;
  }
  function applyFs() {
    document.documentElement.style.setProperty("--fs", String(S.fs || 1));
    // 「特大」以上：手機上的兩欄表改成上下排（見 style.css）
    document.documentElement.classList.toggle("bigtext", (S.fs || 1) >= 1.3);
  }
  function setFs(v) {
    S.fs = v; save(); applyFs(); markScrollables();
    var d = $("#drawer");
    if (d && d.classList.contains("open")) {
      // 面板會重畫：用鍵盤換字級的人，焦點要留在剛按的那一顆上
      var wasFs = document.activeElement && document.activeElement.classList.contains("fsbtn");
      openDrawer("settings");
      if (wasFs) { var b = $(".fsbtn.on"); if (b) b.focus({ preventScroll: true }); }
    }
  }

  /* ---------------- 抽屜 ---------------- */
  function openDrawer(which) {
    var d = $("#drawer");
    var body = which === "fav"
      ? "<h3>★ " + esc(L("favName", "重聽區")) + '</h3><p class="hint">' +
          L("favIntro", "聽了有感覺的曲目都收在這裡。可以一鍵複製全部搜尋字串，到 KKBOX 建一份自己的「重聽區」播放清單。") + "</p>" + favHTML()
      : which === "install" ? installHTML()
      : which === "sync" ? syncOutHTML()
      : which === "syncin" ? syncInHTML()
      : settingsHTML();
    // 從設定點進去的子畫面，留一條回設定的路
    var back = (which === "install" || which === "sync")
      ? '<button class="iconbtn" data-open="settings">← 回到設定</button>' : "";
    d.innerHTML = '<button class="iconbtn" id="drawerClose" style="float:right">✕ 關閉</button>' + back + body;
    var wasOpen = d.classList.contains("open");
    if (!wasOpen) pushOverlay();
    d.classList.add("open"); $("#scrim").classList.add("on");
    d.setAttribute("data-which", which);
    d.setAttribute("aria-hidden", "false");
    // 鍵盤與讀螢幕軟體的使用者：焦點移進抽屜（原本開了抽屜，Tab 還在後面的頁面上跑）
    if (!wasOpen) { drawerReturn = document.activeElement; }
    var c = $("#drawerClose"); if (c && !wasOpen) c.focus({ preventScroll: true });
  }
  var drawerReturn = null;
  // fromPop：使用者按了手機的返回鍵（歷史紀錄已經退了一筆，不要再退）
  function closeDrawer(fromPop) {
    var d = $("#drawer");
    if (!d.classList.contains("open")) return;
    if (!fromPop) popOverlay();
    d.classList.remove("open"); $("#scrim").classList.remove("on");
    d.setAttribute("aria-hidden", "true");
    if (drawerReturn && drawerReturn.focus && document.contains(drawerReturn)) drawerReturn.focus({ preventScroll: true });
    drawerReturn = null;
  }

  /* 手機選單：打開時蓋上半透明遮罩，點遮罩、按 Esc、按「✕ 關閉」都能收起來——
     原本只能點選單裡的某一項才離得開，年長者最怕「點開了回不去」。
     打開時把目前所在的那一週捲到選單中間，不必從頭往下找。 */
  function openMenu() {
    var side = $("#side");
    pushOverlay();
    side.classList.add("open"); $("#scrim").classList.add("on");
    $("#menuBtn").setAttribute("aria-expanded", "true");
    var act = $("#nav .navitem.active");
    if (act) side.scrollTop = Math.max(0, act.offsetTop - side.clientHeight / 2);
  }
  function closeMenu(fromPop) {
    if (!$("#side").classList.contains("open")) return;
    if (!fromPop) popOverlay();
    $("#side").classList.remove("open");
    $("#menuBtn").setAttribute("aria-expanded", "false");
    if (!$("#drawer").classList.contains("open")) $("#scrim").classList.remove("on");
  }

  /* 手機的返回鍵先關掉選單或面板，而不是直接離開這一頁。
     打開時多推一筆同樣網址的歷史紀錄，按返回鍵退掉的就是那一筆；用 ✕、遮罩、Esc 關掉時自己退掉它。 */
  var overlayPushed = false;
  function pushOverlay() {
    if (overlayPushed || !history.pushState) return;
    try { history.pushState({ ov: 1 }, "", location.href); overlayPushed = true; } catch (e) {}
  }
  function popOverlay() {
    if (!overlayPushed) return;
    overlayPushed = false;
    history.back();
  }
  window.addEventListener("popstate", function (e) {
    if (e.state && e.state.ov) return;   // 按「下一頁」又回到那一筆：什麼都不做
    if (!overlayPushed) return;
    overlayPushed = false;
    closeDrawer(true); closeMenu(true);
  });

  /* ---------------- 在手機上使用：加到主畫面、搬到另一台裝置 ---------------- */
  // 網站的正式網址。從單一檔案版（dist/）或本機檔案開啟時，搬家連結與 QR code
  // 要指向這裡——否則另一台裝置拿到的是一個 file:// 路徑，打不開。
  var SITE_URL = "https://erich0793.github.io/classical-music/";
  function siteBase() {
    return /^https?:$/.test(location.protocol) ? location.origin + location.pathname : SITE_URL;
  }

  function isStandalone() {
    return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true;
  }
  function deviceKind() {
    var ua = navigator.userAgent || "";
    // iPadOS 13 以後自稱 Macintosh，只能靠觸控點數分辨
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
    if (/Android/.test(ua)) return "android";
    return "desktop";
  }
  // Android Chrome／電腦版 Chrome 會在條件符合時發出這個事件；先攔下來，
  // 等使用者按我們自己的按鈕才跳出安裝視窗。iPhone 沒有這個事件，只能教步驟。
  var installEvt = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; });
  window.addEventListener("appinstalled", function () { installEvt = null; toast("已加到主畫面"); });

  function qrSVG(text, label) {
    if (typeof qrcode !== "function") return "";
    try {
      var q = qrcode(0, text.length > 700 ? "L" : "M");
      q.addData(text); q.make();
      return '<div class="qr" role="img" aria-label="' + esc(label) + '">' +
        q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }) + "</div>";
    } catch (e) { return ""; }
  }

  function installHTML() {
    var h = "<h3>加到手機主畫面</h3>";
    if (isStandalone()) {
      return h + '<div class="fsprev"><b>✓ 已經裝好了。</b>你現在就是從主畫面的圖示打開的。</div>';
    }
    h += "<p>裝好之後，主畫面上會多一個 <b>「聆聽課程」</b> 圖示，點一下就打開，不用再找書籤。" +
      "<b>沒有網路也打得開</b>（但聽音樂還是要連到 KKBOX／YouTube）。</p>";
    var kind = deviceKind();
    if (installEvt) {
      h += '<div class="rowbtns"><button class="iconbtn on big" id="installNow">＋ 加到主畫面</button></div>' +
        '<div class="hint">按下去會跳出一個確認視窗，按「安裝」就好了。</div>';
    } else if (kind === "ios") {
      h += '<ol class="steps">' +
        "<li>確認是用 <b>Safari</b> 打開這個網站</li>" +
        "<li>按畫面下方的 <b>分享按鈕</b>（一個方框，上面有向上的箭頭）</li>" +
        "<li>往下滑，選 <b>「加入主畫面」</b></li>" +
        "<li>按右上角的 <b>「加入」</b></li></ol>";
    } else if (kind === "android") {
      h += '<ol class="steps">' +
        "<li>按右上角的 <b>⋮</b>（三個點）</li>" +
        "<li>選 <b>「加到主畫面」</b>或<b>「安裝應用程式」</b></li>" +
        "<li>按 <b>「安裝」</b>或<b>「新增」</b></li></ol>";
    } else {
      h += "<p>你現在用的是電腦。最簡單的做法是<b>用手機相機掃下面這個方塊</b>，在手機上打開網站，再照手機上的說明加到主畫面。</p>" +
        qrSVG(SITE_URL, "網站網址的 QR code") +
        '<div class="hint">要在電腦上也裝成一個獨立視窗：Chrome 或 Edge 網址列右側會有一個「安裝」圖示。</div>';
    }
    return h;
  }

  /* 搬家連結：把進度壓進網址本身，另一台裝置打開就能合併進來。
     不經過任何伺服器——連結就是資料。格式刻意與儲存方式脫鉤，
     而且以「第幾週＋第幾項」為鍵，課程內容日後增刪也不會讓舊連結錯位。
       { v:1, c:{ "":{d:[週…], t:[週,位元遮罩,…], k:[…]}, "taiwan":{…}, "jazz":{…} }, g:"收藏雜湊串", l:{釘選}, a:{作答} }
     字級、主題、播放平台是「這台裝置」的偏好（手機和電腦本來就可能想要不同的字級），不搬。 */
  function packState() {
    var c = {};
    var grp = function (p) { return c[p] || (c[p] = { d: [], t: {}, k: {} }); };
    Object.keys(S.done).forEach(function (key) {
      var m = S.done[key] && key.match(/^(?:([a-z]+):)?(\d+)$/);
      if (m) grp(m[1] || "").d.push(+m[2]);
    });
    [["tasks", "t"], ["checks", "k"]].forEach(function (pair) {
      Object.keys(S[pair[0]]).forEach(function (key) {
        var m = S[pair[0]][key] && key.match(/^(?:([a-z]+):)?(\d+):(\d+)$/);
        if (!m || +m[3] > 40) return;
        var g = grp(m[1] || "")[pair[1]];
        g[m[2]] = (g[m[2]] || 0) + Math.pow(2, +m[3]);
      });
    });
    Object.keys(c).forEach(function (p) {
      var packed = packCourse(c[p]);
      if (packed !== null) { c[p] = packed; return; }
      ["t", "k"].forEach(function (f) {
        var flat = [];
        Object.keys(c[p][f]).forEach(function (n) { flat.push(+n, c[p][f][n]); });
        c[p][f] = flat;
      });
    });
    var o = { v: 1, c: c };
    var favs = Object.keys(S.fav).filter(function (k) { return S.fav[k] && findWork(k); });
    if (favs.length) o.g = favs.map(favHash).join("");
    if (Object.keys(S.links).length) o.l = S.links;
    var ans = {};
    Object.keys(S.answers).forEach(function (k) {
      if (ASK_KEY.test(k) && typeof S.answers[k] === "string" && S.answers[k].trim()) ans[k] = S.answers[k].slice(0, 2000);
    });
    if (Object.keys(ans).length) o.a = ans;
    return o;
  }
  /* 每門課的進度壓成一個字串「完成.任務.檢核」。原本寫成 {d:[1,2,…,24], t:[1,7,2,7,…], k:[…]}，
     四個區塊全部勾完光這一段就七百多字元，再加上收藏，QR code 就放不下了。
       完成：每 6 個單元一個字元，一個位元代表一個單元；
       任務、檢核：每個單元一個字元，位元代表該單元第幾項勾了（最多 6 項）。
     舊格式（物件）照樣讀得懂；某門課有單元超過 6 項時，那門課自動退回舊格式。
     舊版網站收到新格式只會讀不到進度，不會當掉（字串上查 .d／.t／.k 都是 undefined）。 */
  var B64 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
  function packCourse(g) {
    var maxN = 0, ok = true;
    g.d.forEach(function (n) { if (n > maxN) maxN = n; });
    ["t", "k"].forEach(function (f) {
      Object.keys(g[f]).forEach(function (n) { if (+n > maxN) maxN = +n; if (g[f][n] >= 64) ok = false; });
    });
    if (!ok || maxN > 300) return null;
    var d = "", t = "", k = "";
    for (var i = 0; i < maxN; i += 6) {
      var v = 0;
      for (var b = 0; b < 6; b++) if (g.d.indexOf(i + b + 1) > -1) v += Math.pow(2, b);
      d += B64.charAt(v);
    }
    for (var n = 1; n <= maxN; n++) { t += B64.charAt(g.t[n] || 0); k += B64.charAt(g.k[n] || 0); }
    var trim = function (x) { return x.replace(/0+$/, ""); };
    return trim(d) + "." + trim(t) + "." + trim(k);
  }
  function unpackCourse(str) {
    var parts = String(str).split("."), g = { d: [], t: {}, k: {} };
    (parts[0] || "").split("").forEach(function (ch, i) {
      var v = B64.indexOf(ch);
      for (var b = 0; b < 6; b++) if (v > 0 && Math.floor(v / Math.pow(2, b)) % 2 === 1) g.d.push(i * 6 + b + 1);
    });
    [["t", 1], ["k", 2]].forEach(function (pr) {
      (parts[pr[1]] || "").split("").forEach(function (ch, i) {
        var v = B64.indexOf(ch);
        if (v > 0) g[pr[0]][i + 1] = v;
      });
    });
    return g;
  }

  // 展開成與 localStorage 相同的鍵，合併與計數都用這個
  function unpackState(o) {
    var out = { done: {}, tasks: {}, checks: {}, fav: {}, links: {}, answers: {} };
    var c = (o && o.c) || {};
    Object.keys(c).forEach(function (p) {
      var pre = p ? p + ":" : "";
      if (typeof c[p] === "string") {
        var g = unpackCourse(c[p]);
        g.d.forEach(function (n) { out.done[pre + n] = true; });
        [["t", "tasks"], ["k", "checks"]].forEach(function (pair) {
          Object.keys(g[pair[0]]).forEach(function (n) {
            for (var b = 0; b < 6; b++) {
              if (Math.floor(g[pair[0]][n] / Math.pow(2, b)) % 2 === 1) out[pair[1]][pre + n + ":" + b] = true;
            }
          });
        });
        return;
      }
      if (!c[p] || typeof c[p] !== "object") return;
      (c[p].d || []).forEach(function (n) { out.done[pre + n] = true; });
      [["t", "tasks"], ["k", "checks"]].forEach(function (pair) {
        var a = c[p][pair[0]] || [];
        for (var i = 0; i + 1 < a.length; i += 2) {
          for (var b = 0; b <= 40; b++) {
            if (Math.floor(a[i + 1] / Math.pow(2, b)) % 2 === 1) out[pair[1]][pre + a[i] + ":" + b] = true;
          }
        }
      });
    });
    // 舊版連結把收藏存成完整 id（f），新版存成 4 字元雜湊串（g）——兩種都讀
    (o.f || []).forEach(function (id) { if (typeof id === "string") out.fav[id] = true; });
    if (typeof o.g === "string" && o.g) {
      var byHash = {};
      courseList().forEach(function (cid) {
        Object.keys(COURSES[cid].works).forEach(function (id) { byHash[favHash(id)] = id; });
      });
      for (var gi = 0; gi + 4 <= o.g.length; gi += 4) {
        var fid = byHash[o.g.slice(gi, gi + 4)];
        if (fid) out.fav[fid] = true;
      }
    }
    Object.keys(o.l || {}).forEach(function (q) {
      if (/^https:\/\//.test(o.l[q])) out.links[q] = o.l[q];
    });
    Object.keys(o.a || {}).forEach(function (k) {
      if (ASK_KEY.test(k) && typeof o.a[k] === "string" && o.a[k].trim()) out.answers[k] = o.a[k].slice(0, 2000);
    });
    return out;
  }
  /* 收藏在搬家連結裡只放 4 個字元的雜湊，不放完整的曲目 id。三門課都收藏的話，
     完整 id（像 coltrane-favoritethings）會讓連結長到 QR code 放不下；
     接收端用自己的曲目清單反查回來。36^4 ≈ 168 萬種組合，一百多首曲目撞號的機率
     可以忽略——回歸測試會把全部曲目收藏起來搬一次，確認一首都沒有對錯。 */
  function favHash(id) {
    var h = 2166136261;
    for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return ("000" + (h % 1679616).toString(36)).slice(-4);
  }
  function encodeSync(o) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(o))))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decodeSync(s) {
    try {
      s = s.replace(/-/g, "+").replace(/_/g, "/");
      while (s.length % 4) s += "=";
      var o = JSON.parse(decodeURIComponent(escape(atob(s))));
      return o && o.v === 1 && typeof o.c === "object" ? o : null;
    } catch (e) { return null; }
  }
  function syncURL() { return siteBase() + "?sync=" + encodeSync(packState()); }

  // 「古典音樂 3 週、12 項任務……」：人看得懂的摘要，兩個方向的畫面都用
  function syncSummaryHTML(u) {
    var rows = courseList().map(function (id) {
      var pre = id === "classical" ? "" : id + ":";
      var mine = function (map) {
        return Object.keys(map).filter(function (k) {
          return pre ? k.indexOf(pre) === 0 : !/^[a-z]+:/.test(k);
        }).length;
      };
      var n = { d: mine(u.done), t: mine(u.tasks), k: mine(u.checks) };
      if (!n.d && !n.t && !n.k) return "";
      return "<li><b>" + esc(COURSES[id].label) + "</b>　完成 " + n.d + " " + COURSES[id].unitWord +
        "、任務 " + n.t + " 項、自我檢核 " + n.k + " 項</li>";
    }).join("");
    var nf = Object.keys(u.fav).length, nl = Object.keys(u.links).length, na = Object.keys(u.answers || {}).length;
    if (na) rows += "<li><b>✎ 寫下的答案</b>　" + na + " 則</li>";
    if (nf) rows += "<li><b>★ 重聽區</b>　" + nf + " 首</li>";
    if (nl) rows += "<li><b>🔗 釘選連結</b>　" + nl + " 個</li>";
    return rows ? '<ul class="sumlist">' + rows + "</ul>" : "";
  }

  function syncOutHTML() {
    var h = "<h3>搬到另一台裝置</h3>";
    var sum = syncSummaryHTML(unpackState(packState()));
    if (!sum) {
      return h + '<div class="fsprev">這台裝置上<b>還沒有任何進度</b>可以搬。勾過任務、按過 ★ 之後再回來這裡。</div>';
    }
    var url = syncURL();
    var canShare = !!navigator.share;
    // 超過這個長度，QR code 會密到手機相機很難對焦（中文作答一個字就佔 4 個字元）
    var qrOK = url.length <= 1800;
    h += "<p>在另一台裝置上<b>打開下面這個連結</b>，進度就會搬過去。</p>" +
      (qrOK
        ? qrSVG(url, "搬家連結的 QR code") + '<div class="hint" style="text-align:center">手機：打開相機，對準這個方塊</div>'
        : '<div class="fsprev">內容比較多（含你寫下的答案），<b>QR code 放不下</b>。請用下面的按鈕把連結傳給自己，在另一台裝置上點開。</div>') +
      '<div class="rowbtns">' +
        (canShare ? '<button class="iconbtn on big" id="syncShare">傳給自己（LINE、Email…）</button>' : "") +
        '<button class="iconbtn' + (canShare ? "" : " on") + ' big" id="syncCopy">複製連結</button></div>' +
      '<input type="text" id="syncUrl" class="syncurl" readonly value="' + esc(url) + '" aria-label="搬家連結">' +
      "<h3>連結裡有什麼</h3>" + sum +
      '<div class="hint"><b>只會增加，不會刪除。</b>另一台裝置上原本勾過的都會留著。<br>' +
      "這個連結是「現在這一刻」的進度。之後在這台裝置上的新進度不會自動跟過去，要再搬一次就再產生一次。<br>" +
      "字級、主題、播放平台是每台裝置自己的設定，不會跟著搬。</div>";
    return h;
  }

  var pendingSync = null;
  function syncInHTML() {
    var h = "<h3>收到另一台裝置的進度</h3>";
    if (!pendingSync) {
      return h + '<div class="fsprev"><b>這個搬家連結讀不出來。</b>' +
        "最常見的原因是複製時少了一段。請回到原來那台裝置，在 ⚙ 設定 → 搬到另一台裝置，重新產生一次連結。</div>";
    }
    var u = unpackState(pendingSync);
    return h + "<p>另一台裝置傳來的內容：</p>" + (syncSummaryHTML(u) || '<p class="hint">（連結裡沒有任何進度）</p>') +
      '<div class="rowbtns"><button class="iconbtn on big" id="syncMerge">合併到這台裝置</button>' +
      '<button class="iconbtn big" id="syncSkip">不要</button></div>' +
      '<div class="hint"><b>這台裝置原本的進度都會保留</b>，只會多出另一台有、這台還沒有的部分。字級與主題不會改。</div>';
  }
  function mergeSync(o) {
    var u = unpackState(o), added = 0;
    ["done", "tasks", "checks", "fav"].forEach(function (f) {
      Object.keys(u[f]).forEach(function (k) { if (!S[f][k]) { S[f][k] = true; added++; } });
    });
    // 釘選連結兩邊都有時以這台為準：那是使用者在這台上親手貼的
    Object.keys(u.links).forEach(function (q) { if (!S.links[q]) { S.links[q] = u.links[q]; added++; } });
    // 作答兩邊都寫過而且不一樣：兩份都留，不替使用者決定哪一份才算數
    Object.keys(u.answers).forEach(function (k) {
      var mine = S.answers[k], theirs = u.answers[k];
      if (!mine) { S.answers[k] = theirs; added++; }
      else if (mine.indexOf(theirs) === -1) { S.answers[k] = mine + "\n——另一台裝置寫的——\n" + theirs; added++; }
    });
    save();
    return added;
  }
  // 開啟時若網址帶著 ?sync=…，先記下來、把它從網址列拿掉（免得重新整理又問一次），再詢問
  function takeSyncFromURL() {
    var m = (location.search || "").match(/[?&]sync=([^&#]*)/);
    if (!m) return false;
    pendingSync = decodeSync(decodeURIComponent(m[1]));
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    return true;
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || typeof t.closest !== "function") return;
    var find = function (a) { return t.closest("[" + a + "]"); };

    // 【史】【析】【選】：點一下跳出說明，點別的地方收起
    var tg = t.closest(".tier");
    if (tg) { e.preventDefault(); tierTip(tg); return; }
    hideTip();
    // 同一頁裡往下跳（「看完整做法 ↓」、參考資料的目錄）
    var jp = find("data-jump");
    if (jp) {
      var jt = document.getElementById(jp.getAttribute("data-jump"));
      if (jt && jp.hasAttribute("data-jopen")) {
        var ul = jt.nextElementSibling;
        while (ul && !(ul.tagName === "UL" && ul.classList.contains("chk"))) ul = ul.nextElementSibling;
        var d1 = ul && ul.querySelector("details.tkmore");
        if (d1) d1.open = true;
      }
      if (jt) { jt.scrollIntoView({ block: "start", behavior: "smooth" }); if (jt.focus) jt.focus({ preventScroll: true }); }
      return;
    }
    // 提示按了「知道了」：這台裝置之後不再出現（音量提醒不在此列，每次都會顯示）
    var sn = find("data-seen");
    if (sn) {
      S.seen = S.seen || {}; S.seen[sn.getAttribute("data-seen")] = true; save();
      [].slice.call(document.querySelectorAll(".phgen")).forEach(function (e) {
        var box = e.parentNode; box.removeChild(e);
        if (box.classList.contains("playhint") && !box.children.length) box.parentNode.removeChild(box);
      });
      toast("好，之後不再提醒");
      return;
    }
    var shb = find("data-share");
    if (shb) { shareSite(shb.getAttribute("data-share"), shb); return; }
    if (find("data-zret")) {
      var z = zoneReturn();
      if (z) { wantRestore = true; rememberScroll(); goHash(hashFor(z.v || "home", z.c)); onHash(); }
      return;
    }
    if (find("data-zretx")) {
      try { sessionStorage.removeItem(ZRET); } catch (err) {}
      var zb = t.closest(".zret"); if (zb) zb.parentNode.removeChild(zb);
      return;
    }
    var gf = find("data-gofav");
    if (gf) {
      var gp = gf.getAttribute("data-gofav").split("|");
      closeDrawer(true);   // 不退歷史紀錄：下面換頁時直接取代開面板時多推的那一筆
      rememberScroll();
      goHash(hashFor(gp[1], gp[0]));
      onHash();
      return;
    }

    // 開啟 KKBOX 時順手把關鍵字放進剪貼簿：萬一搜尋頁是空的，直接貼上即可
    var pn = find("data-pin");
    if (pn) {
      var pq = pn.getAttribute("data-pin");
      var cur = S.links[pq] || "";
      var raw = prompt(
        "在 KKBOX App 找到這張專輯 → 分享 → 複製連結 → 貼在這裡。\n" +
        "之後點「開啟 App」就會直接跳到這張專輯。\n\n" +
        "留白並確定＝清除已釘選的連結。\n\n關鍵字：" + pq, cur);
      if (raw === null) return;
      if (!raw.trim()) { delete S.links[pq]; save(); render(); toast("已清除釘選連結"); return; }
      var r = parseKKLink(raw);
      if (!r) { toast("沒有偵測到網址"); return; }
      if (r.err) { toast(r.err); return; }
      S.links[pq] = r.url; save(); render(); toast("已釘選——這一版現在會直接開啟 App");
      return;
    }
    var go = find("data-go");
    if (go) {
      // 週次連結有的長在 <summary> 裡（樂器的演變），不擋掉預設動作的話
      // 點一下會同時跳頁又把摺疊列翻開
      e.preventDefault();
      var id = go.getAttribute("data-go");
      if (view === "all") {
        // 顯示全部模式下沿用捲動定位，不切換檢視
        var el = id === "home" ? $("#content").firstElementChild : document.getElementById(id);
        if (el) { el.scrollIntoView({ block: "start" }); closeMenu(); return; }
      }
      if ($("#q").value) $("#q").value = "";
      setView(id);
      return;
    }
    var art = find("data-artist");
    if (art) { showArtist(art.getAttribute("data-artist")); return; }
    var gw = find("data-gowork");
    if (gw) { showWork(gw.getAttribute("data-gowork")); return; }
    var ai = find("data-aicopy");
    if (ai) {
      var aq = aiByKey(ai.getAttribute("data-aicopy"));
      if (aq) copyText(aq.prompt, null, function () {
        var lb = ai.querySelector("b");
        if (lb && !ai.classList.contains("ok")) {
          var o = lb.textContent;
          lb.textContent = "✓ 已複製指令";
          ai.classList.add("ok");
          setTimeout(function () { lb.textContent = o; ai.classList.remove("ok"); }, 2800);
        }
        var more = ai.parentNode && ai.parentNode.querySelector(".aimore");
        if (more) more.open = true;
        toast("已複製指令，到 KKBOX 的「AI 歌單」貼上");
      });
      return;
    }
    var cp = find("data-copy");
    if (cp) { copyText(cp.getAttribute("data-copy"), cp.classList.contains("copy") ? cp : null);
      if (!cp.classList.contains("copy")) toast("已複製搜尋字串"); return; }

    var cw = find("data-copyweek");
    if (cw) {
      var n = +cw.getAttribute("data-copyweek");
      var wk = WEEKS.filter(function (w) { return w.n === n; })[0];
      var lines = (wk.works || []).concat(wk.extraWorks || []).map(function (id) {
        var w = WORKS[id]; if (!w) return null;
        var top = sortVersions(w.versions || [])[0];
        return (top ? top.q : w.q);
      }).filter(Boolean);
      copyText(lines.join("\n")); toast("已複製 " + lines.length + " 組搜尋字串"); return;
    }
    var fv = find("data-fav");
    if (fv) {
      var fid = fv.getAttribute("data-fav");
      S.fav[fid] = !S.fav[fid]; if (!S.fav[fid]) delete S.fav[fid];
      save();
      $$('[data-fav="' + fid + '"]').forEach(function (b) {
        b.classList.toggle("on", !!S.fav[fid]); b.textContent = S.fav[fid] ? "★" : "☆"; });
      setFavCount();
      return;
    }
    var fz = find("data-fs");
    if (fz) { setFs(parseFloat(fz.getAttribute("data-fs")) || 1); return; }

    var uf = find("data-unfav");
    if (uf) { delete S.fav[uf.getAttribute("data-unfav")]; save(); openDrawer("fav");
      setFavCount();
      $$('[data-fav="' + uf.getAttribute("data-unfav") + '"]').forEach(function (b) { b.classList.remove("on"); b.textContent = "☆"; });
      return; }

    var dn = find("data-done");
    if (dn) {
      var wn = dn.getAttribute("data-done");
      S.done[wn] = !S.done[wn]; if (!S.done[wn]) delete S.done[wn];
      save();
      // 同一個單元有兩顆完成鈕（專區的「先做這個」旁邊一顆、最底下一顆），一起更新
      $$('[data-done="' + wn + '"]').forEach(function (b) {
        b.classList.toggle("on", !!S.done[wn]);
        b.textContent = S.done[wn] ? "✓ 已完成" : (b.classList.contains("mkdone") ? "✓ 這個單元做完了" : markDoneLabel());
      });
      var wnum = wn.split(":").pop();
      var nav = $('.navitem[data-week="' + wnum + '"]');
      if (nav) nav.classList.toggle("done", !!S.done[wn]);
      if (COURSE.zone) refreshNavProg();
      updateProgress();
      if (S.done[wn]) toast(COURSE.zone ? "記下來了：這個單元做過了" : "已標記完成");
      return;
    }
    /* 用 closest 而非 t.id：★／⚙ 兩顆按鈕內含 <span class="lbl">，
       點在「重聽區」「設定」這幾個字上時 e.target 會是那個 span，id 為空，
       按鈕就沒反應——只有點到圖示才有用。 */
    if (t.closest("#favBtn") || t.closest("#favBtn2")) { openDrawer("fav"); return; }
    var op = t.closest("[data-open]");
    if (op || t.closest("#setBtn")) { openDrawer(op ? op.getAttribute("data-open") : "settings"); return; }

    // 「跳到主內容」：這個站用 # 當路由，讓瀏覽器照預設跳到 #content 會被當成換頁
    if (t.closest(".skip")) { e.preventDefault(); $("#content").focus(); return; }

    if (t.id === "installNow" && installEvt) {
      var ev = installEvt; installEvt = null;
      ev.prompt();
      (ev.userChoice || Promise.resolve({})).then(function (r) {
        if (r && r.outcome === "accepted") { closeDrawer(); render(); } else openDrawer("install");
      });
      return;
    }
    if (t.id === "syncCopy") { copyText($("#syncUrl").value, t); return; }
    if (t.id === "syncShare") {
      navigator.share({ title: "聆聽課程：搬家連結", text: "在另一台裝置打開這個連結，進度就會搬過去。", url: $("#syncUrl").value })
        .catch(function () {});
      return;
    }
    if (t.id === "syncMerge" && pendingSync) {
      var n = mergeSync(pendingSync); pendingSync = null;
      closeDrawer(); render(); setFavCount();
      toast(n ? "已合併，新增 " + n + " 項" : "這台裝置已經都有了，沒有新增");
      return;
    }
    if (t.id === "syncSkip") { pendingSync = null; closeDrawer(); return; }

    // 作答欄
    var ae = find("data-askedit");
    if (ae) { editAsk(ae.closest(".askbox")); return; }
    var ad = find("data-askdone");
    if (ad) { closeAsk(ad.closest(".askbox")); return; }
    var ag = find("data-askgo");
    if (ag) {
      // 從對照表裡按「先寫下來」：把對照表收起來（寫的時候不該看得到答案），
      // 打開同一首曲目的任務摺疊列，直接進入編輯
      var key = ag.getAttribute("data-askgo");
      var scope = ag.closest(".work") || document;
      var ansFold = ag.closest("details.ans");
      if (ansFold) ansFold.open = false;
      var box = scope.querySelector('.askbox[data-ask="' + key + '"]') || $('.askbox[data-ask="' + key + '"]');
      if (box) {
        for (var d = box.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) d.open = true;
        editAsk(box);
        box.scrollIntoView({ block: "center" });
      }
      return;
    }
    if (t.id === "scrim" || t.id === "drawerClose") { closeDrawer(); closeMenu(); return; }
    if (t.closest("#menuBtn")) { if ($("#side").classList.contains("open")) closeMenu(); else openMenu(); return; }
    if (t.closest("#sideClose")) { closeMenu(); return; }
    if (t.id === "searchClear") { $("#q").value = ""; $(".topbar").classList.remove("sopen"); onSearchInput(); return; }
    if (t.id === "favCopy") { var txt = favText(); if (txt) { copyText(txt); toast("已複製，可貼進 KKBOX 或 YouTube 逐首搜尋"); } return; }
    if (t.id === "favClear") { if (confirm("清空重聽區？")) { S.fav = {}; save(); render(); openDrawer("fav");
      setFavCount(); } return; }
    if (t.id === "setExport") { download(S, "classical-course-progress.json"); return; }
    if (t.id === "linkExport") {
      if (!Object.keys(S.links).length) { toast("還沒有本機釘選"); return; }
      download(S.links, "kkbox-links.json"); return;
    }
    if (t.id === "linkCopy") {
      var all = Object.assign({}, REPO, S.links);
      if (!Object.keys(all).length) { toast("還沒有任何釘選連結"); return; }
      copyText(JSON.stringify(all, null, 2));
      toast("已複製 " + Object.keys(all).length + " 個連結（本機＋內建）");
      return;
    }
    if (t.id === "linkImport" || t.id === "setImport") {
      var isLinks = t.id === "linkImport";
      var raw = prompt(isLinks
        ? "貼上先前匯出的 kkbox-links.json 內容（會與現有的合併，同名覆蓋）："
        : "貼上先前匯出的 classical-course-progress.json 內容（會覆蓋目前的進度）：", "");
      if (raw === null || !raw.trim()) return;
      var data;
      try { data = JSON.parse(raw); } catch (err) { toast("JSON 格式不正確，沒有匯入"); return; }
      if (!data || typeof data !== "object" || Array.isArray(data)) { toast("內容不是預期的格式"); return; }
      if (isLinks) {
        var n = 0;
        Object.keys(data).forEach(function (k) {
          var r = parseKKLink(data[k]);
          if (r && r.url) { S.links[k] = r.url; n++; }
        });
        save(); render(); openDrawer("settings"); toast("已匯入 " + n + " 個連結");
      } else {
        S = Object.assign(fresh(), data);
        save(); applyTheme(); applyFs(); render(); openDrawer("settings");
        setFavCount();
        toast("已匯入進度");
      }
      return;
    }
    if (t.id === "linkClear") {
      if (confirm("清除全部已釘選的 App 連結？（進度與收藏不受影響）")) {
        S.links = {}; save(); render(); openDrawer("settings"); toast("已清除");
      }
      return;
    }
    if (t.id === "setReset") {
      if (confirm("清除全部進度、收藏與設定？此動作無法復原。")) {
        S = fresh();
        save(); applyTheme(); applyFs(); render(); closeDrawer();
        setFavCount();
      }
      return;
    }
    var cb = t.closest("[data-course]");
    if (cb) { switchCourse(cb.getAttribute("data-course")); return; }
    // 展開曲目
    var hd = t.closest(".workhd");
    if (hd && !t.closest(".star")) {
      var on = hd.parentElement.classList.toggle("open");
      var ttl = hd.querySelector(".ttl");
      if (ttl) ttl.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) markScrollables();
      return;
    }
  });

  // 點的是頁面裡的 # 連結（跨課程連結）：這是「往前走」，不是按上一頁，到了新頁面從最上面開始
  var linkNav = false, wantRestore = false, linkNavT;
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    linkNav = true; clearTimeout(linkNavT);
    linkNavT = setTimeout(function () { linkNav = false; }, 1500);
  });

  // 專區選單上每個年齡段的「做了幾個」
  function refreshNavProg() {
    var nav = $("#nav"), act = $("#nav .navitem.active"), go = act && act.getAttribute("data-go");
    var st = $("#side").scrollTop;
    nav.innerHTML = navHTML();
    if (go) $$(".navitem", nav).forEach(function (el) { el.classList.toggle("active", el.getAttribute("data-go") === go); });
    $("#side").scrollTop = st;
  }

  /* 把專區傳給家人：手機上叫出系統的分享（LINE、訊息…），電腦上就複製網址。
     傳的是專區自己的網址（kids/），預覽卡片是專區的，打開也直接進專區。 */
  function shareSite(path, btn) {
    var url = SITE_URL + (path || "");
    var H = homeSpec(), sh = H.share || {};
    if (navigator.share) {
      navigator.share({ title: sh.shareTitle || document.title, text: sh.shareText || "", url: url }).catch(function () {});
    } else {
      copyText(url, null, function () { toast("已複製網址，貼到 LINE 或訊息裡傳出去"); });
    }
  }

  /* 跳到〈認識演奏家〉的某一位：展開他所在的那一組，捲到他的卡片並短暫標示。
     「顯示全部」模式下頁面已經在同一頁上，不切換檢視。 */
  function showArtist(id) {
    if (!artistById(id)) return;
    if (view !== "all" && view !== "p-artists") setView("p-artists");
    var el = document.getElementById("a-" + id);
    if (!el) return;
    var g = el.closest("details");
    if (g) g.open = true;
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    el.scrollIntoView({ block: "start" });
  }
  /* 跳到某一首曲目：到它第一次出現的那一週，展開卡片、捲過去 */
  function showWork(id) {
    var n = (WORK_WEEKS[id] || [])[0];
    if (!n) return;
    setView(unitView(n));
    var w = document.querySelector('.work[data-work="' + id + '"]');
    if (!w) return;
    w.classList.add("open");
    var ttl = w.querySelector(".ttl"); if (ttl) ttl.setAttribute("aria-expanded", "true");
    markScrollables();
    w.scrollIntoView({ block: "start" });
  }

  /* <details> 的 toggle 不會冒泡，必須用捕獲階段監聽 */
  document.addEventListener("toggle", function (e) {
    var d = e.target;
    if (!d.tagName || d.tagName !== "DETAILS") return;
    // 摺疊區裡的表格在收起時量不到寬度，展開後才能判斷是否需要捲動提示
    if (d.open) markScrollables();
    if (d.classList.contains("f-adv")) advOpen = d.open;
    if (!d.hasAttribute("data-theory")) return;
    var n = d.getAttribute("data-theory");
    // 專區的說明區預設關著，記的是「打開了」；大人的課預設打開，記的是「收起來了」
    if (d.hasAttribute("data-zone")) { if (d.open) S.theory[n] = true; else delete S.theory[n]; }
    else if (d.open) delete S.theory[n]; else S.theory[n] = false;
    save();
  }, true);

  /* 收起的 <details> 內容不會列印，列印前先全部展開。
     .ans（答案）除外——任務本身就要求準備紙筆，把週次印出來作答時
     不該連答案一起印在同一張紙上。已手動展開的則尊重使用者的選擇。 */
  window.addEventListener("beforeprint", function () {
    $$("details:not(.ans)").forEach(function (d) { d.open = true; });
  });

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute("data-task")) {
      var k = t.getAttribute("data-task");
      S.tasks[k] = t.checked; if (!t.checked) delete S.tasks[k]; save();
      // 同一項任務同時出現在曲目下方與週末總覽，兩處都要同步
      $$('[data-task="' + k + '"]').forEach(function (el) {
        el.checked = t.checked;
        el.closest("li").classList.toggle("dn", t.checked);
      });
      refreshTaskFolds();
      return;
    }
    if (t.hasAttribute && t.hasAttribute("data-check")) {
      var k2 = t.getAttribute("data-check");
      S.checks[k2] = t.checked; if (!t.checked) delete S.checks[k2]; save();
      t.closest("li").classList.toggle("dn", t.checked); return;
    }
    var map = { setRegion: "region", setLang: "lang", setTheme: "theme", setPlatform: "platform" };
    if (map[t.id]) {
      S[map[t.id]] = t.value; S.touched[map[t.id]] = true; save();
      if (t.id === "setTheme") applyTheme(); else render();
      // 設定面板本身也含播放連結說明，切換後要一起重畫
      if (t.id === "setPlatform") { openDrawer("settings"); toast("主要平台已切換為 " + (t.value === "youtube" ? "YouTube" : "KKBOX")); }
      return;
    }
    if (t.id === "setHires") { S.hiresFirst = t.checked; S.touched.hiresFirst = true; save(); render(); return; }
    if (t.id === "setHideH") { S.hideHistoric = t.checked; save(); render(); return; }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    hideTip();
    if ($("#drawer").classList.contains("open")) closeDrawer(); else closeMenu();
  });
  /* 手機上完整的提示文字塞不下，會被 ★ 按鈕蓋住一半，看起來像壞掉。
     Esc 清除本來就只有實體鍵盤用得到，窄螢幕直接拿掉那段。 */
  var qFull = $("#q").getAttribute("placeholder");
  function fitSearch() {
    var el = $("#q");
    el.setAttribute("placeholder", COURSE.zone ? "搜尋歌名、活動…" : innerWidth < 560 ? "搜尋曲目、作曲家…" : qFull);
  }
  window.addEventListener("resize", fitSearch);
  /* 大字級的窄螢幕：搜尋框平常縮成一顆 🔍（原本被擠到只剩 66px 寬，打不了幾個字），
     點了才展開，展開時先把 ★ 和 ⚙ 讓出來。 */
  $("#q").addEventListener("focus", function () { $(".topbar").classList.add("sopen"); });
  $("#q").addEventListener("blur", function () { if (!this.value) $(".topbar").classList.remove("sopen"); });

  $("#q").addEventListener("input", onSearchInput);
  $("#q").addEventListener("keydown", function (e) {
    if (e.key === "Escape") { this.value = ""; onSearchInput(); }
  });
  document.addEventListener("input", function (e) {
    var ta = e.target;
    if (!ta || !ta.hasAttribute || !ta.hasAttribute("data-askta")) return;
    var key = ta.getAttribute("data-askta"), v = ta.value;
    if (v.trim()) S.answers[key] = v; else delete S.answers[key];
    growTA(ta);
    clearTimeout(answerT);
    answerT = setTimeout(function () { answerT = null; save(); }, 400);
    refreshAsk(key, ta.closest(".askbox"));
  });
  document.addEventListener("focusout", function (e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-askta")) flushAnswers();
  });
  // 手機切到 KKBOX／YouTube 時頁面會進背景，這時候就要存——不能等使用者按「完成」
  window.addEventListener("pagehide", flushAnswers);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flushAnswers(); });

  function onHash() {
    var restore = wantRestore || !linkNav;
    wantRestore = false; linkNav = false;
    var pv = view, pc = viewCourse;
    rememberScroll();
    var v = viewFromHash();   // 會順帶切換 COURSE，所以課程也要一起比對
    if (v !== pv || COURSE.id !== pc) {
      if ($("#q").value) { $("#q").value = ""; $(".topbar").classList.remove("sopen"); }
      setView(v, { fromHash: true, keepScroll: true });
      if (restore) restoreScroll(); else jumpTo(0);
    }
  }
  window.addEventListener("hashchange", onHash);
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    (mq.addEventListener ? mq.addEventListener.bind(mq, "change") : mq.addListener.bind(mq))(function () { if (S.theme === "auto") applyTheme(); });
  }

  // 捲動時同步導覽高亮
  var spyT;
  window.addEventListener("scroll", function () {
    if (view !== "all") return;   // 單週檢視不需要捲動定位，省掉每次捲動的量測迴圈
    clearTimeout(spyT);
    spyT = setTimeout(function () {
      var best = null, bestD = Infinity;
      $$("#content .card").forEach(function (c) {
        if (c.classList.contains("hidden") || !c.id) return;
        var d = Math.abs(c.getBoundingClientRect().top - 90);
        if (d < bestD) { bestD = d; best = c.id; }
      });
      if (!best) return;
      $$(".navitem").forEach(function (n) { n.classList.toggle("active", n.getAttribute("data-go") === best); });
    }, 120);
  }, { passive: true });

  /* ---------------- 啟動 ---------------- */
  // 從主畫面圖示或首頁網址打開（網址沒有 #）：回到上次用的那門課
  if (!location.hash && S.lastC && S.lastC !== "classical" && COURSES[S.lastC] && !/[?&]sync=/.test(location.search)) {
    try { history.replaceState(null, "", location.pathname + location.search + "#" + S.lastC + "/"); } catch (e) {}
  }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  useCourse(parseHash().course);
  applyCourseDefaults();
  setBrand();
  applyTheme();
  applyFs();
  view = viewFromHash();
  viewCourse = COURSE.id;   // 直接從 #taiwan/… 開啟時，之後換回古典課同名檢視才會重繪
  render();
  setFavCount();
  // 重新整理時回到原本捲到的位置（scrollRestoration 改成手動之後，瀏覽器不再代勞）
  try {
    var ry = JSON.parse(sessionStorage.getItem("cmc.y") || "null");
    var nt = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (ry && ry.h === location.hash && nt && (nt.type === "reload" || nt.type === "back_forward")) jumpTo(ry.y);
  } catch (e) {}
  window.addEventListener("pagehide", function () {
    try { sessionStorage.setItem("cmc.y", JSON.stringify({ h: location.hash, y: window.scrollY || 0 })); } catch (e) {}
  });
  if (takeSyncFromURL()) openDrawer("syncin");

  // 離線快取只能在 http(s) 上註冊；本機直接開檔或單一檔案版會安靜地略過
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
