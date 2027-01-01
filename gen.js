/* ドラフト候補メーカー: 候補を作る部分
   ★はプロスピ2026の総合値に合わせた目安。実在の新人の★を基準に出方を調整している。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.DraftGen = factory(root.DRAFT_DATA);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  /* ---------- 乱数 ---------- */
  var R = Math.random;
  function setRandom(fn) { R = fn || Math.random; }
  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var ri = function (a, b) { return a + Math.floor(R() * (b - a + 1)); };
  var rf = function (a, b) { return a + R() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(R() * arr.length)]; };
  var chance = function (p) { return R() < p; };
  function wpick(items, wf) {
    var tot = 0, ws = [], i;
    for (i = 0; i < items.length; i++) { var w = Math.max(0, wf(items[i], i)); ws.push(w); tot += w; }
    if (tot <= 0) return items[Math.floor(R() * items.length)];
    var r = R() * tot;
    for (i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function wkey(obj) { var ks = Object.keys(obj); return wpick(ks, function (k) { return obj[k]; }); }
  function gauss() { var u = 0, v = 0; while (u === 0) u = R(); while (v === 0) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };

  /* ---------- 区分ごとの★の出方 ----------
     mean/sd: ふつうの候補の★（実在の2026年新人: 高校154〜244、大学164〜297、社会人208〜278、独立187）
     p300/p350/p400: ★300〜349 / 350〜399 / 400以上 になる確率 */
  var CATS = {
    hs: { key: 'hs', label: '高校', nick: '高校', mean: 205, sd: 24, floor: 150, p300: 0.015, p350: 0.006, p400: 0.004, mix: 33 },
    univ: { key: 'univ', label: '大学', nick: '大学', mean: 248, sd: 28, floor: 170, p300: 0.070, p350: 0.012, p400: 0.0025, mix: 42 },
    corp: { key: 'corp', label: '社会人', nick: '社会人', mean: 252, sd: 24, floor: 195, p300: 0.090, p350: 0.008, p400: 0.0008, mix: 20 },
    indy: { key: 'indy', label: '独立リーグ', nick: '独立リーグ', mean: 200, sd: 24, floor: 150, p300: 0.020, p350: 0.0025, p400: 0.0005, mix: 5 }
  };
  var CAT_KEYS = ['hs', 'univ', 'corp', 'indy'];

  function sampleStar(cat) {
    var c = CATS[cat], r = R();
    if (r < c.p400) return Math.min(480, 400 + Math.floor(-Math.log(1 - R()) * 14));
    if (r < c.p400 + c.p350) return 350 + Math.floor(Math.pow(R(), 1.5) * 50);
    if (r < c.p400 + c.p350 + c.p300) return 300 + Math.floor(Math.pow(R(), 1.35) * 50);
    for (var i = 0; i < 200; i++) {
      var s = Math.round(c.mean + gauss() * c.sd);
      if (s >= c.floor && s <= 299) return s;
    }
    return c.mean;
  }

  function tierOf(star) {
    if (star >= 400) return { key: 'kaibutsu', label: '怪物' };
    if (star >= 350) return { key: 'itsuzai', label: '10年に一度の逸材' };
    if (star >= 300) return { key: 'sokusen', label: '即戦力' };
    if (star >= 250) return { key: 'joui', label: '上位候補' };
    if (star >= 200) return { key: 'shorai', label: '将来性' };
    return { key: 'sozai', label: '素材型' };
  }

  /* ---------- 能力の平均と★の対応（目安） ---------- */
  var CURVE = [[15, 50], [25, 90], [35, 140], [45, 200], [50, 235], [55, 270], [60, 305], [65, 345], [70, 390], [75, 440], [80, 495], [85, 555], [90, 620], [99, 720]];
  function levelToStar(L) {
    if (L <= CURVE[0][0]) return CURVE[0][1];
    for (var i = 1; i < CURVE.length; i++) {
      if (L <= CURVE[i][0]) { var a = CURVE[i - 1], b = CURVE[i]; return a[1] + (b[1] - a[1]) * (L - a[0]) / (b[0] - a[0]); }
    }
    return CURVE[CURVE.length - 1][1];
  }
  function starToLevel(S) {
    if (S <= CURVE[0][1]) return CURVE[0][0];
    for (var i = 1; i < CURVE.length; i++) {
      if (S <= CURVE[i][1]) { var a = CURVE[i - 1], b = CURVE[i]; return a[0] + (b[0] - a[0]) * (S - a[1]) / (b[1] - a[1]); }
    }
    return CURVE[CURVE.length - 1][0];
  }
  function rank(v) { return v >= 90 ? 'S' : v >= 80 ? 'A' : v >= 70 ? 'B' : v >= 60 ? 'C' : v >= 50 ? 'D' : v >= 40 ? 'E' : v >= 30 ? 'F' : 'G'; }

  function wavg(st, W) { var s = 0; for (var k in W) s += st[k] * W[k]; return s; }
  /* 平均が L になるように各能力を置く */
  function realize(L, offs, W) {
    var st = {}, k, it;
    for (k in W) st[k] = L + offs[k];
    for (it = 0; it < 8; it++) {
      for (k in W) st[k] = clamp(st[k], 18, 99);
      var diff = L - wavg(st, W);
      if (Math.abs(diff) < 0.05) break;
      for (k in W) st[k] += diff;
    }
    for (k in W) st[k] = clamp(st[k], 18, 99);
    return st;
  }

  /* ---------- 野手 ---------- */
  var POS = {
    C: { label: '捕手', group: '捕手', h: 177.5 }, '1B': { label: '一塁手', group: '内野手', h: 181.5 }, '2B': { label: '二塁手', group: '内野手', h: 174.5 },
    '3B': { label: '三塁手', group: '内野手', h: 180 }, SS: { label: '遊撃手', group: '内野手', h: 176.5 }, LF: { label: '左翼手', group: '外野手', h: 179.5 },
    CF: { label: '中堅手', group: '外野手', h: 177 }, RF: { label: '右翼手', group: '外野手', h: 180.5 }
  };
  var POS_W = { C: 16, '1B': 7, '2B': 11, '3B': 13, SS: 20, LF: 8, CF: 14, RF: 11 };
  var POS_SUB = { C: ['1B', 'LF'], '1B': ['3B', 'LF'], '2B': ['SS', '3B'], '3B': ['1B', 'SS', '2B', 'LF'], SS: ['2B', '3B', 'CF'], LF: ['RF', '1B', 'CF'], CF: ['LF', 'RF'], RF: ['LF', 'CF', '1B'] };
  var F_W = { meet: 0.24, power: 0.24, run: 0.13, arm: 0.10, field: 0.15, catchB: 0.07, throwB: 0.07 };
  var F_ARCH = {
    slugger: { label: '長距離砲', off: { meet: -3, power: 15, run: -9, arm: 3, field: -7, catchB: -6, throwB: -3 } },
    average: { label: '巧打者', off: { meet: 12, power: -6, run: 3, arm: -3, field: 1, catchB: 2, throwB: 0 } },
    speed: { label: '俊足のリードオフマン', off: { meet: 4, power: -12, run: 20, arm: 0, field: 5, catchB: 1, throwB: 0 } },
    defense: { label: '守備の名手', off: { meet: -6, power: -10, run: 6, arm: 10, field: 14, catchB: 10, throwB: 10 } },
    allround: { label: '三拍子そろった選手', off: { meet: 3, power: 2, run: 6, arm: 3, field: 2, catchB: 0, throwB: 0 } },
    powerarm: { label: '強肩強打', off: { meet: -4, power: 10, run: -4, arm: 14, field: 0, catchB: -2, throwB: 3 } }
  };
  var F_ARCH_W = {
    C: { powerarm: 30, defense: 30, average: 15, allround: 15, slugger: 10 },
    '1B': { slugger: 60, average: 25, powerarm: 5, allround: 10 },
    '2B': { average: 30, speed: 30, defense: 20, allround: 20 },
    '3B': { slugger: 40, powerarm: 15, average: 20, allround: 25 },
    SS: { defense: 25, speed: 25, allround: 30, average: 15, slugger: 5 },
    LF: { slugger: 45, average: 30, allround: 25 },
    CF: { speed: 45, allround: 30, defense: 10, average: 15 },
    RF: { powerarm: 30, slugger: 30, allround: 30, average: 10 }
  };
  var F_POS_OFF = {
    C: { run: -8, arm: 8, field: 3 }, '1B': { run: -5, field: -4, arm: -5, power: 4 }, '2B': { run: 3, arm: -3, field: 3 }, '3B': { arm: 3, power: 2 },
    SS: { field: 4, arm: 3, run: 3, power: -3 }, LF: { field: -3, arm: -3, power: 2 }, CF: { run: 6, field: 3 }, RF: { arm: 6 }
  };
  var F_CAT_OFF = {
    hs: { meet: -3, power: -1, run: 3, arm: 2 }, univ: {}, corp: { meet: 3, field: 2, run: -2 }, indy: { meet: -3, run: 2, arm: 2 }
  };
  /* 特殊能力: [名前, ★への上乗せ, 条件] */
  var F_SP = [
    ['アベレージヒッター', 12, function (a) { return a.meet >= 64; }], ['パワーヒッター', 15, function (a) { return a.power >= 70; }],
    ['広角打法', 25, function (a) { return a.meet >= 60 && a.power >= 56; }], ['プルヒッター', 10, function (a) { return a.power >= 58; }],
    ['流し打ち', 8, function (a) { return a.meet >= 52; }], ['固め打ち', 8, function (a) { return a.meet >= 50; }], ['粘り打ち', 8, function (a) { return a.meet >= 50; }],
    ['選球眼', 10, function (a) { return a.meet >= 48; }], ['チャンスB', 10, function () { return true; }], ['対左投手B', 8, function () { return true; }],
    ['初球○', 6, function () { return true; }], ['内野安打○', 6, function (a) { return a.run >= 66; }], ['盗塁B', 8, function (a) { return a.run >= 66; }],
    ['走塁B', 6, function (a) { return a.run >= 60; }], ['バントC', 6, function (a) { return a.power <= 55; }], ['守備職人', 12, function (a) { return a.field >= 66; }],
    ['レーザービーム', 10, function (a, c) { return a.arm >= 72 && POS[c.pos].group === '外野手'; }], ['高速チャージ', 6, function (a, c) { return POS[c.pos].group === '外野手' && a.run >= 60; }],
    ['満塁男', 8, function (a) { return a.power >= 55; }], ['サヨナラ男', 8, function () { return true; }], ['逆境○', 6, function () { return true; }],
    ['意外性', 6, function (a) { return a.power <= 58; }], ['神の手', 6, function (a) { return a.run >= 55; }], ['ムードメーカー', 6, function () { return true; }],
    ['存在感', 10, function (a, c) { return c.star >= 320; }], ['威圧感', 15, function (a, c) { return c.star >= 380 && a.power >= 75; }]
  ];

  /* ---------- 投手 ---------- */
  var P_W = {
    SP: { velo: 0.17, stuff: 0.20, control: 0.22, stamina: 0.13, brk: 0.22, mental: 0.06 },
    RP: { velo: 0.21, stuff: 0.25, control: 0.20, stamina: 0.04, brk: 0.23, mental: 0.07 }
  };
  var P_ARCH = {
    honkaku: { label: '本格派', off: { velo: 6, stuff: 6, control: -3, stamina: 3, brk: -1, mental: 0 } },
    gowan: { label: '剛腕', off: { velo: 14, stuff: 10, control: -10, stamina: -3, brk: -8, mental: 0 } },
    gikou: { label: '技巧派', off: { velo: -6, stuff: -6, control: 13, stamina: 3, brk: 8, mental: 2 } },
    sanshin: { label: '奪三振型', off: { velo: 3, stuff: 2, control: -5, stamina: -2, brk: 12, mental: 0 } },
    hensoku: { label: '変則派', off: { velo: -11, stuff: -6, control: 8, stamina: 0, brk: 11, mental: 3 } },
    tough: { label: '完投型', off: { velo: 0, stuff: 2, control: 3, stamina: 15, brk: 0, mental: 5 } }
  };
  var P_ARCH_W = {
    SP: { honkaku: 30, gowan: 14, gikou: 18, sanshin: 14, hensoku: 6, tough: 18 },
    RP: { honkaku: 20, gowan: 34, gikou: 8, sanshin: 26, hensoku: 12, tough: 0 }
  };
  var P_CAT_OFF = {
    hs: { velo: 12, stuff: 3, control: -5, brk: -7, stamina: -5, mental: -3 }, univ: { velo: 6, brk: -1 },
    corp: { velo: 3, control: 4, brk: 2, mental: 3 }, indy: { velo: 8, control: -6, brk: -3 }
  };
  var PITCHES = [
    { n: 'スライダー', g: 'sl', w: 10 }, { n: '高速スライダー', g: 'sl', w: 3 }, { n: 'スイーパー', g: 'sl', w: 2 }, { n: 'カットボール', g: 'ct', w: 6 },
    { n: '縦スライダー', g: 'dr', w: 3 }, { n: 'フォーク', g: 'dr', w: 7 }, { n: 'スプリット', g: 'dr', w: 4 },
    { n: 'チェンジアップ', g: 'ch', w: 7 }, { n: 'サークルチェンジ', g: 'ch', w: 2 },
    { n: 'カーブ', g: 'cv', w: 7 }, { n: 'スローカーブ', g: 'cv', w: 2 }, { n: 'ナックルカーブ', g: 'cv', w: 2 }, { n: 'パワーカーブ', g: 'cv', w: 2 },
    { n: 'ツーシーム', g: 'sh', w: 4 }, { n: 'シュート', g: 'sh', w: 2 }, { n: 'シンカー', g: 'sk', w: 2 }, { n: 'スクリュー', g: 'sk', w: 1 }
  ];
  var P_SP = [
    ['ノビB', 12, function (a) { return a.stuff >= 62; }], ['キレ○', 10, function (a) { return a.brk >= 55; }], ['奪三振', 12, function (a, c) { return c.kimeV >= 5 || c.v >= 151; }],
    ['対ピンチB', 10, function (a) { return a.mental >= 55; }], ['対左打者B', 8, function () { return true; }], ['打たれ強さB', 8, function (a) { return a.mental >= 50; }],
    ['逃げ球', 8, function (a) { return a.control >= 52; }], ['リリース', 15, function (a) { return a.control >= 62; }], ['球持ち○', 8, function () { return true; }],
    ['尻上がり', 6, function (a, c) { return c.role === 'SP'; }], ['緩急○', 8, function (a, c) { return c.hasSlow; }], ['低め○', 8, function (a) { return a.control >= 58; }],
    ['内角攻め', 6, function (a) { return a.mental >= 52; }], ['クイックB', 6, function () { return true; }], ['牽制○', 4, function () { return true; }],
    ['ギアチェンジ', 12, function (a, c) { return c.role === 'SP' && a.stamina >= 60; }], ['球速安定○', 6, function (a, c) { return c.v >= 148; }],
    ['対ランナー○', 6, function () { return true; }], ['大舞台', 6, function (a) { return a.mental >= 55; }], ['緊急登板○', 6, function (a, c) { return c.role !== 'SP'; }],
    ['重い球', 8, function (a) { return a.stuff >= 58; }], ['闘志', 6, function (a) { return a.mental >= 58; }],
    ['存在感', 10, function (a, c) { return c.star >= 320; }], ['威圧感', 15, function (a, c) { return c.star >= 380; }]
  ];
  function brkScore(pitches) {
    var T = 0, mx = 0;
    pitches.forEach(function (p) { T += p.v; if (p.v > mx) mx = p.v; });
    return 18 + 4.3 * T + 2.5 * (mx - 3);
  }
  var veloToScore = function (kmh) { return 40 + (kmh - 142) * 2.5; };
  var scoreToVelo = function (s) { return 142 + (s - 40) / 2.5; };

  function spCount(star) {
    if (star < 200) return chance(0.3) ? 1 : 0;
    if (star < 260) return wpick([0, 1, 2], function (n) { return [30, 50, 20][n]; });
    if (star < 300) return wpick([1, 2], function (n) { return n === 1 ? 55 : 45; });
    if (star < 350) return wpick([2, 3], function (n) { return n === 2 ? 55 : 45; });
    if (star < 400) return wpick([3, 4], function (n) { return n === 3 ? 55 : 45; });
    return wpick([4, 5], function (n) { return n === 4 ? 50 : 50; });
  }
  function chooseSp(pool, n, ab, ctx, star) {
    var ok = pool.filter(function (s) { return s[2](ab, ctx); }), out = [], cost = 0, cap = star * 0.16;
    for (var i = 0; i < n && ok.length; i++) {
      var s = wpick(ok, function (x) { return x[1] >= 15 ? 0.6 : 1; });
      ok = ok.filter(function (x) { return x !== s; });
      if (cost + s[1] > cap) continue;
      out.push(s[0]); cost += s[1];
    }
    return { list: out, cost: cost };
  }

  /* ---------- 名前・体・生年 ---------- */
  function prefObj(name) { for (var i = 0; i < D.PREFS.length; i++) if (D.PREFS[i].n === name) return D.PREFS[i]; return D.PREFS[0]; }
  function genName(pref) {
    for (var i = 0; i < 40; i++) {
      var s = (pref === '沖縄' && chance(0.55)) ? pick(D.OKI_SURNAMES) : pick(D.SURNAMES), g = pick(D.GIVEN);
      if (D.BLOCK.indexOf(s[0] + g[0]) >= 0) continue;
      return { sei: s[0], mei: g[0], seiK: s[1], meiK: g[1] };
    }
    return { sei: '山田', mei: '一颯', seiK: 'やまだ', meiK: 'いぶき' };
  }
  function genBirth(year, age) {
    var m = ri(1, 12), y = (m >= 4) ? year - age : year - age + 1;
    var dmax = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    return { y: y, m: m, d: ri(1, dmax) };
  }

  /* ---------- 球歴 ---------- */
  function hsName(n) { return /高$/.test(n) || n === '早稲田実' ? n : n + '高'; }
  function pickJr(pref) { return pick(D.JR[pref] || D.JR['東京']); }
  function pickHS(home) {
    var r = R(), region = prefObj(home).r;
    if (r < 0.64) {
      var list = D.HS[home];
      return { n: wpick(list, function (x, i) { return i < 3 ? 3 : 1; }), pref: home, strong: false };
    }
    if (r < 0.80) {
      var ps = D.PREFS.filter(function (p) { return p.r === region && p.n !== home; });
      if (ps.length) { var p = pick(ps); return { n: D.HS[p.n][ri(0, Math.min(2, D.HS[p.n].length - 1))], pref: p.n }; }
    }
    var s = pick(D.HS_STAR);
    return { n: s[0], pref: s[1] };
  }
  function isStrongHS(hs) {
    if (D.HS[hs.pref].indexOf(hs.n) >= 0 && D.HS[hs.pref].indexOf(hs.n) < 3) return true;
    return D.HS_STAR.some(function (s) { return s[0] === hs.n && s[1] === hs.pref; });
  }
  function pickUniv(region) {
    var u = wpick(D.UNIV, function (x) { return x[4] * (x[3] === region ? 2.6 : 1); });
    return { n: u[0], lg: u[1], pref: u[2], r: u[3], major: !!u[5] };
  }
  function pickCorp(region) {
    var c = wpick(D.CORP, function (x) { return x[3] * (x[2] === region ? 2.5 : 1); });
    return { n: c[0], pref: c[1], r: c[2] };
  }
  function pickIndy(region) {
    var c = wpick(D.INDY, function (x) { return x[4] * (x[3] === region ? 2.5 : 1); });
    return { n: c[0], lg: c[1], pref: c[2], r: c[3], base: c[5] };
  }
  function nOf(obj) { return +wkey(obj); }

  /* 区分ごとの歩み。rows は年齢ごとの在籍（中3から） */
  function buildCareer(cat, home) {
    var region = prefObj(home).r, rows = [], stages = [], age = 15;
    var jr = pickJr(home), hs = pickHS(home);
    hs.strong = isStrongHS(hs);
    stages.push({ type: 'jr', label: '中学', name: jr, pref: home, note: /中$/.test(jr) ? '軟式野球部' : '硬式クラブ' });
    rows.push({ age: 15, type: 'jr', yr: 3, of: 3, lab: '中3', team: jr });
    stages.push({ type: 'hs', label: '高校', name: hsName(hs.n), pref: hs.pref, strong: hs.strong });
    for (var i = 1; i <= 3; i++) rows.push({ age: 15 + i, type: 'hs', yr: i, of: 3, lab: '高' + i, team: hsName(hs.n), base: hs.strong ? 28 : 25, strong: hs.strong });
    age = 18;
    var cur = { pref: hs.pref, r: prefObj(hs.pref).r };
    function addUniv(years, dropout) {
      var u = pickUniv(chance(0.5) ? cur.r : region);
      stages.push({ type: 'univ', label: '大学', name: u.n, pref: u.pref, lg: u.lg, note: dropout ? years + '年で中退' : '' });
      for (var y = 1; y <= years; y++) rows.push({ age: ++age, type: 'univ', yr: y, of: 4, lab: '大' + y, team: u.n, base: u.major ? 42 : 38, lg: u.lg });
      cur = { pref: u.pref, r: u.r, lg: u.lg, major: u.major };
    }
    function addCorp(years) {
      var c = pickCorp(chance(0.6) ? cur.r : region);
      stages.push({ type: 'corp', label: '社会人', name: c.n, pref: c.pref });
      for (var y = 1; y <= years; y++) rows.push({ age: ++age, type: 'corp', yr: y, of: years, lab: '社会人' + y + '年目', team: c.n, base: 44 });
      cur = { pref: c.pref, r: c.r };
    }
    function addIndy(years) {
      var c = pickIndy(chance(0.6) ? cur.r : region);
      stages.push({ type: 'indy', label: /ファーム/.test(c.lg) ? 'ファーム球団' : '独立リーグ', name: c.n, pref: c.pref, lg: c.lg });
      for (var y = 1; y <= years; y++) rows.push({ age: ++age, type: 'indy', yr: y, of: years, lab: '入団' + y + '年目', team: c.n, base: c.base - 6, lg: c.lg });
      cur = { pref: c.pref, r: c.r, lg: c.lg };
    }
    var route = '';
    if (cat === 'univ') { addUniv(4); }
    else if (cat === 'corp') {
      if (chance(0.6)) { addUniv(4); addCorp(nOf({ 2: 70, 3: 22, 4: 8 })); route = '大卒'; }
      else { addCorp(nOf({ 3: 60, 4: 25, 5: 15 })); route = '高卒'; }
    } else if (cat === 'indy') {
      var r = R();
      if (r < 0.35) { addIndy(nOf({ 1: 35, 2: 40, 3: 25 })); route = '高卒'; }
      else if (r < 0.70) { addUniv(4); addIndy(nOf({ 1: 55, 2: 45 })); route = '大卒'; }
      else if (r < 0.85) { addUniv(ri(1, 2), true); addIndy(ri(1, 2)); route = '大学中退'; }
      else if (chance(0.5)) { addCorp(3); addIndy(ri(1, 2)); route = '社会人経由'; }
      else { addUniv(4); addCorp(2); addIndy(1); route = '社会人経由'; }
    }
    return { stages: stages, rows: rows, age: age, cur: cur, hs: hs, route: route, last: stages[stages.length - 1] };
  }

  var GROWTH = {
    early: { drop: [0, 2, 4, 7, 10, 14, 18, 22, 26, 30, 33, 36], vel: 0.7, text: '早くから主力を任され、名前の知られた存在だった。' },
    steady: { drop: [0, 3.5, 7, 10.5, 14, 18, 22, 26, 30, 34, 37, 40], vel: 1, text: '年を追うごとに数字を伸ばし、着実に評価を上げてきた。' },
    late: { drop: [0, 7, 13, 18, 22, 26, 29, 32, 35, 38, 40, 42], vel: 1.35, text: 'この1年で急成長し、一気にドラフト戦線へ浮上した。' }
  };

  var fmtAvg = function (x) { return (x >= 1 ? '1.000' : x.toFixed(3).slice(1)); };
  var fmtIP = function (outs) { return Math.floor(outs / 3) + '回' + (outs % 3 ? (outs % 3) + '/3' : ''); };

  /* 年齢ごとの成績 */
  function buildTimeline(c, car, L) {
    var g = GROWTH[c.growth], out = [], n = car.rows.length, i, vels = [];
    var hurt = (n > 3 && chance(0.12)) ? ri(1, n - 2) : -1;
    if (c.isP) {
      vels[n - 1] = c.ab.velo;
      var vf = clamp((c.ab.velo - 128) / 26, 0.4, 1.12);
      for (i = n - 1; i > 0; i--) {
        var t = car.rows[i].type;
        var gain = t === 'hs' ? rf(3, 5) : t === 'univ' ? rf(1.2, 2.8) : t === 'corp' ? rf(0.5, 1.5) : rf(0.8, 2);
        if (car.rows[i - 1].type === 'jr') gain = rf(5, 8);
        vels[i - 1] = vels[i] - gain * g.vel * vf;
      }
      vels = vels.map(function (v, j) { return Math.max(car.rows[j].type === 'jr' ? 118 : 124, Math.round(v)); });
    }
    var hsHR = 0, best = null, lastType = car.rows[n - 1].type;
    for (i = 0; i < n; i++) {
      var row = car.rows[i], k = car.age - row.age, drop = g.drop[Math.min(k, g.drop.length - 1)] + gauss() * 1.2;
      var Lr = L - drop, o = { age: row.age, lab: row.lab, team: row.team, line: '', topic: '' };
      if (row.type === 'jr') {
        o.line = c.isP ? ('エース' + (chance(0.4) ? 'で中軸' : '') + '。最速' + vels[i] + 'km/h') : (POS[c.pos].label + 'で' + pick(['1番', '3番', '3番', '4番', '4番', '5番']) + 'を打つ');
        var club = !/中$/.test(row.team);
        o.topic = club
          ? wpick([/ボーイズ/.test(row.team) ? 'ボーイズ春季全国大会に出場' : /リトルシニア/.test(row.team) ? 'リトルシニア日本選手権に出場' : '全国大会に出場', '支部選抜に選ばれる', '全国大会には届かず', ''], function (x, j) { return [Lr > 22 ? 4 : 2, 3, 3, 2][j]; })
          : wpick(['全国中学校軟式野球大会に出場', '地区大会で優勝', '選抜チームに選ばれる', '地区大会ベスト8', ''], function (x, j) { return [2, 3, 3, 3, 2][j]; });
        out.push(o); continue;
      }
      var perf = Lr - row.base, isHurt = (i === hurt), topics = [];
      if (c.isP) {
        var role = (row.type === 'hs') ? 'SP' : c.role;
        var apps;
        if (role === 'SP') {
          if (row.type === 'hs') apps = row.yr === 1 ? (perf < 6 ? ri(0, 3) : ri(3, 9)) : row.yr === 2 ? ri(8, 15) : ri(10, 18);
          else if (row.type === 'univ') apps = row.yr === 1 ? (perf < 2 ? ri(0, 3) : ri(4, 10)) : row.yr === 2 ? ri(6, 12) : row.yr === 3 ? ri(8, 14) : ri(9, 15);
          else if (row.type === 'corp') apps = row.yr === 1 ? ri(6, 13) : ri(8, 16);
          else apps = ri(16, 24);
        } else {
          if (row.type === 'univ') apps = row.yr === 1 ? ri(0, 8) : ri(8, 18);
          else if (row.type === 'corp') apps = ri(10, 22);
          else apps = ri(30, 48);
        }
        if (isHurt) apps = Math.round(apps * 0.25);
        if (apps < 2) {
          o.line = isHurt ? '登板なし' : (row.type === 'hs' ? '公式戦の登板なし（体づくり）' : '公式戦の登板なし');
        } else {
          var ipPer = role === 'SP' ? (row.type === 'hs' && row.yr === 1 ? rf(2, 4.5) : rf(4.2, 6.8)) : rf(1.0, 1.6);
          var outs = Math.max(3, Math.round(apps * ipPer * 3)), ip = outs / 3;
          var eb = { hs: 2.4, univ: 2.7, corp: 2.8, indy: 3.0 }[row.type];
          var pe = perf <= 18 ? perf : 18 + (perf - 18) * 0.45;
          var era = clamp(eb - pe * 0.07 + gauss() * 0.45, 0.2, 7.5);
          var er = Math.round(era * ip / 9); era = er * 9 / ip;
          var vs = veloToScore(vels[i]), bk = c.ab.brk - drop;
          var k9 = clamp(6.6 + ((vs + bk) / 2 - row.base) * 0.12 + gauss() * 0.8 + (c.arche === 'sanshin' ? 1.2 : 0) + (role !== 'SP' ? 1 : 0), 3.5, 15.5);
          var so = Math.round(ip * k9 / 9), W, Lo, sv = 0;
          if (role === 'SP') {
            var dec = Math.round(apps * rf(0.6, 0.85)), wp = clamp(0.5 + (3.0 - era) * 0.13 + gauss() * 0.07, 0.1, 0.95);
            W = Math.round(dec * wp); Lo = dec - W;
          } else { W = ri(0, 3); Lo = ri(0, 2); if (role === 'CL') sv = Math.round(apps * rf(0.35, 0.6)); }
          o.line = apps + '試合 ' + W + '勝' + Lo + '敗' + (sv ? ' ' + sv + 'セーブ' : '') + ' 防御率' + era.toFixed(2) + ' ' + fmtIP(outs) + ' ' + so + '奪三振 最速' + vels[i] + 'km/h';
          if (row.type === 'univ') {
            if (era <= 1.35 && ip >= 35 && chance(0.55)) topics.push('最優秀防御率');
            if (W >= 6 && chance(0.5)) topics.push('リーグ最多勝');
            if (perf >= 15 && chance(0.5)) topics.push('ベストナイン');
          } else if (row.type === 'indy') {
            if (so >= 110 && chance(0.55)) topics.push('リーグ最多奪三振');
            if (era <= 1.9 && ip >= 80 && chance(0.55)) topics.push('最優秀防御率');
            if (W >= 10 && chance(0.5)) topics.push('最多勝');
            if (sv >= 18 && chance(0.55)) topics.push('最多セーブ');
          }
          if (row.type === lastType && (!best || perf >= best.perf)) best = { perf: perf, lab: row.lab, text: '防御率' + era.toFixed(2) + '、' + so + '奪三振' };
        }
      } else {
        var gms;
        if (row.type === 'hs') gms = row.yr === 1 ? (perf < 6 ? ri(0, 4) : ri(6, 14)) : row.yr === 2 ? ri(14, 24) : ri(16, 28);
        else if (row.type === 'univ') gms = row.yr === 1 ? (perf < 2 ? ri(0, 5) : ri(8, 20)) : row.yr === 2 ? (perf < 0 ? ri(2, 10) : ri(14, 25)) : row.yr === 3 ? ri(18, 27) : ri(20, 27);
        else if (row.type === 'corp') gms = row.yr === 1 ? ri(10, 22) : ri(14, 26);
        else gms = ri(46, 68);
        if (isHurt) gms = Math.round(gms * 0.25);
        if (gms < 3) {
          o.line = isHurt ? '出場なし' : (row.type === 'hs' ? '公式戦の出場なし（ベンチ外）' : '公式戦の出場なし');
        } else {
          var abn = Math.round(gms * { hs: 3.3, univ: 3.6, corp: 3.7, indy: 3.8 }[row.type] * rf(0.9, 1.05));
          var ab0 = { hs: 0.315, univ: 0.262, corp: 0.275, indy: 0.285 }[row.type];
          var mk = c.ab.meet - drop, pk = c.ab.power - drop * 0.8, rk = c.ab.run - drop * 0.4;
          var mx = mk - row.base; if (mx > 20) mx = 20 + (mx - 20) * 0.5;
          var avg = clamp(ab0 + mx * 0.0058 + gauss() * (abn >= 150 ? 0.02 : 0.028), row.type === 'hs' ? 0.15 : 0.12, row.type === 'hs' ? 0.6 : 0.48);
          var hits = Math.round(avg * abn); avg = hits / abn;
          var hc = { hs: [2, 0.0021], univ: [2, 0.0020], corp: [3, 0.0018], indy: [2, 0.0016] }[row.type];
          var rate = Math.max(0.003, (pk - row.base - hc[0]) * hc[1]);
          var hr = Math.max(0, Math.round(rate * abn + gauss() * Math.sqrt(rate * abn) * 0.6));
          var rbi = Math.max(hr, Math.round(gms * (0.42 + rate * 9 + (avg - 0.25) * 1.6) * rf(0.85, 1.15)));
          var sb = Math.max(0, Math.round(gms * Math.max(0, rk - 50) * 0.010 * (c.arche === 'speed' ? 1.6 : 1) * rf(0.6, 1.3)));
          o.line = gms + '試合 打率' + fmtAvg(avg) + ' ' + hr + '本塁打 ' + rbi + '打点 ' + sb + '盗塁';
          if (row.type === 'hs') hsHR += hr;
          if (row.type === 'univ') {
            if (avg >= 0.4 && gms >= 18 && chance(0.5)) topics.push('首位打者');
            if (hr >= 5 && chance(0.5)) topics.push('リーグ最多本塁打');
            if (perf >= 15 && chance(0.5)) topics.push('ベストナイン');
          } else if (row.type === 'indy') {
            if (avg >= 0.35 && chance(0.5)) topics.push('首位打者');
            if (hr >= 12 && chance(0.55)) topics.push('本塁打王');
            if (sb >= 30 && chance(0.55)) topics.push('盗塁王');
          }
          if (row.type === lastType && (!best || perf >= best.perf)) best = { perf: perf, lab: row.lab, text: '打率' + fmtAvg(avg) + (hr >= 2 ? '、' + hr + '本塁打' : sb >= 8 ? '、' + sb + '盗塁' : '') };
        }
      }
      /* チームと代表の出来事 */
      var last = (i === n - 1);
      if (isHurt) topics.unshift(pick(c.isP ? [c.throws + '肘の故障で離脱', c.throws + '肩の違和感で離脱', '腰の故障で離脱'] : ['腰の故障で離脱', '左手首の骨折で離脱', '足首のけがで離脱']));
      else if (row.type === 'hs') {
        var pk2 = row.strong ? 0.33 : 0.10;
        if (chance(pk2)) topics.push(wpick(['夏の甲子園に出場', '春のセンバツに出場', '夏の甲子園ベスト8', '夏の甲子園ベスト4', '甲子園で準優勝', '甲子園で優勝'], function (x, j) { return [34, 30, 16, 9, 6, row.strong ? 5 : 1][j]; }));
        else if (row.yr >= 2) topics.push(pick(['夏は地方大会ベスト4', '夏は地方大会の決勝で敗退', '秋の地区大会に出場', '夏は地方大会ベスト8', '春季大会で優勝']));
        else if (perf >= 6) topics.push(pick(['1年夏からベンチ入り', '1年秋から' + (c.isP ? '背番号1' : 'レギュラー'), '']));
        if (last && row.yr === 3 && c.star >= 215 && chance(0.45)) topics.push('U-18日本代表');
      } else if (row.type === 'univ') {
        if (row.yr === 1 && perf >= 2 && chance(0.5)) topics.push('1年春からリーグ戦に出場');
        if (chance(0.16)) topics.push('全日本大学選手権に出場');
        else if (chance(0.12)) topics.push('明治神宮大会に出場');
        if (row.yr >= 3 && c.star >= 245 && perf >= 8 && chance(0.4)) topics.push('大学日本代表');
      } else if (row.type === 'corp') {
        if (chance(0.5)) topics.push('都市対抗に出場');
        if (chance(0.3)) topics.push('日本選手権に出場');
        if (row.yr === 1 && perf >= 8 && chance(0.12)) topics.push('都市対抗で若獅子賞');
        if (perf >= 13 && chance(0.2)) topics.push('社会人ベストナイン');
        if (last && c.star >= 255 && chance(0.3)) topics.push('社会人日本代表');
      } else if (row.type === 'indy') {
        if (perf >= 13 && chance(0.35)) topics.push('リーグMVP');
        if (!topics.length && chance(0.4)) topics.push(pick(['NPBファームとの交流戦でアピール', 'リーグ選抜に選ばれる', '後期優勝に貢献']));
      }
      topics = topics.filter(Boolean).slice(0, 3);
      o.topic = topics.join('、');
      out.push(o);
    }
    return { rows: out, hsHR: c.isP ? 0 : Math.round(hsHR * rf(3.4, 4.8) + ri(0, 4)), best: best };
  }

  /* ---------- 1人作る ---------- */
  function genCandidate(opts) {
    opts = opts || {};
    var cat = opts.cat || wpick(CAT_KEYS, function (k) { return CATS[k].mix; });
    var year = opts.year || 2026;
    var isP = opts.kind === 'p' ? true : opts.kind === 'f' ? false : chance(cat === 'corp' || cat === 'indy' ? 0.6 : 0.55);
    var star = opts.star || sampleStar(cat);
    var home = wpick(D.PREFS, function (p) { return p.w; }).n;
    var car = buildCareer(cat, home);
    var c = {
      id: 'c' + Date.now().toString(36) + Math.floor(R() * 1e9).toString(36),
      year: year, cat: cat, catLabel: CATS[cat].label, isP: isP, star: star, tier: tierOf(star),
      home: home, age: car.age, route: car.route, growth: wkey({ early: 25, steady: 50, late: 25 })
    };
    if (star >= 350 && cat === 'hs') c.growth = wkey({ early: 60, steady: 30, late: 10 });
    c.name = genName(home);
    c.birth = genBirth(year, c.age);
    var last = car.last;
    c.team = last.name; c.teamPref = last.pref; c.teamLg = last.lg || '';
    c.grade = cat === 'hs' ? '高校3年' : cat === 'univ' ? '大学4年' : (cat === 'corp' ? '社会人' : (last.label === 'ファーム球団' ? 'ファーム球団' : '独立リーグ')) + car.rows[car.rows.length - 1].yr + '年目';
    c.career = car.stages.map(function (s) { return { label: s.label, name: s.name, pref: s.pref, lg: s.lg || '', note: s.note || '' }; });

    var L, ab, sp, k;
    if (isP) {
      c.throws = chance(0.3) ? '左' : '右';
      c.bats = c.throws === '左' ? (chance(0.9) ? '左' : '右') : wkey({ '右': 70, '左': 28, '両': 2 });
      c.role = cat === 'hs' ? wkey({ SP: 88, RP: 10, CL: 2 }) : wkey({ SP: 62, RP: 27, CL: 11 });
      var rw = c.role === 'SP' ? 'SP' : 'RP';
      c.arche = wkey(P_ARCH_W[rw]);
      c.archeLabel = P_ARCH[c.arche].label;
      c.form = c.arche === 'hensoku' ? wkey({ 'サイドスロー': 70, 'アンダースロー': 18, 'スリークォーター': 12 }) : wkey({ 'オーバースロー': 58, 'スリークォーター': 42 });
      c.pos = 'P'; c.posLabel = '投手'; c.posGroup = '投手';
      var W = P_W[rw], off = {}, base = P_ARCH[c.arche].off, co = P_CAT_OFF[cat];
      for (k in W) off[k] = base[k] + (co[k] || 0) + gauss() * 3.5;
      if (c.throws === '左') { off.velo -= 5; off.brk += 2; off.control += 1; }
      if (c.form === 'アンダースロー') off.velo -= 12;
      if (rw === 'RP') off.stamina -= 22;
      var nsp = spCount(star), est = nsp * 9;
      var build = function (cost) {
        var Lx = starToLevel(star - cost), st = realize(Lx, off, W);
        var minV = c.form === 'アンダースロー' ? 126 : c.form === 'サイドスロー' ? 135 : c.throws === '左' ? 139 : 143;
        if (cat === 'hs') minV -= 2;
        var v = clamp(Math.round(scoreToVelo(st.velo)), minV, 166);
        return { L: Lx, st: st, v: v };
      };
      var b = build(est);
      /* 球種 */
      var nP = b.L < 42 ? ri(2, 3) : b.L < 55 ? (chance(0.7) ? 3 : 4) : b.L < 68 ? wpick([3, 4, 5], function (x) { return [30, 50, 20][x - 3]; }) : ri(4, 5);
      var used = {}, pitches = [];
      var pw = function (p) {
        var w = p.w;
        if (used[p.g]) return 0;
        if (c.arche === 'sanshin' && p.g === 'dr') w *= 2.5;
        if (c.arche === 'gikou' && (p.g === 'ch' || p.g === 'cv' || p.g === 'ct')) w *= 1.8;
        if (c.arche === 'gowan' && (p.g === 'sl' || p.g === 'dr')) w *= 1.6;
        if (c.form === 'サイドスロー' || c.form === 'アンダースロー') { if (p.g === 'dr') w *= 0.15; if (p.g === 'sk' || p.g === 'sl' || p.g === 'sh') w *= 2.2; }
        if (c.throws === '左') { if (p.n === 'スクリュー' || p.g === 'ch') w *= 2; } else if (p.n === 'スクリュー') w = 0;
        return w;
      };
      for (var pi = 0; pi < nP; pi++) {
        var p = wpick(PITCHES, pw); if (!pw(p)) break;
        used[p.g] = 1; pitches.push({ n: p.n, g: p.g, v: 1 });
      }
      var kime = wpick(pitches, function (x) { return x.g === 'dr' ? 4 : x.g === 'sl' ? 3 : x.g === 'ch' ? 2.5 : x.g === 'cv' ? 1.5 : 1; });
      var capO = b.L > 70 ? 6 : 5, guard = 0;
      while (brkScore(pitches) < b.st.brk - 1.5 && guard++ < 60) {
        var tgt = chance(0.45) ? kime : pick(pitches);
        var cap = tgt === kime ? 7 : capO;
        if (tgt.v < cap) tgt.v++;
        else if (pitches.every(function (x) { return x.v >= (x === kime ? 7 : capO); })) break;
      }
      pitches.sort(function (x, y) { return (y === kime) - (x === kime) || y.v - x.v; });
      c.pitches = pitches.map(function (x) { return { n: x.n, v: x.v }; });
      var ctx = { star: star, role: c.role, v: b.v, kimeV: kime.v, hasSlow: pitches.some(function (x) { return x.g === 'ch' || x.g === 'cv'; }) };
      sp = chooseSp(P_SP, nsp, { stuff: b.st.stuff, control: b.st.control, stamina: b.st.stamina, mental: b.st.mental, brk: b.st.brk }, ctx, star);
      b = build(sp.cost);
      /* 丸めた球速と球種に合わせて残りを整える */
      ab = { velo: b.v, stuff: Math.round(b.st.stuff), control: Math.round(b.st.control), stamina: Math.round(b.st.stamina), mental: Math.round(b.st.mental), brk: Math.round(brkScore(pitches)) };
      var model = function () {
        return levelToStar(wavg({ velo: clamp(veloToScore(ab.velo), 18, 99), stuff: ab.stuff, control: ab.control, stamina: ab.stamina, brk: clamp(ab.brk, 18, 99), mental: ab.mental }, W)) + sp.cost;
      };
      var order = ['control', 'stuff', 'mental', 'stamina'], oi = 0; guard = 0;
      while (Math.abs(model() - star) > 1.5 && guard++ < 200) {
        var key = order[oi++ % order.length], d = model() < star ? 1 : -1;
        ab[key] = clamp(ab[key] + d, 18, 99);
      }
      ab.recover = ri(38, 84);
      c.ab = ab; c.sp = sp.list; L = starToLevel(star - sp.cost);
      c.apt = c.role === 'SP' ? { '先発': '◎', '中継ぎ': chance(0.55) ? '○' : '△', '抑え': chance(0.3) ? '△' : '−' }
        : c.role === 'RP' ? { '先発': chance(0.4) ? '○' : '△', '中継ぎ': '◎', '抑え': '○' }
          : { '先発': chance(0.25) ? '△' : '−', '中継ぎ': '○', '抑え': '◎' };
      if ((cat === 'hs' || cat === 'univ') && chance(0.03)) {
        c.twoWay = { meet: clamp(Math.round(L - 6 + gauss() * 5), 25, 90), power: clamp(Math.round(L + 6 + gauss() * 7), 30, 95), run: clamp(Math.round(L + gauss() * 7), 30, 90) };
      }
    } else {
      c.pos = wkey(POS_W); c.posLabel = POS[c.pos].label; c.posGroup = POS[c.pos].group;
      c.arche = wkey(F_ARCH_W[c.pos]); c.archeLabel = F_ARCH[c.arche].label;
      var leftOK = (c.pos === '1B' || POS[c.pos].group === '外野手');
      c.throws = (leftOK && chance(0.22)) ? '左' : '右';
      c.bats = c.throws === '左' ? '左' : wkey({ '右': 52, '左': c.arche === 'speed' || c.arche === 'average' ? 44 : 34, '両': c.arche === 'speed' ? 9 : 3 });
      var FW = F_W, foff = {}, fb = F_ARCH[c.arche].off, po = F_POS_OFF[c.pos], fo = F_CAT_OFF[cat];
      for (k in FW) foff[k] = fb[k] + (po[k] || 0) + (fo[k] || 0) + gauss() * 3.5;
      var fn = spCount(star);
      var fbuild = function (cost) { var Lx = starToLevel(star - cost); return { L: Lx, st: realize(Lx, foff, FW) }; };
      var f0 = fbuild(fn * 9);
      sp = chooseSp(F_SP, fn, f0.st, { star: star, pos: c.pos }, star);
      var f1 = fbuild(sp.cost);
      ab = {}; for (k in FW) ab[k] = Math.round(f1.st[k]);
      var fmodel = function () { return levelToStar(wavg(ab, FW)) + sp.cost; };
      var ford = ['meet', 'power', 'field', 'run', 'arm', 'catchB', 'throwB'], fi = 0, fg = 0;
      while (Math.abs(fmodel() - star) > 1.5 && fg++ < 200) {
        var fk = ford[fi++ % ford.length], fd = fmodel() < star ? 1 : -1;
        ab[fk] = clamp(ab[fk] + fd, 18, 99);
      }
      ab.meetR = clamp(ab.meet + (c.bats === '左' ? ri(0, 4) : ri(-3, 2)), 15, 99);
      ab.meetL = clamp(ab.meet + (c.bats === '左' ? ri(-8, 0) : ri(-1, 5)), 15, 99);
      ab.recover = ri(38, 84);
      c.ab = ab; c.sp = sp.list; L = f1.L;
      c.dandou = (c.arche === 'slugger' || c.arche === 'powerarm')
        ? (ab.power >= 80 ? pick(['アーチスト', 'パワーヒッター']) : ab.power >= 66 ? pick(['高弾道', '高弾道', 'アーチスト']) : '高弾道')
        : c.arche === 'average' ? pick(['ラインドライブ', 'ラインドライブ', '中弾道'])
          : c.arche === 'speed' ? pick(['低弾道', '中弾道', 'ラインドライブ']) : pick(['中弾道', '中弾道', '高弾道', 'ラインドライブ']);
      var subs = [], cand = POS_SUB[c.pos].slice(), ns = c.pos === 'C' ? (chance(0.25) ? 1 : 0) : wpick([0, 1, 2], function (x) { return [35, 45, 20][x]; });
      for (var si = 0; si < ns && cand.length; si++) {
        var sp2 = cand.splice(Math.floor(R() * cand.length), 1)[0];
        subs.push({ pos: POS[sp2].label, v: clamp(ab.field - ri(6, 18), 18, 95) });
      }
      c.subs = subs;
      c.t50 = (7.05 - (ab.run - 30) * 0.0225).toFixed(1);
      c.throwDist = Math.round(82 + (ab.arm - 30) * 0.72);
      c.pop = (2.12 - (ab.arm - 40) * 0.0075).toFixed(2);
    }
    /* 体格 */
    var mh = isP ? 182.5 : POS[c.pos].h;
    if (c.arche === 'slugger' || c.arche === 'gowan') mh += 2; if (c.arche === 'speed') mh -= 1.5;
    c.h = clamp(Math.round(mh + gauss() * 5), 163, 201);
    var adj = isP ? 2 : 3;
    adj += ({ slugger: 9, powerarm: 5, speed: -4, gowan: 4, gikou: -2 }[c.arche] || 0) + (cat === 'hs' ? -3 : cat === 'corp' ? 2 : 0);
    c.w = clamp(Math.round((c.h - 100) * 0.93 + adj + gauss() * 4.5), 60, 120);

    var tl = buildTimeline(c, car, L);
    c.timeline = tl.rows; c.hsHR = tl.hsHR; c._best = tl.best; c._hsStrong = car.hs.strong; c._L = L;
    c.proj = projection(c);
    c.ref = nearestRef(c);
    describe(c);
    c.nick = '';
    return c;
  }

  function projection(c) {
    if (c.star >= 400) return '全球団が1位で入札してもおかしくない';
    if (c.star >= 350) return '1位で複数球団の競合が確実';
    if (c.star >= 300) return '1位指名が濃厚（競合の可能性）';
    var s = c.star + { hs: 40, univ: 0, corp: -25, indy: -10 }[c.cat];
    if (s >= 270) return '1位候補';
    if (s >= 245) return '1位〜2位';
    if (s >= 225) return '2位〜3位';
    if (s >= 205) return '3位〜5位';
    return '下位〜育成';
  }
  function nearestRef(c) {
    var best = null, bestAny = null, bestPro = null;
    D.REFS.forEach(function (r) {
      var d = Math.abs(r[2] - c.star), o = { d: d, name: r[0], desc: r[1], star: r[2] };
      if (r[3] === 'pro') { if (!bestPro || d < bestPro.d) bestPro = o; return; }
      if (r[3] === c.cat && (!best || d < best.d)) best = o;
      if (!bestAny || d < bestAny.d) bestAny = o;
    });
    var out = [];
    if (best && best.d <= 15) out.push(best); else if (bestAny && bestAny.d <= 15) out.push(bestAny);
    if (c.star >= 300 && bestPro) out.push(bestPro);
    if (!out.length) out.push(bestAny || bestPro);
    return out.map(function (x) { return { name: x.name, desc: x.desc, star: x.star }; });
  }

  /* ---------- 特徴・強みと説明文 ---------- */
  function describe(c) {
    var a = c.ab, S = [], I = [], L = c._L, hand = c.throws + '腕';
    var teamDisp = c.team;
    if (c.isP) {
      var kime = c.pitches[0], others = c.pitches.slice(1).map(function (p) { return p.n; });
      var vs = veloToScore(a.velo);
      if (a.velo >= 155) S.push([vs - L + 6, '最速' + a.velo + 'km/hの剛速球', 'velo']);
      else if (a.velo >= 150) S.push([vs - L + 4, '最速' + a.velo + 'km/hのストレート', 'velo']);
      else if (a.velo >= 145 && c.throws === '左') S.push([vs - L + 6, '左腕から最速' + a.velo + 'km/h', 'velo']);
      if (a.stuff >= 70 || a.stuff - L >= 7) S.push([a.stuff - L + 2, '打者の手元で伸び、空振りを奪えるストレートの質', 'stuff']);
      if (a.control >= 70 || a.control - L >= 8) S.push([a.control - L + 2, '四隅に投げ分ける制球力', 'control']);
      if (kime.v >= 5) S.push([kime.v * 3 - 6, '決め球の' + kime.n + '（変化量' + kime.v + '）', 'brk']);
      else if (kime.v >= 4) S.push([2, '勝負球に使える' + kime.n, 'brk']);
      if (c.pitches.length >= 5) S.push([3, c.pitches.length + '種類の変化球を投げ分ける引き出しの多さ']);
      if (c.role === 'SP' && a.stamina >= 68) S.push([a.stamina - L, '終盤まで球威が落ちないスタミナ', 'stamina']);
      if (a.mental >= 68) S.push([a.mental - L - 2, 'ピンチで崩れないマウンド度胸', 'mental']);
      if (c.h >= 188) S.push([4, c.h + 'cmの長身から投げ下ろす角度']);
      if (c.form === 'サイドスロー' || c.form === 'アンダースロー') S.push([5, '打者がタイミングを取りづらい' + c.form]);
      if (c.twoWay) S.push([9, '打者としても非凡な二刀流の素質']);
      if (c.throws === '左' && S.length < 2) S.push([1, '左打者に強い貴重な左腕']);
      [['stuff', '球の強さ'], ['control', '制球のよさ'], ['brk', '変化球のキレ'], ['mental', '気持ちの強さ'], ['stamina', '投げるスタミナ']].forEach(function (x) {
        if (a[x[0]] - L >= 2 && !S.some(function (y) { return y[2] === x[0]; })) S.push([a[x[0]] - L - 12, x[1], x[0]]);
      });
      if (!S.length) S.push([-20, 'まとまりのある投球フォーム']);
      if (a.control <= 46 || a.control - L <= -9) I.push('四球から崩れる制球の波');
      if (c.role === 'SP' && a.stamina <= 46) I.push('長いイニングを投げるスタミナ');
      if (a.brk - L <= -9 || kime.v <= 2) I.push('変化球の精度');
      if (a.velo < 144 && c.throws === '右' && c.form !== 'アンダースロー') I.push('ストレートの球速');
      if (a.mental <= 42) I.push('走者を背負ったときの粘り');
      if (c.cat === 'hs' && c.w <= c.h - 108) I.push('プロで1年間投げるための体づくり');
      if (!I.length) I.push(c.cat === 'corp' && c.age >= 25 ? '年齢的な伸びしろ' : c.role !== 'SP' ? '連投が続いたときの安定感' : { hs: '上のレベルの打者と対戦した経験の少なさ', univ: '1年間ローテーションを守り抜く体力', corp: '球威をもう一段上げること', indy: '年間を通した安定感' }[c.cat]);
    } else {
      if (a.power >= 75) S.push([a.power - L + 3, c.cat === 'hs' && c.hsHR >= 30 ? '高校通算' + c.hsHR + '本塁打の長打力' : 'スタンド上段まで運ぶ長打力', 'power']);
      else if (a.power >= 64) S.push([a.power - L, 'ツボに来れば一発のあるパンチ力', 'power']);
      if (a.meet >= 70) S.push([a.meet - L + 3, '広角に打ち分けるバットコントロール', 'meet']);
      else if (a.meet >= 60) S.push([a.meet - L, '三振が少なく確実性の高い打撃', 'meet']);
      if (a.run >= 78) S.push([a.run - L + 1, '50m' + c.t50 + '秒の俊足', 'run']);
      else if (a.run >= 68) S.push([a.run - L - 2, '一塁到達が速く、次の塁を狙える脚', 'run']);
      if (a.arm >= 78) S.push([a.arm - L + 1, c.pos === 'C' ? '二塁送球' + c.pop + '秒の強肩' : '遠投' + c.throwDist + 'mの強肩', 'arm']);
      else if (a.arm >= 68) S.push([a.arm - L - 2, '送球の強さと正確さ', 'arm']);
      if (a.field >= 70) S.push([a.field - L + 1, c.pos === 'C' ? '投手を引っ張るリードとキャッチング' : c.posGroup === '外野手' ? '打球判断がよく守備範囲の広い外野守備' : '守備範囲の広さと球際の強さ', 'field']);
      if (a.catchB >= 72) S.push([a.catchB - L - 2, '堅実なグラブさばき']);
      if (c.subs.length >= 2) S.push([2, '複数のポジションを守れる器用さ']);
      if (c.bats === '両') S.push([4, '貴重なスイッチヒッター']);
      [['meet', 'ミートのうまさ'], ['power', 'パンチ力'], ['run', '脚力'], ['arm', '肩の強さ'], ['field', '守備の安定感']].forEach(function (x) {
        if (a[x[0]] - L >= 2 && !S.some(function (y) { return y[2] === x[0]; })) S.push([a[x[0]] - L - 12, x[1], x[0]]);
      });
      if (!S.length) S.push([-20, '大きな穴のないバランスのよさ']);
      if (a.meet <= 45 || a.meet - L <= -8) I.push('変化球への対応と打撃の確実性');
      if (a.power <= 42) I.push('長打力の物足りなさ');
      if (a.run <= 42) I.push('脚力');
      if (a.field - L <= -10 || a.field <= 42) I.push('守備の安定感');
      if (a.arm <= 44) I.push('肩の強さ');
      if (!I.length) I.push(c.cat === 'hs' ? '木製バットへの対応' : 'プロの速球と変化球への対応');
    }
    S.sort(function (x, y) { return y[0] - x[0]; });
    c.strengths = S.slice(0, 4).map(function (x) { return x[1]; });
    c.issues = I.slice(0, 2);

    /* 説明文 */
    var p1, p2;
    var body = c.h + 'cm' + c.w + 'kg';
    if (c.isP) {
      var k0 = c.pitches[0], rest = c.pitches.slice(1).map(function (p) { return p.n; });
      var style = {
        honkaku: 'ストレートでも変化球でもカウントを取れ、先発の柱を任せられる。',
        gowan: '力で押し込む投球が持ち味で、短いイニングなら球威はすでに上のレベルでも通用する。',
        gikou: '球速表示よりも打ちづらく、ストライク先行でテンポよく打たせて取る。',
        sanshin: '追い込んでからの決め球で空振りを奪え、奪三振の多さが目を引く。',
        hensoku: '独特の腕の振りで打者のタイミングを外し、短いイニングでも長いイニングでも使える。',
        tough: '球数が増えても球威が落ちず、1試合を最後まで任せられる。'
      }[c.arche];
      p1 = teamDisp + 'の' + hand + '。' + body + 'の体から、' + c.form + 'で最速' + a.velo + 'km/hのストレートを投げ込む' + c.archeLabel + 'だ。' +
        '変化球は' + k0.n + 'が決め球' + (rest.length ? 'で、' + rest.join('、') + 'を交える。' : '。') + style +
        (c.twoWay ? '打っても中軸を任される二刀流で、野手としての評価も高い。' : '');
    } else {
      var st2 = {
        slugger: 'フルスイングで長打を量産する長距離砲で、' + (c.cat === 'hs' && c.hsHR >= 20 ? '高校通算' + c.hsHR + '本塁打。' : '打球の飛距離は同世代で群を抜く。'),
        average: '広角に打ち分けるバットコントロールが光る巧打者で、追い込まれてからも簡単には三振しない。',
        speed: '50m' + c.t50 + '秒の脚で内野安打と盗塁を稼ぐリードオフマン。塁に出れば一気に得点圏まで進む。',
        defense: '守備でお金を取れる選手で、難しい打球も簡単にさばいてみせる。',
        allround: '走攻守のどこにも大きな穴がなく、試合に出続けて数字を残せる。',
        powerarm: '強肩とパンチ力を兼ね備え、攻守の両方で試合の流れを変えられる。'
      }[c.arche];
      var def = c.pos === 'C' ? '二塁送球は' + c.pop + '秒。' : c.posGroup === '外野手' ? '遠投は' + c.throwDist + 'm。' : '';
      p1 = teamDisp + 'の' + c.posLabel + '。' + body + '、' + c.throws + '投' + c.bats + '打。' + st2 + def +
        (c.subs.length ? c.subs.map(function (s) { return s.pos; }).join('と') + 'も守れる。' : '');
    }
    var re = /甲子園|代表|首位打者|本塁打|防御率|最多|MVP|ベストナイン|若獅子|盗塁王/, seen = {}, notable = [];
    c.timeline.forEach(function (r) {
      if (!r.topic) return;
      r.topic.split('、').forEach(function (t) { if (re.test(t)) { seen[t] = r.lab; } });
    });
    Object.keys(seen).forEach(function (t) { notable.push(seen[t] + (/年目$/.test(seen[t]) ? 'に' : '時に') + t); });
    var hist = notable.length ? notable.slice(-2).join('、') + '。' : '';
    var bestTxt = c._best ? c._best.lab + 'には' + c._best.text + 'を残した。' : '';
    var outlook;
    if (c.star >= 400) outlook = '数十年に一人の素材で、1年目からタイトル争いに加わってもおかしくない。';
    else if (c.star >= 350) outlook = '完成度と将来性を併せ持つ10年に一度の逸材で、1年目から主力として計算できる。';
    else if (c.star >= 300) outlook = '開幕から1軍の戦力として計算できる即戦力だ。';
    else if (c.star >= 250) outlook = '1〜2年目から1軍に絡める力がある。';
    else if (c.star >= 200) outlook = '2〜3年後に主力へ育つ姿を描ける将来性型だ。';
    else outlook = '時間はかかるが、化ければ大きい素材型だ。';
    p2 = GROWTH[c.growth].text + hist + bestTxt + '課題は' + c.issues[0].replace(/。$/, '') + '。' + outlook + '指名の見立ては「' + c.proj + '」。';
    c.report = [p1, p2];
    delete c._best;
  }

  /* ---------- 異名 ---------- */
  function slotOf(c) {
    if (c.isP) return c.throws + '腕';
    if (c.pos === 'C') return '捕手';
    if (c.pos === 'SS') return '遊撃手';
    if ((c.arche === 'slugger' || c.arche === 'powerarm') && c.ab.power >= 62) return 'スラッガー';
    return c.posGroup;
  }
  function areaOf(c) {
    if (c.cat === 'univ') {
      var m = { '東京六大学': '六大学', '東都': '東都', '首都': '首都', '関西学生': '関西学生', '関西六大学': '関西', '阪神大学': '関西', '近畿学生': '関西', '京滋大学': '関西', '仙台六大学': '東北', '北東北大学': '東北', '南東北大学': '東北', '愛知大学': '愛知', '東海地区大学': '東海地区', '福岡六大学': '九州', '九州六大学': '九州', '九州地区大学': '九州', '中国地区大学': '中国地区', '広島六大学': '中国地区', '四国地区大学': '四国', '北陸大学': '北陸', '北海道学生': '北海道', '札幌学生': '北海道', '関甲新学生': '関甲新', '神奈川大学': '神奈川', '東京新大学': '東京新', '千葉県大学': '千葉' };
      return m[c.teamLg] || prefObj(c.teamPref).r;
    }
    if (c.cat === 'indy') return { '四国アイランドリーグplus': '四国IL', 'ルートインBCリーグ': 'BCリーグ', '日本海リーグ': '日本海リーグ', '九州アジアリーグ': '九州アジアリーグ', '関西独立リーグ': '関西独立リーグ', '北海道フロンティアリーグ': '北海道FL', 'NPBファーム参加球団': 'ファーム' }[c.teamLg] || '独立リーグ';
    var r = prefObj(c.teamPref).r;
    return r === '近畿' ? '関西' : r === '中国' ? '中国地区' : r;
  }
  function nickOptions(c, rankInCat, used) {
    var o = [], a = c.ab, slot = slotOf(c), catN = CATS[c.cat].nick, ks = prefObj(c.teamPref).k, k = pick(ks);
    var add = function (w, s) { if (s && !used[s]) o.push([w, s]); };
    var hsBonus = c.cat === 'hs' ? 35 : c.cat === 'indy' ? 30 : 0, s = c.star + hsBonus;
    if (s >= 235) add(rankInCat === 1 ? 9 : 3, catN + 'No.1' + slot);
    if ((c.cat === 'hs' || c.cat === 'univ') && s >= 262) add(2, '世代No.1' + slot);
    if (c.cat !== 'indy' && rankInCat >= 2 && rankInCat <= 3 && s >= 235) add(3, catN + 'BIG3の一角');
    if (c.cat !== 'indy' && rankInCat === 4 && s >= 235) add(3, pick([catN + 'BIG4の一角', catN + '四天王の一人']));
    if (s >= 215) add(4, areaOf(c) + '屈指の' + (c.cat === 'univ' && c.isP ? slot : c.cat === 'hs' ? slot : slot));
    /* 土地の名前＋たとえ */
    var fig = [];
    if (c.isP) {
      if (c.throws === '右' && c.h >= 186 && a.velo >= 148) fig.push('ダルビッシュ');
      if (a.velo >= 154) fig.push('剛腕');
      if (c.arche === 'sanshin' || (c.pitches[0].v >= 5)) fig.push('ドクターK');
      if (a.stamina >= 72) fig.push('鉄腕');
      if (c.twoWay) fig.push('大谷', '二刀流');
      if (c.throws === '左' && c.h >= 187) fig.push('ランディ');
    } else {
      if ((c.arche === 'slugger' || c.arche === 'powerarm') && a.power >= 68) fig.push('ゴジラ', '大砲'), (c.cat === 'hs' && fig.push('怪童'));
      if (a.run >= 78) fig.push('韋駄天', 'スピードスター');
      if (a.meet >= 68) fig.push('安打製造機'), (c.bats === '左' && fig.push('イチロー'));
      if (c.arche === 'defense' && (c.pos === 'SS' || c.pos === '2B')) fig.push('牛若丸');
      if (c.pos === 'C' && a.arm >= 75) fig.push('バズーカ');
      if (c.w >= 96) fig.push('ジャイアン');
    }
    if (fig.length) add(5, k + pick(fig));
    /* 二世 */
    var ni = [];
    if (c.isP) {
      if (c.throws === '右') {
        if (a.velo >= 156) ni.push('佐々木朗希二世');
        if (c.h >= 188) ni.push('ダルビッシュ二世');
        if (c.arche === 'honkaku' || c.arche === 'tough') ni.push('山本由伸二世', '松坂二世', 'マー君二世');
        if (c.arche === 'sanshin' && c.pitches.some(function (p) { return p.n === 'フォーク'; })) ni.push('千賀二世');
        if (c.arche === 'gikou') ni.push('上原二世');
        if (c.role === 'CL') ni.push('藤川球児二世', '大魔神二世');
        if (c.form === 'アンダースロー') ni.push('渡辺俊介二世');
      } else {
        if (a.velo >= 150) ni.push('菊池雄星二世');
        if (c.arche === 'gikou') ni.push('和田毅二世', '山本昌二世');
        if (c.arche === 'sanshin') ni.push('杉内二世');
        if (c.role === 'CL') ni.push('松井裕樹二世');
        ni.push('今永二世', '宮城二世');
      }
      if (c.twoWay) ni.push('大谷二世');
    } else {
      var big = a.power >= 66, Lb = c.bats === '左';
      if (c.pos === 'C') { if (a.arm >= 74) ni.push('甲斐二世'); if (big) ni.push(Lb ? '阿部二世' : '城島二世'); if (a.meet >= 62) ni.push(Lb ? '森友哉二世' : '古田二世'); }
      else if (c.arche === 'slugger' || c.arche === 'powerarm') { ni.push.apply(ni, Lb ? ['村上宗隆二世', 'ゴジラ二世', '筒香二世'] : ['岡本和真二世', '中田翔二世']); if (c.w >= 98) ni.push('おかわり二世'); }
      else if (c.arche === 'speed') { ni.push('周東二世'); if (c.posGroup === '外野手') ni.push('近本二世', '赤星二世'); if (Lb && a.meet >= 62) ni.push('イチロー二世'); }
      else if (c.arche === 'average') { ni.push.apply(ni, Lb ? ['吉田正尚二世', '近藤健介二世', '青木宣親二世'] : ['牧二世', '内川二世']); if (c.pos === 'SS') ni.push('坂本二世'); }
      else if (c.arche === 'defense') { if (c.pos === 'SS') ni.push('源田二世', '宮本慎也二世'); if (c.pos === '2B') ni.push('菊池涼介二世'); if (a.arm >= 74) ni.push('今宮二世'); }
      else { if (a.power >= 66 && a.run >= 66) ni.push('柳田二世'); if (c.pos === '2B') ni.push('山田哲人二世'); if (c.pos === 'SS') ni.push('坂本二世'); if (!Lb && c.posGroup === '外野手') ni.push('鈴木誠也二世'); }
    }
    if (ni.length) add(3, pick(ni));
    /* ひとことで表す呼び名 */
    var de = [];
    if (c.isP) {
      if (a.velo >= 148) de.push('最速' + a.velo + 'キロ' + slot);
      if (c.h >= 188) de.push(c.h + 'センチの大型' + slot);
      if (a.control >= 75) de.push('精密機械');
      if (c.arche === 'sanshin' && c.pitches[0].v >= 5) de.push('ドクターK');
      if (c.role !== 'SP' && c._L >= 52) de.push('ミスターゼロ');
      if (c.form === 'アンダースロー') de.push('サブマリン');
      if (c.form === 'サイドスロー' && c.throws === '左') de.push('変則左腕');
      if (c.arche === 'gowan' && a.control <= 46) de.push('未完の大器');
      if (c.star < 215 && c.cat !== 'hs') de.push('素材型' + slot);
      if (c.twoWay) de.push('二刀流');
      if (c.cat === 'hs' && c.star >= 215) de.push('超高校級' + slot);
      if (a.stamina >= 75) de.push('鉄腕');
    } else {
      if (c.pos === 'SS' && c.h >= 182) de.push('大型遊撃手');
      if (c.pos === 'C' && a.arm >= 68 && a.power >= 58) de.push('強肩強打の捕手');
      if (c.arche === 'speed') de.push('俊足巧打のリードオフマン');
      if (c.arche === 'slugger' && a.meet <= 48) de.push('ロマン砲');
      if (a.power >= 75) de.push('和製大砲');
      if (a.meet >= 72) de.push('安打製造機');
      if (a.run >= 82) de.push('スピードスター');
      if (c.arche === 'defense' && a.field >= 68) de.push('守備職人');
      if (c.star < 215 && c.h >= 183) de.push('未完の大器');
      if (c.cat === 'hs' && c.arche === 'slugger' && c.star >= 210) de.push('超高校級スラッガー');
      if (c.arche === 'average' && a.meet >= 68) de.push('天才打者');
      if (c.arche === 'allround') de.push('三拍子そろった' + c.posGroup);
    }
    if (c.star < 215 && !c._hsStrong && (c.cat === 'hs' || c.cat === 'indy')) de.push('隠し玉');
    if (de.length) add(4, pick(de));
    return o;
  }
  function makeNick(c, rankInCat, used) {
    var ks = prefObj(c.teamPref).k, i, s;
    if (c.star >= 400) {
      var opts = ks.map(function (k) { return k + '怪物'; });
      if (c.cat === 'hs') opts.unshift('令和の怪物', '令和の怪物');
      if (c.cat === 'univ') opts.push('神宮の怪物');
      if (c.cat === 'corp') opts.push('都市対抗の怪物');
      if (c.cat === 'indy') opts.push('独立リーグの怪物');
      for (i = 0; i < 12; i++) { s = pick(opts); if (!used[s]) return s; }
      return pick(ks) + '怪物';
    }
    for (i = 0; i < 6; i++) {
      var o = nickOptions(c, rankInCat, used);
      if (o.length) return wpick(o, function (x) { return x[0]; })[1];
    }
    return areaOf(c) + 'の' + (c.isP ? '好' + c.throws + '腕' : '好' + c.posGroup);
  }
  function assignNicks(list) {
    var sorted = list.slice().sort(function (a, b) { return b.star - a.star; }), used = {}, rk = {};
    sorted.forEach(function (c) {
      rk[c.cat] = (rk[c.cat] || 0) + 1;
      c.nick = makeNick(c, rk[c.cat], used);
      used[c.nick] = 1;
      delete c._hsStrong; delete c._L;
    });
  }

  /* ---------- まとめて作る ---------- */
  function generate(opts) {
    opts = opts || {};
    var n = clamp(opts.count || 12, 1, 60), cats = (opts.cats && opts.cats.length) ? opts.cats : CAT_KEYS, out = [];
    for (var i = 0; i < n; i++) {
      var cat = wpick(cats, function (k) { return CATS[k].mix; });
      out.push(genCandidate({ cat: cat, year: opts.year, kind: opts.kind }));
    }
    assignNicks(out);
    out.sort(function (a, b) { return b.star - a.star; });
    return out;
  }

  return {
    CATS: CATS, CAT_KEYS: CAT_KEYS, generate: generate, genCandidate: genCandidate, assignNicks: assignNicks,
    tierOf: tierOf, rank: rank, levelToStar: levelToStar, starToLevel: starToLevel, setRandom: setRandom, seeded: seeded, sampleStar: sampleStar
  };
});
