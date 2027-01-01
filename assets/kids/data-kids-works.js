/* 學齡前專區．曲目
   id 一律以 k- 開頭（避免和三門課撞名，重聽區以 id 查找）。
   每首的第一個版本＝首選。沒查到特定錄音的，用「多種版本」的通用版本（y: 0），
   搜尋字串都含曲名或演出者，同一首內不重複。
   古典曲目的錄音沿用本站古典課已查核的版本。
   歌詞：有作者的歌不放歌詞；傳統念謠最多只引第一句。
   注意：versions[].w 會被跳脫，不能放 HTML。
   vol：曲子本身會突然或越來越大聲的，寫一句音量提醒，顯示在播放鈕正下方
   （家長按下播放的那一刻要看得到，不能只寫在「小故事」裡）。 */
(function () {
  var K = (window.COURSES = window.COURSES || {}).kids;

  K.works = {

  /* ---------- 單元 1：唱給寶寶聽 ---------- */
  "k-yaoying": {
    title: "〈搖嬰仔歌〉", en: "台語搖籃曲", composer: "呂泉生 曲／盧雲生 詞",
    q: "搖嬰仔歌 呂泉生",
    bg: "被稱為「台灣合唱曲之父」的呂泉生，1945 年長子出生後寫的搖籃曲。據研究者整理，最早的歌詞是他的岳父蕭安居牧師寫的，戰後由畫家盧雲生重新填詞（改詞年份有 1951、1952 年兩種說法）。這首歌有作者，<b>本專區不放歌詞</b>；請長輩教，或找有授權的歌本。",
    life: "合唱團很常演唱這首歌。",
    pick: "<b>先聽長輩唱。</b>家裡沒有人會唱，再放錄音學旋律——學會第一句，就能哼給寶寶聽。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "搖嬰仔歌 呂泉生", w: "挑速度慢、伴奏簡單的版本。有些平台把曲名寫成〈嬰仔謠〉。" },
      { p: "合唱團演唱版本", l: "多種版本", y: 0, qa: "hifi", t: [], q: "搖嬰仔歌 合唱", w: "合唱團常唱的曲目，大人自己聽也很好聽。" }
    ]
  },

  "k-brahms-lullaby": {
    title: "〈布拉姆斯搖籃曲〉", en: "Wiegenlied, Op. 49 No. 4", composer: "Johannes Brahms",
    q: "Brahms Wiegenlied Op. 49 No. 4",
    bg: "1868 年出版。布拉姆斯為了慶祝朋友 Bertha Faber 的第二個兒子出生而寫，原本是一首人聲加鋼琴的德文歌。後來被改編成各種樂器的版本，成了全世界最常聽到的搖籃曲之一。",
    life: "很多音樂盒、嬰兒玩具裡的「睡覺音樂」就是這個旋律。",
    pick: "旋律很短、一直重複，<b>聽兩遍就能哼</b>。大人學會以後，把音樂關掉自己哼給寶寶聽。",
    versions: [
      { p: "女聲或童聲演唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Brahms Wiegenlied Op. 49 No. 4", w: "這首本來就是歌，先聽有人聲的版本最容易學。" },
      { p: "鋼琴或大提琴等器樂版本", l: "多種版本", y: 0, qa: "hifi", t: [], q: "Brahms Lullaby piano", w: "沒有歌詞、只有旋律，方便大人跟著哼。" }
    ]
  },

  /* ---------- 單元 2：輕輕搖、慢慢哄 ---------- */
  "k-summertime": {
    title: "〈Summertime〉", en: "George Gershwin · Porgy and Bess", composer: "George Gershwin",
    q: "Ella Fitzgerald Louis Armstrong Summertime",
    bg: "蓋希文（Gershwin）1935 年的歌劇《波吉與貝絲》第一幕一開始，年輕媽媽 Clara 抱著寶寶唱的搖籃曲，後來成為爵士樂最常被演唱的歌曲之一。1957 年，爵士歌手 Ella Fitzgerald 和 Louis Armstrong 把這部歌劇的歌錄成一張合作專輯。這首歌仍有著作權，本專區不放歌詞。",
    life: "很多大人一聽就會哼。",
    pick: "慢、輕、一直重複，正是搖籃曲該有的樣子。<b>大人抱著寶寶，跟著音樂慢慢搖</b>。",
    versions: [
      { p: "Ella Fitzgerald & Louis Armstrong", l: "Verve《Porgy and Bess》", y: 1957, qa: "hifi", t: ["entry"], q: "Ella Fitzgerald Louis Armstrong Summertime Porgy and Bess", w: "1957 年 8 月錄音，Russell Garcia 指揮管弦樂團伴奏。專輯的發行年份，資料有 1958、1959 兩種說法。" }
    ]
  },

  "k-traumerei": {
    title: "〈夢幻曲〉", en: "Träumerei · Kinderszenen, Op. 15 No. 7", composer: "Robert Schumann",
    q: "Schumann Traumerei",
    bg: "舒曼 1838 年的鋼琴曲集《兒時情景》共 13 首，〈夢幻曲〉是第 7 首。這套曲子不是寫給小孩彈的，而是<b>大人回想童年</b>的音樂，每首的標題也是寫完才加上的。〈夢幻曲〉只有兩、三分鐘，旋律在同一個地方慢慢繞，很適合安靜地聽。",
    life: "常被改編成大提琴、小提琴等樂器的版本。",
    pick: "白天寶寶醒著、心情好的時候，大人抱著一起聽就好，不用安排活動。",
    versions: [
      { p: "Vladimir Horowitz", l: "Sony／RCA", y: 1962, qa: "hifi", t: ["ref"], q: "Horowitz Schumann Traumerei Kinderszenen", w: "出自 1962 年的《兒時情景》全曲錄音，是〈夢幻曲〉最著名的錄音之一。Horowitz 也常拿這首當安可曲，搜到其他年份的現場版也很好。" },
      { p: "Martha Argerich", l: "DG", y: 1984, qa: "hifi", t: [], q: "Argerich Schumann Traumerei Kinderszenen", w: "《兒時情景》全曲錄音裡的第 7 首，彈法比較自由。" }
    ]
  },

  /* ---------- 單元 3：咿咿呀呀，一來一往 ---------- */
  "k-twinkle": {
    title: "〈小星星變奏曲〉", en: "12 Variations on 'Ah vous dirai-je, Maman', K. 265", composer: "Wolfgang Amadeus Mozart",
    q: "Mozart 12 Variations Ah vous dirai-je Maman K 265",
    bg: "〈小星星〉的旋律原本是一首法國老歌〈Ah! vous dirai-je, maman〉（媽媽，我要告訴你）。莫札特在 1780 年代初用它寫了十二段變奏：一開始原樣出現，之後每一段換一種花樣——變快、加裝飾，其中一段還變成比較暗的小調。英文的〈Twinkle, Twinkle, Little Star〉和字母歌，也都是這個旋律。",
    life: "幾乎每個孩子都會唱的〈小星星〉，就是這首曲子的主題。",
    pick: "<b>先聽開頭的主題</b>，大人跟著唱〈小星星〉；之後每一段，找找旋律藏在哪裡。3 歲的孩子聽前兩三段就夠了。",
    versions: [
      { p: "Ingrid Haebler", l: "Philips", y: 1975, qa: "hifi", t: [], q: "Mozart Ah vous dirai-je Maman K 265 Haebler", w: "1975 年前後的錄音，收在她的莫札特鋼琴變奏曲錄音裡（後來由 Decca 再發行）。彈得乾淨、速度穩，很適合跟著唱。" },
      { p: "鋼琴獨奏版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Mozart Twinkle Variations K 265 piano", w: "任何鋼琴家的版本都可以；全曲十幾分鐘，聽前幾段就好。" }
    ]
  },

  "k-huojingu": {
    title: "〈火金姑〉", en: "台語童謠 · 螢火蟲", composer: "台語念謠（常見旋律：林福裕）",
    q: "火金姑 台語童謠",
    bg: "「火金姑」是台語的螢火蟲。原本是用念的童謠，各地念法不太一樣。現在常聽到的唱法，據唱片通路的作曲家介紹，出自台灣作曲家林福裕的譜曲（他也為〈天黑黑〉〈白鷺鷥〉譜過曲）。",
    pick: "句子短，<b>唱一句、停一下、等寶寶</b>，很適合玩輪流的遊戲。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "火金姑 台語童謠", w: "挑清楚、速度不快的版本。各版本的歌詞可能不太一樣。" }
    ]
  },

  /* ---------- 單元 4：拍拍手、踏踏腳 ---------- */
  "k-dianakao": {
    title: "〈點仔膠〉", en: "台語童謠 · 柏油", composer: "施福珍 詞曲",
    q: "點仔膠 施福珍",
    bg: "「點仔膠」是台語的柏油。據《自由時報》報導，作曲家施福珍 1964 年在員林家商教音樂時，看到同事的孩子踩到剛鋪的柏油、腳被黏住，<b>大約五分鐘就寫好了詞和曲</b>。施福珍一生寫了近四百首台語童謠。這首有作者，<b>本專區不放歌詞</b>。",
    life: "很多台灣人小時候唱過，句子短、節奏很清楚。",
    pick: "節奏就像用念的，<b>一邊念一邊顛</b>，很適合膝上遊戲。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "點仔膠 施福珍", w: "大人先聽一兩遍學節奏，之後自己念給孩子聽。" },
      { p: "施福珍台語童謠專輯", l: "多種版本", y: 0, qa: "hifi", t: [], q: "施福珍 台語童謠 點仔膠", w: "收錄施福珍多首童謠的專輯，可以順便認識他的其他作品。" }
    ]
  },

  "k-radetzky": {
    title: "〈拉德茨基進行曲〉", en: "Radetzky March, Op. 228", composer: "Johann Strauss I",
    q: "Radetzky March New Year's Concert",
    bg: "老約翰．史特勞斯 1848 年的作品。維也納愛樂每年元旦的<b>新年音樂會，最後一首固定是它</b>：觀眾跟著拍手，指揮會轉過身來，示意大家什麼時候輕輕拍、什麼時候大聲拍。",
    life: "維也納新年音樂會的最後一首，全場觀眾跟著拍手。",
    pick: "<b>選新年音樂會的現場錄音</b>，聽得到觀眾一起拍手，孩子會發現「原來大家都在拍」。",
    versions: [
      { p: "Herbert von Karajan / Vienna Phil（1987 新年音樂會）", l: "DG", y: 1987, qa: "hifi", t: ["live"], q: "Radetzky March Karajan New Year's Concert 1987", w: "1987 年由卡拉揚指揮的新年音樂會現場錄音，聽得到觀眾跟著拍手。" },
      { p: "Carlos Kleiber / Vienna Phil（1989 新年音樂會）", l: "CBS／Sony", y: 1989, qa: "hifi", t: ["live"], q: "Radetzky March Carlos Kleiber New Year's Concert 1989", w: "另一場著名的新年音樂會現場錄音。" },
      { p: "Vienna Phil（最近一年的新年音樂會）", l: "每年發行", y: 0, qa: "hires", t: ["live"], q: "Radetzky March Vienna Philharmonic New Year's Concert", w: "每年的新年音樂會都會發行錄音，選最新的一年，聲音最清楚。" }
    ]
  },

  "k-liangzhi": {
    title: "〈兩隻老虎〉", en: "旋律：法國童謠 Frère Jacques", composer: "法國童謠旋律",
    q: "兩隻老虎 兒歌",
    bg: "旋律來自法國童謠〈Frère Jacques〉（賈克修士），是一首可以好幾個人一個接一個唱的「輪唱曲」。世界各地都有自己語言的歌詞；中文〈兩隻老虎〉的歌詞來歷有不同說法。",
    pick: "幾乎每個大人都會唱，<b>不用放錄音</b>。唱熟了，可以故意唱快、唱慢。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "兩隻老虎 兒歌", w: "大人不確定旋律時聽一次就好，之後自己唱。" },
      { p: "法文原曲〈Frère Jacques〉", l: "多種版本", y: 0, qa: "hifi", t: [], q: "Frere Jacques chanson enfant", w: "聽聽同一個旋律的法文版。" }
    ]
  },

  /* ---------- 單元 5：停停走走 ---------- */
  "k-hungarian5": {
    title: "〈匈牙利舞曲第 5 號〉", en: "Hungarian Dance No. 5", composer: "Johannes Brahms",
    q: "Brahms Hungarian Dance No. 5",
    bg: "布拉姆斯一共寫了 21 首《匈牙利舞曲》，用的是匈牙利風格的旋律，原本是鋼琴四手聯彈（兩個人一起彈一台鋼琴），後來被改編成管弦樂。第 5 號最有名。<b>它的特色是速度會突然變慢、又突然衝快</b>，很適合玩「停停走走」。",
    life: "很多人一聽開頭的旋律就認得。",
    pick: "大人先聽一次，記住哪裡會變慢、哪裡會突然衝快，玩的時候就能帶著孩子一起變。",
    versions: [
      { p: "Claudio Abbado / Vienna Phil", l: "DG", y: 1982, qa: "hifi", t: [], q: "Brahms Hungarian Dances Abbado Vienna", w: "維也納愛樂的管弦樂版，21 首全錄，找第 5 號。" },
      { p: "Iván Fischer / Budapest Festival Orchestra", l: "Philips／Decca", y: 1998, qa: "hifi", t: [], q: "Brahms Hungarian Dance No 5 Ivan Fischer", w: "匈牙利的指揮與樂團，1998 年錄音，也是 21 首全錄。" }
    ]
  },

  "k-linus": {
    title: "〈Linus and Lucy〉", en: "Vince Guaraldi Trio · 1964", composer: "Vince Guaraldi",
    q: "Vince Guaraldi Trio Linus and Lucy",
    bg: "爵士鋼琴家 Vince Guaraldi 為《花生漫畫》（Peanuts，台灣常叫《史努比》）寫的曲子，曲名是漫畫裡的兩個角色。1964 年第一次收錄在他的三重奏專輯裡（Fantasy 唱片），隔年因為卡通《查理布朗的聖誕節》變得家喻戶曉。只有鋼琴、低音提琴、鼓三個人演奏。",
    life: "《史努比》卡通裡大家跳舞的那段音樂。",
    pick: "熱鬧、有彈性，中間還有比較安靜的段落，<b>很適合跳一跳、停一停</b>。",
    versions: [
      { p: "Vince Guaraldi Trio", l: "Fantasy《Jazz Impressions of A Boy Named Charlie Brown》", y: 1964, qa: "hifi", t: ["ref"], q: "Vince Guaraldi Trio Linus and Lucy 1964", w: "最早的錄音，1964 年由 Fantasy 發行。這首也收在 1965 年的《A Charlie Brown Christmas》原聲帶。" }
    ]
  },

  /* ---------- 單元 6：動物來了 ---------- */
  "k-carnival": {
    title: "《動物狂歡節》", en: "Le Carnaval des animaux", composer: "Camille Saint-Saëns",
    q: "Saint-Saens Carnival of the Animals",
    bg: "聖桑 1886 年為朋友的私人音樂會寫的玩笑之作，共 14 段，每段一種動物或角色。他生前只准〈天鵝〉單獨演出，其他段落不准出版，怕這種音樂玩笑損害自己嚴肅作曲家的名聲；全曲直到他過世後的 1922 年才出版，結果成了他最有名的作品。〈烏龜〉把奧芬巴赫康康舞曲的旋律放到極慢，是作曲家開的玩笑。",
    life: "其中的〈天鵝〉是大提琴最常單獨演奏的曲子之一，也是芭蕾獨舞《垂死的天鵝》的音樂。",
    pick: "每段只有一、兩分鐘，<b>一次聽一兩段就好</b>。先從〈大象〉〈袋鼠〉〈烏龜〉開始。",
    versions: [
      { p: "Charles Dutoit / London Sinfonietta（Rogé & Ortiz 雙鋼琴）", l: "Decca", y: 1980, qa: "hifi", t: ["ref"], q: "Saint-Saens Carnival of the Animals Dutoit Roge", w: "樂器的聲音乾淨，每一段的主角樂器都很好認。" },
      { p: "Leonard Bernstein / New York Phil", l: "Sony", y: 1962, qa: "hifi", t: ["narrated"], q: "Saint-Saens Carnival of the Animals Bernstein", w: "含英文解說的版本，可以和《彼得與狼》連著聽。" }
    ]
  },

  "k-bailusi": {
    title: "〈白鷺鷥〉", en: "台語童謠 · 白鷺鷥", composer: "台語念謠（常見旋律之一：林福裕）",
    q: "白鷺鷥 台語童謠",
    bg: "白鷺鷥是台灣田裡、河邊常見的白色水鳥。這首原本是台語念謠，各地念法不同；常聽到的一種唱法，據唱片通路的作曲家介紹，出自林福裕的譜曲。",
    pick: "旋律輕快，<b>手臂當翅膀</b>飛一飛，唱完單腳站。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "白鷺鷥 台語童謠", w: "不同版本的旋律和歌詞可能不一樣，挑長輩熟悉的那一種。" }
    ]
  },

  /* ---------- 單元 7：阿公阿嬤的歌 ---------- */
  "k-tianoo": {
    title: "〈天黑黑〉", en: "台語念謠 · 天烏烏", composer: "台語念謠／林福裕 曲",
    q: "天黑黑 台語童謠",
    bg: "也寫作〈天烏烏〉，開頭是「天黑黑，欲落雨」。原本是閩南語念謠，台灣各縣市的歌謠採集都收錄過不同版本。現在最常唱的旋律，據維基百科等資料，是林福裕依照念謠的語調譜成，1965 年收錄在幸福男聲合唱團的《臺灣民謠集》唱片。歌詞說的是阿公挖到泥鰍，阿公想煮鹹、阿嬤想煮淡，兩人吵到把鍋子打破——<b>是一首有故事的歌</b>。",
    life: "孫燕姿 2000 年的歌〈天黑黑〉，就把這首念謠的開頭唱進了歌裡。",
    pick: "<b>用念的就很好聽</b>。兩個大人各演阿公、阿嬤，孩子最愛看吵架那段。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "天黑黑 台語童謠", w: "大人先學旋律；長輩念的和錄音不一樣時，照長輩的念。" },
      { p: "合唱團演唱版本", l: "多種版本", y: 0, qa: "hifi", t: [], q: "天黑黑 林福裕 合唱", w: "林福裕的旋律合唱團常唱，大人自己聽也很有味道。" }
    ]
  },

  "k-guetgong": {
    title: "〈月光光〉", en: "客家念謠", composer: "客家念謠（傳統）",
    q: "月光光 客家童謠",
    bg: "客家人流傳最廣的童謠之一，開頭常是「月光光，秀才郎」。來源已經不可考，一代一代口耳相傳，各地念法不一樣。閩南語、廣東話也都有自己的〈月光光〉。",
    pick: "有月亮的晚上，帶孩子到窗邊念。<b>會其他語言的家人，也念自己語言的版本</b>。",
    versions: [
      { p: "兒童合唱團或清唱版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "月光光 客家童謠", w: "找標明「客家」的版本，其他語言也有同名的歌。" },
      { p: "客語兒歌專輯或教材", l: "多種版本", y: 0, qa: "hifi", t: [], q: "月光光秀才郎 客語", w: "客語教材常收錄這首，有的附念法示範，適合大人先學。" }
    ]
  },

  /* ---------- 單元 8：快快慢慢 ---------- */
  "k-mountain-king": {
    title: "〈山魔王的宮殿〉", en: "In the Hall of the Mountain King · Peer Gynt", composer: "Edvard Grieg",
    q: "Grieg In the Hall of the Mountain King",
    bg: "葛利格為易卜生的詩劇《皮爾金》寫的劇場配樂（1876 年首演），後來選進《皮爾金組曲》。劇中主角闖進山妖國王的宮殿，山妖們越來越激動。<b>整首只有一小段旋律，一直重複、越來越快、越來越大聲</b>。好玩的是，葛利格本人並不喜歡這一段，還寫信抱怨過。",
    life: "很多人不知道曲名，但一聽就認得。",
    pick: "大約兩分半鐘，從很小聲、很慢開始。<b>先在開頭把音量調好</b>，最後大聲時不要再調大。",
    vol: "這首會<b>越來越大聲</b>：在開頭把音量調小，最後大聲的時候不要再調大。",
    versions: [
      { p: "Neeme Järvi / Gothenburg SO", l: "DG", y: 1987, qa: "hifi", t: ["ref"], q: "Grieg In the Hall of the Mountain King Neeme Jarvi", w: "北歐樂團的代表錄音，收在《皮爾金》配樂的錄音裡。" },
      { p: "Paavo Järvi / Estonian National SO", l: "Virgin／Erato", y: 2005, qa: "hires", t: [], q: "Grieg Peer Gynt Mountain King Paavo Jarvi", w: "比較新的錄音，聲音清楚。" }
    ]
  },

  "k-cancan": {
    title: "康康舞曲（《天堂與地獄》）", en: "Galop infernal · Orphée aux enfers", composer: "Jacques Offenbach",
    q: "Offenbach Orpheus in the Underworld Can Can",
    bg: "奧芬巴赫 1858 年的輕歌劇《天堂與地獄》（原名《地獄中的奧菲歐》）裡，有一段眾神在地獄狂歡的快版舞曲，後來大家都叫它「康康舞曲」，也常出現在這部歌劇序曲的結尾。聖桑《動物狂歡節》的〈烏龜〉，就是把這段旋律放到極慢。",
    life: "旋律一聽就認得，很多人直接叫它「康康舞」。",
    pick: "找單獨的康康舞曲（兩分多鐘），或序曲的最後一段。<b>快版配快腳步</b>。",
    versions: [
      { p: "管弦樂團版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Offenbach Orpheus in the Underworld Can Can", w: "任何管弦樂團的版本都可以；挑標題有 Can Can 或 Galop 的。" },
      { p: "序曲全曲（結尾是康康舞曲）", l: "多種版本", y: 0, qa: "hifi", t: [], q: "Offenbach Orpheus in the Underworld Overture", w: "將近十分鐘，最後一兩分鐘是康康舞曲。" }
    ]
  },

  /* ---------- 單元 9：大聲小聲 ---------- */
  "k-surprise": {
    title: "《驚愕》交響曲 第二樂章", en: "Symphony No. 94 'Surprise', II. Andante", composer: "Joseph Haydn",
    q: "Haydn Symphony 94 Surprise Andante",
    bg: "海頓 1792 年在倫敦首演的交響曲。第二樂章開頭是很輕、很小聲的簡單旋律，<b>重複一次時，突然全團大聲「碰！」</b>——「驚愕」這個名字就是這樣來的。常聽到「為了叫醒打瞌睡的聽眾」的說法，但據海頓晚年告訴傳記作者葛利辛格（Griesinger）的說法，他是想用新鮮的東西讓倫敦的聽眾驚喜。之後同一段旋律還會再出現四次，每次換一種樣子。",
    pick: "只聽第二樂章（大約七、八分鐘）。<b>孩子最在意的是開頭半分鐘左右的那一聲</b>，聽完那裡就可以停。",
    vol: "開頭很小聲，接著會<b>突然「碰！」一聲</b>：音量在開頭調好就好，不要因為開頭小聲就開很大。",
    versions: [
      { p: "Colin Davis / Concertgebouw", l: "Philips", y: 1981, qa: "hifi", t: ["ref", "modern"], q: "Haydn Symphony 94 Colin Davis", w: "現代樂器的標準版本。找專輯裡第 94 號的第二樂章（Andante）。" },
      { p: "Marc Minkowski / Les Musiciens du Louvre", l: "Naïve", y: 2009, qa: "hires", t: ["period"], q: "Haydn Symphony 94 Surprise Minkowski", w: "用古代樂器演奏，大小聲的對比更強烈，那一聲更嚇人。" }
    ]
  },

  "k-bolero": {
    title: "《波麗露》", en: "Boléro", composer: "Maurice Ravel",
    q: "Ravel Bolero",
    bg: "拉威爾 1928 年為舞者伊達．魯賓斯坦寫的芭蕾音樂。<b>大約十五分鐘裡，旋律和小鼓的節奏從頭到尾都不變</b>，變的只有「誰在演奏」和「多大聲」：一開始是小鼓輕輕地敲、長笛吹旋律，接著樂器一個一個加進來，最後整個樂團一起，非常大聲。",
    life: "1984 年冬季奧運，英國冰舞選手用這首曲子的節目拿下滿分金牌。",
    pick: "孩子不用聽完，<b>聽開頭一分鐘和最後一分鐘</b>比一比就好。大人有空，值得自己完整聽一次。",
    vol: "從很小聲一路變到<b>很大聲</b>：在開頭把音量調好，跳到結尾之前不要調大。",
    versions: [
      { p: "Charles Dutoit / Montréal SO", l: "Decca", y: 1981, qa: "hifi", t: ["ref"], q: "Ravel Bolero Dutoit", w: "每件樂器加進來的時候都聽得很清楚。" }
    ]
  },

  /* ---------- 單元 10：用故事聽樂器 ---------- */
  "k-peter": {
    title: "《彼得與狼》", en: "Peter and the Wolf, Op. 67", composer: "Sergei Prokofiev",
    q: "Prokofiev Peter and the Wolf",
    bg: "普羅高菲夫 1936 年受莫斯科中央兒童劇院委託而寫，<b>目的就是讓孩子認識管弦樂團的樂器</b>。故事和旁白台詞也是他自己寫的：小男孩彼得和小鳥、鴨子、貓一起，最後抓住了大野狼。每個角色都有固定的樂器和旋律。結尾鴨子被狼吞下去，卻還在狼肚子裡叫——這個細節也是他自己加的。",
    life: "常被用來介紹管弦樂器，很多大人小時候也聽過。",
    pick: "全曲大約 25 分鐘，<b>分兩天聽</b>：第一天聽到狼出場，第二天聽完。旁白是英文也沒關係，大人用中文當旁白。",
    versions: [
      { p: "Claudio Abbado / Chamber Orch of Europe（旁白：Sting）", l: "DG", y: 1990, qa: "hifi", t: ["ref", "narrated"], q: "Prokofiev Peter and the Wolf Abbado Sting", w: "英文旁白，錄音清楚。一開始旁白會讓每個角色的樂器先出來一次。" },
      { p: "Leonard Bernstein / New York Phil", l: "Sony", y: 1960, qa: "hifi", t: ["narrated"], q: "Prokofiev Peter and the Wolf Bernstein", w: "伯恩斯坦親自用英文旁白，說得比較慢。" }
    ]
  },

  "k-ypg": {
    title: "《青少年管弦樂入門》", en: "The Young Person's Guide to the Orchestra, Op. 34", composer: "Benjamin Britten",
    q: "Britten Young Person's Guide to the Orchestra",
    bg: "布瑞頓 1946 年為一部介紹管弦樂團的教育影片而寫。主題借自 17 世紀英國作曲家浦賽爾（Purcell）的旋律：先由全團演奏，再由木管、銅管、弦樂、打擊樂輪流演奏，接著<b>一種一種樂器輪流出場</b>，最後大家像接力一樣追著同一段旋律，一起收尾。",
    pick: "適合 5–6 歲。<b>旁白版會報出樂器名稱</b>，孩子可以邊聽邊認；全曲約 17 分鐘，挑幾段聽就好。",
    versions: [
      { p: "Leonard Bernstein / New York Phil", l: "Sony", y: 1961, qa: "hifi", t: ["narrated"], q: "Britten Young Person's Guide Bernstein", w: "伯恩斯坦用英文介紹每一件樂器。" },
      { p: "Simon Rattle / City of Birmingham SO", l: "EMI／Warner", y: 1990, qa: "hifi", t: ["ref"], q: "Britten Young Person's Guide Rattle", w: "沒有旁白，每件樂器都很清楚；大人可以自己當旁白。" }
    ]
  },

  /* ---------- 單元 11：同一首歌，換一件衣服 ---------- */
  "k-mahler1": {
    title: "馬勒《第一號交響曲》第三樂章", en: "Symphony No. 1, III", composer: "Gustav Mahler",
    q: "Mahler Symphony No. 1 third movement",
    bg: "馬勒的第一號交響曲 1889 年在布達佩斯首演。第三樂章一開始，定音鼓輕輕地敲，<b>一把低音提琴獨自拉出〈兩隻老虎〉（Frère Jacques）的旋律——但改成了小調、放得很慢</b>，像一支送葬的隊伍。接著其他樂器一個接一個進來輪唱。",
    pick: "孩子只要聽<b>開頭一、兩分鐘</b>。大人先聽一次，確定從哪裡開始。",
    versions: [
      { p: "管弦樂團版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Mahler Symphony No. 1 third movement", w: "任何版本都可以；找第三樂章（III），從頭聽。" }
    ]
  },

  "k-sugarplum": {
    title: "〈糖梅仙子之舞〉", en: "Dance of the Sugar Plum Fairy · The Nutcracker", composer: "Pyotr Ilyich Tchaikovsky",
    q: "Tchaikovsky Dance of the Sugar Plum Fairy",
    bg: "柴可夫斯基的芭蕾舞劇《胡桃鉗》1892 年在聖彼得堡首演。這一段用了當時很新的樂器<b>鋼片琴</b>：外型像小鋼琴，按下去是小槌子敲金屬片，聲音像小鈴鐺。據說柴可夫斯基 1891 年在巴黎發現這種樂器，還請出版商幫他保密，不要讓別的作曲家搶先使用。",
    life: "聖誕節前後很常聽到。",
    pick: "大約兩分鐘。<b>叮叮噹噹的就是鋼片琴</b>，讓孩子用手指在空中「彈」。",
    versions: [
      { p: "管弦樂團版本", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Tchaikovsky Dance of the Sugar Plum Fairy", w: "《胡桃鉗》組曲或全劇錄音都有這一段，任何樂團的版本都可以。" }
    ]
  },

  "k-sugarrum": {
    title: "〈Sugar Rum Cherry〉", en: "Duke Ellington · The Nutcracker Suite · 1960", composer: "Duke Ellington & Billy Strayhorn（改編自 Tchaikovsky）",
    q: "Duke Ellington Sugar Rum Cherry",
    bg: "1960 年，爵士大樂團隊長艾靈頓公爵（Duke Ellington）和作曲搭檔 Billy Strayhorn，把柴可夫斯基的《胡桃鉗組曲》改編成爵士（Columbia 唱片）。〈糖梅仙子之舞〉變成了〈Sugar Rum Cherry〉：節奏變成慢慢搖擺的爵士，<b>主角從叮叮噹噹的鋼片琴，換成慢吞吞、懶洋洋的次中音薩克斯風</b>（Paul Gonsalves 吹奏）。",
    pick: "先聽柴可夫斯基的原曲，再聽這首。<b>不用先說是同一首</b>，讓孩子自己發現。",
    versions: [
      { p: "Duke Ellington and His Orchestra", l: "Columbia《The Nutcracker Suite》", y: 1960, qa: "hifi", t: ["ref"], q: "Duke Ellington Nutcracker Suite Sugar Rum Cherry", w: "這首錄於 1960 年 6 月 3 日，是專輯的第 4 首。" }
    ]
  },

  /* ---------- 單元 12：一起來做音樂 ---------- */
  "k-typewriter": {
    title: "〈打字機〉", en: "The Typewriter", composer: "Leroy Anderson",
    q: "Leroy Anderson The Typewriter",
    bg: "美國作曲家安德森 1950 年寫的管弦樂小品，1953 年第一次錄音。<b>樂器裡有一台真的打字機</b>，通常由打擊樂手「演奏」：喀喀喀的打字聲、換行時「叮」的一聲，都是音樂的一部分。",
    pick: "大約兩分鐘，節奏很清楚。<b>孩子用手指在桌上「打字」</b>，聽到「叮」就舉手。",
    versions: [
      { p: "管弦樂團版本（打字機由打擊樂手演奏）", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "Leroy Anderson The Typewriter", w: "任何管弦樂團的版本都可以。" },
      { p: "Leonard Slatkin / BBC Concert Orchestra", l: "Naxos《Leroy Anderson: Orchestral Music, Vol. 3》", y: 2007, qa: "hires", t: [], q: "Leroy Anderson Typewriter Slatkin BBC Concert Orchestra", w: "2007 年錄音，打字機由打擊樂手 Alasdair Malloy 演奏。同一張還有安德森的其他小品，可以順便聽聽。" }
    ]
  },

  "k-atisket": {
    title: "〈A-Tisket, A-Tasket〉", en: "Chick Webb Orchestra & Ella Fitzgerald · 1938", composer: "Ella Fitzgerald & Al Feldman",
    q: "Ella Fitzgerald A-Tisket A-Tasket",
    bg: "1938 年，21 歲的 Ella Fitzgerald 和 Chick Webb 的搖擺樂團錄下這首歌。<b>歌詞是她根據一首 19 世紀的童謠改寫的</b>（唱片上與 Al Feldman 共同署名，各資料的署名方式不完全一致）。唱片大賣，讓 Ella 和樂團一起走紅；1986 年入選葛萊美名人堂。",
    life: "一首童謠，變成了爵士名曲。",
    pick: "節奏輕快、很好跟著打拍子。<b>老錄音有沙沙聲，那不是手機壞了</b>。",
    versions: [
      { p: "Chick Webb and His Orchestra（演唱：Ella Fitzgerald）", l: "Decca", y: 1938, qa: "historic", t: ["ref"], q: "Ella Fitzgerald Chick Webb A-Tisket A-Tasket 1938", w: "原始錄音，1938 年 5 月 2 日在紐約錄製。" },
      { p: "童謠版本（兒歌）", l: "多種版本", y: 0, qa: "hifi", t: ["entry"], q: "A Tisket A Tasket nursery rhyme", w: "先跟著兒歌版唱熟，再聽 Ella 的版本比一比。" }
    ]
  }

  };
})();
