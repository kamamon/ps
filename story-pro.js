/* ドラフト候補メーカー: ストーリーの後半（ドラフトの日、プロ入り後の想像、周りの声、年表）
   プロ入り後の歩みは、★と年齢から1年ずつ組み立てる。球団と順位は入団メモに合わせる。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data2.js'), require('./story.js'));
  else factory(root.DRAFT_DATA, root.DraftStory);
})(typeof self !== 'undefined' ? self : this, function (D, ST) {
  'use strict';
  var Rng = ST._Rng, clamp = ST._clamp;
  var f3 = function (x) { return x >= 1 ? '1.000' : x.toFixed(3).slice(1); };

  function rankInfo(c, memo) {
    var r = String(memo.rank || '').replace('以下', '').trim(), n, m;
    if (!r) {
      var p = c.proj || '', cls = (c.star >= 300 || /^1位候補|確実|濃厚|全球団/.test(p)) ? 'r1' : /1位〜2位|2位〜3位/.test(p) ? 'top' : /3位〜5位/.test(p) ? 'mid' : 'low';
      n = { r1: 1, top: 2, mid: 4, low: 7 }[cls];
      return { cls: cls, text: n + '位', n: n, blank: true };
    }
    if (/なし/.test(r)) return { cls: 'none', text: r, n: 0 };
    m = /(\d+)/.exec(r); n = m ? +m[1] : 1;
    if (/育成/.test(r)) return { cls: 'iku', text: r, n: n };
    if (/外れ/.test(r)) return { cls: 'hazure', text: r, n: 1 };
    return { cls: n === 1 ? 'r1' : n <= 3 ? 'top' : n <= 6 ? 'mid' : 'low', text: r, n: n };
  }

  /* ---------- プロ入り後の歩みを1年ずつ作る ---------- */
  function simPro(c, rg, o) {
    var P = c.isP, role = P ? c.role : '', age0 = c.age + 1 + (o.delay || 0), star0 = c.star + (o.delay || 0) * rg.ri(2, 8);
    var Gn = { hs: [86, 52], univ: [50, 42], corp: [27, 32], indy: [46, 48], ovs: [54, 46] }[c.cat] || [50, 42];
    var gain = Gn[0] + rg.gauss() * Gn[1] + (c.growth === 'late' ? 12 : c.growth === 'early' ? -8 : 0);
    if (rg.chance(0.12)) gain = -5 + rg.gauss() * 20;
    var peak = clamp(star0 + gain, star0 - 25, 560);
    var peakAge = age0 >= 26 ? age0 + rg.ri(1, 3) : clamp(Math.round(27.5 + rg.gauss() * 1.8), age0 + 1, 32);
    var holdTo = peakAge + rg.ri(3, 6), dropRate = clamp(16 + rg.gauss() * 5, 8, 30);
    var regT = P ? (role === 'SP' ? 300 : 285) : 298, partT = regT - 38;
    var wantMlb = (peak >= 400 && rg.chance(c.mlb ? 0.85 : 0.15)) || (peak >= 355 && c.mlb && rg.chance(0.4));
    var mlbAt = wantMlb ? clamp(peakAge - rg.ri(0, 2), age0 + 4, 31) : 0, mlbPlan = rg.ri(3, 8);
    var hrBase = { slugger: 0.045, powerarm: 0.036, allround: 0.024, average: 0.016, defense: 0.010, speed: 0.008 }[c.arche] || 0.02;
    var avgAdj = { average: 0.018, speed: 0.006, slugger: -0.012, defense: -0.014, powerarm: -0.010 }[c.arche] || 0;
    var T0 = o.T, T = T0, teams = (D.TEAMS || []).filter(function (t) { return t !== T0; });
    var seasons = [], tot = { g: 0, w: 0, l: 0, sv: 0, hld: 0, so: 0, ip: 0, er: 0, ab: 0, h: 0, hr: 0, rbi: 0, sb: 0 }, mt = { g: 0, w: 0, l: 0, sv: 0, so: 0, h: 0, hr: 0, ab: 0 };
    var lg = 'npb', shihai = !o.iku, ever1 = false, regN = 0, farmRun = 0, carry = 0, best = 0, prev = star0, faDone = false, moved = false, picked = false;
    var penN = 0, nipN = 0, partN = 0, mlbN = 0, mlbBad = 0, wed = 0, kid = false, house = false, conv = false, japanN = 0, rookieOK = true, back = false, badRun = 0, MT = '', iku3 = 0;
    var miles = P ? [['w', 50, '通算50勝'], ['w', 100, '通算100勝'], ['w', 150, '通算150勝'], ['w', 200, '通算200勝'], ['sv', 100, '通算100セーブ'], ['sv', 200, '通算200セーブ'], ['sv', 250, '通算250セーブ'], ['so', 1000, '通算1000奪三振'], ['so', 1500, '通算1500奪三振'], ['so', 2000, '通算2000奪三振'], ['g', 500, '通算500試合登板'], ['hld', 100, '通算100ホールド'], ['hld', 200, '通算200ホールド']]
      : [['h', 1000, '通算1000安打'], ['h', 1500, '通算1500安打'], ['h', 2000, '通算2000安打'], ['hr', 100, '通算100本塁打'], ['hr', 200, '通算200本塁打'], ['hr', 300, '通算300本塁打'], ['hr', 400, '通算400本塁打'], ['g', 1000, '通算1000試合出場'], ['g', 1500, '通算1500試合出場'], ['sb', 200, '通算200盗塁'], ['sb', 300, '通算300盗塁']];
    var end = null;
    for (var n = 1; n <= 26 && !end; n++) {
      var a = age0 + n - 1, t = (a - age0 + 1) / (peakAge - age0 + 1);
      var base = a <= peakAge ? star0 + (peak - star0) * Math.pow(clamp(t, 0, 1), 0.8) : a <= holdTo ? peak - (a - peakAge) * 2 : peak - (holdTo - peakAge) * 2 - (a - holdTo) * dropRate;
      var s = base + rg.gauss() * 11 - carry; carry = Math.max(0, carry - 6);
      var eff = lg === 'mlb' ? s - 40 : s, ev = [], se = { n: n, age: a, T: T, lg: lg, ev: ev, s: Math.round(s) };
      var hurt = n > 1 && rg.chance(P ? 0.085 : 0.065), frac = 1;
      var lvl = eff >= regT ? 'reg' : eff >= partT ? 'part' : 'farm';
      if (!shihai) {
        if (eff >= 248 || (n >= 2 && rg.chance(0.45))) { shihai = true; ev.push(['shihai']); if (lvl === 'reg') lvl = 'part'; }
        else { lvl = 'farm'; iku3++; se.iku = true; }
      }
      if (lg === 'mlb' && lvl === 'farm') lvl = 'part';
      if (hurt) { frac = rg.rf(0.15, 0.5); carry += rg.ri(4, 14); se.hurt = true; if (lvl === 'reg' && frac < 0.3) lvl = 'part'; }
      if (back) { se.back = true; back = false; }
      if (hurt && lvl !== 'farm') back = true;
      /* 役割がえ: 先発からリリーフへ */
      if (P && role === 'SP' && !conv && a > holdTo && lvl !== 'reg' && ever1 && rg.chance(0.5)) { role = 'RP'; conv = true; ev.push(['conv']); regT = 285; partT = 247; lvl = eff >= regT ? 'reg' : eff >= partT ? 'part' : lvl; }
      se.lvl = lvl; se.role = role;
      /* 成績 */
      var q = {}, mj = lg === 'mlb';
      if (lvl === 'farm') {
        if (P) { q.g = role === 'SP' ? rg.ri(12, 20) : rg.ri(25, 42); q.era = clamp(3.6 - (eff - 250) * 0.02 + rg.gauss() * 0.6, 1.2, 7.5).toFixed(2); se.st = (se.iku ? '3軍・2軍 ' : '2軍 ') + q.g + '試合 防御率' + q.era; }
        else { q.g = rg.ri(60, 105); q.avg = f3(clamp(0.25 + (eff - 250) * 0.0006 + rg.gauss() * 0.02, 0.16, 0.36)); q.hr = Math.max(0, Math.round(q.g * 3.3 * hrBase * 0.8 * (c.ab.power / 70))); se.st = (se.iku ? '3軍・2軍 ' : '2軍 ') + q.g + '試合 打率' + q.avg + ' ' + q.hr + '本塁打'; }
      } else if (P && role === 'SP') {
        q.g = Math.max(1, Math.round((lvl === 'reg' ? rg.ri(21, mj ? 31 : 27) : rg.ri(4, 13)) * frac));
        var ipPer = clamp(5.3 + (eff - 320) * 0.008 + rg.gauss() * 0.3, 4.4, 7.6), ip = q.g * ipPer;
        var era = clamp(3.55 - (eff - 320) * 0.0125 + rg.gauss() * 0.35, 0.95, 6.8), er = Math.round(era * ip / 9); era = er * 9 / ip;
        var dec = Math.round(q.g * 0.74), wp = clamp(0.5 + (3.4 - era) * 0.12 + rg.gauss() * 0.06, 0.15, 0.86);
        q.w = Math.round(dec * wp); q.l = dec - q.w; q.ip = Math.round(ip); q.er = er; q.era = era;
        q.so = Math.round(ip * clamp(7.2 + (eff - 320) * 0.012 + (c.arche === 'sanshin' ? 1.5 : c.arche === 'gikou' ? -1 : 0) + rg.gauss() * 0.5, 4.5, 12.8) / 9);
        se.st = (mj ? 'メジャー ' : '') + q.g + '試合 ' + q.w + '勝' + q.l + '敗 防御率' + era.toFixed(2) + ' ' + q.ip + '回 ' + q.so + '奪三振';
      } else if (P) {
        q.g = Math.max(1, Math.round((lvl === 'reg' ? rg.ri(45, 66) : rg.ri(12, 35)) * frac));
        var ip2 = q.g * rg.rf(0.9, 1.05), era2 = clamp(3.3 - (eff - 300) * 0.014 + rg.gauss() * 0.55, 0.55, 6.5), er2 = Math.round(era2 * ip2 / 9); era2 = er2 * 9 / ip2;
        var closer = lvl === 'reg' && ((c.role === 'CL' && eff >= 300) || (eff >= 345 && rg.chance(0.4)));
        q.w = rg.ri(0, lvl === 'reg' ? 6 : 2); q.l = rg.ri(0, lvl === 'reg' ? 4 : 2);
        q.sv = closer ? Math.round(q.g * rg.rf(0.5, 0.68)) : (lvl === 'reg' ? rg.ri(0, 3) : 0);
        q.hld = closer ? rg.ri(0, 5) : lvl === 'reg' ? Math.round(q.g * rg.rf(0.35, 0.62)) : rg.ri(0, 6);
        q.ip = Math.round(ip2); q.er = er2; q.era = era2;
        q.so = Math.round(ip2 * clamp(8.2 + (eff - 300) * 0.012 + rg.gauss() * 0.6, 5, 13.5) / 9);
        se.st = (mj ? 'メジャー ' : '') + q.g + '試合 ' + q.w + '勝' + q.l + '敗 ' + q.hld + 'ホールド ' + q.sv + 'セーブ 防御率' + era2.toFixed(2);
      } else {
        q.g = Math.max(1, Math.round((lvl === 'reg' ? rg.ri(118, mj ? 155 : 143) : rg.ri(30, 92)) * frac));
        q.ab = Math.round(q.g * (lvl === 'reg' ? rg.rf(3.4, 3.8) : rg.rf(1.5, 2.7)));
        var av = clamp(0.258 + (eff - 320) * 0.00042 + avgAdj + rg.gauss() * 0.017, 0.165, 0.362);
        q.h = Math.round(av * q.ab); av = q.ab ? q.h / q.ab : 0;
        var hrR = Math.max(0.003, hrBase * (1 + (eff - 320) / 220) * (c.ab.power / 70));
        q.hr = Math.max(0, Math.round(q.ab * hrR + rg.gauss() * Math.sqrt(q.ab * hrR) * 0.6));
        q.rbi = Math.max(q.hr, Math.round(q.hr * 1.55 + q.g * 0.36 * (0.75 + av) + rg.gauss() * 5));
        q.sb = Math.max(0, Math.round(q.g * Math.max(0, c.ab.run - 52) * 0.011 * (c.arche === 'speed' ? 1.5 : 1) * rg.rf(0.6, 1.2) * (a > 31 ? 0.55 : 1)));
        q.avg = av;
        se.st = (mj ? 'メジャー ' : '') + q.g + '試合 打率' + f3(av) + ' ' + q.hr + '本塁打 ' + q.rbi + '打点 ' + q.sb + '盗塁';
      }
      se.q = q;
      /* 段階 */
      var first1 = lvl !== 'farm' && !ever1;
      if (lvl === 'farm') { farmRun++; se.ph = a > holdTo && ever1 ? 'decline' : 'farm'; }
      else {
        farmRun = 0;
        if (mj) se.ph = 'mlb';
        else if (first1) se.ph = 'debut';
        else if (hurt && frac < 0.4) se.ph = 'hurt';
        else if (lvl === 'part') se.ph = a > holdTo ? 'decline' : 'part';
        else if (!regN) se.ph = 'rise';
        else if (s >= Math.max(best + 4, regT + 55)) se.ph = 'great';
        else if (s < prev - 30) se.ph = 'slump';
        else if (a >= 35) se.ph = 'vet';
        else se.ph = s >= regT + 28 ? 'good' : 'mid';
        if (first1 && lvl === 'reg') se.rise = true;
      }
      if (lvl !== 'farm') ever1 = true;
      if (lvl === 'reg') regN++;
      if (mj) { mlbN++; se.mq = eff >= 335 ? 'good' : eff >= 292 ? 'ok' : 'bad'; if (se.mq === 'bad') mlbBad++; }
      /* タイトルと表彰 */
      var tt = [];
      if (lvl === 'reg' && !mj) {
        if (P && role === 'SP') {
          if (q.era <= 2.3 && q.ip >= 143 && rg.chance(0.4)) tt.push('最優秀防御率');
          if (q.w >= 14 && rg.chance(0.45)) tt.push('最多勝');
          if (q.so >= 170 && rg.chance(0.45)) tt.push('最多奪三振');
          if (q.w >= 15 && q.era <= 2.5 && rg.chance(0.35)) tt.push('沢村賞');
        } else if (P) {
          if (q.sv >= 33 && rg.chance(0.45)) tt.push('最多セーブ');
          if (q.hld >= 35 && rg.chance(0.4)) tt.push('最優秀中継ぎ');
        } else {
          if (q.avg >= 0.315 && q.ab >= 400 && rg.chance(0.4)) tt.push('首位打者');
          if (q.hr >= 33 && rg.chance(0.45)) tt.push('本塁打王');
          if (q.rbi >= 98 && rg.chance(0.4)) tt.push('打点王');
          if (q.sb >= 32 && rg.chance(0.5)) tt.push('盗塁王');
          if (q.h >= 170 && rg.chance(0.35)) tt.push('最多安打');
          if (c.ab.field >= 70 && rg.chance(0.28)) tt.push('ゴールデングラブ賞');
        }
        if (s >= 440 && rg.chance(0.3)) tt.push('MVP');
        if (s >= 360 && rg.chance(0.45)) tt.push('ベストナイン');
        if (rookieOK && n <= 3 && s >= 312 && rg.chance(0.5)) ev.push(['rookie']);
        if (tt.length) { ev.push(['title', tt.slice(0, 3).join('と')]); if (se.ph === 'good' || se.ph === 'mid') se.ph = 'great'; }
        if (s >= 350 ? rg.chance(0.6) : s >= 322 && rg.chance(0.2)) ev.push(['allstar']);
        if (s >= 385 && a <= 34 && japanN < 3 && rg.chance(0.28)) { japanN++; ev.push(['japan']); }
        var pen = penN < 4 && rg.chance(se.ph === 'great' ? 0.2 : 0.11);
        if (pen) { penN++; ev.push(['pennant']); if (nipN < 2 && rg.chance(0.4)) { nipN++; ev.push(['nippon']); } }
      }
      if (lvl === 'reg') rookieOK = false; else if (lvl === 'part' && ++partN >= 2) rookieOK = false;
      se.titles = tt;
      /* 通算と節目 */
      if (lvl !== 'farm') {
        var b4 = {}; miles.forEach(function (m) { b4[m[0]] = tot[m[0]]; });
        var dst = mj ? mt : tot;
        if (P) { dst.g += q.g; dst.w += q.w; dst.l += q.l; dst.sv += q.sv || 0; dst.so += q.so; if (!mj) { tot.hld += q.hld || 0; tot.ip += q.ip; tot.er += q.er; } }
        else { dst.g += q.g; dst.h += q.h; dst.hr += q.hr; dst.ab += q.ab; if (!mj) { tot.rbi += q.rbi; tot.sb += q.sb; } }
        if (!mj) miles.forEach(function (m) { if (b4[m[0]] < m[1] && tot[m[0]] >= m[1]) ev.push(['mile', m[2]]); });
      }
      /* 私生活 */
      if (!wed && a >= 24 && a <= 33 && lvl !== 'farm' && rg.chance(0.24)) { wed = n; ev.push(['wedding']); }
      else if (wed && !kid && n - wed >= 1 && rg.chance(0.45)) { kid = true; ev.push(['child']); }
      if (!house && (o.essay === 'house' || o.essay === 'home') && lvl === 'reg' && regN >= 2 && rg.chance(0.45)) { house = true; ev.push(['house']); }
      /* 移籍 */
      if (lg === 'npb' && lvl === 'reg' && mlbAt && a >= mlbAt - 1 && a <= mlbAt + 2 && n >= 4 && !mlbN) {
        MT = rg.pick(D.MLB || ['ドジャース']); ev.push(['mlbGo', MT]); lg = 'mlb'; se.moveTo = MT; T = MT;
      } else if (lg === 'mlb' && (mlbN >= mlbPlan || mlbBad >= 2 || a >= 38)) {
        if (a <= 39 && rg.chance(0.6)) { lg = 'npb'; T = rg.chance(0.55) ? T0 : rg.pick(teams); ev.push(['mlbBack', T]); se.moveTo = T; se.mlbYears = mlbN; }
        else { end = 'mlbEnd'; se.mlbYears = mlbN; }
      } else if (lg === 'npb' && !faDone && !wantMlb && regN >= 8 && a >= 29 && lvl === 'reg') {
        faDone = true;
        if (rg.chance(0.38)) { T = rg.pick(teams.filter(function (z) { return z !== T; })); ev.push(['faMove', T]); se.moveTo = T; moved = true; } else ev.push(['faStay']);
      } else if (lg === 'npb' && lvl === 'part' && !moved && a >= 24 && a <= 31 && n >= 3 && rg.chance(0.14)) {
        moved = true; T = rg.pick(teams.filter(function (z) { return z !== T; })); ev.push([rg.chance(0.5) ? 'trade' : 'genDraft', T]); se.moveTo = T; carry -= rg.ri(2, 16);
      }
      /* 終わり方 */
      if (!end && lg === 'npb') {
        badRun = lvl === 'farm' ? badRun + 1 : lvl === 'part' && a > holdTo ? badRun + 0.5 : 0;
        var out = false;
        if (se.iku && iku3 >= 3) out = true;
        else if (!ever1 && n >= (c.cat === 'hs' ? 5 : 4)) out = true;
        else if (ever1 && badRun >= 2 && a >= 27) out = true;
        else if (a >= 33 && lvl !== 'reg' && rg.chance(0.55)) out = true;
        else if (a >= 38 && s < regT + 10 && rg.chance(0.6)) out = true;
        else if (a >= 42) out = true;
        if (out) {
          if (!picked && a <= 33 && regN < 6 && rg.chance(0.35)) { picked = true; T = rg.pick(teams.filter(function (z) { return z !== T; })); ev.push(['release'], ['pickup', T]); se.moveTo = T; badRun = 0; iku3 = 0; shihai = true; carry -= rg.ri(0, 10); }
          else end = (regN >= 6 || tot.g >= (P ? 250 : 700)) ? 'retire' : 'release';
        }
      }
      if (s > best && lvl === 'reg') best = s;
      prev = s;
      seasons.push(se);
    }
    if (!end) end = 'retire';
    var tier;
    if (P) tier = (tot.w + mt.w >= 150 || tot.sv + mt.sv >= 200) ? 'legend' : (tot.w + mt.w >= 75 || tot.sv + mt.sv >= 90 || tot.hld >= 150) ? 'star' : (tot.w + mt.w >= 25 || tot.g + mt.g >= 220) ? 'regular' : tot.g + mt.g >= 25 ? 'fringe' : 'bust';
    else tier = (tot.h + mt.h >= 1800 || tot.hr + mt.hr >= 300) ? 'legend' : (tot.h + mt.h >= 1000 || tot.hr + mt.hr >= 150) ? 'star' : tot.h + mt.h >= 350 ? 'regular' : tot.g + mt.g >= 70 ? 'fringe' : 'bust';
    var tl;
    if (P) {
      tl = tot.g + '試合、' + tot.w + '勝' + tot.l + '敗' + (tot.sv >= 10 ? '、' + tot.sv + 'セーブ' : '') + (tot.hld >= 20 ? '、' + tot.hld + 'ホールド' : '') + (tot.ip ? '、防御率' + (tot.er * 9 / tot.ip).toFixed(2) : '') + '、' + tot.so + '奪三振';
      if (mt.g) tl += '（ほかにメジャーで' + mt.g + '試合、' + mt.w + '勝' + mt.l + '敗' + (mt.sv >= 5 ? '、' + mt.sv + 'セーブ' : '') + '）';
    } else {
      tl = tot.g + '試合、' + tot.h + '安打、打率' + (tot.ab ? f3(tot.h / tot.ab) : '.000') + '、' + tot.hr + '本塁打、' + tot.rbi + '打点、' + tot.sb + '盗塁';
      if (mt.g) tl += '（ほかにメジャーで' + mt.g + '試合、' + mt.h + '安打、' + mt.hr + '本塁打）';
    }
    return { seasons: seasons, tot: tot, mt: mt, tier: tier, end: end, tline: tl, mlb: mlbN, MT: MT, lastT: T, none1: !ever1 };
  }

  /* ---------- 仕上げ ---------- */
  var cache = {}, cacheKeys = [];
  function build(c, salt, memo) {
    memo = memo || {}; salt = salt || 0;
    var key = [c.id, salt, memo.year || '', memo.team || '', memo.rank || ''].join('|');
    if (cache[key]) return cache[key];
    var S = ST._Story(c, salt, memo), x = S.ctx, say = S.say, para = S.para, note = S.note, Y = S.Y, P = c.isP, PF = P ? 'P' : 'F', ro = c.roots;
    var S2 = function (rg, k, n, ex) { var o = ''; for (var i = 0; i < (n || 2); i++) o += say(rg, k, ex); return o; };
    var rk = rankInfo(c, memo), rg = S.rgOf('draft'), secs = [], lastK = S.st[S.st.length - 1].k;
    var tBlank = !String(memo.team || '').trim(), T = tBlank ? rg.pick(D.TEAMS) : String(memo.team).trim();
    x.T = T; x.rank = rk.text; x.rankN = rk.n;
    var numP = rk.cls === 'iku' ? rg.ri(120, 139) : (rk.cls === 'r1' || rk.cls === 'hazure') ? rg.pick(P ? [11, 14, 15, 16, 17, 18, 19, 21] : [1, 2, 3, 5, 6, 7, 8, 9, 10, 24, 25]) : rk.cls === 'top' ? rg.ri(12, 39) : rk.cls === 'mid' ? rg.ri(30, 59) : rg.ri(40, 69);
    x.num = numP;

    /* 人柄 */
    var pg = S.rgOf('persona');
    S.chapters.push({ t: '人柄', s: '素顔', secs: [{ p: [para(S2(pg, 'ps.char'), say(pg, 'ps.people')), para(S2(pg, 'ps.hobby'), say(pg, 'ps.weak')), para(say(pg, 'ps.routine'), say(pg, 'ps.body'))] }] });

    /* ドラフト */
    var ev = c.star >= 400 ? 'monster' : c.star >= 350 ? 'ace' : c.star >= 300 ? 'soku' : (c.star >= 250 || (c.cat === 'hs' && c.star >= 215)) ? 'upper' : c.star >= 205 ? 'mid' : 'low';
    var sw = (c.strengths || []).length ? '強みとして挙げられたのは、' + c.strengths.map(function (z) { return '「' + z + '」'; }).join('') + '。' + ((c.issues || []).length ? '課題は' + c.issues.map(function (z) { return '「' + z + '」'; }).join('') + 'とされた。' : '') : '';
    secs.push({ h: 'スカウトの目', p: [say(rg, 'dEval.' + ev), c.report ? 'ある球団のスカウトは、報告書にこう書いている。「' + c.report[0] + '」' : '', para(sw, c.report ? '報告書はこう続く。「' + c.report[1] + '」' : ''), S2(rg, 'dVisit')].filter(Boolean) });
    if (c.mlb) secs.push({ h: 'メジャーへの思い', p: [para(say(rg, 'mlb.decl'), c.mlb === 2 ? S2(rg, 'mlb.two') : say(rg, 'mlb.decl')), c.mlb === 2 ? S2(rg, 'mlb.choose') : say(rg, 'mlb.choose')] });
    secs.push({ h: '前夜と当日', p: [S2(rg, 'dWeek'), S2(rg, 'dEve'), para(S2(rg, 'dMorning'), say(rg, 'dRoom'))] });
    if (rk.cls === 'none') {
      secs.push({ h: '名前は呼ばれなかった', p: [S2(rg, 'dPick.none'), S2(rg, 'dPick.none')] });
    } else {
      secs.push({ h: T + ' ' + rk.text + '指名', p: [para(say(rg, 'dPick.' + rk.cls), rk.cls === 'iku' ? say(rg, 'dPick.iku') : ''), para(S2(rg, 'dQuote'), ro ? say(rg, 'roots.pride') : '')] });
      secs.push({ h: 'その夜', p: [para(S2(rg, 'dFamily', 3), x.hasSib ? say(rg, 'dSib') : say(rg, 'dFamily')), para(S2(rg, 'dMentor'), S2(rg, 'dBuddy')), para(say(rg, 'dHome'), ro ? say(rg, 'roots.pride') : '')] });
      secs.push({ h: '入団まで', p: [para(S2(rg, 'dGreet'), c.mlb ? say(rg, 'dMlbTalk') : ''), para(say(rg, 'dContract'), S2(rg, 'dDorm'))] });
    }
    S.chapters.push({ t: 'ドラフト会議', s: Y + '年10月', secs: secs });
    note(Y, rk.cls === 'none' ? 'ドラフト会議で指名されず' : 'ドラフト会議で' + T + 'から' + rk.text + '指名');

    /* 指名なしのあと */
    var pr = S.rgOf('pro'), delay = 0, ama = false, iku = rk.cls === 'iku', rank2 = '';
    if (rk.cls === 'none') {
      var ng = S.rgOf('none'), nsec = [], nextT = '', stay = false, gap;
      if (c.cat === 'hs') { var r1 = ng.r(); if (r1 < 0.6) { nextT = ng.pick(D.UNIV)[0]; gap = 4; } else if (r1 < 0.85) { nextT = ng.pick(D.CORP)[0]; gap = 3; } else { nextT = ng.pick(D.INDY)[0]; gap = ng.ri(1, 2); } }
      else if (c.cat === 'univ') { if (ng.chance(0.7)) { nextT = ng.pick(D.CORP)[0]; gap = 2; } else { nextT = ng.pick(D.INDY)[0]; gap = ng.ri(1, 2); } }
      else if (c.cat === 'ovs') { nextT = ng.pick(D.INDY)[0]; gap = ng.ri(1, 2); }
      else { stay = true; gap = ng.ri(1, 2); }
      nsec.push({ h: 'もう一度', p: [stay ? c.team + 'に残り、' + ng.pick(['もう一度、同じ場所で勝負することにした。', '次のドラフトを目指すと決めた。']) + ng.pick(['「まだ終わっていない」。そう思えるまでに、時間はかからなかった。', '応援してくれる人たちが、背中を押した。']) : S2(ng, 'dNone.next', 2, { nextT: nextT })] });
      ama = ng.chance(0.45);
      if (!ama) {
        delay = gap; T = ng.pick(D.TEAMS); x.T = T;
        var r2 = ng.r(); rank2 = r2 < 0.12 ? '2位' : r2 < 0.3 ? '4位' : r2 < 0.5 ? '6位' : r2 < 0.75 ? '育成1位' : '7位';
        iku = /育成/.test(rank2);
        x.num = iku ? ng.ri(120, 139) : ng.ri(40, 69);
        nsec.push({ h: gap + '年後のドラフト', p: [say(ng, 'dNone.again', { gap: gap, rank2: rank2 }), S2(ng, 'dFamily')] });
        note(Y + gap, 'ドラフト会議で' + T + 'から' + rank2 + '指名');
      } else {
        nsec.push({ h: 'それからの野球', p: [S2(ng, 'ama.corp'), S2(ng, 'ama.end')] });
        nsec.push({ h: 'いま', p: [S2(ng, 'epilogue')] });
      }
      S.chapters.push({ t: '指名漏れ、そして', s: Y + '年〜', secs: nsec, imag: true });
    }

    /* プロ野球選手として */
    var sim = null, tier = 'ama', pn = 0;
    if (!ama) {
      sim = simPro(c, pr, { iku: iku, delay: delay, T: T, essay: x.essay });
      tier = sim.tier; pn = sim.seasons.length;
      var y1 = Y + delay + 1, psec = [], firstPart = true, curT = T, mlbIdx = 0;
      x.py0 = Y + delay; x.pn = pn;
      sim.seasons.forEach(function (se) {
        var py = y1 + se.n - 1, a = [], b = [], q = se.q, ex = { py: py, n: se.n, age: se.age };
        x.T = curT;
        if (se.n === 1) a.push(S2(pr, 'pCamp'));
        if (se.back) a.push(say(pr, 'pBackPro', ex));
        if (se.ph === 'farm') { a.push(se.iku ? say(pr, 'pIkusei') : '', S2(pr, 'pFarm', 3)); }
        else if (se.ph === 'debut') {
          a.push(say(pr, 'pDebut.' + PF, ex));
          if (P) a.push(q.w > 0 ? say(pr, 'pFirstWin', ex) : '', q.sv > 0 ? say(pr, 'pFirstSv') : '');
          else a.push(q.h > 0 ? say(pr, 'pFirstHit', ex) : '', q.hr > 0 ? say(pr, 'pFirstHr') : '');
          a.push(se.rise ? say(pr, 'pRise') : say(pr, 'pWall'));
          note(py, '1軍デビュー');
        }
        else if (se.ph === 'part') { a.push(S2(pr, 'pPart'), firstPart ? say(pr, 'pWall') : say(pr, 'pPart')); firstPart = false; }
        else if (se.ph === 'rise') a.push(S2(pr, 'pRise'));
        else if (se.ph === 'great') a.push(S2(pr, 'pGreat', 3, ex));
        else if (se.ph === 'good') a.push(S2(pr, 'pGood', 3));
        else if (se.ph === 'mid') a.push(S2(pr, 'pMid', 3));
        else if (se.ph === 'slump') a.push(S2(pr, 'pSlump', 3));
        else if (se.ph === 'hurt') a.push(say(pr, 'pHurt', { hurtPart: pr.pick(P ? [c.throws + '肘', c.throws + '肩', '腰', 'わき腹'] : ['腰', 'ひざ', '太もも', '手首', 'わき腹']) }), S2(pr, 'pRehabPro'));
        else if (se.ph === 'vet') a.push(S2(pr, 'pVet', 3));
        else if (se.ph === 'decline') a.push(S2(pr, 'pDecline'));
        else if (se.ph === 'mlb') a.push(S2(pr, 'pMlbY.' + se.mq, 2, { mn: ++mlbIdx, MT: sim.MT }));
        if (se.lg === 'npb' && se.ph !== 'hurt') a.push(say(pr, 'pDay'));
        if (se.hurt && se.ph !== 'hurt' && se.lvl !== 'farm') a.push(say(pr, 'pHurt', { hurtPart: pr.pick(P ? [c.throws + '肘', c.throws + '肩', '腰'] : ['腰', 'ひざ', '太もも', '手首']) }));
        se.ev.forEach(function (e) {
          var k = e[0], v = e[1];
          if (k === 'shihai') { x.num = pr.ri(40, 99); b.push(say(pr, 'pShihai')); note(py, '支配下選手登録'); }
          else if (k === 'rookie') { b.push(say(pr, 'pRookie')); note(py, '新人王'); }
          else if (k === 'title') { b.push(say(pr, 'pTitle', { title: v, py: py })); note(py, v.replace(/と/g, '、') + 'を獲得'); }
          else if (k === 'allstar') b.push(say(pr, 'pAllstar'));
          else if (k === 'japan') { b.push(say(pr, 'pJapan')); note(py, '日本代表に選ばれる'); }
          else if (k === 'pennant') b.push(say(pr, 'pPennant'));
          else if (k === 'nippon') { b.push(say(pr, 'pNippon')); note(py, curT + 'で日本一'); }
          else if (k === 'mile') { b.push(say(pr, 'pMile', { mile: v })); note(py, v + 'を達成'); }
          else if (k === 'wedding') b.push(say(pr, 'pWedding'));
          else if (k === 'child') b.push(say(pr, 'pChild'));
          else if (k === 'house') b.push(say(pr, 'pHouse.' + (x.essay === 'home' ? 'home' : 'house')));
          else if (k === 'conv') b.push(S2(pr, 'pConv'));
          else if (k === 'faStay') b.push(say(pr, 'pFaStay'));
          else if (k === 'faMove') { b.push(say(pr, 'pFaMove', { T2: v })); note(py, 'FAで' + v + 'へ移籍'); }
          else if (k === 'trade') { b.push(say(pr, 'pTrade', { T2: v })); note(py, 'トレードで' + v + 'へ移籍'); }
          else if (k === 'genDraft') { b.push(say(pr, 'pGenDraft', { T2: v })); note(py, '現役ドラフトで' + v + 'へ移籍'); }
          else if (k === 'release') b.push(say(pr, 'pRelease'));
          else if (k === 'pickup') { b.push(say(pr, 'pPickup', { T2: v })); note(py, v + 'と契約'); }
          else if (k === 'mlbGo') { b.push(say(pr, 'pMlbGo', { MT: v, py: py }), say(pr, 'pMlbBye')); note(py, 'メジャーリーグの' + v + 'へ移籍'); }
          else if (k === 'mlbBack') { b.push(say(pr, 'pMlbBack', { T2: v, py: py + 1, mlbYears: se.mlbYears })); note(py + 1, v + 'で日本球界に復帰'); }
        });
        if (se.lg === 'npb' && !se.moveTo && se.n < pn && (se.lvl === 'reg' ? se.n % 2 === 0 : se.n % 3 === 0)) b.push(say(pr, 'pOff'));
        psec.push({ h: se.n + '年目・' + py + '年（' + se.age + '歳）' + (curT !== T || se.lg === 'mlb' ? ' ' + curT : ''), st: se.st, p: [para.apply(null, a), para.apply(null, b)].filter(Boolean) });
        if (se.moveTo) curT = se.moveTo;
      });
      /* 引退 */
      var last = sim.seasons[pn - 1], ry = y1 + pn - 1, rex = { py: ry, age: last.age, pn: pn, tline: sim.tline }, rsec = [];
      x.T = curT;
      if (sim.end === 'mlbEnd') rsec.push(S2(pr, 'pMlbEnd', 2, { mlbYears: last.mlbYears || sim.mlb }));
      else if (sim.end === 'release') rsec.push(para(say(pr, 'pRelease'), say(pr, 'pRelease')));
      var rt = (tier === 'legend' || tier === 'star') ? 'top' : tier === 'regular' ? 'mid' : 'low';
      rsec.push(say(pr, 'pRetire.' + rt, rex));
      if (rt !== 'low') rsec.push(S2(pr, 'pLastGame', rt === 'top' ? 3 : 2));
      rsec.push(sim.none1 ? '1軍の公式戦に出場する機会は、最後まで訪れなかった。' : say(pr, 'pTotal.' + PF, rex));
      psec.push({ h: '引退', p: rsec });
      note(ry, '現役を引退（プロ' + pn + '年）');
      S.chapters.push({ t: 'プロ野球選手として', s: y1 + '〜' + ry + '年', sub: T, secs: psec, imag: true });
      /* その後 */
      x.T = T;
      var jobs = { legend: { kantoku: 35, coach: 30, kaisetsu: 35 }, star: { coach: 35, kaisetsu: 35, kantoku: 8, scout: 10, hs: 12 }, regular: { coach: 25, scout: 20, hs: 20, kaisetsu: 10, company: 15, shop: 10 }, fringe: { scout: 12, hs: 22, company: 30, shop: 22, indy: 14 }, bust: { company: 36, shop: 24, hs: 20, indy: 20 } }[tier];
      var job = pr.wkey(jobs);
      S.chapters.push({ t: 'その後', s: (ry + 1) + '年〜', secs: [{ p: [S2(pr, 'after.' + job), S2(pr, 'epilogue', 3)] }], imag: true });
    }

    /* 周りの声 */
    var vg = S.rgOf('voice'), voices = [], V = function (k, ex) { var t = say(vg, k, ex); if (t) voices.push(t); };
    x.T = T;
    V('v.dad'); V('v.mom'); V('v.jr');
    S.st.forEach(function (s) {
      if (s.k === 'hs') V('v.hs'); else if (s.k === 'univ' && !/中退/.test(s.note)) V('v.univ'); else if (s.k === 'corp') V('v.corp'); else if (s.k === 'indy') V('v.indy');
    });
    if (/^o/.test(lastK)) V('v.us');
    if (S.st.some(function (s) { return s.k === 'hs'; }) && vg.chance(0.65)) V('v.teacher');
    V('v.buddy'); V('v.fan');
    if (tier === 'legend' || tier === 'star' || tier === 'regular') V('v.mate');
    if (vg.chance(0.6)) V('v.rival');
    if (S.st.some(function (s) { return s.k === 'hs'; }) && vg.chance(0.6)) V('v.aibou');
    if (x.hasSib && vg.chance(0.7)) V('v.sib');
    if (rk.cls !== 'none') V('v.scout');

    var lead = say(S.rgOf('lead'), 'lead.' + (sim && sim.mlb ? 'mlb' : tier), { pn: pn });
    S.chrono.sort(function (p, q) { return p[0] - q[0]; });
    var out = { v: 2, salt: salt, lead: lead, chapters: S.chapters, voices: voices, chrono: S.chrono, tier: tier, total: sim && !sim.none1 ? sim.tline : '', blank: (rk.blank || tBlank) && rk.cls !== 'none' ? { team: tBlank ? T : '', rank: rk.blank ? rk.text : '' } : null, miss: Object.keys(say.miss) };
    cache[key] = out; cacheKeys.push(key);
    if (cacheKeys.length > 80) delete cache[cacheKeys.shift()];
    return out;
  }

  function toText(c, memo, salt) {
    var s = build(c, salt, memo), L = [];
    L.push(c.name.sei + ' ' + c.name.mei + '（' + c.posLabel + '）の物語', s.lead, '');
    s.chapters.forEach(function (ch) {
      L.push('■ ' + ch.t + '（' + ch.s + '）' + (ch.sub ? ' ' + ch.sub : ''));
      ch.secs.forEach(function (sec) {
        if (sec.h) L.push('【' + sec.h + '】' + (sec.st ? ' ' + sec.st : ''));
        sec.p.forEach(function (p) { L.push(p); });
      });
      L.push('');
    });
    L.push('■ まわりの声'); s.voices.forEach(function (v) { L.push(v); }); L.push('');
    if (s.total) L.push('■ 通算成績（想像）', s.total, '');
    L.push('■ 年表'); s.chrono.forEach(function (r) { L.push(r[0] + '年　' + r[1]); });
    return L.join('\n');
  }

  ST.build = build; ST.toText = toText; ST.lead = function (c, memo, salt) { return build(c, salt, memo).lead; };
  ST._sim = simPro;
  return ST;
});
