/* ドラフト候補メーカー: 採用した選手の人生ストーリー
   球歴・年齢ごとの成績・成長のしかたをもとに、生い立ちから引退後までを文章にする。
   ドラフトの場面は入団メモ（球団・順位・年）に合わせて毎回組み立てる。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.DraftStory = factory(root.DRAFT_DATA);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  var R = Math.random;
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var ri = function (a, b) { return a + Math.floor(R() * (b - a + 1)); };
  var pick = function (arr) { return arr[Math.floor(R() * arr.length)]; };
  var chance = function (p) { return R() < p; };
  function wpick(items, wf) {
    var tot = 0, ws = [], i;
    for (i = 0; i < items.length; i++) { var w = Math.max(0, wf(items[i], i)); ws.push(w); tot += w; }
    var r = R() * tot;
    for (i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function prefFull(p) { return p === '北海道' ? p : p === '東京' ? '東京都' : (p === '大阪' || p === '京都') ? p + '府' : p + '県'; }
  function regionOf(pref) { for (var i = 0; i < D.PREFS.length; i++) if (D.PREFS[i].n === pref) return D.PREFS[i].r; return '関東'; }

  /* 成績の行を数字に戻す */
  function parseLine(line) {
    var m;
    if ((m = /(\d+)試合 (\d+)勝(\d+)敗(?: (\d+)セーブ)? 防御率([\d.]+) (\d+)回(?:\d\/3)? (\d+)奪三振 最速(\d+)km\/h/.exec(line)))
      return { p: 1, g: +m[1], w: +m[2], l: +m[3], sv: +(m[4] || 0), era: m[5], ip: +m[6], so: +m[7], v: +m[8] };
    if ((m = /(\d+)試合 打率([\d.]+) (\d+)本塁打 (\d+)打点 (\d+)盗塁/.exec(line)))
      return { b: 1, g: +m[1], avg: m[2], hr: +m[3], rbi: +m[4], sb: +m[5] };
    if ((m = /最速(\d+)km\/h/.exec(line))) return { jr: 1, v: +m[1], chujiku: /中軸/.test(line) };
    if ((m = /(.+)で(\d)番を打つ/.exec(line))) return { jr: 1, pos: m[1], order: +m[2] };
    return { none: 1 };
  }
  function yrOf(lab) { var m = /(\d+)/.exec(lab); return m ? +m[1] : 0; }
  function typeOf(lab) { return /^中/.test(lab) ? 'jr' : /^高/.test(lab) ? 'hs' : /^大/.test(lab) ? 'univ' : /^社会人/.test(lab) ? 'corp' : 'indy'; }
  function isStrongHS(stage) {
    var list = D.HS[stage.pref] || [], raw = list.indexOf(stage.name) >= 0 ? stage.name : stage.name.replace(/高$/, ''), i = list.indexOf(raw);
    if (i >= 0 && i < 3) return true;
    return D.HS_STAR.some(function (s) { return s[0] === raw && s[1] === stage.pref; });
  }
  var JR_TEAM = {
    '北海道': ['北海道日本ハムファイターズジュニア'], '東北': ['東北楽天ゴールデンイーグルスジュニア'], '東海': ['中日ドラゴンズジュニア'],
    '近畿': ['阪神タイガースジュニア', 'オリックス・バファローズジュニア'], '中国': ['広島東洋カープジュニア'], '九州': ['福岡ソフトバンクホークスジュニア']
  };
  var JR_KANTO = { '東京': ['読売ジャイアンツジュニア', '東京ヤクルトスワローズジュニア'], '神奈川': ['横浜DeNAベイスターズジュニア'], '千葉': ['千葉ロッテマリーンズジュニア'], '埼玉': ['埼玉西武ライオンズジュニア'] };
  function npbJr(pref) {
    var r = regionOf(pref);
    if (r === '関東') return pick(JR_KANTO[pref] || ['読売ジャイアンツジュニア', '東京ヤクルトスワローズジュニア', '埼玉西武ライオンズジュニア', '千葉ロッテマリーンズジュニア']);
    return JR_TEAM[r] ? pick(JR_TEAM[r]) : '';
  }
  function otherName(c) {
    for (var i = 0; i < 30; i++) {
      var s = pick(D.SURNAMES), g = pick(D.GIVEN);
      if (s[0] === c.name.sei || g[0] === c.name.mei || D.BLOCK.indexOf(s[0] + g[0]) >= 0) continue;
      return s[0] + g[0];
    }
    return '本田岳';
  }

  /* ---------- ストーリーを作る ---------- */
  function build(c, salt) {
    salt = salt || 0;
    R = seeded(hash(c.id + '|' + salt));
    var P = c.isP, hand = c.throws + '腕', me = P ? hand : c.posLabel, b = c.birth, Y = c.year, A = c.age;
    var yOf = function (age) { return Y - (A - age); };
    var rows = c.timeline.map(function (r) { return { age: r.age, lab: r.lab, team: r.team, topic: r.topic || '', t: typeOf(r.lab), yr: yrOf(r.lab), d: parseLine(r.line), hurt: /離脱/.test(r.topic || '') }; });
    var by = function (t) { return rows.filter(function (r) { return r.t === t; }); };
    var stageOf = function (re) { for (var i = 0; i < c.career.length; i++) if (re.test(c.career[i].label)) return c.career[i]; return null; };
    var jr = c.career[0], hs = c.career[1], univ = stageOf(/^大学/), corp = stageOf(/^社会人/), indy = stageOf(/独立|ファーム/);
    var order = c.career.map(function (s) { return /^大学/.test(s.label) ? 'univ' : /^社会人/.test(s.label) ? 'corp' : /独立|ファーム/.test(s.label) ? 'indy' : /^高校/.test(s.label) ? 'hs' : 'jr'; });
    var nextOf = function (t) { var i = order.indexOf(t); return i >= 0 && i < order.length - 1 ? order[i + 1] : ''; };
    var hsStrong = isStrongHS(hs), away = hs.pref !== c.home;
    var hurtRow = rows.filter(function (r) { return r.hurt; })[0] || null;
    var last = c.career[c.career.length - 1];

    /* 人物像 */
    var fam = wpick([
      { k: 'bro', t: '父、母、兄', s: ri(2, 4) + '歳上の兄がいて、何をするにも兄のあとをついて回る子どもだった。', w: 22 },
      { k: 'bro', t: '父、母、兄2人', s: '2人の兄がいる末っ子で、遊び相手はいつも年上だった。', w: 8 },
      { k: 'sis', t: '父、母、姉', s: '姉と2人きょうだいの長男。', w: 14 },
      { k: 'lil', t: '父、母、弟', s: '弟と2人きょうだいの長男で、小さいころから面倒見がよかった。', w: 14 },
      { k: 'lil', t: '父、母、妹', s: '妹と2人きょうだいで、妹の前ではいいところを見せたがる兄だった。', w: 12 },
      { k: 'bro', t: '父、母、兄、妹', s: '兄と妹にはさまれた3人きょうだいの真ん中。', w: 8 },
      { k: 'only', t: '父、母（一人っ子）', s: '一人っ子で、休みの日は父とのキャッチボールが何よりの楽しみだった。', w: 10 },
      { k: 'big', t: '祖父母、父、母、姉、弟', s: '祖父母も一緒に暮らす7人家族で、食卓はいつもにぎやかだった。', w: 5 },
      { k: 'mom', t: '母、弟', s: '母と弟との3人暮らし。母は仕事を終えると、毎日グラウンドまで迎えに来てくれた。', w: 5 }
    ], function (x) { return x.w; });
    var par = fam.k === 'mom'
      ? pick([{ t: '母は元ソフトボール選手', s: '母は元ソフトボール選手で、最初のキャッチボールの相手は母だった。' }, { t: '家族に野球の経験者はいない', s: '家族に野球の経験者はおらず、ルールは母と一緒に覚えた。' }])
      : wpick([
        { t: '父は元高校球児', s: '父は元高校球児で、家にはいつも野球中継が流れていた。', w: 28 },
        { t: '父は社会人野球の経験者', s: '父は社会人野球までプレーした人で、最初のコーチでもあった。', w: 6 },
        { t: '両親に野球の経験はない', s: '両親に野球の経験はなく、ルールは子どもと一緒に覚えたという。', w: 28 },
        { t: '母は元ソフトボール選手', s: '母は元ソフトボール選手で、フォームに一番うるさいのは母だった。', w: 8 },
        { t: '父は少年野球のコーチ', s: '父は地元の少年野球チームでコーチをしていた。', w: 12 },
        { t: '父はサッカー経験者', s: '父はサッカー経験者で、最初に買ってもらったのはサッカーボールだった。', w: 8 },
        { t: '祖父が大の野球好き', s: '祖父が大の野球好きで、ひざの上でプロ野球中継を見て育った。', w: 8 }
      ], function (x) { return x.w; });
    var grade = wpick([1, 2, 3, 4, 5], function (g) { return [25, 25, 28, 17, 5][g - 1]; });
    var teamType = wpick(['軟式少年野球チーム', 'ソフトボールのスポーツ少年団', '硬式のリトルリーグ'], function (x, i) { return [70, 15, 15][i]; });
    var trigs = [
      { k: 'friend', t: '友だちに誘われた体験練習', s: '友だちに誘われて体験練習に行き、その日のうちに入団を決めた。' },
      { k: 'stadium', t: '父と見に行ったプロ野球の試合', s: '父に連れられて行ったプロ野球の試合で、スタンドまで届く打球に目を奪われたのがきっかけだった。' },
      { k: 'koshien', t: 'テレビで見た夏の甲子園', s: 'テレビで見た夏の甲子園に夢中になり、次の週には近所のチームの練習に参加していた。' },
      { k: 'glove', t: '祖父に買ってもらったグラブ', s: '祖父にグラブを買ってもらった日は、それを枕元に置いて寝たという。' }
    ];
    if (fam.k === 'bro') trigs.push({ k: 'bro', t: '兄の練習について行ったこと', s: '兄の練習について行くうちに、気づけば自分もユニホームを着ていた。' }, { k: 'bro', t: '兄の練習について行ったこと', s: '兄の試合を見に行くたび、ベンチの横でバットを振っていた。' });
    if (fam.k === 'mom') trigs = trigs.filter(function (x) { return x.k !== 'stadium'; });
    var trig = pick(trigs);
    var persona = pick(['負けず嫌いで研究熱心', '寡黙な努力家', '明るく、チームのムードメーカー', 'マイペースで物おじしない', 'まじめで責任感が強い', '繊細で完璧主義',
      'おおらかで、細かいことは気にしない', '頑固で、納得するまでやめない', '人見知りだが、グラウンドでは別人', '冷静で、感情を表に出さない', '人なつっこく、先輩にかわいがられる', '闘志を前面に出す熱血漢']);
    var idol = P
      ? (c.throws === '左' ? pick(['今永昇太', '宮城大弥', '菊池雄星', '和田毅', '杉内俊哉']) : pick(['ダルビッシュ有', '山本由伸', '大谷翔平', '田中将大', '千賀滉大', '佐々木朗希', '菅野智之', '藤川球児']))
      : (c.pos === 'C' ? pick(['甲斐拓也', '古田敦也', '阿部慎之助', '城島健司'])
        : c.arche === 'slugger' || c.arche === 'powerarm' ? pick(['大谷翔平', '村上宗隆', '岡本和真', '柳田悠岐', '松井秀喜', '鈴木誠也'])
          : c.arche === 'speed' ? pick(['イチロー', '近本光司', '周東佑京', '赤星憲広'])
            : c.arche === 'defense' ? pick(['源田壮亮', '菊池涼介', '今宮健太', '宮本慎也']) : pick(['坂本勇人', 'イチロー', '吉田正尚', '山田哲人', '近藤健介', '牧秀悟']));
    var motto = pick(['一球入魂', '継続は力なり', '凡事徹底', '不撓不屈', '練習は嘘をつかない', '感謝', '日々成長', '雑草魂', '初志貫徹', '一意専心', '泰然自若', '全力疾走', '我慢', '平常心']);
    var food = pick(['母の作るカレー', '焼き肉', 'ラーメン', '唐揚げ', 'すし', '祖母の煮物', 'ハンバーグ', 'お好み焼き', '白いご飯', 'うなぎ']);
    var hobby = pick(['釣り', 'サウナ', '音楽を聴くこと', '読書', 'ゲーム', '料理', '映画鑑賞', '温泉めぐり', '将棋', '散歩', '対戦相手の映像を見ること']);
    var mentorWho = pick(['高校の監督', '中学時代の監督'].concat(univ ? ['大学の監督'] : []).concat(fam.k === 'mom' ? [] : ['父']));
    var mentorSay = pick(['お前はまだ、自分の力の半分も使っていない', '結果は変えられない。準備は変えられる', 'うまい選手より、強い選手になれ', '人の3倍やって、やっと人並みだ',
      '打たれた日こそ、胸を張って帰れ', '野球の前に、人であれ', '迷ったら、しんどいほうを選べ', '道具を大事にしない選手は、うまくならない']);
    /* ライバル（名前は架空、学校・チームは実在） */
    var rvTeam = '', rvWhere = '';
    if (c.cat === 'hs') {
      var hl = (D.HS[last.pref] || []).filter(function (n) { return last.name.indexOf(n) !== 0; }).slice(0, 6);
      rvTeam = hl.length ? pick(hl) : ''; if (rvTeam && !/高$/.test(rvTeam) && rvTeam !== '早稲田実') rvTeam += '高'; rvWhere = '同じ' + (last.pref === '北海道' ? '北海道' : last.pref === '東京' ? '東京' : prefFull(last.pref));
    } else if (c.cat === 'univ') {
      var ul = D.UNIV.filter(function (u) { return u[1] === last.lg && u[0] !== last.name; }); rvTeam = ul.length ? pick(ul)[0] : ''; rvWhere = '同じリーグ';
    } else if (c.cat === 'corp') {
      var cl = D.CORP.filter(function (x) { return x[2] === regionOf(last.pref) && x[0] !== last.name; }); rvTeam = cl.length ? pick(cl)[0] : ''; rvWhere = '同じ地区';
    } else {
      var il = D.INDY.filter(function (x) { return x[1] === last.lg && x[0] !== last.name; }); rvTeam = il.length ? pick(il)[0] : ''; rvWhere = '同じリーグ';
    }
    var rvName = otherName(c), rvPos = P ? pick(['投手', '投手', '強打者']) : pick(['投手', '投手', c.posLabel]);

    var st = { v: 1, salt: salt, chapters: [] };
    st.persona = [['性格', persona], ['家族', fam.t], ['野球を始めたきっかけ', trig.t + '（小学' + grade + '年）'], ['憧れの選手', idol], ['座右の銘', motto], ['好きな食べ物', food], ['趣味', hobby]];
    if (rvTeam) st.persona.push(['ライバル', rvTeam + 'の' + rvName + '（' + rvPos + '）']);
    var add = function (t, a1, a2, sentences) {
      st.chapters.push({ t: t, s: (a1 === 0 ? b.y : yOf(a1)) + (a2 > a1 ? '〜' + yOf(a2) : '') + '年・' + a1 + (a2 > a1 ? '〜' + a2 : '') + '歳', p: sentences.filter(Boolean) });
    };
    var done = function (s) { return s.replace(/出場$/, '出場した').replace(/選ばれる$/, '選ばれた').replace(/優勝$/, '優勝した').replace(/貢献$/, '貢献した').replace(/アピール$/, 'アピールした'); };

    /* 1 生い立ち */
    var origin = 'plain', kid;
    if (c.growth === 'early') {
      kid = P ? pick(['4年生のころには上級生の試合で投げていて、6年ではエースで4番を任された。', '投げても打っても学年で一番。6年ではエースで主将を務めた。'])
        : pick(['足も肩も学年で一番。4年生から6年生の試合に出て、6年では中軸を打った。', '6年では主将で4番。市の大会では、打席に立つだけで外野手が後ろに下がった。']);
    } else if (c.growth === 'late') {
      origin = 'wall';
      kid = pick(['当時は体が小さく、背の順はいつも前から数えたほうが早かった。試合に出られない日も、家の前での壁当てだけは毎日続けた。',
        '6年生になっても背番号は2桁だった。悔しくて、家の前で毎日壁当てを始めたのがこのころだ。']);
    } else {
      kid = pick(['特別に目立つ子ではなかったが、練習を休んだことは一度もない。', '体はクラスで真ん中くらい。それでも、ボールを遠くに投げることだけは誰にも負けなかった。',
        '6年生で初めてレギュラーになり、' + (P ? '投手と遊撃手を兼ねた。' : c.posGroup === '外野手' ? '外野を守った。' : c.pos === 'C' ? '捕手を任された。' : '内野を守った。')]);
    }
    if (origin === 'plain') origin = fam.k === 'bro' ? 'bro' : fam.k === 'only' ? 'dad' : fam.k === 'mom' ? 'mom' : trig.k === 'glove' ? 'glove' : 'plain';
    var jrT = ((c.star >= 260 || c.growth === 'early') && c.growth !== 'late' && chance(0.3)) ? npbJr(c.home) : '';
    add('生い立ち', 0, 12, [
      b.y + '年' + b.m + '月' + b.d + '日、' + prefFull(c.home) + 'に生まれた。' + fam.s + par.s,
      '野球を始めたのは小学' + grade + '年。' + trig.s + '入ったのは地元の' + teamType + 'だった。' + kid +
      (jrT ? '6年の冬には' + jrT + 'に選ばれ、12球団ジュニアトーナメントに出場している。' : '')
    ]);

    /* 2 中学時代 */
    var j = rows[0] ? rows[0].d : {}, club = !/中$/.test(jr.name), s2 = [];
    var a = club ? '中学では' + jr.name + 'に入り、硬式球を握った。' + pick([
      '「高校で通用する選手になりたい」と、片道' + pick(['40分', '1時間']) + 'かけて練習に通った。',
      '小学生のときの先輩が何人も進んでいたチームだった。',
      '平日は自主練習、週末は朝から夕方まで練習という生活が3年間続いた。'
    ].concat(fam.k === 'bro' ? ['兄と同じチームを選んだ。'] : []))
      : '中学は' + jr.name + 'の軟式野球部。' + pick([
        'クラブチームからの誘いもあったが、仲間と同じ中学で続ける道を選んだ。',
        '部員は20人ほど。グラウンドはほかの部と分け合いで、内野しか使えない日も多かった。',
        '顧問の先生は野球の経験がなく、練習メニューは自分たちで考えた。'
      ]);
    var conv = '';
    if (P) {
      if (chance(0.35)) conv = '中学2年までは' + pick(['内野手', '捕手', '外野手']) + '。投手を始めたのは3年の春で、肩の強さに気づいた監督のひと言がきっかけだった。';
      a += conv + '3年ではエース' + (j.chujiku ? 'で中軸' : '') + 'を任され、球速は最速' + (j.v || 125) + 'km/hに達した。';
    } else {
      a += '3年では' + (j.pos || c.posLabel) + 'で' + (j.order || 3) + '番を打った。' + (chance(0.2) ? '投手も兼ね、マウンドにも立っている。' : '');
    }
    if (c.growth === 'late') a += '中学の3年間で身長が' + ri(15, 22) + 'cm伸びた。ひざの成長痛に悩まされ、思いきり走れない時期もあった。';
    var jt = rows[0] ? rows[0].topic : '';
    if (jt === '全国大会には届かず') a += '全国大会には届かなかった。';
    else if (/ベスト8/.test(jt)) a += '最後の大会は' + jt.replace('ベスト8', 'のベスト8') + 'で終わった。';
    else if (jt) a += done(jt) + '。';
    s2.push(a);
    var toHs;
    if (hsStrong && away) toHs = pick(['複数の強豪校から誘いを受け、選んだのは' + prefFull(hs.pref) + 'の' + hs.name + '。', '「日本一を目指せる場所でやりたい」と、' + prefFull(hs.pref) + 'の' + hs.name + 'へ進んだ。', '中学の監督の勧めで、' + prefFull(hs.pref) + 'の' + hs.name + 'へ。']) + '15歳で親元を離れ、寮生活が始まった。';
    else if (hsStrong) toHs = pick(['地元の強豪・' + hs.name + 'から声がかかり、迷わず進学を決めた。', '「甲子園に一番近い学校で勝負したい」と、' + hs.name + 'の門をたたいた。']);
    else if (away) toHs = '進学先は' + prefFull(hs.pref) + 'の' + hs.name + '。練習を見学した日に「ここでやりたい」と決め、親元を離れた。';
    else toHs = pick(['高校は地元の' + hs.name + '。強豪からの誘いはなく、「家から通える学校で甲子園を目指す」と決めた。', '声をかけてくれたのは' + hs.name + 'だけだった。',
      hs.name + 'を選んだのは、中学の先輩がいたからだ。']);
    s2.push(toHs);
    add('中学時代', 13, 15, s2);

    /* 成績を文にする */
    var pS = function (d) { return d.w + '勝' + d.l + '敗' + (d.sv ? '、' + d.sv + 'セーブ' : '') + '、防御率' + d.era; };
    var bS = function (d) { return '打率' + d.avg + (d.hr ? '、' + d.hr + '本塁打' : ''); };
    var hurtS = function (r) { return r.lab.replace(/^(高|大)(\d)$/, '$2年').replace(/^(社会人|入団)/, '') + 'のとき、' + r.topic.split('、')[0].replace('で離脱', '') + 'で長くチームを離れた。' + pick(['グラウンドに立てない数か月、毎日ひとりで走り続けた。「野球ができるのは当たり前じゃない」と知ったのはこのときだ。', 'リハビリの間は、スコアをつけながら相手の配球を研究した。外から見た野球が、復帰後の支えになった。', 'プレーできない日々が続いた。それでも練習の最後まで、グラウンドの隅で仲間を見ていた。']); };
    var koshien = function (t) {
      var m = /夏の甲子園ベスト(\d)/.exec(t);
      if (m) return 'チームは夏の甲子園でベスト' + m[1] + 'に進んだ。';
      if (/甲子園で準優勝/.test(t)) return 'チームは甲子園で準優勝した。';
      if (/甲子園で優勝/.test(t)) return 'チームは甲子園で優勝した。';
      if (/夏の甲子園に出場/.test(t)) return 'チームは夏の甲子園に出場した。';
      if (/春のセンバツに出場/.test(t)) return 'チームは春のセンバツに出場した。';
      return '';
    };

    var rivalS = rvTeam ? rvWhere + 'の' + rvTeam + '・' + rvName + 'とは' + (P && rvPos === '投手' ? '何度も投げ合い' : '何度も対戦し') + '、互いを意識する関係になった。' : '';
    /* 3 高校時代 */
    var H = by('hs'), h1 = H[0], h2 = H[1], h3 = H[2], s3 = [], x;
    x = '';
    if (h1) {
      if (h1.hurt) x = hurtS(h1);
      else if (h1.d.none) x = pick(P ? ['1年目は公式戦で投げる機会がなかった。ブルペンと走り込みの毎日だった。', '入学してすぐ、上級生との力の差を思い知った。1年目は体づくりに専念した。']
        : ['1年目はベンチにも入れず、夏はスタンドでメガホンを握った。', '入学してすぐ、上級生との力の差を思い知った。1年目は体づくりに専念した。']);
      else x = P ? '1年から公式戦のマウンドに上がり、' + (h1.d.w ? h1.d.w + '勝を挙げた。' : '経験を積んだ。') : '1年から試合に出て、打率' + h1.d.avg + 'を残した。';
      var k1 = koshien(h1.topic); if (k1) x += k1 + (h1.d.none ? 'スタンドから見た甲子園が、翌年への原動力になった。' : '1年生で立った大舞台は、その後の自信になった。');
    }
    if (h2) {
      if (h2.hurt) x += hurtS(h2);
      else if (!h2.d.none) x += P ? '2年は' + pS(h2.d) + '。球速は' + h2.d.v + 'km/hまで伸びた。' : '2年は' + bS(h2.d) + '。';
      x += koshien(h2.topic);
    }
    s3.push(x);
    var turn;
    if (c.growth === 'late') turn = '転機は' + pick(['2年の冬', '3年の春']) + '。' + (P ? pick(['投球フォームを一から作り直した', '冬の間に体重を' + ri(7, 12) + 'kg増やした', '下半身の使い方を見直した']) + 'ことで、球速が一気に上がった。'
      : pick(['打撃フォームを一から作り直した', '冬の間に体重を' + ri(7, 12) + 'kg増やした', '毎日1000スイングを自分に課した']) + 'ことで、打球の質が変わった。');
    else if (c.growth === 'early') turn = '早くから注目されたぶん、相手にも研究された。' + (P ? '勝てない' : '打てない') + '時期を越えられたのは、' + mentorWho + 'の「' + mentorSay + '」というひと言があったからだ。';
    else turn = pick(['派手な転機はない。毎朝6時からの自主練習を、3年間一日も欠かさなかった。', mentorWho + 'に言われた「' + mentorSay + '」という言葉を、帽子のつばに書いていた。']);
    x = turn + (!nextOf('hs') ? rivalS : '');
    if (h3 && h3.hurt) x += hurtS(h3);
    if (h3 && !h3.d.none) {
      x += P ? '3年は' + pS(h3.d) + '、' + h3.d.so + '奪三振。最速は' + h3.d.v + 'km/hに達した。' : '3年は' + bS(h3.d) + '、' + h3.d.rbi + '打点。' + (c.hsHR >= 15 ? '高校通算本塁打は' + c.hsHR + '本を数えた。' : '');
    }
    var t3 = h3 ? h3.topic : '', sm;
    if (/甲子園で優勝/.test(t3)) sm = '最後の夏、甲子園の頂点に立った。';
    else if (/甲子園で準優勝/.test(t3)) sm = '最後の夏は甲子園の決勝で敗れ、あと一歩で頂点を逃した。';
    else if ((sm = /夏の甲子園ベスト(\d)/.exec(t3))) sm = '最後の夏は甲子園でベスト' + sm[1] + 'まで勝ち進んだ。';
    else if (/夏の甲子園に出場/.test(t3)) sm = '最後の夏、あこがれの甲子園の土を踏んだ。';
    else if (/春のセンバツに出場/.test(t3)) sm = '3年春にはセンバツに出場した。夏は地方大会で敗れ、甲子園には戻れなかった。';
    else if (/決勝で敗退/.test(t3)) sm = '最後の夏は地方大会の決勝で敗れた。甲子園まで、あと1勝だった。';
    else if ((sm = /地方大会ベスト(\d)/.exec(t3))) sm = '最後の夏は地方大会のベスト' + sm[1] + 'で敗れ、甲子園には届かなかった。';
    else sm = '最後の夏は地方大会で敗れ、甲子園には届かなかった。';
    x += sm + (/U-18/.test(t3) ? '大会後にはU-18日本代表に選ばれ、初めて日の丸を背負った。' : '');
    s3.push(x);
    var miss = false, nx = nextOf('hs'), path;
    if (!nx) {
      var q = c.star >= 300 ? 12 : c.star >= 250 ? ri(9, 12) : c.star >= 200 ? ri(5, 10) : ri(2, 5);
      path = yOf(18) + '年秋、プロ志望届を提出した。' + (q >= 12 ? '12球団すべてから調査書が届いた。' : q + '球団から調査書が届いた。');
    } else if (nx === 'univ') {
      miss = chance(0.22);
      path = miss ? 'プロ志望届を出したが、ドラフトで名前は呼ばれなかった。「4年後に必ず」と誓って、' + univ.name + 'へ進む。'
        : pick(['「今の力ではプロで通用しない」。監督と話し合い、' + univ.name + 'への進学を決めた。', 'プロのスカウトも視察に来ていたが、選んだのは進学だった。' + univ.name + 'で4年間、力をつける。']);
    } else if (nx === 'corp') {
      miss = chance(0.3);
      path = miss ? 'プロ志望届を出したが、指名はなかった。卒業後は社会人野球の' + corp.name + 'へ進む。' : '卒業後は社会人野球の' + corp.name + 'へ。「働きながら野球を続けて、家族を早く安心させたい」という思いがあった。';
    } else {
      miss = true;
      path = 'プロ志望届を出したが、指名はなかった。大学からの誘いを断って選んだのは' + indy.name + '。1年でも早くNPBに近づける道だった。';
    }
    s3.push(path);
    add('高校時代', 16, 18, s3);

    /* 4 その先 */
    var titleRe = /首位打者|最優秀防御率|最多勝|最多本塁打|ベストナイン|本塁打王|盗塁王|最多奪三振|最多セーブ|MVP|若獅子賞/;
    var firstTitle = function (list) {
      for (var i = 0; i < list.length; i++) { var m = list[i].topic.split('、').filter(function (t) { return titleRe.test(t); })[0]; if (m) return { r: list[i], t: m }; }
      return null;
    };
    var finalS = function (r, head) {
      if (!r || r.d.none) return '';
      return head + (P ? pS(r.d) + '、' + r.d.so + '奪三振。最速は' + r.d.v + 'km/h。' : bS(r.d) + (r.d.sb >= 8 ? '、' + r.d.sb + '盗塁。' : '、' + r.d.rbi + '打点。'));
    };
    order.forEach(function (t, idx) {
      if (t === 'jr' || t === 'hs') return;
      var L = by(t), f = L[0], e = L[L.length - 1], s = [], y, tt, nxt = nextOf(t), isLast = idx === order.length - 1;
      if (!L.length) return;
      if (t === 'univ') {
        y = univ.name + '（' + univ.lg + '）に進んだ。';
        if (f.hurt) y += hurtS(f);
        else if (f.d.none) y += pick(['レベルの高さに圧倒され、1年目はリーグ戦のベンチに入れなかった。', '1年目はスタンドから先輩のプレーを見る日々。打撃投手と球拾いが仕事だった。']);
        else y += '1年' + (/1年春から/.test(f.topic) ? '春' : '') + 'からリーグ戦に出場し、' + (P ? (f.d.w ? f.d.w + '勝を挙げた。' : 'マウンドを経験した。') : '打率' + f.d.avg + 'を残した。');
        var ev = [];
        L.slice(1).forEach(function (r) { if (r.hurt) ev.push([r.yr, hurtS(r)]); });
        tt = firstTitle(L);
        if (tt) ev.push([tt.r.yr + 0.1, tt.r.yr + '年には' + (/ベストナイン/.test(tt.t) ? 'ベストナインに選ばれた。' : tt.t.replace('リーグ', '') + 'のタイトルを獲得した。')]);
        var jp = L.filter(function (r) { return /大学日本代表/.test(r.topic); })[0];
        if (jp) ev.push([jp.yr + 0.2, jp.yr + '年には大学日本代表に選ばれ、日の丸を背負った。']);
        var nat = L.filter(function (r) { return /全日本大学選手権|明治神宮大会/.test(r.topic); })[0];
        if (nat) ev.push([nat.yr + 0.3, nat.yr + '年にはチームで' + done(nat.topic.split('、').filter(function (z) { return /全日本|神宮/.test(z); })[0]) + '。']);
        ev.sort(function (p1, p2) { return p1[0] - p2[0]; }).forEach(function (z) { y += z[1]; });
        s.push(y);
        var drop = /中退/.test(univ.note || '');
        if (drop) {
          s.push('しかし' + L.length + '年の冬、大学を辞める。' + pick([
            'けがが重なってプレーできない時期が続き、一度は野球から離れることも考えた。', '「少しでも早くプロに近づきたい」という思いが、日に日に強くなっていた。', '家の事情で、学費を払い続けるのが難しくなった。'
          ]) + '次の場所に選んだのは' + (indy ? indy.name : corp ? corp.name : '独立リーグ') + 'だった。');
        } else {
          y = pick(['授業と練習の合間に、寮の部屋で対戦相手の映像を繰り返し見た。', '3年の秋からは主将を任された。', '教職課程を取り、教育実習では母校の教壇にも立った。', '']);
          if (isLast && rivalS) y = rivalS;
          y += finalS(e, '最終学年は');
          if (!nxt) y += yOf(e.age) + '年秋、プロ志望届を提出した。';
          else if (nxt === 'corp') y += pick(['プロ志望届を出したが、ドラフトで名前は呼ばれなかった。「2年後に必ず」と誓い、' + corp.name + 'に進む。', '「今のままではプロで通用しない」と、社会人の' + corp.name + 'で力をつける道を選んだ。']);
          else y += 'プロ志望届を出したが、指名はなかった。企業チームからの誘いもない。それでも、野球を辞めるという選択肢はなかった。';
          s.push(y);
        }
        add('大学時代', f.age, e.age, s);
      } else if (t === 'corp') {
        y = corp.name + 'に入社した。午前中は' + pick(['総務部', '工場の生産管理', '営業所', '資材部', '人事部']) + 'で働き、午後から練習する生活が始まる。負ければ終わりの一発勝負が続く社会人野球で、1球の重みを知った。';
        var td = L.filter(function (r) { return /都市対抗に出場/.test(r.topic); })[0];
        if (td) y += td.yr + '年目には都市対抗に出場し、東京ドームの' + (P ? 'マウンド' : '打席') + 'に立った。';
        tt = firstTitle(L);
        if (tt) y += tt.r.yr + '年目には' + (/若獅子賞/.test(tt.t) ? '都市対抗で新人賞にあたる若獅子賞を受けた。' : tt.t + 'に選ばれた。');
        if (L.some(function (r) { return /社会人日本代表/.test(r.topic); })) y += '社会人日本代表にも名を連ねた。';
        L.forEach(function (r) { if (r.hurt) y += hurtS(r); });
        s.push(y);
        y = (isLast && rivalS) ? rivalS : '';
        y += finalS(e, L.length + '年目は');
        if (!nxt) y += pick(['「今年だめなら、野球は仕事として続ける」。そう決めて臨んだ1年だった。', '会社に残れば安定した生活がある。それでも、プロへの思いは消えなかった。', '職場の同僚が、横断幕を作って応援してくれた。']);
        else y += L.length + '年で会社を辞め、' + indy.name + 'へ。安定した給料を手放してでも、NPBに挑む道を選んだ。';
        s.push(y);
        add('社会人時代', f.age, e.age, s);
      } else {
        var farm = /ファーム/.test(indy.lg || '');
        y = farm ? indy.name + 'に入団した。NPBの2軍と同じリーグで戦える場所で、スカウトの目に触れる機会を求めた。'
          : indy.name + '（' + indy.lg + '）に入団した。月給は十数万円。シーズンオフは' + pick(['引っ越しのアルバイト', '農家の手伝い', '飲食店の仕込み', '野球教室のコーチ']) + 'で生活をつないだ。';
        y += '「NPBに行けなければ意味がない」。そう言い聞かせて、毎日グラウンドに立った。';
        L.forEach(function (r) { if (r.hurt) y += hurtS(r); });
        s.push(y);
        y = rivalS + finalS(e, L.length + '年目は');
        tt = firstTitle(L);
        if (tt) y += tt.r.yr + '年目に' + tt.t + 'のタイトルを手にした。';
        y += 'スカウトが視察に来た試合で、' + (P ? pick(['自己最速をたたき出した。', '8回を無失点に抑えた。', '3者連続三振で試合を締めた。']) : pick(['決勝の本塁打を放った。', '3安打を放った。', '好守を連発した。']));
        s.push(y);
        add(farm ? 'ファーム球団時代' : '独立リーグ時代', f.age, e.age, s);
      }
    });

    /* ドラフトの場面（球団・順位は入団メモから入れる） */
    st.draft = {
      place: { hs: pick(['学校の会議室', '校長室の隣の応接室']), univ: pick(['大学の会見場', '野球部の寮の食堂']), corp: '会社の会議室', indy: pick(['球団事務所', '球場の一室']) }[c.cat],
      who: pick(['両親と監督', 'チームメートたち', '監督と部長']),
      quote: pick(['「小さいころからの夢がかなった。でも、ここがスタートライン」。会見では、そう言って表情を引き締めた。', '「支えてくれた人たちの顔が浮かんだ」。会見では何度も言葉を詰まらせた。',
        '「1年目から勝負する」。会見では最後まで表情を崩さなかった。', '会見のあと、最初に電話をかけたのは' + (fam.k === 'mom' ? pick(['母', '中学時代の監督']) : pick(['祖父', '母', '中学時代の監督', '父'])) + 'だった。']),
      ikusei: '背番号は3桁。「ここからはい上がる」と短く話した。',
      miss: '「この悔しさは一生忘れない。来年、必ず呼ばれる選手になる」。翌朝も、いつもと同じ時間にグラウンドに出た。'
    };

    /* その後の人生（想像） */
    st.future = future(c, { origin: origin, hs: hs, P: P, yOf: yOf });

    /* 書き出しの一文 */
    st.lead = hurtRow ? 'けがでプレーできない日々を越えて、ドラフトの日を迎えた' + me + 'の歩み。'
      : (miss || c.cat === 'indy') ? '一度は名前を呼ばれなかった。それでも諦めなかった' + me + 'の歩み。'
        : origin === 'wall' ? '家の前の壁当てから始まった、遅れて伸びた' + me + 'の歩み。'
          : c.growth === 'early' ? '小学生のころから名前を知られた' + me + 'が、期待を背負って歩んだ道。'
            : origin === 'bro' ? '兄の背中を追いかけて、ここまで来た' + me + 'の歩み。'
              : origin === 'dad' ? '父とのキャッチボールから始まった、' + me + 'の歩み。'
                : origin === 'mom' ? '母と二人三脚で歩んできた、' + me + 'の歩み。'
                  : origin === 'glove' ? '祖父に買ってもらったグラブから始まった、' + me + 'の歩み。'
                    : away ? '15歳で親元を離れ、' + prefFull(hs.pref) + 'で力をつけた' + me + 'の歩み。'
                      : pick(['派手さはない。毎日の積み重ねでここまで来た' + me + 'の歩み。', prefFull(c.home) + 'で生まれ育ち、こつこつ力をつけた' + me + 'の歩み。']);
    return st;
  }

  function future(c, o) {
    var P = o.P, Y = c.year, A = c.age, y1 = Y + 1, hsKid = c.cat === 'hs';
    var w = c.star >= 400 ? [55, 35, 8, 2, 0] : c.star >= 350 ? [25, 45, 22, 6, 2] : c.star >= 300 ? [8, 35, 37, 15, 5] : c.star >= 250 ? [3, 20, 37, 27, 13] : c.star >= 200 ? [2, 12, 28, 33, 25] : [1, 8, 21, 35, 35];
    if (hsKid) w = [w[0] + 2, w[1] + 3, w[2], w[3], w[4] + 3];
    var tier = wpick(['legend', 'star', 'regular', 'fringe', 'bust'], function (x, i) { return w[i]; });
    var ret = tier === 'legend' ? ri(38, 43) : tier === 'star' ? ri(35, 40) : tier === 'regular' ? ri(32, 37) : tier === 'fringe' ? Math.max(A + 5, ri(27, 32)) : A + ri(3, 6);
    var yAt = function (age) { return Y + (age - A); };
    var debut = hsKid ? (tier === 'legend' || c.star >= 300 ? y1 + ri(0, 1) : y1 + ri(1, 3)) : (tier === 'bust' ? y1 + ri(0, 2) : y1 + ri(0, 1));
    var peakAge = Math.min(ret - 3, Math.max(A + 4, ri(25, 29))), p = [], s, tot, after, moved = false, big = tier === 'legend' || tier === 'star';
    var startS = debut === y1 ? 'プロ1年目の' + y1 + '年から1軍の舞台に立った。' : 'プロ入り後は2軍で力をつけ、' + debut + '年に1軍デビューを果たした。';
    if (P) {
      var sp = c.role === 'SP', W, SV;
      if (tier === 'legend') {
        W = sp ? ri(150, 215) : ri(40, 70); SV = sp ? 0 : ri(250, 400);
        s = startS + (sp ? (debut === y1 ? '先発ローテーションを守って' + ri(9, 14) + '勝を挙げ、新人王に選ばれた。' : 'そこから3年続けて2桁勝利を挙げ、球界を代表する投手になる。')
          : 'すぐに勝ちパターンの一角を任され、' + ri(2, 3) + '年目には抑えに定着した。');
        p.push(s);
        s = yAt(peakAge) + '年には' + (sp ? ri(15, 19) + '勝、防御率1点台で' + pick(['最多勝と最優秀防御率', '沢村賞', '投手三冠']) + 'に輝いた。' : ri(38, 46) + 'セーブで最多セーブのタイトルを獲得した。') + '{T}のエース格として、国際大会の日本代表でも重要な場面を任された。';
        if (chance(0.4)) { var ym = yAt(Math.min(ret - 6, peakAge + ri(1, 3))); s += ym + '年オフにはポスティングでメジャーリーグへ移籍。海を渡ってからも第一線で投げ続けた。'; tot = '日米通算'; moved = true; }
        p.push(s);
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。' + (tot || '通算') + (sp ? W + '勝' : SV + 'セーブ') + 'は、' + (sp ? (W >= 200 ? '名球会入りの条件を満たす数字だった。' : '同世代で抜けた数字だった。') : (SV >= 250 ? '名球会入りの条件を満たす数字だった。' : '歴代でも上位に入る数字だった。')));
      } else if (tier === 'star') {
        W = sp ? ri(90, 140) : ri(30, 55); SV = sp ? 0 : ri(120, 220);
        p.push(startS + (sp ? ri(3, 4) + '年目に初めて2桁勝利を挙げ、先発の柱に成長する。' : ri(2, 4) + '年目から勝ちパターンの継投に入り、ブルペンに欠かせない存在になった。'));
        s = yAt(peakAge) + '年には' + (sp ? ri(12, 16) + '勝を挙げて' + pick(['最多勝', '最優秀防御率', '最多奪三振']) + 'のタイトルを獲得。' : ri(30, 40) + 'セーブを挙げて' + pick(['最多セーブ', '最優秀中継ぎ']) + 'のタイトルを獲得。');
        if (chance(0.35)) s += ri(29, 32) + '歳のときには' + (c.throws + pick(['肘', '肩'])) + 'の手術を受け、1年をリハビリに費やした。復帰した日の拍手を、今も覚えている。';
        else if (chance(0.4)) { s += ri(30, 33) + '歳でFA権を行使し、新しいチームでもう一度輝いた。'; moved = true; }
        p.push(s);
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。通算' + (sp ? W + '勝' : SV + 'セーブ、' + ri(450, 650) + '試合登板') + '。長く1軍で投げ続けた。');
      } else if (tier === 'regular') {
        W = sp ? ri(45, 85) : ri(15, 35);
        p.push(startS + (sp ? '先発と中継ぎを行き来しながら経験を積み、' + ri(3, 5) + '年目に先発ローテーションに定着した。' : '敗戦処理から始まり、' + ri(3, 5) + '年目には勝ちパターンを任されるようになった。'));
        p.push(yAt(peakAge) + '年の' + (sp ? ri(9, 12) + '勝' : ri(50, 65) + '試合登板') + 'がキャリアハイ。' + pick(['大きなタイトルには届かなかったが、毎年きっちり仕事をする投手として信頼された。', '30歳を過ぎてからは球種を増やし、投球の幅で勝負した。', 'トレードで移った先でも、貴重な戦力として投げ続けた。']));
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。通算' + (sp ? W + '勝' : ri(350, 520) + '試合登板、' + W + '勝') + '。');
      } else if (tier === 'fringe') {
        W = sp ? ri(8, 28) : ri(3, 14);
        p.push(startS + '1軍と2軍を行き来する年が続いた。' + pick(['2軍では抑えられても、1軍の打者には同じ球が通用しなかった。', 'いい時期が長く続かず、あと一歩のところで定着を逃した。']));
        p.push(yAt(Math.min(ret - 1, peakAge)) + '年には' + (sp ? ri(4, 7) + '勝' : ri(25, 40) + '試合に登板') + 'して存在感を見せたが、その後は出番が減っていく。' + yAt(ret) + '年オフに戦力外通告を受け、' + ret + '歳でユニホームを脱いだ。通算' + (sp ? W + '勝' : ri(90, 220) + '試合登板、' + W + '勝') + '。');
      } else {
        W = ri(0, 4);
        p.push('プロ入り後は2軍で過ごす時間が長かった。' + pick([c.throws + '肘を痛め、2年目の大半をリハビリに費やした。', '制球に苦しみ、2軍でも結果を残せない日が続いた。', '2軍では抑えられても、1軍の打者は甘い球を見逃してくれなかった。']));
        p.push(yAt(ret) + '年オフ、戦力外通告を受けた。' + ret + '歳。1軍での成績は' + ri(3, 25) + '試合登板、' + W + '勝。' + pick(['「悔いはある。でも、やれることは全部やった」。', '最後の登板で投げた' + c.ab.velo + 'km/hは、自己最速に並ぶ球だった。']));
      }
    } else {
      var Hh, HR, sl = c.arche === 'slugger' || c.arche === 'powerarm', fast = c.arche === 'speed', glove = c.arche === 'defense';
      if (tier === 'legend') {
        Hh = ri(1900, 2500); HR = sl ? ri(350, 480) : fast ? ri(60, 130) : ri(180, 300);
        p.push(startS + (debut === y1 ? '開幕からレギュラーをつかみ、新人王に選ばれた。' : '翌年にはレギュラーに定着し、' + (sl ? '20本塁打を超えた。' : fast ? '30盗塁を決めた。' : '打率3割を残した。')));
        s = yAt(peakAge) + '年には' + (sl ? ri(40, 52) + '本塁打で' + pick(['本塁打王と打点王の2冠', '本塁打王', '三冠王']) : fast ? '打率3割と' + ri(40, 60) + '盗塁で' + pick(['盗塁王', '最多安打と盗塁王']) : glove ? 'ゴールデングラブ賞とベストナインを同時に受賞し、' + pick(['最多安打', '首位打者']) : '打率.3' + ri(30, 60) + 'で' + pick(['首位打者', '首位打者とMVP'])) + 'に輝いた。{T}の顔として、国際大会の日本代表でも中軸を担った。';
        if (chance(sl ? 0.4 : 0.3)) { s += yAt(Math.min(ret - 6, peakAge + ri(1, 3))) + '年オフにはメジャーリーグへ移籍し、海の向こうでも' + (sl ? '本塁打を重ねた。' : '安打を重ねた。'); tot = '日米通算'; moved = true; }
        p.push(s);
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。' + (tot || '通算') + Hh + '安打、' + HR + '本塁打。' + (Hh >= 2000 ? '2000安打を達成し、名球会に名を刻んだ。' : '記録にも記憶にも残る選手だった。'));
      } else if (tier === 'star') {
        Hh = ri(1300, 1850); HR = sl ? ri(220, 330) : fast ? ri(40, 90) : ri(90, 180);
        p.push(startS + ri(2, 4) + '年目にレギュラーをつかみ、' + (sl ? '中軸を打つようになった。' : fast ? '1番打者に定着した。' : glove ? '守備の要になった。' : '上位打線に定着した。'));
        s = yAt(peakAge) + '年には' + (sl ? ri(28, 38) + '本塁打、' + ri(90, 115) + '打点' : fast ? '打率.2' + ri(85, 99) + '、' + ri(30, 45) + '盗塁' : glove ? 'ゴールデングラブ賞を受賞し、打っても打率.2' + ri(75, 95) : '打率.3' + ri(5, 30) + '、' + ri(12, 22) + '本塁打') + 'の成績でベストナインに選ばれた。';
        if (chance(0.35)) { s += ri(30, 33) + '歳でFA権を行使し、新しいチームでも主力として働いた。'; moved = true; }
        else if (chance(0.3)) s += ri(28, 31) + '歳のときには大きなけがで長く離脱したが、翌年に復活してカムバック賞を受けた。';
        p.push(s);
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。通算' + Hh + '安打、' + HR + '本塁打。長く主力として活躍した。');
      } else if (tier === 'regular') {
        Hh = ri(700, 1200); HR = sl ? ri(100, 190) : fast ? ri(15, 50) : ri(35, 95);
        p.push(startS + '代打や守備固めで出番を重ね、' + ri(3, 5) + '年目にレギュラーの座をつかんだ。');
        p.push(yAt(peakAge) + '年の' + (sl ? ri(18, 26) + '本塁打' : fast ? ri(22, 34) + '盗塁' : '打率.2' + ri(78, 99)) + 'がキャリアハイ。' + pick(['大きなタイトルには届かなかったが、どの打順でも仕事をする選手として重宝された。', '30歳を過ぎてからは複数のポジションを守り、チームを助けた。', 'トレードで移った先でも、貴重な戦力として働き続けた。']));
        p.push(ret + '歳の' + yAt(ret) + '年に現役を引退。通算' + Hh + '安打、' + HR + '本塁打。');
      } else if (tier === 'fringe') {
        Hh = ri(80, 450); HR = sl ? ri(10, 50) : ri(2, 20);
        p.push(startS + '1軍と2軍を行き来する年が続いた。' + pick(['2軍では打てても、1軍の投手の球には差し込まれた。', '守備と走塁では使われたが、打撃でアピールしきれなかった。']));
        p.push(yAt(Math.min(ret - 1, peakAge)) + '年には' + ri(70, 110) + '試合に出て存在感を見せたが、その後は出番が減っていく。' + yAt(ret) + '年オフに戦力外通告を受け、' + ret + '歳でユニホームを脱いだ。通算' + Hh + '安打、' + HR + '本塁打。');
      } else {
        Hh = ri(0, 55);
        p.push('プロ入り後は2軍で過ごす時間が長かった。' + pick(['プロの速球に差し込まれ、2軍でも打率が上がらなかった。', '腰を痛め、思うようにバットを振れない時期が続いた。', '同じポジションに不動のレギュラーがいて、出番は限られた。']));
        p.push(yAt(ret) + '年オフ、戦力外通告を受けた。' + ret + '歳。1軍での成績は通算' + Hh + '安打。' + pick(['「悔いはある。でも、やれることは全部やった」。', '初安打のボールは、今も実家の居間に飾ってある。']));
      }
    }
    var coach = P ? '投手' : pick(['打撃', '守備走塁']);
    after = big ? pick([(moved ? '引退後は古巣の{T}に戻り、' : '引退後は{T}に残り、') + coach + 'コーチとして後輩を指導している。', '引退後は解説者に。落ち着いた語り口と、選手の気持ちに寄り添う解説が評判だ。', '引退後は指導者の道へ進み、将来の監督候補として名前が挙がっている。'])
      : tier === 'regular' ? pick(['引退後は2軍の' + coach + 'コーチに就いた。', '引退後はスカウトに転身し、' + prefFull(c.home) + 'の球場を回っている。', '引退後は球団職員として、子ども向けの野球教室を担当している。'])
        : pick(['その後は' + (P ? '打撃投手' : c.pos === 'C' ? 'ブルペン捕手' : '球団スタッフ') + 'としてチームを支えた。', '引退後は地元の' + prefFull(c.home) + 'に戻り、会社勤めのかたわら、週末は少年野球のコーチをしている。',
          '引退後は母校・' + o.hs.name + 'のコーチになり、後輩たちと甲子園を目指している。', '独立リーグで1年プレーしたあと、指導者の道へ進んだ。', '引退後は一般企業に就職した。営業先で名前を覚えてもらえるのは、プロ野球選手だった数年間のおかげだと笑う。']);
    var close = { wall: '実家の前の壁には、今もボールの跡が残っている。', bro: '兄は今も、一番厳しい解説者だ。', dad: '今でも年に一度、実家に帰ると父とキャッチボールをする。', mom: '引退を決めた日、最初に報告したのは母だった。',
      glove: '祖父に買ってもらった最初のグラブは、今も手元にある。', plain: '「野球を始めた日の気持ちを、まだ覚えている」という。' }[o.origin];
    p.push(after + close);
    var nextTry = c.cat === 'hs' ? '卒業後は大学で野球を続け、4年後にもう一度ドラフトを待った。' : '翌年も同じユニホームを着て、もう一度ドラフトを待った。';
    var missP = [nextTry + pick(['下位ながら指名を受け、遅れてプロの世界に入った。遠回りしたぶん、1軍で初めてユニホームを着た日の景色は忘れられないという。',
      '育成で指名を受け、背番号3桁からプロの世界に入った。支配下登録をつかんだ日、最初に電話をかけたのは' + o.hs.name + 'の監督だった。',
      'それでも名前は呼ばれず、その年かぎりで第一線を退いた。今は働きながら、週末に地元の子どもたちへ野球を教えている。']), close];
    return { tier: tier, p: p, miss: missP,
      ikusei: '背番号3桁からのスタートだった。支配下登録を勝ち取ったのは' + (tier === 'bust' ? ri(2, 3) : debut - y1 + 1) + '年目の' + pick(['夏', '春', '開幕前']) + '。' };
  }

  /* ---------- 入団メモに合わせて組み立てる ---------- */
  function teamName(rec) { return rec ? (rec.team === 'other' ? (rec.teamOther || '') : (rec.team || '')) : ''; }
  function draftChapter(c, rec, st) {
    var T = teamName(rec), rk = rec ? rec.rank || '' : '', yr = rec ? rec.year : c.year, d = st.draft, p = [];
    var head = yr + '年10月のドラフト会議。' + d.place + 'で' + d.who + 'と中継を見つめた。';
    var o = { t: 'ドラフト', s: yr + '年・' + c.age + '歳', p: p, pending: false };
    if (rk === '指名なし') { p.push(head + '最後の指名が終わっても、名前は呼ばれなかった。' + d.miss); return o; }
    if (!T && !rk) { p.push(yr + '年10月、ドラフト会議の日を迎える。' + d.place + 'で' + d.who + 'と中継を見つめ、名前が呼ばれるのを待つ。'); o.pending = true; return o; }
    var who = T || '指名した球団', s;
    if (/^育成/.test(rk)) s = head + '支配下の指名が終わっても、名前は呼ばれない。育成ドラフトに入り、' + who + 'が' + rk + 'で名前を読み上げた。' + d.ikusei;
    else {
      if (rk === '1位') s = head + who + 'が1位で名前を読み上げると、部屋に歓声が上がった。';
      else if (rk === '外れ1位') s = head + '最初の入札では名前が挙がらなかった。抽選のあと、' + who + 'が1位で名前を読み上げた。';
      else if (/^[4-8]位/.test(rk)) s = head + '上位の指名が終わっても、名前は呼ばれない。長い時間のあと、' + who + 'から' + rk + 'で指名を受けた。';
      else if (rk) s = head + who + 'から' + rk + 'で指名を受けた。';
      else s = head + who + 'から指名を受けた。';
      s += d.quote;
    }
    p.push(s);
    return o;
  }
  function futureChapter(c, rec, st) {
    var T = teamName(rec), rk = rec ? rec.rank || '' : '', f = st.future, yr = rec ? rec.year : c.year;
    var fix = function (s) { return s.replace(/\{T\}/g, T || '入団した球団'); };
    var o = { t: 'その後の人生（想像）', s: (yr + 1) + '年〜', p: [] };
    if (rk === '指名なし') { o.p = f.miss.map(fix); return o; }
    o.p = f.p.map(fix);
    if (/^育成/.test(rk)) o.p[0] = f.ikusei + o.p[0];
    return o;
  }
  function chapters(c, rec, st) { return st.chapters.concat([draftChapter(c, rec, st), futureChapter(c, rec, st)]); }
  function toText(c, rec, st) {
    var L = ['■ ' + c.name.sei + ' ' + c.name.mei + 'の物語', st.lead, ''];
    st.persona.forEach(function (x) { L.push(x[0] + ': ' + x[1]); });
    chapters(c, rec, st).forEach(function (ch) { L.push(''); L.push('【' + ch.t + '】' + ch.s); ch.p.forEach(function (s) { L.push(s); }); });
    return L.join('\n');
  }

  return { build: build, chapters: chapters, toText: toText, VERSION: 1 };
});
