/* ドラフト候補メーカー: 採用した選手の人生ストーリー（第2版）
   球歴・年齢ごとの成績・成長のしかたをもとに、生い立ちから引退後までを長い文章にする。
   言い回しは story-b1.js〜story-b6.js に入っている。同じ選手・同じ番号なら、いつも同じ文章になる。
   ドラフト以降は入団メモ（球団・順位・年）に合わせて組み立てる。プロ入り後はすべて想像。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var B = {};
    ['1', '2', '3', '4', '5', '6', '7', '8'].forEach(function (n) { Object.assign(B, require('./story-b' + n + '.js')); });
    module.exports = factory(require('./data2.js'), B);
  } else root.DraftStory = factory(root.DRAFT_DATA, root.STORY_BANK || {});
})(typeof self !== 'undefined' ? self : this, function (D, BANK) {
  'use strict';

  /* 見出しの最後が「+」のものは、同じ名前の見出しに足す */
  Object.keys(BANK).forEach(function (k) { if (/\+$/.test(k)) { var b = k.slice(0, -1); BANK[b] = (BANK[b] || []).concat(BANK[k]); delete BANK[k]; } });

  /* ---------- 乱数（選手と番号から決まる） ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function Rng(seed) {
    var a = hash(seed) || 1;
    var r = function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    var o = {
      r: r,
      ri: function (x, y) { return x + Math.floor(r() * (y - x + 1)); },
      rf: function (x, y) { return x + r() * (y - x); },
      pick: function (arr) { return arr[Math.floor(r() * arr.length)]; },
      chance: function (p) { return r() < p; },
      gauss: function () { var u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      wkey: function (obj) { var ks = Object.keys(obj), t = 0, i; for (i = 0; i < ks.length; i++) t += obj[ks[i]]; var x = r() * t; for (i = 0; i < ks.length; i++) { x -= obj[ks[i]]; if (x <= 0) return ks[i]; } return ks[ks.length - 1]; }
    };
    return o;
  }
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- 文を作る ---------- */
  function fill(t, ctx, rg) {
    var re = /\{([^{}]*)\}/, m, guard = 0;
    while ((m = re.exec(t)) && guard++ < 300) {
      var b = m[1], rep;
      if (b.charAt(0) === '#') { var ab = b.slice(1).split('-'); rep = String(rg.ri(+ab[0], +ab[1])); }
      else if (b.indexOf('|') >= 0) {
        /* 「P:」「F:」で始まる選択肢は、投手・野手のどちらかだけで使う */
        var alts = b.split('|').filter(function (z) { return !/^[PF]:/.test(z) || z.charAt(0) === ctx.role; });
        rep = alts.length ? rg.pick(alts).replace(/^[PF]:/, '') : '';
      } else if (/^[PF]:/.test(b)) rep = b.charAt(0) === ctx.role ? b.slice(2) : '';
      else if (b in ctx) rep = String(ctx[b]);
      else rep = b;
      t = t.slice(0, m.index) + rep + t.slice(m.index + m[0].length);
    }
    return t;
  }
  function Teller(ctx) {
    var used = {}, miss = {};
    var say = function (rg, key, extra) {
      var arr = BANK[key];
      if (!arr || !arr.length) { miss[key] = 1; return ''; }
      var u = used[key] || (used[key] = []);
      if (u.length >= arr.length) u.length = 0;
      var free = [], i; for (i = 0; i < arr.length; i++) if (u.indexOf(i) < 0) free.push(i);
      var k = rg.pick(free); u.push(k);
      var cx = ctx;
      if (extra) { cx = Object.create(ctx); for (var e in extra) cx[e] = extra[e]; }
      return fill(arr[k], cx, rg);
    };
    say.miss = miss;
    return say;
  }
  /* ---------- 成績の行を読む ---------- */
  function parseLine(line) {
    var m, o = { none: true };
    if ((m = /^(\d+)試合 (\d+)勝(\d+)敗(?: (\d+)セーブ)? 防御率([\d.]+) (\d+)回(?:(\d)\/3)? (\d+)奪三振 最速(\d+)km\/h/.exec(line))) {
      return { p: true, g: +m[1], w: +m[2], l: +m[3], sv: +(m[4] || 0), era: +m[5], eraS: m[5], ip: m[6] + '回' + (m[7] ? m[7] + '/3' : ''), so: +m[8], v: +m[9] };
    }
    if ((m = /^(\d+)試合 打率(\.\d+|1\.000) (\d+)本塁打 (\d+)打点 (\d+)盗塁/.exec(line))) {
      return { f: true, g: +m[1], avg: +m[2], avgS: m[2], hr: +m[3], rbi: +m[4], sb: +m[5] };
    }
    if ((m = /最速(\d+)km\/h/.exec(line))) { o.v = +m[1]; o.chujiku = /中軸/.test(line); }
    if ((m = /^(.+)で(\d)番を打つ/.exec(line))) { o.posJr = m[1]; o.order = m[2]; }
    return o;
  }
  function pline(L) { return L.g + '試合に登板して' + L.w + '勝' + L.l + '敗' + (L.sv ? '、' + L.sv + 'セーブ' : '') + '、防御率' + L.eraS + '、' + L.so + '奪三振'; }
  function bline(L) { return L.g + '試合で打率' + L.avgS + (L.hr ? '、' + L.hr + '本塁打' : '') + '、' + L.rbi + '打点' + (L.sb >= 2 ? '、' + L.sb + '盗塁' : ''); }
  function toneOf(L, k) {
    if (L.p) return L.era <= (k === 'hs' ? 1.6 : 2.1) ? 'good' : L.era >= 3.9 ? 'bad' : 'mid';
    if (L.f) { var hi = k === 'hs' ? 0.4 : 0.33, lo = k === 'hs' ? 0.28 : 0.225; return L.avg >= hi ? 'good' : L.avg <= lo ? 'bad' : 'mid'; }
    return 'mid';
  }
  /* 出来事を「〜した」の形にする */
  function clauseOf(t) {
    if (/選ばれる$/.test(t)) return t.replace(/選ばれる$/, '選ばれた');
    if (/選出$/.test(t)) return t + 'された';
    if (/(出場|参加|昇格|貢献|アピール|プレー|進出|優勝|敗退|離脱|ベンチ入り)$/.test(t)) return t + 'した';
    if (/誘い$/.test(t)) return t + 'を受けた';
    if (/準優勝$/.test(t)) return t + 'を果たした';
    if (/ベスト\d$/.test(t)) return t + 'まで勝ち進んだ';
    if (/自由契約$/.test(t)) return t + 'となった';
    if (/届かず$/.test(t)) return t.replace(/届かず$/, '届かなかった');
    if (/背番号1$/.test(t)) return t + 'を背負った';
    if (/レギュラー$/.test(t)) return t + 'をつかんだ';
    if (/若獅子賞$/.test(t)) return t + 'を受賞した';
    if (/(新人賞|週間MVP|日本代表)$/.test(t)) return t + 'に選ばれた';
    if (/2年目$/.test(t)) return t + 'を過ごした';
    return t + 'に輝いた';
  }
  var TITLE_RE = /^(最優秀防御率|リーグ最多勝|ベストナイン|首位打者|リーグ最多本塁打|リーグ最多奪三振|最多勝|最多セーブ|本塁打王|盗塁王)$/;

  /* ---------- 球歴を整理する ---------- */
  function kindOfStage(s) { return s.k || ({ '中学': 'jr', '高校': 'hs', '大学': 'univ', '社会人': 'corp', '独立リーグ': 'indy', 'ファーム球団': 'indy' }[s.label] || 'indy'); }
  function kindOfRow(r) { return r.k || (/^中/.test(r.lab) ? 'jr' : /^高/.test(r.lab) ? 'hs' : /^大/.test(r.lab) ? 'univ' : /^社会人/.test(r.lab) ? 'corp' : 'indy'); }
  function stagesOf(c) {
    var st = c.career.map(function (s) { return { k: kindOfStage(s), name: s.name, pref: s.pref, lg: s.lg || '', note: s.note || '', label: s.label, rows: [] }; });
    var i = 0;
    c.timeline.forEach(function (r) {
      var k = kindOfRow(r);
      while (i < st.length - 1 && !(st[i].name === r.team && st[i].k === k)) { if (st[i].rows.length || st[i].name !== r.team) i++; else break; }
      st[i].rows.push(r);
    });
    return st;
  }
  function isStrongHS(name, pref) {
    var n = name.replace(/高$/, '');
    if ((D.HS_STAR || []).some(function (x) { return x[0] === n; })) return true;
    return ((D.HS || {})[pref] || []).slice(0, 3).indexOf(n) >= 0;
  }
  var JRT = {
    '北海道': ['北海道日本ハムファイターズジュニア'], '東北': ['東北楽天ゴールデンイーグルスジュニア'],
    '関東': ['読売ジャイアンツジュニア', '東京ヤクルトスワローズジュニア', '横浜DeNAベイスターズジュニア', '埼玉西武ライオンズジュニア', '千葉ロッテマリーンズジュニア'],
    '北信越': ['読売ジャイアンツジュニア', '中日ドラゴンズジュニア', '東京ヤクルトスワローズジュニア'], '東海': ['中日ドラゴンズジュニア'],
    '近畿': ['阪神タイガースジュニア', 'オリックス・バファローズジュニア'], '中国': ['広島東洋カープジュニア'],
    '四国': ['阪神タイガースジュニア', '広島東洋カープジュニア', 'オリックス・バファローズジュニア'], '九州': ['福岡ソフトバンクホークスジュニア']
  };
  var DADS = '誠 浩二 健一 和也 直樹 秀樹 隆 剛 学 雅之 達也 修 哲也 康弘 正人 浩 智之 大介 英樹 洋平'.split(' ');
  var MOMS = '美香 由美 恵子 智子 裕子 真由美 直美 久美子 陽子 明美 香織 千春 幸恵 典子 麻衣 瞳 理恵 綾子 美穂 和美'.split(' ');
  var FNAME = {
    en: ['マイケル デビッド ジェームズ ロバート ポール マーク スティーブン ダニエル', 'サラ エミリー ジェニファー リサ メアリー グレース アンナ'],
    af: ['エマニュエル サミュエル クワメ チディ オルミデ ジョセフ マイケル', 'グレース ブレッシング アマ エスター メアリー ジョイ'],
    es: ['カルロス ホセ アントニオ ルイス ペドロ マヌエル リカルド', 'マリア アナ カルメン ルシア ロサ パトリシア'],
    fr: ['ママドゥ イブラヒム ムサ ジャン ピエール セク', 'ファトゥ アミナタ マリー ソフィー アイシャ'],
    ph: ['ホセ ラモン エドガー マリオ', 'マリア グレース ジョイ ローズ マリセル'],
    me: ['アリ レザ ハッサン オマール メフメト ラジ サンジャイ', 'ファティマ レイラ ザーラ プリヤ アイシェ ナディア'],
    eu: ['トーマス マルコ アンドレイ ペーター セルゲイ', 'アンナ エレーナ ソフィア ナターリヤ ユリア'],
    ko: ['ソンミン ジフン ヨンス', 'ミヨン ジヘ スジン ヘジン ウンジュ'], zh: ['ウェイ ジェン ハオ', 'メイリン リーファ シュウラン ユーチン'],
    as: ['ソムチャイ ミン アグス ブディ', 'ノイ フオン ラン シティ デウィ']
  };
  function fnameKey(r) {
    if (/ナイジェリア|ガーナ|ジャマイカ|ケニア/.test(r.country)) return 'af';
    return { '英語': 'en', 'スペイン語': 'es', 'ポルトガル語': 'es', 'フランス語': 'fr', 'タガログ語': 'ph', '韓国語': 'ko', '中国語': 'zh', 'タイ語': 'as', 'ベトナム語': 'as', 'インドネシア語': 'as', 'ドイツ語': 'eu', 'イタリア語': 'eu', 'ロシア語': 'eu' }[r.lang] || 'me';
  }
  var DADJOB = '会社員 トラックの運転手 市役所の職員 工場勤務 大工 消防士 高校の教員 農家 料理人 電気工事の職人 営業マン 漁師 鉄道会社の社員 自動車整備士 銀行員 警察官'.split(' ');
  var DADJOB_F = '英会話の講師 貿易会社の社員 工場勤務 料理人 エンジニア 飲食店の経営者 自動車関連の会社員 大学の研究者'.split(' ');
  var MOMJOB = '看護師 パート勤務 保育士 事務員 介護職員 美容師 スーパーの店員 小学校の教員 専業主婦 栄養士 薬局勤務'.split(' ');
  var surname = function (rg, not) { for (var i = 0; i < 20; i++) { var s = rg.pick(D.SURNAMES)[0]; if ((not || []).indexOf(s) < 0) return s; } return '高木'; };

  /* ---------- 選手ごとの決まりごと ---------- */
  function baseCtx(c, salt, Y, st) {
    var rg = Rng(c.id + '|' + salt + '|base'), x = {}, P = c.isP, dy = Y - c.year;
    var ro = c.roots || null, last = st[st.length - 1], hsSt = st.filter(function (s) { return s.k === 'hs' || s.k === 'ohs'; })[0] || st[1] || st[0];
    x.sei = c.name.sei; x.mei = c.name.mei; x.home = c.home; x.A = c.age; x.dy = Y;
    x.by = c.birth.y + dy; x.bm = c.birth.m; x.bd = c.birth.d; x.h = c.h;
    x.role = P ? 'P' : 'F';
    x.tool = P ? 'グラブ' : 'バット'; x.mound = P ? 'マウンド' : '打席'; x.act = P ? '投げる' : '打つ'; x.actN = P ? '投球' : '打撃';
    x.foe = P ? '打者' : '投手'; x.moundAct = P ? '登板' : '打席'; x.better = P ? '自分より速い球を投げる' : '自分より遠くへ飛ばす';
    x.drill = P ? '投球練習' : '打撃練習'; x.pos = c.posLabel; x.posL = c.posLabel; x.posW = P ? '投手' : '野手';
    x.weapon = P ? c.pitches[0].n : '長打';
    x.me = P ? '最速' + c.ab.velo + 'km/hの' + c.throws + '腕' : c.throws + '投' + c.bats + '打の' + c.posLabel;
    x.last = c.team; x.nick = c.nick || ''; x.proj = c.proj || '';
    x.place = rg.pick({ hs: ['学校の会議室', '学校の視聴覚室', '野球部の寮の食堂'], univ: ['大学の会見場', '野球部の合宿所', '大学の講堂'], corp: ['会社の会議室', '野球部のクラブハウス'], indy: ['球団事務所', '球場の会議室'], ovs: ['実家のリビング', '実家の居間'] }[c.cat] || ['寮の食堂']);
    /* 家族 */
    var fk = ro ? fnameKey(ro) : '';
    x.dad = rg.pick(DADS); x.mom = rg.pick(MOMS);
    if (ro && ro.deg === 'half') { if (ro.who === '父') x.dad = rg.pick(FNAME[fk][0].split(' ')); else x.mom = rg.pick(FNAME[fk][1].split(' ')); }
    x.dadJob = rg.pick(ro && ro.who === '父' ? DADJOB_F : DADJOB); x.momJob = rg.pick(MOMJOB);
    x.fam = rg.wkey({ bro: 22, bro2: 6, sis: 14, lilbro: 14, lilsis: 12, mid: 8, only: 14, big: 8 });
    x.olderBro = /^(bro|bro2|mid)$/.test(x.fam);
    x.sibName = rg.pick(D.GIVEN)[0]; x.sibAge = rg.ri(2, 5);
    x.hasSib = x.olderBro || x.fam === 'lilbro';
    x.sibRole = x.fam === 'lilbro' ? '弟' : '兄'; x.sibCall = x.fam === 'lilbro' ? '兄' : '弟';
    x.par = ro && ro.who === '父' ? rg.wkey({ none: 40, soccer: 25, soft: 10, grand: 25 }) : rg.wkey({ hs: 25, corp: 5, none: 25, soft: 8, coach: 10, soccer: 8, grand: 10 });
    var tr = { friend: 16, stadium: 14, koshien: 14, glove: 10, tv: 12, school: 10, 'catch': 14 }; if (x.olderBro) tr.bro = 30;
    x.trig = rg.wkey(tr);
    var dr = { dad: 45, mom: x.par === 'soft' ? 30 : 8, wall: 20, grand: 8 }; if (x.olderBro) dr.bro = 22;
    x.drillBy = rg.wkey(dr);
    x.teamType = rg.pick(['軟式少年野球チーム', 'スポーツ少年団の野球部', '学童野球チーム', '少年野球クラブ', 'リトルリーグのチーム']);
    x.jrT = rg.pick(JRT[(D.PREFS.filter(function (p) { return p.n === c.home; })[0] || {}).r] || JRT['関東']);
    var early = c.growth === 'early' || c.star >= 300;
    x.npb = rg.chance(early ? 0.35 : 0.08) ? 'in' : rg.chance(0.12) ? 'miss' : '';
    x.essay = c.mlb ? 'mlb' : rg.wkey({ house: 22, koshien: 28, title: 18, home: 14, japan: 10, mlb: 6 });
    var used = [x.sei];
    x.buddyS = surname(rg, used); used.push(x.buddyS); x.buddy = '同い年の' + x.buddyS;
    x.aibouS = surname(rg, used); used.push(x.aibouS); x.aibou = (P ? '捕手の' : 'エースの') + x.aibouS;
    x.rival = surname(rg, used); used.push(x.rival);
    ['hsKan', 'univKan', 'corpKan', 'indyKan'].forEach(function (k) { var s = surname(rg, used); used.push(s); x[k] = s + '監督'; });
    x.kanNow = { hs: x.hsKan, univ: x.univKan, corp: x.corpKan, indy: x.indyKan }[last.k] || (st.some(function (s) { return s.k === 'hs'; }) ? '高校時代の恩師の' + x.hsKan : '父の' + x.dad);
    x.kan = x.hsKan;
    /* 学校・チーム */
    var jr = st[0], r0 = jr.rows[0] ? parseLine(jr.rows[0].line) : {};
    x.jr = jr.name; x.hs = hsSt.name; x.hsPref = hsSt.pref;
    x.vJr = r0.v || 125; x.chujiku = r0.chujiku ? 'で中軸' : ''; x.posJr = r0.posJr || c.posLabel; x.order = r0.order || '3';
    st.forEach(function (s) {
      if (s.k === 'univ') { x.univ = s.name; x.univLg = s.lg; x.univPref = s.pref; }
      if (s.k === 'corp') { x.corp = s.name; x.corpPref = s.pref; }
      if (s.k === 'indy') { x.indy = s.name; x.indyLg = s.lg || '独立リーグ'; }
      if (/^o(univ|jc|milb|indy)$/.test(s.k) && !x.ovsT) { x.ovsT = s.name; x.ovsPref = s.pref; x.ovsLg = s.lg || ''; }
    });
    if (c.ovs) { x.org = c.ovs.org || ''; x.town = c.ovs.town || ''; x.moved = c.ovs.moved || 12; }
    if (ro) {
      x.rootC = ro.country; x.rootLang = ro.lang; x.rootFood = ro.food; x.rootTown = ro.town; x.rootWho = ro.who;
    }
    x.T = 'プロ球団'; x.rank = ''; x.num = '';
    return x;
  }

  /* ---------- 章を組み立てる ---------- */
  function Story(c, salt, memo) {
    memo = memo || {};
    var Y = +memo.year || c.year, st = stagesOf(c), x = baseCtx(c, salt, Y, st), say = Teller(x), P = c.isP, PF = P ? 'P' : 'F';
    var rgOf = function (k) { return Rng(c.id + '|' + salt + '|' + k); };
    var yearOf = function (age) { return Y - (c.age - age); };
    var chapters = [], chrono = [];
    var para = function () { return Array.prototype.filter.call(arguments, Boolean).join(''); };
    var S2 = function (rg, key, n, ex) { var o = ''; for (var i = 0; i < (n || 2); i++) o += say(rg, key, ex); return o; };
    var labText = function (r) {
      var k = kindOfRow(r), n = (/(\d+)/.exec(r.lab) || [0, 1])[1];
      return k === 'hs' ? '高校' + n + '年' : k === 'univ' ? '大学' + n + '年' : r.lab;
    };
    var topicsOf = function (r) { return r.topic ? r.topic.split('、') : []; };
    var statSay = function (rg, r, L) { return L.p ? say(rg, 'statP', { lab: labText(r), pline: pline(L), v: L.v }) : L.f ? say(rg, 'statF', { lab: labText(r), bline: bline(L) }) : ''; };
    var toneSay = function (rg, L, k) { var t = toneOf(L, k); return L.none ? '' : S2(rg, t === 'mid' ? 'yr.mid' : 'yr.' + t + '.' + PF); };
    var tpSay = function (rg, r, t) { return say(rg, 'tp', { lab: labText(r), clause: clauseOf(t) }); };
    var hurtOf = function (r) { return topicsOf(r).filter(function (t) { return /離脱$/.test(t); })[0]; };
    var note = function (y, t) { chrono.push([y, t]); };
    var wasHurt = false;
    var hurtSay = function (rg, r) {
      var h = hurtOf(r); if (!h) return '';
      wasHurt = true;
      return para(say(rg, 'hurt', { lab: labText(r), clauseHurt: clauseOf(h) }), say(rg, 'rehab'));
    };
    var backSay = function (rg) { if (!wasHurt) return ''; wasHurt = false; return say(rg, 'comeback'); };
    var nextOf = function (i) { return st[i + 1] || null; };
    var ro = c.roots;

    /* プロローグ・生い立ち・小学校 */
    (function () {
      var rg = rgOf('early'), secs = [];
      chapters.push({ t: 'プロローグ', s: Y + '年 秋', secs: [{ p: [say(rg, 'prologue')] }] });
      var p1 = para(say(rg, 'birth'), (ro && (ro.deg === 'half' || /[ァ-ヶ]/.test(c.name.mei))) ? say(rg, 'roots.name') : say(rg, 'nameOrigin'));
      var p2 = para(ro ? say(rg, ro.deg === 'half' ? (ro.who === '父' ? 'roots.half.dad' : 'roots.half.mom') : 'roots.quarter') : '', say(rg, 'fam.' + x.fam), say(rg, 'dadJob'), say(rg, 'momWork'));
      var p3 = para(say(rg, 'par.' + x.par), S2(rg, 'toddler'), c.throws === '左' ? say(rg, 'lefty') : '', say(rg, 'place'));
      secs.push({ p: [p1, p2, p3] });
      if (ro) secs.push({ h: '2つのルーツ', p: [para(say(rg, 'roots.home'), say(rg, 'roots.visit')), ro.deg === 'half' ? say(rg, 'roots.home') : ''].filter(Boolean) });
      chapters.push({ t: '生い立ち', s: x.by + '〜' + (x.by + 6) + '年', secs: secs });
      note(x.by, c.home + 'に生まれる');

      rg = rgOf('el'); secs = [];
      secs.push({ h: '野球との出会い', p: [para(say(rg, 'trig.' + x.trig), say(rg, 'join'), S2(rg, 'low')), para(say(rg, 'firstFeat'), S2(rg, 'drill.' + x.drillBy), say(rg, 'coachEl'))] });
      secs.push({ h: '学校と家', p: [para(S2(rg, 'school'), say(rg, 'lesson'), c.mlb || x.essay === 'mlb' ? say(rg, 'mlb.dream') : ''), para(S2(rg, 'elFriend'), say(rg, 'elGame'))] });
      var up = c.growth === 'early' ? 'up.early.' + PF : 'up.' + c.growth;
      secs.push({ h: '6年生', p: [para(S2(rg, up), say(rg, rg.chance(c.growth === 'late' ? 0.35 : 0.55) ? 'sixth.win' : 'sixth.lose'), x.npb === 'in' ? say(rg, 'npbJr') : x.npb === 'miss' ? say(rg, 'npbJrMiss') : ''), para(say(rg, 'essay.' + x.essay), say(rg, 'elGrad'))] });
      chapters.push({ t: '小学校', s: (x.by + 7) + '〜' + (x.by + 12) + '年', secs: secs });
      note(x.by + rg.ri(7, 9), '地元の' + x.teamType + 'で野球を始める');
      if (x.npb === 'in') note(x.by + 12, x.jrT + 'に選ばれる');
    })();

    /* 中学（海外育ちは渡米の章） */
    (function () {
      var jr = st[0], rg = rgOf('jr'), secs = [], r = jr.rows[0] || { topic: '' }, y0 = yearOf(13), strong = isStrongHS(x.hs, x.hsPref), away = x.hsPref !== c.home;
      if (jr.k === 'ojr') {
        secs.push({ h: '海を渡る', p: [para(say(rg, 'rs.move'), say(rg, 'rs.club')), para(say(rg, 'rs.club'), say(rg, 'rs.identity'))] });
        secs.push({ h: '現地の野球', p: [para(P ? say(rg, 'jrY3P') : say(rg, 'jrY3F'), r.topic ? tpSay(rg, r, r.topic) : '', say(rg, 'jrBody'))] });
        chapters.push({ t: 'アメリカへ', s: y0 + '〜' + (y0 + 2) + '年', secs: secs });
        note(y0, '父の転勤でアメリカの' + x.town + 'へ');
        return;
      }
      var club = !/中$/.test(jr.name);
      secs.push({ h: '1年', p: [para(club ? (x.olderBro && rg.chance(0.4) ? say(rg, 'jrClubBro') : say(rg, 'jrClub')) : say(rg, 'jrSchool'), say(rg, club ? 'jrWallClub' : 'jrWallSchool'), S2(rg, 'jrY1'))] });
      secs.push({ h: '2年', p: [para(P ? (rg.chance(0.3) ? say(rg, 'jrConvP') : say(rg, 'jrP2')) : say(rg, 'jrF2'), say(rg, c.growth === 'late' ? 'jrBodyLate' : 'jrBody'), say(rg, 'jrStudy')), para(S2(rg, 'jrCoach'), say(rg, 'buddy')), S2(rg, 'jrGame')] });
      var t = r.topic || '', cls, ex = {};
      if (/全国.*出場|日本選手権に出場/.test(t)) { cls = 'national'; ex.jrTopic = clauseOf(t); }
      else if (/選ばれる/.test(t)) { cls = 'select'; ex.jrTopic = clauseOf(t); }
      else if (/優勝/.test(t)) { cls = 'win'; ex.jrTopic = clauseOf(t); }
      else if (/ベスト8/.test(t)) { cls = 'best8'; ex.jrTopicB = t; }
      else if (/届かず/.test(t)) cls = 'miss'; else cls = 'none';
      secs.push({ h: '3年', p: [para(say(rg, P ? 'jrY3P' : 'jrY3F'), say(rg, 'jrLast.' + cls, ex)), para(say(rg, 'scout.' + (strong ? (away ? 'strongAway' : 'strongHome') : (away ? 'away' : 'local'))), say(rg, 'meetHs'), say(rg, away ? 'parentsAway' : 'parentsHome'), S2(rg, 'jrGrad'))] });
      chapters.push({ t: '中学校', s: y0 + '〜' + (y0 + 2) + '年', secs: secs });
      note(y0, jr.name + (club ? 'で硬式野球を始める' : 'の軟式野球部に入る'));
      if (cls === 'national' || cls === 'win' || cls === 'select') note(y0 + 2, clauseOf(t));
    })();

    /* 進路の言い回し（次の在籍先で決まる） */
    var pathSay = function (rg, from, i) {
      var nx = nextOf(i), y2 = yearOf(st[i].rows[st[i].rows.length - 1].age) + 1, ex = { year2: y2, year: y2 - 1 };
      if (!nx) return from === 'hs' ? say(rg, 'hsPath.pro', ex) : from === 'univ' ? say(rg, 'univPath.pro', ex) : '';
      var m = { univ: 'univ', corp: 'corp', indy: 'indy', ouniv: 'ovs.univ', ojc: 'ovs.jc', omilb: 'ovs.milb', oindy: 'ovs.indy' }[nx.k];
      if (from === 'hs') return say(rg, 'hsPath.' + m, ex);
      if (from === 'univ') return nx.k === 'oindy' ? say(rg, 'univPath.ovs', ex) : say(rg, 'univPath.' + m, ex);
      return '';
    };

    /* 各時代 */
    st.forEach(function (s, i) {
      if (s.k === 'jr' || s.k === 'ojr' || !s.rows.length) return;
      var rg = rgOf('st' + i), secs = [], rows = s.rows, y0 = yearOf(rows[0].age), yl = yearOf(rows[rows.length - 1].age), lastStage = !nextOf(i), t, title;
      var Ls = rows.map(function (r) { return parseLine(r.line); });
      if (s.k === 'hs') {
        var away = s.pref !== c.home, others = ((D.HS || {})[s.pref] || []).filter(function (n) { return n !== s.name.replace(/高$/, ''); });
        x.kan = x.hsKan; x.rivalT = others.length ? rg.pick(others.slice(0, 6)) + '高' : '隣の県の強豪';
        secs.push({ h: '入学', p: [para(S2(rg, away ? 'hsEnter.away' : 'hsEnter.home', 2, { year: y0 }), S2(rg, away ? 'hsDorm' : 'hsCommute'), S2(rg, 'hsShock', 3))] });
        rows.forEach(function (r, j) {
          var L = Ls[j], tps = topicsOf(r), p = [], a = [], b = [], ks = tps.filter(function (z) { return /甲子園|センバツ/.test(z); }), yr = j + 1;
          var rest = tps.filter(function (z) { return ks.indexOf(z) < 0 && !/離脱$/.test(z) && !/U-18/.test(z); });
          if (yr === 1) {
            a.push(L.none ? S2(rg, 'hsY1.none.' + PF) : S2(rg, 'hsY1.play.' + PF), statSay(rg, r, L));
            ks.forEach(function (z) { a.push(say(rg, 'hsKoshien2', { lab: labText(r), topic: z, clause: clauseOf(z) })); });
            rest.forEach(function (z) { a.push(tpSay(rg, r, z)); });
            if (!ks.length) b.push(say(rg, 'hsStand'));
            b.push(hurtSay(rg, r), say(rg, 'life'), say(rg, 'hsWinter'));
          } else if (yr === 2) {
            a.push(backSay(rg), S2(rg, 'hsY2.' + PF), statSay(rg, r, L), toneSay(rg, L, 'hs'));
            ks.forEach(function (z) { a.push(say(rg, 'hsKoshien2', { lab: labText(r), topic: z, clause: clauseOf(z) })); });
            rest.forEach(function (z) { a.push(tpSay(rg, r, z)); });
            b.push(hurtSay(rg, r), S2(rg, 'hsKanWord'), say(rg, 'hsSeniors'));
            p.push(para.apply(null, a), para.apply(null, b)); a = [say(rg, 'memGame.' + PF, { lab: '高校2年' }), say(rg, 'hsRival')]; b = [say(rg, 'life'), say(rg, 'hsWinter')];
          } else {
            a.push(backSay(rg), say(rg, 'hsTurn.' + c.growth), say(rg, 'hsSpring3'), S2(rg, 'hsSchool'), c.mlb ? say(rg, 'mlb.hs', { lab: '高校3年' }) : '');
            var sm = 'early', spring = '';
            tps.forEach(function (z) {
              if (/甲子園で優勝/.test(z)) sm = 'k1'; else if (/甲子園で準優勝/.test(z)) sm = 'k2'; else if (/甲子園ベスト4/.test(z)) sm = 'k4';
              else if (/甲子園ベスト8/.test(z)) sm = 'k8'; else if (/夏の甲子園に出場/.test(z)) sm = 'k0'; else if (/センバツ/.test(z)) spring = z;
              else if (/決勝で敗退/.test(z)) sm = 'lF'; else if (/地方大会ベスト4/.test(z)) sm = 'l4'; else if (/地方大会ベスト8/.test(z)) sm = 'l8';
            });
            if (spring) a.push(say(rg, 'hsKoshien2', { lab: '高校3年の春', topic: spring, clause: clauseOf(spring) }));
            b.push(S2(rg, 'hsSummerIntro', 2, { year: yl }), hurtOf(r) ? hurtSay(rg, r) : '', say(rg, 'hsSummer.' + sm, { year: yl }));
            if (/U-18/.test(r.topic)) b.push(say(rg, 'hsU18'));
            b.push(statSay(rg, r, L), toneSay(rg, L, 'hs'), ro ? say(rg, 'roots.cheer') : '');
            p.push(para.apply(null, a), para.apply(null, b)); a = []; b = [];
            a.push(say(rg, 'life'));
            if (lastStage && c.star >= 205) a.push(S2(rg, 'hsScouts'));
            a.push(pathSay(rg, 'hs', i), S2(rg, 'hsGrad', 2, { year2: yl + 1 }));
            if (/甲子園/.test(r.topic)) note(yl, clauseOf(tps.filter(function (z) { return /甲子園/.test(z); })[0]));
          }
          p.push(para.apply(null, a), para.apply(null, b));
          secs.push({ h: yr + '年（' + yearOf(r.age) + '年）', st: r.line, p: p.filter(Boolean) });
        });
        chapters.push({ t: '高校', s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
        note(y0, s.name + 'に入学');
      } else if (s.k === 'univ') {
        var g = /東京六大学/.test(s.lg) ? 'big6' : /東都/.test(s.lg) ? 'tohto' : /関西|阪神|近畿|京滋/.test(s.lg) ? 'kansai' : 'local';
        var ou = (D.UNIV || []).filter(function (u) { return u[1] === s.lg && u[0] !== s.name; });
        x.kan = x.univKan; x.rival = surname(rg, [x.sei, x.buddyS, x.aibouS]); x.rivalT = ou.length ? rg.pick(ou)[0] : '同じリーグの強豪';
        x.aibouS = surname(rg, [x.sei, x.buddyS, x.rival]);
        var drop = /中退/.test(s.note);
        secs.push({ h: '入学', p: [para(S2(rg, 'univEnter', 2, { year: y0 }), S2(rg, 'univDorm'), S2(rg, 'univLg.' + g))] });
        rows.forEach(function (r, j) {
          var L = Ls[j], tps = topicsOf(r), a = [], b = [], yr = j + 1, lastY = j === rows.length - 1;
          var titles = tps.filter(function (z) { return TITLE_RE.test(z); });
          if (yr === 1) a.push(L.none ? S2(rg, 'univY1.none') : S2(rg, 'univY1.play.' + PF), statSay(rg, r, L), L.none ? '' : S2(rg, 'univWall.' + PF));
          else a.push(backSay(rg), S2(rg, yr === 2 ? 'univY2' : yr === 3 ? 'univY3' : 'univY4'), yr === 4 && rg.chance(0.45) ? say(rg, 'univCaptain') : '', statSay(rg, r, L), toneSay(rg, L, 'univ'));
          if (titles.length) { a.push(say(rg, 'univTitle', { lab: labText(r), title: titles.join('と') })); note(yearOf(r.age), titles.join('、') + 'を獲得'); }
          tps.forEach(function (z) {
            if (/全日本大学選手権|明治神宮大会/.test(z)) b.push(say(rg, 'univNational', { lab: labText(r), taikai: z.replace(/に出場$/, '') }));
            else if (/大学日本代表/.test(z)) { b.push(say(rg, 'univJapan', { lab: labText(r) })); note(yearOf(r.age), '大学日本代表に選ばれる'); }
          });
          b.push(hurtSay(rg, r));
          if (yr === 1) b.push(L.none ? S2(rg, 'univWall.' + PF) : '', say(rg, 'univLife'));
          if (yr === 2) b.push(say(rg, 'univLife'), say(rg, 'life'));
          if (yr === 3) b.push(say(rg, 'memGame.' + PF, { lab: '大学3年' }), S2(rg, 'univRival'), say(rg, 'life'));
          if (yr === 4) b.push(say(rg, 'life'));
          if (lastY && !drop) { if (lastStage) b.push(S2(rg, 'univScouts')); b.push(S2(rg, 'univLast'), pathSay(rg, 'univ', i), S2(rg, 'univGrad', 2, { year2: yl + 1 })); }
          if (lastY && drop) b.push(say(rg, 'univDrop', { yr: yr }), say(rg, 'univDrop', { yr: yr }));
          secs.push({ h: yr + '年（' + yearOf(r.age) + '年）', st: r.line, p: [para.apply(null, a), para.apply(null, b)].filter(Boolean) });
        });
        chapters.push({ t: '大学', s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
        note(y0, s.name + 'に入学');
      } else if (s.k === 'corp') {
        x.kan = x.corpKan;
        secs.push({ h: '入社', p: [para(S2(rg, 'corpEnter', 2, { year: y0 }), S2(rg, 'corpJob'), S2(rg, 'corpHard'))] });
        var dome = false;
        rows.forEach(function (r, j) {
          var L = Ls[j], tps = topicsOf(r), a = [], b = [], yr = j + 1, lastY = j === rows.length - 1;
          a.push(backSay(rg), S2(rg, 'corpYear', 2, { yr: yr }), statSay(rg, r, L), toneSay(rg, L, 'corp'));
          tps.forEach(function (z) {
            if (/若獅子/.test(z)) { b.push(say(rg, 'corpWaka', { lab: labText(r) })); note(yearOf(r.age), '都市対抗で若獅子賞'); }
            else if (/都市対抗に出場/.test(z) && !dome) { dome = true; b.push(say(rg, 'corpDome', { lab: labText(r) })); }
            else if (/社会人日本代表/.test(z)) b.push(say(rg, 'corpJapan', { lab: labText(r) }));
            else if (!/離脱$/.test(z)) b.push(tpSay(rg, r, z));
          });
          b.push(hurtSay(rg, r));
          if (yr === 1) b.push(say(rg, 'corpJob'), say(rg, 'memGame.' + PF, { lab: '社会人1年目' }));
          if (yr === 2) b.push(S2(rg, 'corpColleague'));
          b.push(say(rg, 'life'));
          if (yr === 3) b.push(say(rg, 'corpHard'));
          if (lastY && lastStage) b.push(S2(rg, 'corpUnlock'), c.age >= 26 ? say(rg, 'corpAge') : '');
          if (lastY && !lastStage) b.push(say(rg, 'corpToIndy', { yr: rows.length }));
          secs.push({ h: yr + '年目（' + yearOf(r.age) + '年）', st: r.line, p: [para.apply(null, a), para.apply(null, b)].filter(Boolean) });
        });
        chapters.push({ t: '社会人', s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
        note(y0, s.name + 'に入社');
      } else if (s.k === 'indy') {
        x.kan = x.indyKan;
        var farm = /ファーム/.test(s.lg) || s.label === 'ファーム球団', sg = false;
        secs.push({ h: '入団', p: [para(S2(rg, farm ? 'farmEnter' : 'indyEnter', 2, { year: y0 }), S2(rg, 'indyLife'), S2(rg, 'indyManager'))] });
        rows.forEach(function (r, j) {
          var L = Ls[j], tps = topicsOf(r), a = [], b = [], yr = j + 1, lastY = j === rows.length - 1;
          a.push(backSay(rg), S2(rg, 'indyYear', 2, { yr: yr }), statSay(rg, r, L), toneSay(rg, L, 'indy'));
          var titles = tps.filter(function (z) { return TITLE_RE.test(z); });
          if (titles.length) { a.push(say(rg, 'indyTitle', { lab: labText(r), title: titles.join('と') })); note(yearOf(r.age), titles.join('、') + 'を獲得'); }
          tps.forEach(function (z) {
            if (TITLE_RE.test(z) || /離脱$/.test(z)) return;
            if (/交流戦/.test(z)) { sg = true; b.push(say(rg, 'indyScoutGame')); } else b.push(tpSay(rg, r, z));
          });
          b.push(hurtSay(rg, r));
          if (yr === 1) b.push(say(rg, 'indyHungry'), say(rg, 'indyLife'), say(rg, 'memGame.' + PF, { lab: '入団1年目' }));
          b.push(say(rg, 'life'));
          if (yr === 2) b.push(say(rg, 'indyLife'), say(rg, 'indyHungry'));
          if (lastY) b.push(S2(rg, 'indyFans'), sg ? '' : S2(rg, 'indyScoutGame'), S2(rg, 'indyLast'));
          secs.push({ h: yr + '年目（' + yearOf(r.age) + '年）', st: r.line, p: [para.apply(null, a), para.apply(null, b)].filter(Boolean) });
        });
        chapters.push({ t: farm ? 'ファーム球団' : '独立リーグ', s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
        note(y0, s.name + 'に入団');
      } else {
        /* 海外 */
        var raised = c.ovs && c.ovs.route === 'raised';
        x.ovsT = s.name; x.ovsPref = s.pref; x.ovsLg = s.lg || ''; x.kan = 'コーチ'; x.ovsYears = yl - (raised ? yearOf(13) : y0) + 1;
        if (s.k === 'ohs') {
          secs.push({ h: '入学', p: [para(say(rg, 'rs.hs'), say(rg, 'rs.identity'))] });
          rows.forEach(function (r, j) {
            var L = Ls[j], a = [backSay(rg), say(rg, 'rs.hsYear', { lab: r.lab }), statSay(rg, r, L), toneSay(rg, L, 'hs')];
            topicsOf(r).forEach(function (z) { if (!/離脱$/.test(z)) a.push(tpSay(rg, r, z)); });
            a.push(hurtSay(rg, r));
            if (j === rows.length - 1) a.push(c.mlb ? say(rg, 'mlb.hs', { lab: r.lab }) : '', say(rg, 'rs.decide'), lastStage ? say(rg, 'ovsWhyNpb') : '');
            secs.push({ h: r.lab.replace('米高', '') + '生（' + yearOf(r.age) + '年）', st: r.line, p: [para.apply(null, a)] });
          });
          chapters.push({ t: 'アメリカの高校', s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
          note(y0, s.name + 'に入学');
          return;
        }
        var kind = s.k, tf = /編入/.test(s.note);
        if (tf) secs.push({ h: '編入', p: [say(rg, 'ovsTransfer')] });
        else if (raised) secs.push({ h: '進学', p: [para('高校を卒業すると、' + s.pref + 'の' + s.name + 'に進んだ。', kind === 'ojc' ? say(rg, 'ovsJc') : say(rg, 'ovsYear', { lab: '1年目', yr: 1 }))] });
        else secs.push({ h: '渡米', p: [para(S2(rg, 'ovsLand', 2, { year: y0 }), kind === 'omilb' ? say(rg, 'ovsMilb') : kind === 'oindy' ? say(rg, 'ovsIndyUs') : say(rg, 'ovsEnglish'), S2(rg, 'ovsBall.' + PF))] });
        rows.forEach(function (r, j) {
          var L = Ls[j], a = [], b = [], lastY = j === rows.length - 1, n = j + 1;
          a.push(backSay(rg));
          if (kind === 'omilb') a.push(say(rg, 'ovsMilb'));
          else if (kind === 'oindy') a.push(say(rg, 'ovsIndyUs'));
          else a.push(S2(rg, 'ovsYear', 2, { lab: r.lab, yr: n }));
          a.push(statSay(rg, r, L), toneSay(rg, L, 'univ'));
          topicsOf(r).forEach(function (z) {
            if (/離脱$/.test(z) || /自由契約/.test(z)) return;
            if (/サマーリーグ|ケープコッド/.test(z)) b.push(say(rg, 'ovsSummer')); else b.push(tpSay(rg, r, z));
          });
          b.push(hurtSay(rg, r));
          if (n === 1) b.push(kind === 'ojc' && !raised ? say(rg, 'ovsJc') : '', S2(rg, 'ovsFood'));
          if (n === 2) b.push(raised ? '' : say(rg, 'ovsFamily'), kind === 'ouniv' || kind === 'ojc' ? say(rg, 'ovsEnglish') : say(rg, 'ovsFood'));
          if (n === 3) b.push(say(rg, 'ovsBall.' + PF));
          if (n === 1 || lastY) b.push(say(rg, 'memGame.' + PF, { lab: r.lab }));
          if (n >= 2) b.push(say(rg, 'life'));
          if (lastY && kind === 'omilb') b.push(say(rg, 'ovsRelease', { lab: r.lab }), say(rg, 'ovsRelease', { lab: r.lab }));
          if (lastY && lastStage) b.push(c.mlb ? say(rg, 'mlb.hs', { lab: r.lab }) : '', say(rg, 'ovsScouts'), say(rg, 'ovsWhyNpb'), say(rg, 'ovsWhyNpb'));
          secs.push({ h: r.lab + '（' + yearOf(r.age) + '年）', st: r.line, p: [para.apply(null, a), para.apply(null, b)].filter(Boolean) });
        });
        chapters.push({ t: { ouniv: 'アメリカの大学', ojc: 'アメリカの短大', omilb: 'マイナーリーグ', oindy: 'アメリカの独立リーグ' }[kind], s: y0 + '〜' + yl + '年', sub: s.name, secs: secs });
        note(y0, tf ? s.name + 'に編入' : kind === 'omilb' ? s.name + 'でプロ生活を始める' : s.name + 'に入る');
      }
    });

    var out = { v: 2, salt: salt, chapters: chapters, chrono: chrono, ctx: x, say: say, rgOf: rgOf, yearOf: yearOf, st: st, Y: Y, para: para, note: note };
    return out;
  }

  var api = { VERSION: 2, _Story: Story, _Rng: Rng, _clamp: clamp, _BANK: BANK, _fill: function (t, c, r) { return fill(t, c, r); } };
  return api;
});
