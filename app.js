/* ドラフト候補メーカー: 画面と記録 */
(function (main) {
  /* 古い画面が残っていて新しい部品が読み込まれていないときは、足りないものを先に読み込む */
  var W = window, need = [], i;
  if (!(W.DRAFT_DATA && W.DRAFT_DATA.ROOTS)) need.push('data2.js');
  if (!(W.DraftStory && W.DraftStory.VERSION >= 2 && W.DraftStory.build)) {
    if (!(W.STORY_BANK && W.STORY_BANK.pDay)) for (i = 1; i <= 8; i++) need.push('story-b' + i + '.js');
    need.push('story.js', 'story-pro.js');
  }
  (function next() {
    if (!need.length) { main(); return; }
    var sc = document.createElement('script'); sc.src = need.shift() + '?v=3'; sc.onload = next; sc.onerror = next; document.head.appendChild(sc);
  })();
})(function () {
  'use strict';
  var G = window.DraftGen, D = window.DRAFT_DATA, ST = window.DraftStory;
  var KEY = { rec: 'psdraft.records.v1', batch: 'psdraft.batch.v1', set: 'psdraft.settings.v1' };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function load(k, d) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : d; } catch (e) { return d; } }
  function store(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { toast('この端末に保存できませんでした。バックアップを書き出してください'); return false; }
  }
  var toastT, undoData = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.remove('act'); t.classList.add('on'); undoData = null;
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  /* 消す・戻す操作のあと、しばらく「元に戻す」を出す */
  function snap() { return { recs: JSON.stringify(S.recs), batch: JSON.stringify(S.batch), set: JSON.stringify(S.set) }; }
  function offerUndo(msg, before) {
    var t = $('toast'); undoData = before;
    t.innerHTML = '<span>' + esc(msg) + '</span><button type="button" data-act="undo">元に戻す</button>';
    t.classList.add('on', 'act'); clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove('on', 'act'); undoData = null; }, 9000);
  }
  function doUndo() {
    if (!undoData) return;
    var u = undoData; undoData = null;
    S.recs = JSON.parse(u.recs); S.batch = JSON.parse(u.batch); S.set = JSON.parse(u.set);
    store(KEY.rec, S.recs); store(KEY.batch, S.batch); store(KEY.set, S.set);
    refreshAll(); toast('元に戻しました');
  }
  function refreshAll() {
    $('cnt').textContent = S.recs.length;
    renderMake(); if (S.tab === 'book') renderBook();
    if (S.open) { if (candOf(S.open)) openSheet(S.open, true); else closeSheet(false); }
  }

  var DEF = { year: 2026, count: 12, cats: ['hs', 'univ', 'corp', 'indy', 'ovs'], kind: 'any', mlb: false, roots: false, v: 2 };
  var S = {
    set: Object.assign(JSON.parse(JSON.stringify(DEF)), load(KEY.set, {})),
    batch: load(KEY.batch, []),
    recs: load(KEY.rec, []),
    tab: 'make', by: 'all', open: null, view: 'data'
  };
  /* 以前の設定には「海外」がないので、一度だけ足す */
  (function () { var old = load(KEY.set, null); if (old && !old.v && Array.isArray(S.set.cats) && S.set.cats.indexOf('ovs') < 0) S.set.cats.push('ovs'); S.set.v = 2; })();
  if (!Array.isArray(S.batch)) S.batch = [];
  if (!Array.isArray(S.recs)) S.recs = [];

  var POSG = { P: '投', C: '捕', '1B': '一', '2B': '二', '3B': '三', SS: '遊', LF: '左', CF: '中', RF: '右' };
  var ROLE = { SP: '先発', RP: '中継ぎ', CL: '抑え' };
  var RANKS = ['1位', '外れ1位', '2位', '3位', '4位', '5位', '6位', '7位', '8位以下', '育成1位', '育成2位', '育成3位以下', '指名なし'];
  var RK_COL = { S: '#b98d00', A: '#d23f2b', B: '#d9731a', C: '#a88a00', D: '#2f9156', E: '#2b78b8', F: '#655eb0', G: '#7d8781' };
  function prefFull(p) { return p === '北海道' ? p : p === '東京' ? '東京都' : (p === '大阪' || p === '京都') ? p + '府' : p + '県'; }
  function recOf(id) { for (var i = 0; i < S.recs.length; i++) if (S.recs[i].id === id) return S.recs[i]; return null; }
  function candOf(id) {
    var r = recOf(id); if (r) return r.c;
    for (var i = 0; i < S.batch.length; i++) if (S.batch[i].id === id) return S.batch[i];
    return null;
  }
  function fullName(c) { return c.name.sei + ' ' + c.name.mei; }
  function posText(c) { return c.isP ? '投手（' + ROLE[c.role] + '）' : c.posLabel; }
  function teamOf(r) { return r.team === 'other' ? (r.teamOther || '') : (r.team || ''); }
  /* ストーリーがまだない記録（以前に採用したもの）には、開いたときに作る */
  function memoOf(r) { return { year: r.year, team: teamOf(r), rank: r.rank }; }
  /* 記録には「何番目のストーリーか」だけを残し、文章は開くたびに同じものを組み立てる */
  function ensureStory(r) {
    if (!r.story || r.story.v !== 2) { r.story = { v: 2, salt: (r.story && r.story.salt) || 0 }; store(KEY.rec, S.recs); }
    return ST.build(r.c, r.story.salt, memoOf(r));
  }
  function extraTags(c) {
    var t = [];
    if (c.mlb) t.push(c.mlb === 2 ? 'メジャーも注目' : 'メジャー志向');
    if (c.ovs) t.push(c.route || '海外組');
    if (c.roots) t.push(c.roots.deg === 'half' ? 'ハーフ' : 'クォーター');
    return t;
  }

  function tierHtml(c) {
    var k = c.tier.key, n = k === 'kaibutsu' ? 3 : k === 'itsuzai' ? 2 : k === 'sokusen' ? 1 : 0;
    var lamps = n ? '<span class="lamps" aria-hidden="true"><i class="g"></i><i class="' + (n >= 2 ? 'y' : '') + '"></i><i class="' + (n >= 3 ? 'r' : '') + '"></i></span>' : '';
    return '<div class="tier' + (n ? ' hot' : '') + '">' + lamps + esc(c.tier.label) + '</div>';
  }
  function plate(c, acts) {
    var adopted = !!recOf(c.id);
    return '<article class="plate">' +
      '<div class="pos" aria-hidden="true">' + POSG[c.pos] + '</div>' +
      '<div class="who"><h3 class="nm">' + esc(fullName(c)) + '<small>' + esc(c.name.seiK + ' ' + c.name.meiK) + '</small></h3>' +
      '<p class="nick">「' + esc(c.nick) + '」</p>' +
      '<p class="meta">' + esc(c.catLabel) + '　' + esc(posText(c)) + '　' + c.throws + '投' + c.bats + '打　' + c.h + 'cm' + c.w + 'kg<br>' + esc(c.team) + '</p>' +
      (extraTags(c).length ? '<ul class="xt">' + extraTags(c).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
      '<div class="star"><span class="s">★</span><span class="v num">' + c.star + '</span>' + tierHtml(c) + '</div>' +
      (acts ? '<div class="acts"><button type="button" class="btn-ghost" data-act="open" data-id="' + c.id + '">くわしく見る</button>' +
        (adopted ? '<button type="button" class="btn-done" data-act="open" data-id="' + c.id + '">採用済み</button>'
          : '<button type="button" class="btn-chalk" data-act="adopt" data-id="' + c.id + '">採用する</button>') + '</div>' : '') +
      '</article>';
  }

  /* ---------- 候補を作る ---------- */
  function renderMake() {
    var cats = G.CAT_KEYS.map(function (k) {
      return '<button type="button" class="chip" data-cat="' + k + '" aria-pressed="' + (S.set.cats.indexOf(k) >= 0) + '">' + G.CATS[k].label + '</button>';
    }).join('');
    var kinds = [['any', 'おまかせ'], ['p', '投手だけ'], ['f', '野手だけ']].map(function (x) {
      return '<button type="button" class="chip" data-kind="' + x[0] + '" aria-pressed="' + (S.set.kind === x[0]) + '">' + x[1] + '</button>';
    }).join('');
    var opts = [['mlb', 'メジャー志向を多めに'], ['roots', 'ハーフ・クォーターを多めに']].map(function (x) {
      return '<button type="button" class="chip" data-opt="' + x[0] + '" aria-pressed="' + !!S.set[x[0]] + '">' + x[1] + '</button>';
    }).join('');
    $('make').innerHTML =
      '<form class="gen" id="gen">' +
      '<div class="row2"><label class="fld"><span>ドラフトの年</span><input class="inp num" id="f-year" type="number" inputmode="numeric" min="2000" max="2199" value="' + S.set.year + '"></label>' +
      '<div class="fld"><span id="lb-count">作る人数</span><div class="step"><button type="button" data-act="dec" aria-label="1人減らす">−</button>' +
      '<input class="inp num" id="f-count" type="number" inputmode="numeric" min="1" max="60" value="' + S.set.count + '" aria-labelledby="lb-count">' +
      '<button type="button" data-act="inc" aria-label="1人増やす">＋</button></div></div></div>' +
      '<fieldset class="fld"><legend>区分（選んだ中から、実際のドラフトに近い割合で出ます）</legend><div class="chips">' + cats + '</div></fieldset>' +
      '<fieldset class="fld"><legend>守備</legend><div class="chips">' + kinds + '</div></fieldset>' +
      '<fieldset class="fld"><legend>こだわり（押さなくても、ときどき出ます）</legend><div class="chips">' + opts + '</div></fieldset>' +
      '<button class="go" type="submit">候補を生成する</button>' +
      '<button type="button" class="btn-text" data-act="resetset">条件を最初に戻す</button></form><div id="results"></div>';
    renderResults();
  }
  function renderResults() {
    var el = $('results'); if (!el) return;
    if (!S.batch.length) { el.innerHTML = '<p class="empty">人数を決めて「候補を生成する」を押すと、ここに候補が並びます。</p>'; return; }
    var hot = S.batch.filter(function (c) { return c.star >= 300; }).length;
    el.innerHTML = '<h2 id="res-h">できた候補</h2><p class="sum"><b>' + S.batch.length + '人</b>を★の高い順に並べています。' +
      (hot ? '★300以上が<b>' + hot + '人</b>います。' : '★300以上はいません。') + '気に入った候補は「採用する」で記録に残せます。</p>' +
      '<ul class="plates">' + S.batch.map(function (c) { return '<li>' + plate(c, true) + '</li>'; }).join('') + '</ul>' +
      '<div class="tools"><button type="button" class="btn-line" data-act="clearbatch">できた候補を消す</button></div>' +
      '<p class="note">消えるのはここに並んでいる候補だけで、採用した候補は残ります。</p>';
  }
  function readForm() {
    var y = parseInt($('f-year').value, 10), n = parseInt($('f-count').value, 10);
    S.set.year = isFinite(y) ? Math.max(2000, Math.min(2199, y)) : 2026;
    S.set.count = isFinite(n) ? Math.max(1, Math.min(60, n)) : 12;
    $('f-year').value = S.set.year; $('f-count').value = S.set.count;
    store(KEY.set, S.set);
  }
  function doGenerate() {
    readForm();
    if (!S.set.cats.length) { toast('区分を1つ以上選んでください'); return; }
    S.batch = G.generate({ count: S.set.count, year: S.set.year, cats: S.set.cats, kind: S.set.kind === 'any' ? undefined : S.set.kind, mlb: !!S.set.mlb, roots: !!S.set.roots });
    store(KEY.batch, S.batch);
    renderResults();
    var h = $('res-h'); if (h && h.scrollIntoView) h.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- 採用した候補 ---------- */
  function rankOrder(r) { var i = RANKS.indexOf(r.rank); return i < 0 ? 99 : i; }
  function renderBook() {
    $('cnt').textContent = S.recs.length;
    var el = $('book');
    if (!S.recs.length) {
      el.innerHTML = '<p class="empty">まだ採用した候補はいません。<br>「候補を作る」で気に入った候補を採用すると、ここに並びます。</p>' + toolsHtml();
      return;
    }
    var years = {}, built = false;
    S.recs.forEach(function (r) { if (!r.story || r.story.v !== 2) { r.story = { v: 2, salt: (r.story && r.story.salt) || 0 }; built = true; } });
    if (built) store(KEY.rec, S.recs);
    S.recs.forEach(function (r) { (years[r.year] = years[r.year] || []).push(r); });
    var ys = Object.keys(years).map(Number).sort(function (a, b) { return b - a; });
    if (S.by !== 'all' && !years[S.by]) S.by = 'all';
    var opts = '<option value="all">すべての年（' + S.recs.length + '人）</option>' + ys.map(function (y) {
      return '<option value="' + y + '"' + (String(S.by) === String(y) ? ' selected' : '') + '>' + y + '年（' + years[y].length + '人）</option>';
    }).join('');
    var html = '<div class="bar"><select class="inp" id="by" aria-label="表示する年">' + opts + '</select></div>';
    ys.filter(function (y) { return S.by === 'all' || String(S.by) === String(y); }).forEach(function (y) {
      var list = years[y].slice().sort(function (a, b) { return rankOrder(a) - rankOrder(b) || b.c.star - a.c.star; });
      html += '<h3 class="yr">' + y + '年ドラフト<small>' + list.length + '人</small></h3><ul class="recs">' + list.map(function (r) {
        var c = r.c, t = teamOf(r), to = (t || r.rank) ? '<b>' + esc([t, r.rank].filter(Boolean).join(' ')) + '</b>' : '球団と順位はまだ書いていません';
        return '<li><button type="button" class="rec" data-act="open" data-id="' + r.id + '">' +
          '<span class="to">' + to + '</span>' +
          '<span class="n">' + esc(fullName(c)) + '</span><span class="st num"><small>★</small>' + c.star + '</span>' +
          '<span class="d">「' + esc(c.nick) + '」　' + esc(c.catLabel) + '・' + esc(posText(c)) + '　' + esc(c.team) + '</span>' +
          (r.memo ? '<span class="m">' + esc(r.memo) + '</span>' : '') + '</button>' +
          '<button type="button" class="rec-story" data-act="openstory" data-id="' + r.id + '"><b>ストーリー</b><span>' + esc(ST.lead(r.c, memoOf(r), r.story.salt)) + '</span></button></li>';
      }).join('') + '</ul>';
    });
    el.innerHTML = html + toolsHtml();
  }
  function toolsHtml() {
    return '<div class="tools">' +
      (S.recs.length ? '<button type="button" class="btn-line" data-act="copyall">一覧を文字でコピーする</button><button type="button" class="btn-line" data-act="export">バックアップを書き出す</button>' : '') +
      '<button type="button" class="btn-line" data-act="import">バックアップを読み込む</button></div>' +
      '<p class="note">記録はこの端末のブラウザに保存されます。機種を変える前や、念のために、バックアップを書き出しておくと安心です。</p>' +
      '<h3 class="yr">リセット</h3><div class="tools" style="margin-top:0">' +
      (S.recs.length && S.by !== 'all' ? '<button type="button" class="btn-warn" data-act="clearyear">' + esc(S.by) + '年の記録を消す（' + S.recs.filter(function (r) { return String(r.year) === String(S.by); }).length + '人）</button>' : '') +
      (S.recs.length ? '<button type="button" class="btn-warn" data-act="clearrecs">採用した候補をすべて消す（' + S.recs.length + '人）</button>' : '') +
      '<button type="button" class="btn-warn" data-act="resetall">すべて最初の状態に戻す</button></div>' +
      '<p class="note">' + (S.recs.length && S.by === 'all' ? '上で年を選ぶと、その年の記録だけを消せます。' : '') + '消した直後は、画面の下に出る「元に戻す」で取り消せます。</p>';
  }

  /* ---------- 基準と確率 ---------- */
  function pct(p) { return (p * 100 >= 1 ? (p * 100).toFixed(1) : (p * 100).toFixed(2)) + '%'; }
  function oneIn(p) { return Math.round(1 / p) + '人に1人'; }
  function refList(kind, n) {
    return D.REFS.filter(function (r) { return r[3] === kind; }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, n).map(function (r) {
      return '<li><div>' + esc(r[0]) + '<span>' + esc(r[1]) + '</span></div><b class="num">★' + r[2] + '</b></li>';
    }).join('');
  }
  function renderGuide() {
    var odds = G.CAT_KEYS.map(function (k) {
      var c = G.CATS[k], a = c.p300 + c.p350 + c.p400, b = c.p350 + c.p400, d = c.p400;
      var lo = Math.max(c.floor, Math.round(c.mean - 1.28 * c.sd)), hi = Math.min(299, Math.round(c.mean + 1.28 * c.sd));
      var cell = function (t, p) { return '<div><dt>' + t + '</dt><dd class="num">' + pct(p) + '<small>' + oneIn(p) + '</small></dd></div>'; };
      return '<li><h3>' + c.label + '<small class="num">ふつうは★' + lo + '〜' + hi + '</small></h3><dl>' + cell('★300以上', a) + cell('★350以上', b) + cell('★400以上', d) + '</dl></li>';
    }).join('');
    $('guide').innerHTML =
      '<h2>★の見方</h2><p class="lead">★はプロスピ2026の選手データに出る総合値です。このツールでは次の3段階を特別あつかいにしています。</p>' +
      '<ul class="lv"><li><b class="num">★300以上</b><strong>即戦力</strong><span>実在選手でいうと 立石正広 ★309、竹丸和幸 ★303</span></li>' +
      '<li><b class="num">★350以上</b><strong>10年に一度の逸材</strong><span>実在選手でいうと 近本光司 ★368、柳田悠岐 ★355</span></li>' +
      '<li><b class="num">★400以上</b><strong>〇〇の怪物</strong><span>実在選手でいうと 佐藤輝明 ★448、才木浩人 ★443。異名が「浪速の怪物」のようになります</span></li></ul>' +
      '<h2>区分ごとの出やすさ</h2><p class="lead">高い能力の出る確率は、高校・大学・社会人・独立リーグ・海外で変えています。1人作るごとの確率です。</p>' +
      '<ul class="odds">' + odds + '</ul>' +
      '<p class="note">高校生はほとんどが素材型ですが、怪物はいちばん高校から出やすくしています。大学と社会人は即戦力が多く、独立リーグは全体に低めです。' +
      '区分をぜんぶ選んだときの割合は、高校33・大学42・社会人20・独立リーグ5・海外3です。</p>' +
      '<h2>海外組・メジャー志向・ルーツ</h2>' +
      '<ul class="lv"><li><b>海外</b><strong>海を渡った日本人</strong><span>アメリカの高校・短大・大学、マイナーリーグ、独立リーグから日本のドラフトを待つ選手です。学校と球団は実在、選手は架空です</span></li>' +
      '<li><b>メジャー志向</b><strong>2段階</strong><span>「メジャー志向」は将来の挑戦を公言、「メジャーも注目」はメジャー球団も獲得に動く選手。★が高いほど出やすく、ストーリーでは海を渡ることがあります</span></li>' +
      '<li><b>ルーツ</b><strong>ハーフ・クォーター</strong><span>国内の候補のおよそ7%、海外組のおよそ3割。名前・家族・ストーリーに出ます。能力の出方は変えていません</span></li></ul>' +
      '<p class="note">アメリカの大学にいる日本人選手は、メジャーのドラフト対象になる前の年から日本のドラフトで指名できます。2025年にはスタンフォード大の佐々木麟太郎がソフトバンクから1位指名を受けました（<a href="https://www.nippon.com/ja/in-depth/d01270/" target="_blank" rel="noopener">nippon.com の記事</a>）。</p>' +
      '<h2>もとにした実際の★</h2><p class="lead">プロスピ2026に入っている2026年の新人（2025年ドラフト指名選手）の★に合わせて、出方を決めています。</p>' +
      '<h3 class="yr">大学<small>上位指名はおよそ200〜300</small></h3><ul class="refs">' + refList('univ', 8) + '</ul>' +
      '<h3 class="yr">社会人<small>およそ210〜300</small></h3><ul class="refs">' + refList('corp', 6) + '</ul>' +
      '<h3 class="yr">高校<small>およそ150〜245</small></h3><ul class="refs">' + refList('hs', 6) + '</ul>' +
      '<h3 class="yr">独立リーグ</h3><ul class="refs">' + refList('indy', 2) + '</ul>' +
      '<h3 class="yr">主力選手の目安</h3><ul class="refs">' + refList('pro', 12) + '</ul>' +
      '<p class="note">数字は攻略サイト「プロスピ2026攻略Wiki」（al-gest.com）の球団別選手データを2026年末に確認したものです。ゲームのアップデートで変わることがあります。</p>' +
      '<h2>プロスピ2026での使い方</h2><ol class="steps">' +
      '<li>「候補を作る」で人数を決めて生成し、気に入った候補を採用する</li>' +
      '<li>プロスピ2026の「スピリッツ」で、★と能力を目標にオリジナル選手を作る</li>' +
      '<li>ペナントの「人事」→「オリジナル選手登録」で入団させる（2軍に合流します）</li>' +
      '<li>「採用した候補」で、入った球団と順位、その後の成績をメモに残す</li></ol>' +
      '<h2>ストーリーについて</h2><p class="lead">採用した候補には、生い立ちから引退後までのストーリーが付きます。候補を開いて「ストーリー」を押すと読めます。</p>' +
      '<p class="note">中学・高校・大学などの場面は、球歴と年齢ごとの成績に合わせて書かれます。ドラフトの場面は入団メモの球団と順位に合わせて変わります。' +
      '「その後の人生」は想像です。気に入らなければ「ストーリーを作り直す」で別の人生に変えられます。</p>' +
      '<p class="note">★と能力はこのツールの目安です。ゲームの★は基礎能力と特殊能力で決まるので、スピリッツで作るときは★を目標にして、能力は近い形に寄せてください。' +
      '選手の名前は架空で、学校・チーム名は実在のものです。</p>';
  }

  /* ---------- くわしい画面 ---------- */
  function abRow(label, v) {
    var r = G.rank(v);
    return '<li><span class="k">' + label + '</span><span class="rk rk-' + r + '">' + r + '</span><span class="val num">' + v + '</span><span class="track"><i style="width:' + v + '%;background:' + RK_COL[r] + '"></i></span></li>';
  }
  function abText(label, t) { return '<li class="txt"><span class="k">' + label + '</span><b class="num">' + esc(t) + '</b></li>'; }
  function detailHtml(c) {
    var r = recOf(c.id), a = c.ab, h = '';
    if (r) h += '<div class="seg" role="tablist"><button type="button" role="tab" data-view="data" aria-selected="' + (S.view !== 'story') + '">データとメモ</button>' +
      '<button type="button" role="tab" data-view="story" aria-selected="' + (S.view === 'story') + '">ストーリー</button></div>';
    h += plate(c, false);
    if (r && S.view === 'story') return h + storyHtml(c, r);
    if (r) {
      var teamOpts = '<option value="">まだ決めていない</option>' + D.TEAMS.map(function (t) { return '<option value="' + t + '"' + (r.team === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') +
        '<option value="other"' + (r.team === 'other' ? ' selected' : '') + '>その他（自分で書く）</option>';
      var rankOpts = '<option value="">まだ決めていない</option>' + RANKS.map(function (x) { return '<option' + (r.rank === x ? ' selected' : '') + '>' + x + '</option>'; }).join('');
      h += '<div class="memo"><h3>入団メモ</h3><div class="row3">' +
        '<label class="fld"><span>年</span><input class="inp num" id="m-year" type="number" inputmode="numeric" min="2000" max="2199" value="' + r.year + '"></label>' +
        '<label class="fld"><span>入団した球団</span><select class="inp" id="m-team">' + teamOpts + '</select></label>' +
        '<label class="fld"><span>指名順位</span><select class="inp" id="m-rank">' + rankOpts + '</select></label></div>' +
        '<label class="fld" id="m-other-w"' + (r.team === 'other' ? '' : ' hidden') + '><span>球団の名前</span><input class="inp" id="m-other" type="text" maxlength="30" value="' + esc(r.teamOther || '') + '"></label>' +
        '<label class="fld"><span>メモ（競合の数、背番号、入団後の成績など）</span><textarea class="inp" id="m-memo" maxlength="2000" placeholder="例：3球団競合のすえ入団。1年目は先発で8勝、新人王">' + esc(r.memo || '') + '</textarea></label>' +
        '<div class="memo-foot"><span class="saved" id="m-saved" aria-live="polite"></span><button type="button" class="btn-text" data-act="clearmemo">入団メモを空にする</button></div></div>';
    } else {
      h += '<div class="cta"><button type="button" class="btn-main" data-act="adopt" data-id="' + c.id + '">この候補を採用する</button>' +
        '<p class="note">採用すると、入団メモを書けるようになり、この選手の人生のストーリーができます。</p></div>';
    }
    /* プロフィール */
    var b = c.birth, refs = (c.ref || []).map(function (x) { return esc(x.name) + '（' + esc(x.desc) + '）★' + x.star; }).join('<br>');
    h += '<div class="sec"><h2>プロフィール</h2><dl class="dl">' +
      '<dt>区分</dt><dd>' + esc(c.catLabel) + '（' + esc(c.grade) + '・' + c.age + '歳' + (c.route ? '・' + esc(c.route) : '') + '）</dd>' +
      '<dt>生年月日</dt><dd class="num">' + b.y + '年' + b.m + '月' + b.d + '日</dd>' +
      '<dt>出身</dt><dd>' + esc(prefFull(c.home)) + '</dd>' +
      (c.roots ? '<dt>ルーツ</dt><dd>' + esc(c.roots.label) + '</dd>' : '') +
      (c.mlb ? '<dt>将来の希望</dt><dd>' + (c.mlb === 2 ? 'メジャー志向（メジャー球団も獲得に動く）' : 'メジャー志向（将来の挑戦を公言）') + '</dd>' : '') +
      '<dt>体格・投打</dt><dd class="num">' + c.h + 'cm ' + c.w + 'kg　' + c.throws + '投' + c.bats + '打</dd>' +
      '<dt>タイプ</dt><dd>' + (c.isP ? esc(c.archeLabel) + 'の' + c.throws + '腕（' + esc(c.form) + '）' : esc(c.archeLabel)) + '</dd>' +
      '<dt>所属</dt><dd>' + esc(c.team) + (c.teamLg ? '（' + esc(c.teamLg) + '）' : '') + '</dd>' +
      (!c.isP && c.cat === 'hs' && c.hsHR ? '<dt>高校通算</dt><dd class="num">' + c.hsHR + '本塁打</dd>' : '') +
      (!c.isP ? '<dt>測定</dt><dd class="num">50m ' + c.t50 + '秒　遠投 ' + c.throwDist + 'm' + (c.pos === 'C' ? '　二塁送球 ' + c.pop + '秒' : '') + '</dd>' : '') +
      '<dt>指名の見立て</dt><dd>' + esc(c.proj) + '</dd>' +
      (refs ? '<dt>★の近い<br>実在選手</dt><dd>' + refs + '</dd>' : '') + '</dl>';
    /* 能力 */
    h += '<h2>能力</h2><ul class="ab">';
    if (c.isP) {
      h += abText('球速', a.velo + 'km/h') + abRow('球威', a.stuff) + abRow('コントロール', a.control) + abRow('スタミナ', a.stamina) + abRow('メンタル', a.mental) + abRow('回復力', a.recover) + '</ul>';
      h += '<p class="sub">変化球（変化量）</p><ul class="pit">' + c.pitches.map(function (p) {
        var d = ''; for (var i = 1; i <= 7; i++) d += '<i class="' + (i <= p.v ? 'on' : '') + '"></i>';
        return '<li><span>' + esc(p.n) + '</span><span class="dots" aria-hidden="true">' + d + '</span><b class="num">' + p.v + '</b></li>';
      }).join('') + '</ul>';
      h += '<p class="sub">登板の適性</p><ul class="tags plain">' + Object.keys(c.apt).map(function (k) { return '<li>' + k + ' ' + c.apt[k] + '</li>'; }).join('') + '</ul>';
      if (c.twoWay) h += '<p class="sub">打者としての能力（二刀流）</p><ul class="ab">' + abRow('ミート', c.twoWay.meet) + abRow('パワー', c.twoWay.power) + abRow('走力', c.twoWay.run) + '</ul>';
    } else {
      h += abText('弾道', c.dandou) + abRow('ミート（対右）', a.meetR) + abRow('ミート（対左）', a.meetL) + abRow('パワー', a.power) + abRow('走力', a.run) + abRow('肩力', a.arm) +
        abRow('守備力', a.field) + abRow('捕球', a.catchB) + abRow('スローイング', a.throwB) + abRow('回復力', a.recover) + '</ul>';
      h += '<p class="sub">守備位置</p><ul class="tags plain"><li>' + esc(c.posLabel) + ' ' + G.rank(a.field) + a.field + '</li>' +
        c.subs.map(function (s) { return '<li>' + esc(s.pos) + ' ' + G.rank(s.v) + s.v + '</li>'; }).join('') + '</ul>';
    }
    h += '<p class="sub">特殊能力</p>' + (c.sp.length ? '<ul class="tags">' + c.sp.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '<p style="margin:6px 0 0">なし</p>');
    /* 球歴 */
    h += '<h2>球歴</h2><ol class="path">' + c.career.map(function (s) {
      return '<li>' + esc(s.name) + '<small>' + esc(s.label) + '・' + esc(prefFull(s.pref)) + (s.lg ? '・' + esc(s.lg) : '') + (s.note ? '・' + esc(s.note) : '') + '</small></li>';
    }).join('') + '</ol>';
    /* 年齢ごとの成績 */
    h += '<h2>年齢ごとの成績</h2><ol class="tl">' + c.timeline.map(function (t) {
      return '<li><div class="a"><b class="num">' + t.age + '歳</b><small>' + esc(t.lab) + '</small></div><div><span class="t">' + esc(t.team) + '</span><span class="l num">' + esc(t.line) + '</span>' +
        (t.topic ? '<span class="e">' + esc(t.topic) + '</span>' : '') + '</div></li>';
    }).join('') + '</ol>';
    /* 特徴 */
    h += '<h2>特徴と強み</h2><ul class="pts">' + c.strengths.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
      '<p class="sub">課題</p><ul class="pts">' + c.issues.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    h += '<h2>スカウト評</h2><div class="report">' + c.report.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div></div>';
    h += '<div class="foot"><button type="button" class="btn-line" data-act="copy" data-id="' + c.id + '">この候補を文字でコピーする</button>' +
      (r ? '<button type="button" class="btn-warn" data-act="unadopt" data-id="' + c.id + '">採用を取り消す</button>' : '') + '</div>';
    return h;
  }
  /* 長い段落は、スマホで読みやすいように2〜3文ごとに分ける（「」の中では切らない） */
  function chunks(p, max) {
    var out = [], cur = '', depth = 0, sen = '';
    for (var i = 0; i < p.length; i++) {
      var ch = p.charAt(i); sen += ch;
      if (ch === '「') depth++; else if (ch === '」') depth = Math.max(0, depth - 1);
      if (ch === '。' && depth === 0) { if (cur && (cur + sen).length > max) { out.push(cur); cur = sen; } else cur += sen; sen = ''; }
    }
    cur += sen; if (cur) out.push(cur);
    return out;
  }
  function storyHtml(c, r) {
    var st = ensureStory(r), chs = st.chapters, imagSeen = false;
    var h = '<div class="sec story"><p class="hook">' + esc(st.lead) + '</p>';
    if (st.blank) h += '<p class="note lead-note">入団メモの' + (st.blank.team && st.blank.rank ? '球団と順位' : st.blank.team ? '球団' : '順位') + 'がまだ空なので、ドラフトから先は仮に「' +
      esc([st.blank.team || teamOf(r), st.blank.rank || r.rank].filter(Boolean).join(' ')) + '」として書いています。メモを入れると、その内容に書き変わります。</p>';
    h += '<nav class="toc" aria-label="もくじ">' + chs.map(function (ch, i) { return '<button type="button" data-act="jump" data-to="ch' + i + '">' + esc(ch.t) + '</button>'; }).join('') +
      '<button type="button" data-act="jump" data-to="ch-v">まわりの声</button><button type="button" data-act="jump" data-to="ch-y">年表</button></nav>';
    chs.forEach(function (ch, i) {
      h += '<section id="ch' + i + '"><h2>' + esc(ch.t) + '<small class="num">' + esc(ch.s) + (ch.sub ? '　' + esc(ch.sub) : '') + '</small></h2>';
      if (ch.imag && !imagSeen) { imagSeen = true; h += '<p class="note lead-note">ここから先は想像です。実際の歩みは、ペナントの結果を入団メモに残してください。</p>'; }
      ch.secs.forEach(function (sec) {
        if (sec.h) h += '<h3 class="sh">' + esc(sec.h) + '</h3>';
        if (sec.st) h += '<p class="stl num">' + esc(sec.st) + '</p>';
        sec.p.forEach(function (p) { h += chunks(p, 150).map(function (q) { return '<p>' + esc(q) + '</p>'; }).join(''); });
      });
      h += '</section>';
    });
    h += '<section id="ch-v"><h2>まわりの声</h2>' + st.voices.map(function (v) { return '<p class="voice">' + esc(v) + '</p>'; }).join('') + '</section>';
    if (st.total) h += '<section><h2>通算成績<small>想像</small></h2><p class="stl num">' + esc(st.total) + '</p></section>';
    h += '<section id="ch-y"><h2>年表</h2><ol class="chrono">' + st.chrono.map(function (x) { return '<li><b class="num">' + x[0] + '</b><span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ol></section>';
    return h + '</div><div class="foot"><button type="button" class="btn-line" data-act="copystory" data-id="' + c.id + '">ストーリーを文字でコピーする</button>' +
      '<button type="button" class="btn-line" data-act="restory" data-id="' + c.id + '">ストーリーを作り直す</button></div>';
  }
  function openSheet(id, keepScroll) {
    var c = candOf(id); if (!c) return;
    var sh = $('sheet'), was = sh.hidden, top = sh.scrollTop;
    S.open = id;
    $('sheet-cap').textContent = ((recOf(id) || {}).year || c.year) + '年ドラフト候補';
    $('sheet-in').innerHTML = detailHtml(c);
    sh.hidden = false; document.body.classList.add('locked');
    sh.scrollTop = keepScroll ? top : 0;
    if (was) { try { history.pushState({ sheet: 1 }, ''); } catch (e) { } sh.querySelector('button').focus(); }
  }
  function closeSheet(fromPop) {
    var sh = $('sheet'); if (sh.hidden) return;
    sh.hidden = true; document.body.classList.remove('locked'); S.open = null;
    if (!fromPop && history.state && history.state.sheet) { try { history.back(); } catch (e) { } }
    if (S.tab === 'book') renderBook();
  }
  window.addEventListener('popstate', function () { closeSheet(true); });

  /* ---------- 採用と記録 ---------- */
  function adopt(id) {
    var c = candOf(id); if (!c || recOf(id)) return;
    S.recs.push({ id: c.id, c: c, year: c.year, team: '', teamOther: '', rank: '', memo: '', at: Date.now(), story: { v: 2, salt: 0 } });
    if (!store(KEY.rec, S.recs)) { S.recs.pop(); return; }
    $('cnt').textContent = S.recs.length;
    renderResults();
    if (S.open === id) { S.view = 'data'; openSheet(id, false); toast('採用しました。入団メモとストーリーができました'); }
    else toast('採用しました。「採用した候補」でメモとストーリーを見られます');
  }
  function unadopt(id) {
    if (!recOf(id)) return;
    var before = snap();
    S.recs = S.recs.filter(function (r) { return r.id !== id; });
    store(KEY.rec, S.recs);
    $('cnt').textContent = S.recs.length;
    renderResults();
    var inBatch = S.batch.some(function (c) { return c.id === id; });
    if (inBatch && S.tab !== 'book') openSheet(id, false); else closeSheet(false);
    if (S.tab === 'book') renderBook();
    offerUndo('採用を取り消しました', before);
  }

  /* ---------- リセット ---------- */
  function clearBatch() {
    if (!S.batch.length) return;
    var before = snap(); S.batch = []; store(KEY.batch, S.batch); renderResults();
    offerUndo('できた候補を消しました', before);
  }
  function resetSet() {
    var before = snap(); S.set = JSON.parse(JSON.stringify(DEF)); store(KEY.set, S.set); renderMake();
    offerUndo('条件を最初に戻しました', before);
  }
  function clearYear() {
    var y = String(S.by), n = S.recs.filter(function (r) { return String(r.year) === y; }).length;
    if (!n || !window.confirm(y + '年の記録（' + n + '人）を消します。入団メモとストーリーも消えます。')) return;
    var before = snap(); S.recs = S.recs.filter(function (r) { return String(r.year) !== y; }); S.by = 'all';
    store(KEY.rec, S.recs); renderBook(); renderResults();
    offerUndo(y + '年の記録を消しました', before);
  }
  function clearRecs() {
    if (!S.recs.length || !window.confirm('採用した候補をすべて消します（' + S.recs.length + '人）。入団メモとストーリーも消えます。')) return;
    var before = snap(); S.recs = []; S.by = 'all'; store(KEY.rec, S.recs); renderBook(); renderResults();
    offerUndo('採用した候補をすべて消しました', before);
  }
  function resetAll() {
    if (!window.confirm('すべて最初の状態に戻します。採用した候補、できた候補、生成の条件が消えます。')) return;
    var before = snap(); S.recs = []; S.batch = []; S.set = JSON.parse(JSON.stringify(DEF)); S.by = 'all';
    store(KEY.rec, S.recs); store(KEY.batch, S.batch); store(KEY.set, S.set);
    renderMake(); renderBook();
    offerUndo('すべて最初の状態に戻しました', before);
  }
  function clearMemo() {
    var r = recOf(S.open); if (!r) return;
    var before = snap(); r.team = ''; r.teamOther = ''; r.rank = ''; r.memo = ''; r.year = r.c.year;
    store(KEY.rec, S.recs); openSheet(r.id, true);
    offerUndo('入団メモを空にしました', before);
  }
  function reStory(id) {
    var r = recOf(id); if (!r) return;
    var before = snap(); r.story = { v: 2, salt: ((r.story && r.story.salt) || 0) + 1 };
    store(KEY.rec, S.recs); openSheet(id, false);
    offerUndo('ストーリーを作り直しました', before);
  }
  var savedT;
  function saveMemo() {
    var r = recOf(S.open); if (!r) return;
    var y = parseInt($('m-year').value, 10);
    if (isFinite(y) && y >= 2000 && y <= 2199) r.year = y;
    r.team = $('m-team').value; r.rank = $('m-rank').value; r.memo = $('m-memo').value; r.teamOther = $('m-other').value;
    $('m-other-w').hidden = r.team !== 'other';
    if (store(KEY.rec, S.recs)) {
      $('sheet-cap').textContent = r.year + '年ドラフト候補';
      var s = $('m-saved'); s.textContent = '保存しました'; clearTimeout(savedT); savedT = setTimeout(function () { s.textContent = ''; }, 1800);
    }
  }

  /* ---------- 文字にする・バックアップ ---------- */
  function candText(c, r) {
    var a = c.ab, L = [];
    L.push('【' + (r ? r.year : c.year) + '年ドラフト候補】' + fullName(c) + '（' + c.name.seiK + ' ' + c.name.meiK + '）「' + c.nick + '」');
    L.push('★' + c.star + '（' + c.tier.label + '） ' + c.catLabel + '・' + posText(c) + ' ' + c.throws + '投' + c.bats + '打 ' + c.h + 'cm' + c.w + 'kg ' + c.age + '歳 ' + prefFull(c.home) + '出身');
    L.push('所属: ' + c.team + (c.teamLg ? '（' + c.teamLg + '）' : '') + (extraTags(c).length ? ' ／ ' + extraTags(c).join('・') : '') + (c.roots ? '（' + c.roots.label + '）' : ''));
    L.push('球歴: ' + c.career.map(function (s) { return s.name; }).join(' → '));
    var rk = function (n, v) { return n + G.rank(v) + v; };
    if (c.isP) {
      L.push('能力: 球速' + a.velo + 'km/h ' + rk('球威', a.stuff) + ' ' + rk('コントロール', a.control) + ' ' + rk('スタミナ', a.stamina) + ' ' + rk('メンタル', a.mental));
      L.push('変化球: ' + c.pitches.map(function (p) { return p.n + p.v; }).join(' '));
    } else {
      L.push('能力: 弾道 ' + c.dandou + ' ' + rk('ミート対右', a.meetR) + ' ' + rk('対左', a.meetL) + ' ' + rk('パワー', a.power) + ' ' + rk('走力', a.run) + ' ' + rk('肩力', a.arm) + ' ' + rk('守備力', a.field) + ' ' + rk('捕球', a.catchB) + ' ' + rk('スローイング', a.throwB));
      if (c.subs.length) L.push('サブポジション: ' + c.subs.map(function (s) { return s.pos + G.rank(s.v) + s.v; }).join(' '));
    }
    L.push('特殊能力: ' + (c.sp.length ? c.sp.join('、') : 'なし'));
    L.push('強み: ' + c.strengths.join(' / '));
    L.push('課題: ' + c.issues.join(' / '));
    L.push('年齢ごとの成績:');
    c.timeline.forEach(function (t) { L.push('  ' + t.age + '歳 ' + t.lab + ' ' + t.team + '｜' + t.line + (t.topic ? '｜' + t.topic : '')); });
    L.push('スカウト評: ' + c.report.join(' '));
    if (r) { L.push('入団メモ: ' + r.year + '年 ' + ([teamOf(r), r.rank].filter(Boolean).join(' ') || '球団・順位は未記入') + (r.memo ? ' / ' + r.memo : '')); }
    return L.join('\n');
  }
  function listText() {
    var rs = S.recs.slice().sort(function (a, b) { return b.year - a.year || rankOrder(a) - rankOrder(b) || b.c.star - a.c.star; });
    return rs.map(function (r) {
      var c = r.c;
      return r.year + '年 ' + ([teamOf(r), r.rank].filter(Boolean).join(' ') || '未記入') + '｜' + fullName(c) + '（' + c.catLabel + '・' + posText(c) + '・' + c.team + '）★' + c.star + '「' + c.nick + '」' + (r.memo ? '｜' + r.memo.replace(/\n/g, ' ') : '');
    }).join('\n');
  }
  function copyText(t, okMsg) {
    var done = function () { toast(okMsg); };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('コピーできませんでした'); }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  }
  function exportData() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    var blob = new Blob([JSON.stringify({ app: 'ps-draft', v: 1, at: d.toISOString(), records: S.recs }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'draft-kiroku-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('バックアップを書き出しました');
  }
  function importData(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var data; try { data = JSON.parse(fr.result); } catch (e) { toast('読み込めませんでした。バックアップのファイルか確認してください'); return; }
      var list = data && Array.isArray(data.records) ? data.records : null;
      if (!list || !list.every(function (r) { return r && r.id && r.c && r.c.name && r.c.timeline; })) { toast('このファイルには記録が入っていません'); return; }
      if (!window.confirm(list.length + '人の記録を読み込みます。同じ候補は上書きされ、それ以外はいまの記録に追加されます。')) return;
      list.forEach(function (r) {
        var i = -1; S.recs.forEach(function (x, j) { if (x.id === r.id) i = j; });
        if (i >= 0) S.recs[i] = r; else S.recs.push(r);
      });
      store(KEY.rec, S.recs); renderBook(); renderResults();
      toast(list.length + '人の記録を読み込みました');
    };
    fr.readAsText(file);
  }

  /* ---------- 操作 ---------- */
  function setTab(t) {
    S.tab = t;
    ['make', 'book', 'guide'].forEach(function (k) {
      $(k).hidden = k !== t; $('tab-' + k).setAttribute('aria-selected', String(k === t));
    });
    if (t === 'book') renderBook();
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-tab],[data-act],[data-cat],[data-kind],[data-view],[data-opt]') : null; if (!el) return;
    var d = el.dataset;
    if (d.tab) { setTab(d.tab); return; }
    if (d.view) { S.view = d.view; if (S.open) openSheet(S.open, false); return; }
    if (d.cat) {
      var i = S.set.cats.indexOf(d.cat); if (i >= 0) S.set.cats.splice(i, 1); else S.set.cats.push(d.cat);
      S.set.cats = G.CAT_KEYS.filter(function (k) { return S.set.cats.indexOf(k) >= 0; });
      el.setAttribute('aria-pressed', String(i < 0)); store(KEY.set, S.set); return;
    }
    if (d.opt) { S.set[d.opt] = !S.set[d.opt]; el.setAttribute('aria-pressed', String(!!S.set[d.opt])); store(KEY.set, S.set); return; }
    if (d.kind) {
      S.set.kind = d.kind;
      Array.prototype.forEach.call(document.querySelectorAll('[data-kind]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.kind === d.kind)); });
      store(KEY.set, S.set); return;
    }
    switch (d.act) {
      case 'inc': case 'dec':
        var f = $('f-count'), n = parseInt(f.value, 10) || 0; f.value = Math.max(1, Math.min(60, n + (d.act === 'inc' ? 1 : -1))); readForm(); break;
      case 'open': S.view = 'data'; openSheet(d.id); break;
      case 'openstory': S.view = 'story'; openSheet(d.id); break;
      case 'close': closeSheet(false); break;
      case 'adopt': adopt(d.id); break;
      case 'unadopt': unadopt(d.id); break;
      case 'copy': var c = candOf(d.id); if (c) copyText(candText(c, recOf(d.id)), 'コピーしました'); break;
      case 'copyall': copyText(listText(), '一覧をコピーしました'); break;
      case 'export': exportData(); break;
      case 'undo': doUndo(); break;
      case 'clearbatch': clearBatch(); break;
      case 'resetset': resetSet(); break;
      case 'clearyear': clearYear(); break;
      case 'clearrecs': clearRecs(); break;
      case 'resetall': resetAll(); break;
      case 'clearmemo': clearMemo(); break;
      case 'restory': reStory(d.id); break;
      case 'jump': var tg = $(d.to); if (tg && tg.scrollIntoView) tg.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'copystory': var rr = recOf(d.id); if (rr) { ensureStory(rr); copyText(ST.toText(rr.c, memoOf(rr), rr.story.salt), 'ストーリーをコピーしました'); } break;
      case 'import': $('file').value = ''; $('file').click(); break;
    }
  });
  document.addEventListener('submit', function (e) { if (e.target.id === 'gen') { e.preventDefault(); doGenerate(); } });
  document.addEventListener('change', function (e) {
    var id = e.target.id;
    if (id === 'by') { S.by = e.target.value; renderBook(); }
    else if (id === 'file') { if (e.target.files && e.target.files[0]) importData(e.target.files[0]); }
    else if (id === 'f-year' || id === 'f-count') readForm();
    else if (/^m-/.test(id)) saveMemo();
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'm-memo' || e.target.id === 'm-other') saveMemo(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(false); });

  $('cnt').textContent = S.recs.length;
  renderMake(); renderGuide();
});
