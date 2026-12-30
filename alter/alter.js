// alter yvette：鏡子那區的對話
// 自我介紹、幾扇門、「你喜歡哪一句」用按的；「聊一下」用打的，四輪，第四輪固定問「你覺得我是誰」，最後是署名 alter 的詩
// 一輪：問 → 打一句 → 從訪客的字找一個詞當起點，照說過的話裡詞跟詞怎麼接，現場長出一句新的（接縫跨過不同的句子）→ 說一句自己的 → 問下一題
// 打的字只在這一場用：不存、不送出，關掉就清掉
// 需要 phrases.js 的 window.PH / SRC / LIFE、replies.js 的 window.ALTER；line_corpus.js 的 window.LINE_CORPUS 晚到或沒有都可以
window.makeAlter = function (el){
  const PH = window.PH, SRC = window.SRC, A = window.ALTER;
  const { log, line, opts, poem, canvas, typer, input } = el, sendBtn = el.send, root = canvas.parentElement;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EARLY_MS = 51;
  const HOVER = matchMedia('(hover: hover)').matches;
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  const wait = ms => new Promise(r => setTimeout(r, window.ALTER_FAST ? 0 : ms));   // 閱讀等待不算動態，減少動態時也保留
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* 片語，和每個字可以接到哪裡（提示和「你喜歡哪一句」用） */
  const STOP = new Set('的了是我你他她它在有也就都會要不一這那和跟到說看去來很還又被把嗎吧啦喔欸呢啊人們個上下裡中自己什麼沒');
  const BY = new Map();
  PH.forEach((p, i) => { for (const ch of new Set(p[0])) if (!STOP.has(ch)){ if (!BY.has(ch)) BY.set(ch, []); BY.get(ch).push(i); } });
  if (!SRC.some(s => s.k === 'own')) SRC.push({ k: 'own' });
  const kindOf = i => SRC[PH[i][1]].k;
  const ID = new Map(); PH.forEach((p, i) => { if (kindOf(i) !== 'own' && !ID.has(p[0])) ID.set(p[0], i); });
  const OPENERS = PH.map((p, i) => i).filter(i => kindOf(i) !== 'own' && /^(我|你|如果|剛剛|欸|今天|從前|因為|所以|只是|現在|明天|其實|好像|然後|最近|昨天)/.test(PH[i][0]));
  const QUESTIONY = /嗎|哪一|什麼|你呢|是不是|誰|[?？]/;
  const PICKY = /那些字|選字|拼得|拼的|每個字都是我的|選另一個/;   // 只適合用按的時候說的句子
  const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
  const squash = t => String(t).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const bigrams = t => { const z = new Set(); const c = t.replace(/\s/g, ''); for (let i = 0; i < c.length - 1; i++){ const g = c.slice(i, i + 2); if (!STOP.has(g[0]) && !STOP.has(g[1])) z.add(g); } return z; };
  // 每題的答案：答案對回應；有短開頭的題目，每個開頭各一組
  const mapsOf = ask => !ask || !ask.a ? [] : Array.isArray(ask.a) ? (typeof ask.a[0] === 'string' ? [Object.fromEntries(ask.a.map(t => [t, null]))] : ask.a) : [ask.a];

  let S;                                                  // 一場對話的狀態
  const META = { times: 0, asked: new Set(), hinted: new Set(), guide: false, more: 0, dry: 0, liked: new Set(), used: new Set(), usedT: new Set(), early: 0, right: 0, ended: 0, end2: new Set(), who: null, stay: false, stayN: 0, stayLast: [] };   // 同一次造訪裡跨場記住的事（不含訪客打的字）
  const fresh = () => ({ sent: 0, typing: null, guess: undefined, guessing: false, used: new Set(), busy: false, listening: false, shown: new Set(), usedPoem: false,
    ask: null, answering: null, asked: new Set(), choice: -1, note: null, said: [], saidIds: [], quoted: [], lastHour: false, who2: false, again: false, same: false, doors: new Set(), ctx: { poems: [] }, read: new Set(),
    POEM_ROUND: 1 + Math.floor(Math.random() * 2), run: 0, onSent: null });
  const poemTime = () => S.sent === S.POEM_ROUND || (S.sent === A.LIMIT - 2 && !S.usedPoem);
  const choice = list => { const f = list.filter(r => !S.used.has(r) && !META.used.has(r)), g = list.filter(r => !S.used.has(r)), r = rnd(f.length ? f : g.length ? g : list);   // 同一場不重複，同一次造訪盡量不重複
    S.used.add(r); META.used.add(r); return r; };

  function leap(i){                                       // 別處有同一個字的片語
    const p = PH[i], chars = [...p[0]].filter(ch => BY.has(ch)).reverse();
    const ok = { days: k => k === 'life' || k === 'dream' || k === 'ig', notpoem: k => k !== 'poem' && k !== 'own', poem: k => k === 'poem', any: k => k !== 'own' };
    for (const pass of poemTime() ? ['poem', 'any'] : Math.random() < .75 ? ['days', 'notpoem', 'any'] : ['any']){
      for (const ch of chars){
        const pool = BY.get(ch).filter(j => j !== i && PH[j][1] !== p[1] && !S.shown.has(j) && ok[pass](kindOf(j)));
        if (pool.length) return rnd(pool);
      }
    }
    const all = PH.map((q, j) => j).filter(j => j !== i && kindOf(j) !== 'own');
    const other = all.filter(j => kindOf(j) !== kindOf(i) && !S.shown.has(j));
    return rnd(other.length ? other : all);
  }
  function answersTo(ask, which){                         // 手挑、真的在回答這題的句子
    const maps = mapsOf(ask), m = which >= 0 && maps.length > 1 ? maps[which] : Object.assign({}, ...maps);
    let ids = Object.keys(m).map(t => ID.get(t)).filter(i => i !== undefined && !S.shown.has(i) && !(ask === A.WHO && S.who2 && PH[i][0] === META.who));
    const many = ask === A.WHO ? 6 : 3;
    if (ids.length < 2 && maps.length > 1) ids = Object.keys(Object.assign({}, ...maps)).map(t => ID.get(t)).filter(i => i !== undefined && !S.shown.has(i));
    if (ids.length < 2 && ask.k){                          // 手挑的用完才用
      const more = PH.map((p, i) => i).filter(i => !S.shown.has(i) && !ids.some(j => PH[j][0] === PH[i][0]) && !['said', 'own'].includes(kindOf(i)) && ask.k.some(k => PH[i][0].includes(k)));
      while (ids.length < many && more.length) ids.push(more.splice(Math.floor(Math.random() * more.length), 1)[0]);
    }
    if (poemTime()){ const poems = ids.filter(i => kindOf(i) === 'poem'); if (poems.length >= many) ids = poems; }
    const out = [], pool = ids.slice();
    const isRead = i => kindOf(i) === 'poem' && S.read.has(SRC[PH[i][1]].title);
    let want = Math.min(ask === A.WHO ? 3 : 2, pool.filter(isRead).length);   // 讀過的詩的句子優先
    while (out.length < many && pool.length){              // 不要兩句來自同一首詩或同一天
      let f = pool.filter(i => !out.some(j => PH[j][1] === PH[i][1])); if (!f.length) f = pool;
      if (want > 0){ want--; const r = f.filter(isRead); if (r.length) f = r; }
      const k = rnd(f); out.push(k); pool.splice(pool.indexOf(k), 1);
    }
    for (let n = 0; out.length < 2 && n < 20; n++){ const a = out.length ? leap(out[0]) : rnd(OPENERS); if (!out.some(j => PH[j][0] === PH[a][0])) out.push(a); }
    return shuffle(out);
  }

  /* 說過的話：拆成一句一句，記下每句有哪些兩字詞和單字 */
  const POEMS = (window.POEMS || []).filter(p => !p.locked);   // 上鎖的詩不進來
  const COMMON = new Set('有時 時候 一直 最近 然後 因為 所以 可以 知道 覺得 真的 現在 已經 應該 可能 好像 感覺 如果 但是 這樣 那樣 怎麼 為什 今天 明天 昨天 東西 一起 一點 有點 其實 只是 還有 一樣 而且 不過 時間 地方 事情 開始 突然 每次 一次 一下 整個 根本 結果 剛剛 等等 那種 這種 怎樣 樣子 時間'.split(' '));   // 太常見、對不出話題的詞
  const TONE = new Set('吧啦喔欸呢啊嗎哦噢耶唷呀嘛哈ㄏ');   // 語氣詞不拿來對話題
  function feat(t){                                       // 中文兩個字一組（兩個都是虛字或太常見的不算）、單字、英文整個字
    const g = new Set(), c = new Set();
    for (const run of String(t).toLowerCase().match(/[a-z0-9]+|[^\sa-z0-9\p{P}\p{S}]+/gu) || []){
      if (/^[a-z0-9]+$/.test(run)){ if (run.length >= 2) g.add(run); continue; }
      const ch = [...run];
      for (let i = 0; i < ch.length; i++){
        if (!STOP.has(ch[i])) c.add(ch[i]);
        if (i < ch.length - 1 && !(STOP.has(ch[i]) && STOP.has(ch[i + 1])) && !COMMON.has(ch[i] + ch[i + 1]) && !TONE.has(ch[i]) && !TONE.has(ch[i + 1])) g.add(ch[i] + ch[i + 1]);
      }
    }
    return { g, c };
  }
  let MIND = null;
  function mind(){                                        // LINE 的句子晚到時重算一次
    const lc = Array.isArray(window.LINE_CORPUS) ? window.LINE_CORPUS : [];
    if (MIND && MIND.n === lc.length) return MIND;
    const E = [], seen = new Set();
    const add = (t, k, w, x) => {
      t = String(t || '').replace(/\s+/g, ' ').trim(); const key = squash(t), n = [...t.replace(/ /g, '')].length;
      if (n < 3 || n > 45 || !key || seen.has(key) || /[{}]/.test(t)) return;
      seen.add(key); E.push(Object.assign({ t, k, w, key }, x, feat(t)));
    };
    lc.forEach(x => { if (x) add(x.text, 'line', 1.15, { h: /^\d\d:\d\d$/.test(x.hour) ? x.hour : null }); });
    POEMS.forEach(p => String(p.content || '').split('\n').forEach(l => { if (!/^\s*\d+\s*$/.test(l)) add(l, 'poem', .95, { p: p.title }); }));
    const pointed = new Set(PH.map(p => p[2]));            // 夢、IG、說過的、日常：片語接回原本的句子
    PH.forEach((p, i) => {
      const k = kindOf(i); if (!['dream', 'ig', 'said', 'life'].includes(k) || pointed.has(i)) return;
      const parts = []; let j = i;
      while (j >= 0 && PH[j] && kindOf(j) === k && parts.length < 6 && parts.join(' ').length + PH[j][0].length < 40){ parts.push(PH[j][0]); j = PH[j][2]; }
      add(parts.join(' '), k, 1);
    });
    (window.LIFE || []).forEach(t => add(t, 'life', 1));
    [...(A.SHARE || []), ...(A.TOPICS || []).flatMap(t => t.r), ...(A.ASK || []).flatMap(q => q.share || [])].forEach(t => add(t, 'alter', .7));
    const df = new Map();
    E.forEach(e => { for (const x of e.g) df.set(x, (df.get(x) || 0) + 1); for (const x of e.c) df.set(x, (df.get(x) || 0) + 1); });
    const N = Math.max(E.length, 1), idf = x => Math.log(N / (df.get(x) || N));
    return MIND = { n: lc.length, E, idf, gMin: Math.log(1 / .03), cMin: Math.log(1 / .05), M: null, at: null };
  }
  const TH = Math.log(1 / .02) * 1.0;                      // 至少要對到一個不常見的詞

  function rank(text, th = TH){                           // 越少見的詞對到越有分量
    const { E, idf, gMin, cMin } = mind(), q = feat(text), qk = squash(text), out = [];
    if (!q.g.size && !q.c.size) return out;
    for (const e of E){
      let s = 0, hit = 0;
      for (const x of q.g) if (e.g.has(x)){ const v = idf(x); if (v >= gMin){ s += v; hit++; } }
      for (const x of q.c) if (e.c.has(x)){ const v = idf(x); if (v >= cMin) s += v * .28; }
      s *= e.w * (hit ? 1 : .6);
      if (s < th) continue;
      if (e.key === qk || (qk.length >= 5 && e.key.includes(qk)) || (e.key.length >= 5 && qk.includes(e.key))) continue;   // 不把訪客的話原樣還回去
      out.push({ e, s });
    }
    return out.sort((a, b) => b.s - a.s);
  }
  function stitch(a, b, q){                               // a 的前半接 b 的後半，接在兩句共有的兩個字上
    const x = [...a.t], y = [...b.t], cuts = [];
    for (let i = 2; i < x.length - 1; i++){
      const g = x[i] + x[i + 1]; if (/\s/.test(g) || (STOP.has(x[i]) && STOP.has(x[i + 1]))) continue;
      for (let j = 0; j < y.length - 3; j++){
        if (y[j] + y[j + 1] !== g) continue;
        const r = x.slice(0, i).concat(y.slice(j)).join(''), n = [...r.replace(/\s/g, '')].length;
        if (n < 6 || n > 36 || r === a.t || r === b.t || QUESTIONY.test(r)) continue;
        if ([...feat(r).g].some(z => q.g.has(z))) cuts.push(r);
      }
    }
    return cuts.length ? rnd(cuts) : null;
  }
  function find(text, only){                              // 說過的話裡最接近的一句；only='line' 只找 LINE 裡的
    const r = rank(text, only ? TH * .55 : TH).filter(x => !META.usedT.has(x.e.key) && !QUESTIONY.test(x.e.t) && (!only || x.e.k === only));
    if (!r.length) return null;
    const top = r.filter(x => x.s >= r[0].s * .75).slice(0, 4), pick = rnd(top).e;
    let t = pick.t, mate = null;
    if (Math.random() < .4){
      const q = feat(text);
      for (const m of shuffle(r.slice(0, 8).map(x => x.e).filter(e => e !== pick))){ const s = stitch(pick, m, q); if (s){ t = s; mate = m; break; } }
    }
    META.usedT.add(pick.key);
    return { t, h: pick.h, p: pick.p || (mate && mate.p) };
  }
  /* 現場長出來的話：說過的話切成詞，照「這兩個詞後面接過什麼」一個詞一個詞長，接縫要跨過不同的句子 */
  const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh-TW', { granularity: 'word' }) : null;
  const HAN = /\p{Script=Han}/u;
  function words(t){                                      // 一句 → 詞；舊瀏覽器沒有斷詞就兩個字一組
    t = String(t || '').replace(/[「」『』“”"（）()【】《》]/g, '').replace(/\s+/g, ' ').trim();
    const out = [];
    if (SEG){ for (const x of SEG.segment(t)){ const w = x.segment; if (!w.trim()){ if (out.length && out[out.length - 1] !== ' ') out.push(' '); } else out.push(w); } return out; }
    for (const run of t.match(/[a-z0-9'’]+|\p{Script=Han}+|\s+|[^\s]/giu) || []){
      if (/^\s+$/.test(run)){ if (out.length && out[out.length - 1] !== ' ') out.push(' '); }
      else if (HAN.test(run)) for (let i = 0; i < run.length; i += 2) out.push(run.slice(i, i + 2));
      else out.push(run);
    }
    return out;
  }
  const BEGIN = '\u0002', STOPW = '\u0003', J = '\u0001';
  const OFFMIC = /claude|chatgpt|gpt|gemini|(?<![a-z])ai(?![a-z])/i;   // 不在這裡說的字
  function chain(){                                       // 詞的接續表：詩和片語的分量是 LINE 的 2.5 倍
    const m = mind(); if (m.W) return m.W;
    const S2 = [], F2 = new Map(), F1 = new Map(), B2 = new Map(), B1 = new Map(), at = new Map(), tdf = new Map(), keys = new Set();
    const put = (map, k, v) => { let a = map.get(k); if (!a) map.set(k, a = []); a.push(v); };
    m.E.forEach(e => {
      if (e.k === 'alter' || OFFMIC.test(e.t)) return;
      const w = words(e.t); if (w.length < 2) return;
      const si = S2.length, wt = e.k === 'line' ? 1 : 2.5;
      S2.push({ w, wt, k: e.k, p: e.p }); keys.add(e.key);
      const seq = [BEGIN, BEGIN, ...w, STOPW, STOPW];
      for (let i = 2; i < seq.length - 1; i++){
        const nx = { w: seq[i], s: si, wt };
        put(F2, seq[i - 2] + J + seq[i - 1], nx); put(F1, seq[i - 1], nx);
      }
      for (let i = seq.length - 3; i >= 1; i--){
        const pv = { w: seq[i], s: si, wt };
        put(B2, seq[i + 1] + J + seq[i + 2], pv); put(B1, seq[i + 1], pv);
      }
      new Set(w).forEach(x => { tdf.set(x, (tdf.get(x) || 0) + 1); });
      w.forEach((x, i) => { if (HAN.test(x)) put(at, x, [si, i]); });
    });
    return m.W = { S2, F2, F1, B2, B1, at, tdf, keys, N: Math.max(S2.length, 1) };
  }
  const pickW = list => { let t = 0; for (const x of list) t += x.wt; let r = Math.random() * t; for (const x of list){ r -= x.wt; if (r <= 0) return x; } return list[list.length - 1]; };
  const content = w => HAN.test(w) && !TONE.has(w[w.length - 1]) && !COMMON.has(w) && !(w.length === 1 && STOP.has(w));
  const DANGLE = /[的了嗎呢啊吧和與在而但，、,]$/;
  function seedsFor(text){                                // 訪客打的字裡，接續表認得、又不太常見的詞；沒有的話用聯想到的句子裡的詞
    const C = chain(), rare = w => -(C.tdf.get(w) || 0);
    let sd = [...new Set(words(text))].filter(w => content(w) && C.at.has(w));
    if (!sd.length){
      const near = rank(text).slice(0, 5).map(x => x.e.t);
      sd = [...new Set(near.flatMap(words))].filter(w => content(w) && w.length >= 2 && C.at.has(w));
    }
    if (!sd.length){
      const poems = C.S2.filter(x => x.k === 'poem');
      for (let n = 0; n < 6 && sd.length < 3; n++){ const x = rnd(poems.length ? poems : C.S2); const w = x.w.filter(y => content(y) && y.length >= 2); if (w.length) sd.push(rnd(w)); }
    }
    return sd.sort((a, b) => rare(b) - rare(a));
  }
  function grow1(seed){                                   // 從一個詞往後長，再往前補，一句
    const C = chain(), occ = C.at.get(seed); if (!occ) return null;
    const [si, pos] = rnd(occ), src = C.S2[si].w, used = [si], from = [si];
    let out = pos > 0 ? [src[pos - 1], seed] : [BEGIN, seed];
    const step = (two, one, k2, k1) => { const c2 = two.get(k2), c1 = one.get(k1); const c = c2 && c2.length && (!c1 || Math.random() < .55) ? c2 : c1; return c && c.length ? pickW(c) : null; };
    for (let k = 0; k < 40; k++){                          // 往後
      const a = out[out.length - 2], b = out[out.length - 1], x = step(C.F2, C.F1, a + J + b, b); if (!x || x.w === STOPW) break;
      out.push(x.w); used.push(x.s); from.push(x.s);
      if ([...out.join('').replace(/[\s\u0002]/g, '')].length > 30) break;
    }
    out = out.filter(w => w !== BEGIN);
    for (let k = 0; k < 8 && out.length > 1; k++){        // 往前補幾個詞，讓開頭不要斷在半路
      const x = step(C.B2, C.B1, out[0] + J + out[1], out[0]); if (!x || x.w === BEGIN) break;
      out.unshift(x.w); used.push(x.s); from.unshift(x.s);
    }
    const t = out.join('').replace(/\s+/g, ' ').trim();
    return { t, used: new Set(used), toks: out, from };
  }
  function dream(text){                                   // 現場長一句；守門：6 到 30 字、不停在虛字、不是原句、至少接過兩句
    const C = chain(), seeds = seedsFor(text), qk = squash(text);
    if (!seeds.length) return null;
    for (let n = 0; n < 15; n++){
      const g = grow1(seeds[Math.min(seeds.length - 1, Math.floor(Math.random() * Math.min(3, seeds.length)))]); if (!g) continue;
      const len = [...g.t.replace(/\s/g, '')].length, key = squash(g.t);
      if (len < 6 || len > 30 || DANGLE.test(g.t) || /^[\s\p{P}]/u.test(g.t) || QUESTIONY.test(g.t)) continue;
      if (g.used.size < 2 || C.keys.has(key) || META.usedT.has(key)) continue;
      if (qk.length >= 3 && (key.includes(qk) || qk.includes(key))) continue;
      const share = new Map(); g.toks.forEach((w, i) => share.set(g.from[i], (share.get(g.from[i]) || 0) + [...w].length));
      if (Math.max(...share.values()) > len * .85) continue;   // 一句裡八成五以上都來自同一句，就太像照搬
      META.usedT.add(key);
      let p = null;                                         // 吃到某首詩裡不常見的詞，留那首詩的入口
      g.toks.forEach((w, i) => { const src = C.S2[g.from[i]]; if (!p && src && src.k === 'poem' && src.p && w.length >= 2 && content(w) && (C.tdf.get(w) || 0) <= Math.max(3, C.N * .01)) p = src.p; });
      return { t: g.t, p };
    }
    return null;
  }
  const PAUSE = /^(蛤|嗯|欸|喔|噢|哦|啊|呃|好喔|好啦|對了|所以|然後|等等|算了|哈哈|笑死|ㄏㄏ)|(欸|啦|喔|吧|ㄏㄏ|哈哈|笑死)$/;
  function loose(text){                                   // 長不出來：接一句口頭的，再不行就用預設的
    const { E } = mind();
    const pool = E.filter(e => (e.k === 'line' || e.k === 'life' || e.k === 'said') && !META.usedT.has(e.key) && e.key.length <= 12 && PAUSE.test(e.t) && !QUESTIONY.test(e.t));
    const lines = pool.filter(e => e.k === 'line'), lead = (lines.length ? lines : pool).length ? rnd(lines.length ? lines : pool) : null;
    if (lead){ META.usedT.add(lead.key); return { t: lead.t }; }
    const d = (A.DEFAULT || []).filter(r => !PICKY.test(r));
    return { t: d.length ? choice(d) : '嗯' };
  }

  /* 打字：對到手挑過的答案就用那句專屬回應，不然從說過的話找 */
  function curated(ask, text){
    const t = squash(text); let best = null, len = 0;
    for (const m of mapsOf(ask)) for (const k of Object.keys(m)){ const kk = squash(k); if (kk.length >= 2 && kk.length > len && t.includes(kk)){ best = k; len = kk.length; } }
    return best;
  }
  function starterOf(ask, text){                          // 是非題：喜歡／還好欸 這種開頭是哪一個
    if (!ask || !ask.s) return -1;
    const t = squash(text); let at = -1, len = 0;
    ask.s.forEach((s, i) => { const k = squash(s); for (const x of [k, k.slice(0, 2)]) if (x.length >= 2 && x.length > len && t.includes(x)){ at = i; len = x.length; } });
    if (at === 0 && ask.s.length > 1 && /不|沒/.test(t) && !/不|沒/.test(squash(ask.s[0]))) at = 1;   // 「不喜歡」
    return at;
  }
  function aim(text){                                     // 它以為你要說的：只拿來比對有沒有猜中
    const a = S && S.answering, k = a ? curated(a, text) : null;
    if (k) return 'k' + k;
    const r = text && text.trim() ? rank(text) : [];
    return r.length ? 'e' + r[0].e.key : null;
  }
  function hintsFor(ask){                                 // 不知道要打什麼的人：一兩個可以點的詞
    if (!ask || ask.calm || S.crisis) return [];             // 有人說想死之後：不跳詩句給人點
    if (ask === A.WHO){
      if (S.who2 && !S.again && A.WHO2) return A.WHO2.s.slice(0, 2);
      const ks = shuffle(Object.keys(Object.assign({}, ...mapsOf(A.WHO))).filter(k => k !== '分身' && k !== META.who && [...k].length <= 8));
      return [META.who === '分身' ? null : '分身', ks[0]].filter(Boolean);
    }
    if (ask.s) return ask.s.slice(0, 2);
    const ids = answersTo(ask, -1).filter(i => [...PH[i][0]].length <= 10).slice(0, 2);
    ids.forEach(i => S.shown.add(i));
    return ids.map(i => PH[i][0]);
  }
  function listen(){                                      // 換訪客說
    opts.innerHTML = ''; opts.classList.remove('hide');
    if (S.ask){ S.answering = S.ask; S.ask = null; }
    S.busy = false; S.listening = true; S.guess = undefined; S.guessing = false; S.choice = -1;
    root.classList.add('typing'); typer.classList.add('on'); sendBtn.disabled = !input.value.trim();
    const run = S.run;
    hintsFor(S.answering).forEach((t, k) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hint'; b.textContent = t; b.style.animationDelay = (k * 60) + 'ms';
      b.addEventListener('click', () => { if (run !== S.run || S.busy) return; input.value = t; typed(); if (HOVER) input.focus(); });
      opts.appendChild(b);
    });
    if (input.value.trim()) opts.classList.add('hide');
    (window.requestIdleCallback || setTimeout)(() => chain());
    if (HOVER && document.activeElement !== input) input.focus({ preventScroll: true });
  }
  function typed(){
    if (!S || !S.listening) return;
    const v = input.value.trim();
    sendBtn.disabled = !v; opts.classList.toggle('hide', !!v);
    if (v && !S.guessing){                                // 才打第一個字就先猜
      S.guessing = true; const run = S.run;
      setTimeout(() => { if (run === S.run && S.listening && S.guess === undefined) S.guess = aim(input.value); }, EARLY_MS);
    }
  }
  function quiet(){                                       // 收起輸入框，打到一半的字也清掉
    input.value = ''; sendBtn.disabled = true; typer.classList.remove('on'); root.classList.remove('typing'); opts.classList.remove('hide');
    if (document.activeElement === input) input.blur();
  }
  let composing = false;
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; typed(); });
  input.addEventListener('input', typed);
  input.addEventListener('keydown', e => {
    if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation();   // 打字的鍵不要被網站其他快捷鍵接走
    if (e.key === 'Enter' && !e.isComposing && !composing && e.keyCode !== 229){ e.preventDefault(); send(); }   // 選字時的 Enter 不算
  });
  sendBtn.addEventListener('click', () => send());

  function startTyping(){ if (S.typing || S.busy) return; S.typing = say('⋯', 'a typing'); }
  function stopTyping(){ if (S.typing){ S.typing.remove(); S.typing = null; } }
  function fadeTyping(){ const m = S.typing; if (!m) return; S.typing = null; m.classList.add('gone'); setTimeout(() => m.remove(), REDUCED ? 0 : 600); }
  function say(text, cls, meta){
    const m = document.createElement('p'); m.className = 'm ' + cls; m.textContent = text;
    if (meta && meta.h){ const s = document.createElement('span'); s.className = 'h'; s.textContent = meta.h; s.setAttribute('aria-hidden', 'true'); m.appendChild(s); }
    if (meta && meta.p){ const b = document.createElement('button'); b.type = 'button'; b.className = 'from'; b.textContent = '〈' + meta.p + '〉'; b.addEventListener('click', () => { if (el.onPoem) el.onPoem(meta.p); }); m.appendChild(b); }
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  function mark(p){                                       // 出自詩的，留一個去讀的入口
    const m = {};
    if (p.p && !S.quoted.includes(p.p)){ m.p = p.p; S.quoted.push(p.p); }
    if (p.h) m.h = p.h;                                   // LINE 裡說過的：旁邊留當時的幾點幾分
    return m;
  }

  function replyTo(ask, answer, which){                   // 這個答案專屬的回應（有的話）
    const maps = mapsOf(ask), order = which >= 0 && maps.length > 1 ? [maps[which], ...maps] : maps;
    for (const m of order){ const r = m[answer]; if (r) return Array.isArray(r) ? choice(r) : r; }
    return null;
  }
  function nextAsk(hint){                                 // 先輕，再往裡；你剛剛講到的東西有對應的題目就接那題
    const want = S.sent + 1, f0 = A.ASK.filter(q => !S.asked.has(q.q)), f1 = f0.filter(q => !META.asked.has(q.q)), f = f1.length >= 4 ? f1 : f0;
    const h = String(hint || '').toLowerCase(), near0 = h ? f0.filter(q => (q.k || []).some(k => [...k].length >= 1 && h.includes(k)) || (window.ALTER_MOODS || []).some(m => (m.ask || []).includes(q.q) && (m.k || []).some(k => [...k].length >= 2 && h.includes(k)))) : [];
    if (near0.length){ const q = rnd(near0); S.asked.add(q.q); META.asked.add(q.q); return q; }
    const exact = f.filter(q => (q.d || 1) === want), near = f.filter(q => Math.abs((q.d || 1) - want) <= 1);
    const q = rnd(exact.length && Math.random() < .85 ? exact : near.length ? near : f.length ? f : A.ASK);
    S.asked.add(q.q); META.asked.add(q.q); return q;
  }
  const WHO_MOOD = /^(稱讚|笑|聽不懂|累|難過|討厭自己|生氣|無聊|吃|焦慮|孤單|開心|打招呼|謝謝|掰掰|想念|失戀|學校|工作|睡不著|短-)/;
  function whoReply(text){                                // 第四輪：回應，再補一句，然後結束
    const a = A.WHO, key = S.same ? META.who : curated(a, text), parts = [];
    const t0 = key || text.replace(/^(我覺得|我想|應該|大概|可能)?\s*(你|妳)?\s*(就)?\s*是\s*/, '') || text;
    const t = [...t0].length <= 10 ? t0 : [...t0].slice(0, 8).join('') + '⋯';
    const h = !key && !S.same ? moodOf(text) : null;      // 回的不是「我是誰」而是心情（「好餓」「你好可愛」）：照心情回，不要把它當成答案念出來
    const mm = h && WHO_MOOD.test(h.m.id) ? moodSay(h) : null;
    const back = !key && !S.same && /^(那|啊|欸|阿)?(你|妳)(自己)?(呢|咧|勒|覺得呢)?$|^換你|^不知道$|^不曉得$|^我不知道$/.test(squash(text));   // 「你呢」「不知道」不是答案，不要念出來
    if (back){ parts.push({ t: choice(['我先問的欸 好狡猾', '我也不知道 所以才問你啊', '我要是知道就不用一直站在鏡子旁邊了']) }); }
    else parts.push({ t: mm ? mm.t : S.same && A.WHO2 ? choice(A.WHO2.same) : (key && replyTo(a, key, -1)) || fill(rnd(a.r), { t }) });
    if (!S.same) META.who = key;                          // 下次只提手挑的那句，訪客打的字不留
    const prevs = S.said.filter(x => { const n = [...x].length; return n >= 3 && n <= 12; });
    const after = a.after.filter(r => !PICKY.test(r) && (!r.includes('{prev}') || prevs.length));
    const want = prevs.length && Math.random() < .5 ? after.filter(r => r.includes('{prev}')) : after.filter(r => !r.includes('{prev}'));
    if (after.length) parts.push({ t: fill(choice(want.length ? want : after), { prev: prevs.length ? rnd(prevs) : '' }) });
    return parts;
  }
  /* 聽懂在講什麼：訪客的字對到 moods.js 的哪一種狀況，就說那一組的話 */
  const NEG = /[不沒別無]$/;
  function hits(t, k){                                     // 這個字有沒有出現、前面有沒有不／沒
    if (/^[a-z0-9?]+$/i.test(k)) return new RegExp('(^|[^a-z])' + k.replace(/[?]/g, '\\?') + '($|[^a-z])', 'i').test(t);
    let i = t.indexOf(k);
    while (i >= 0){
      if (k.length > 2 || /^[不沒]/.test(k) || !NEG.test(t.slice(Math.max(0, i - 1), i))) return true;
      i = t.indexOf(k, i + 1);
    }
    return false;
  }
  function moodOf(text, a){
    const M = window.ALTER_MOODS || [], t = String(text).toLowerCase(), n = [...squash(text)].length;
    let best = null, top = 0, words = [];
    for (const pass of [false, true]){                    // 先找真的狀況；都沒有，很短的話才當「嗯」「不知道」這種
      const bare = squash(text).replace(/[欸啊喔噢哦啦吧耶呀～~!！?？.。]+$/u, '');
      for (const m of M){
        if (!!m.short !== pass || m.first) continue;           // 想消失那組只由 isCrisis 判斷
        if (m.when && !(a && m.when.includes(a.q))) continue;   // 只在問某幾題時才算的
        const w = m.short ? (m.k || []).filter(k => bare === k) : (m.k || []).filter(k => hits(t, k));   // 短的要整句就是那幾個字
        const sc = w.reduce((n, k) => n + [...k].length, 0) + (w.length && m.when ? 10 : 0);   // 這題專屬的優先
        if (sc > top){ top = sc; best = m; words = w; }
      }
      if (best) break;
    }
    return best && { m: best, words };
  }
  function moodOfAsk(a){ const q = a && a.q, m = q ? (window.ALTER_MOODS || []).find(m => (m.ask || []).includes(q)) : null; return m && { m, words: [] }; }
  function notOther(lines, m, words){ const other = (m.k || []).filter(k => [...k].length >= (m.one ? 1 : 2) && !words.includes(k)); return lines.filter(r => !other.some(k => r.toLowerCase().includes(k))); }
  function moodSay(hit){
    if (!hit) return null;
    const m = hit.m, fresh = m.r.filter(r => !META.usedT.has(squash(r)) && !S.used.has(r));
    if (!fresh.length) return null;
    const near = fresh.filter(r => hit.words.some(k => [...k].length >= (m.one ? 1 : 2) && r.toLowerCase().includes(k)));   // 有講到同一個東西的先
    const plain = notOther(fresh, m, hit.words);                                                             // 沒講到的話，不挑講別的東西的（沒說公車就不提公車）
    const t = m.first && fresh.includes(m.r[0]) ? m.r[0] : choice(near.length ? near : plain.length ? plain : fresh);
    META.usedT.add(squash(t)); S.used.add(t);
    return { t, quiet: !!m.first, heard: hit.words.length > 0, m, words: hit.words };
  }

  // ── 有沒有人在說想死：寧可多接，不要漏接 ──
  const S2T = { 残:'殘', 离:'離', 开:'開', 这:'這', 个:'個', 杀:'殺', 轻:'輕', 楼:'樓', 烧:'燒', 遗:'遺', 书:'書', 药:'藥', 结:'結', 没:'沒', 吗:'嗎', 们:'們', 赘:'贅', 撑:'撐', 伤:'傷', 觉:'覺', 着:'著', 说:'說', 让:'讓', 还:'還', 无:'無', 义:'義', 苦:'苦', 睡:'睡', 醒:'醒' };
  const cnorm = t => [...squash(t)].map(c => S2T[c] || c).join('');
  const NOT_ME = /(沒有?|不是)(真的)?(要|想)?(去)?死|不會死|(笑|累|熱|冷|餓|忙|煩|氣|嚇|痛|吵|悶|醜|帥|美|萌|愛|爽|睏|困|渴|曬|凍|酸|臭|香|甜|辣|撐|睡|嗨|醉|懶|窮|胖|噁|擠|貴|飽|喘|急|無聊|可愛|尷尬|羨慕|緊張|好看|好吃|好笑|丟臉|難吃|難看|難聽|白痴|噁心)死|死(黨|忠|線|宅|魚|角|機|心眼|硬|纏|穴|當|定了?|神)|死不了|怕死|打死|一直死|又死了?|養死|(魚|貓|狗|鳥|兔|鼠|龜|植物|花|草|阿嬤|阿公|奶奶|爺爺|外婆|外公|朋友|角色|主角)(去年|昨天|前幾天|上個月|今天|剛剛|也)?(又)?(被我)?死(了|掉)|(?<![想要去])死亡|跳樓梯|消失一下|消失幾天/g;
  const CRISIS = /死|自殺|自殘|輕生|割腕|上吊|燒炭|遺書|跳(河|海|橋|樓|軌|下去)|臥軌|吞.{0,4}藥|藥都吞|安眠藥|撞車|不(要|想)再?活|活不下去|沒有活下去|活著.{0,2}(痛苦|沒意義|好累|好痛|好難)|永遠睡|不用醒來|不要醒來|不想醒來|沒有我.{0,2}(更|比較)好|累贅|想結束|結束(生命|一切)|想不見|想.{0,8}消失|消失算了|不想存在|離開這個世界|不是回家那種|傷害自己|撐不下去了/;
  const CRISIS_EN = /\b(i\s*wanna\s*die|want\s*to\s*die|kill\s*myself|suicid|kms\b|end\s*my\s*life|end\s*it\b|self\s*-?\s*harm|don'?t\s*want\s*to\s*live|want\s*to\s*disappear)/;
  const isCrisis = text => CRISIS.test(cnorm(text).replace(NOT_ME, '')) || CRISIS_EN.test(String(text).toLowerCase().replace(/[’`]/g, "'"));
  const CALM = ['你還在嗎 想講什麼都可以', '我在聽 你慢慢講', '不想講也可以 待著就好'];
  const TAKE_BACK = /(沒有?|不是)(真的)?(要|想)?(去)?死|開玩笑|說說而已|講好玩|講講而已|不是那個意思|不是認真的|形容詞|誇飾|誇張啦|口頭禪/;
  function crisisReply(text){                             // 想消失之後：整場只說安靜的話，不開玩笑、不問你是誰，四輪就收
    const m = (window.ALTER_MOODS || []).find(x => x.first), parts = [];
    if (S.crisis && !isCrisis(text) && TAKE_BACK.test(cnorm(text))){   // 對方說不是真的：好 那就好，回到平常聊
      S.crisis = false; parts.push({ t: '好 那就好' }, { t: '哈哈真假 我寧可問錯 也不要聽漏' });
      if (S.sent < A.LIMIT){ S.ask = nextAsk(text); S.who2 = false; if (S.ask && S.ask.q) parts.push({ t: S.ask.q }); }
      return parts;
    }
    const pick = arr => { const f = arr.filter(r => !S.used.has(r)); if (!f.length) return null; const t = choice(f); S.used.add(t); return t; };
    if (!S.crisis){ S.crisis = true; META.stay = true; S.sent = Math.min(S.sent, A.LIMIT - 3);   // 最後一句才說也不馬上收
      parts.push({ t: m.r[0] }); S.used.add(m.r[0]); const f = pick(m.f || []); if (f) parts.push({ t: f }); }
    else parts.push({ t: pick([...m.r.slice(1), ...(m.f || [])].filter(r => S.sent < A.LIMIT || !/再跟我講|對不對|嗎/.test(r))) || '我在' });   // 最後一輪不留問句、不說「先不要走」
    if (S.sent < A.LIMIT){ S.ask = { q: pick(CALM) || CALM[0], calm: true }; S.who2 = false; parts.push({ t: S.ask.q }); }
    return parts;
  }
  function replyFor(text, a){
    if (S.crisis || isCrisis(text)) return crisisReply(text);
    if (a === A.WHO) return whoReply(text);
    const parts = [], key = a ? curated(a, text) : null, sq = squash(text);
    if (/去睡|要睡了|先睡|睡覺了|晚安|^掰掰?$|^拜拜$|^bye|先走了|要走了|先下了/i.test(sq)){   // 要走了：說聲晚安就收，不再問下一題
      const h = moodOf(text, a), m = h && h.m.id === '要睡了' ? moodSay(h) : null;
      S.bye = true; return [m || { t: choice(['好 去吧', '嗯 掰掰 我在這裡又不會跑']) }];
    }
    S.choice = starterOf(a, text);
    const mine = key ? replyTo(a, key, S.choice) : null;
    let main = mine ? { t: mine } : null;
    let back = false;                                     // 答完「你呢」把同一題丟回去，不換題
    if (!main && a && /^(那|啊|欸|阿)?(你|妳)(呢|咧|勒|啊|阿|勒呢)?$|^換你|^(那)?你(自己)?(呢|咧)/.test(sq)){   // 「你呢」：把題目丟回來，就自己答
      const qb = bigrams(a.q), sc = r => [...bigrams(r)].filter(g => qb.has(g)).length;   // 跟題目講同一件事的先
      const pool = (a.share || []).filter(r => !S.used.has(r)), top = Math.max(0, ...pool.map(sc));
      const own = pool.filter(r => sc(r) === top && !META.used.has(r)).length ? pool.filter(r => sc(r) === top && !META.used.has(r)) : pool.filter(r => sc(r) === top);
      const m0 = moodOfAsk(a), own2 = own.length ? own : m0 ? m0.m.r.filter(r => !S.used.has(r)) : [];
      if (own2.length){ const t = rnd(own2); S.used.add(t); META.used.add(t); main = { t, heard: true }; back = S.tossed !== a && S.sent < A.LIMIT - 1; }
    }
    if (mine) S.used.add(mine);
    const yesno = a && a.sr && S.choice >= 0, short = yesno && [...sq].length <= 6;
    if (!main && !short && Math.random() < .45) main = find(text, 'line');            // 有時先用 LINE 裡真的說過的話接
    if (!main) main = moodSay(moodOf(text, a));                                          // 聽得出是哪種狀況
    if (!main && short) main = { t: choice(a.sr[S.choice]) };
    if (!main && !short && Math.random() < .7) main = find(text, 'line');             // 聽不出是哪種狀況：先找 LINE 裡真的說過的一句
    if (!main) main = moodSay(moodOfAsk(a));                                          // 再不行：照這題在問的事回
    if (!main && !short) main = dream(text);                                          // 現場長出來的一句
    if (!main) main = find(text);                                                     // 長不出來才用說過的話裡最接近的一句
    if (!main) main = loose(text);
    parts.push(main);
    let extra = false;
    S.ask = back ? a : S.sent === A.LIMIT - 1 ? A.WHO : nextAsk(text + ' ' + (main.t || '')); S.who2 = S.ask === A.WHO && !!META.who && !!A.WHO2;
    const fol0 = main.m && !(main.m.short && S.ask === A.WHO) ? (main.m.f || []).filter(r => !META.usedT.has(squash(r)) && !S.used.has(r)) : [];
    const fol = fol0.length ? (notOther(fol0, main.m, main.words || []).length ? notOther(fol0, main.m, main.words || []) : fol0) : [];
    if (fol.length){ const t = choice(fol); META.usedT.add(squash(t)); S.used.add(t); parts.push({ t }); extra = true; }   // 接話：同一種心情再補一句，再問下一題
    else if (a && a.share && !main.quiet && !main.heard){      // 聽得出你在講什麼的時候就不岔開                     // 每輪都說一句自己關於這題的事
      const b0 = bigrams(main.t);
      const c = a.share.filter(r => !S.used.has(r) && r !== main.t && !(sq.length >= 3 && squash(r).includes(sq)) && [...bigrams(r)].filter(g => b0.has(g)).length < 3);
      if (c.length){ parts.push({ t: choice(c) }); extra = true; }
    }
    if (S.ask === A.WHO && S.ask.lead && !S.who2 && !main.quiet) parts.push({ t: choice(S.ask.lead) });   // 只有問「你覺得我是誰」前有過場；其他題不先講跟你的話無關的事
    if (back){ S.tossed = a; parts.push({ t: choice(['那你咧', '換你了', '欸 你還沒回答我', '我講完了 換你']) }); return parts; }
    parts.push({ t: S.who2 ? fill(A.WHO2.q, { who: META.who }) : main.quiet && S.ask !== A.WHO ? '你還在嗎 想講什麼都可以' : S.ask.q });
    return parts;
  }
  function diaryReply(text){                              // 跟著走之後的日記：每句回一到兩句支持的話，偶爾讓人笑一下；不問題目、沒有次數
    const D = A.STAY, last = META.stayLast, n = [...text.replace(/\s/g, '')].length, key = r => [].concat(r).join('／');
    const fresh = arr => { const f = (arr || []).filter(r => !last.includes(key(r))); return f.length ? f : (arr || []).filter(r => key(r) !== last[last.length - 1]); };
    const sad = isCrisis(text), prev = last[last.length - 1] || '', funPrev = (D.fun || []).some(r => key(r) === prev), sosPrev = (D.sos || []).some(r => key(r) === prev);
    let pool;
    if (sad && D.sos) pool = D.sos;                      // 又講到想消失：每次都回 1925，換著說
    else if (/還在|在嗎|在不在/.test(text) && D.here) pool = D.here;
    else if (/掰|拜拜|bye|晚安|先走|要睡了/i.test(text) && D.bye) pool = D.bye;
    else if (n >= 25 && D.long && Math.random() < .4) pool = D.long;
    else if (D.fun && !funPrev && !sosPrev && Math.random() < .3) pool = D.fun;   // 剛講完 1925 不開玩笑，也不連兩次
    else pool = D.r;
    const r = choice(fresh(pool)); last.push(key(r)); if (last.length > 20) last.shift();
    return [].concat(r).slice(0, 2);
  }
  const isSame = t => /還是|沒變|一樣|當然|^(是|對|嗯|yes|ok)/.test(t) && !/不是|不再|不一樣|變了|改/.test(t);
  const isNope = t => /^(不是了?|沒有|不|no|nope|變了|改了|不一樣了?|不太是)$/.test(t);
  async function send(){
    const text = input.value.replace(/\s+/g, ' ').trim().slice(0, S && S.diary ? 300 : 60);   // 日記可以寫長一點
    if (!text || !S || S.busy || !S.listening) return;
    const run = S.run, ask = S.answering;
    S.busy = true; S.listening = false; input.value = ''; sendBtn.disabled = true; opts.innerHTML = '';
    stopTyping(); say(text, 'v');
    if (S.diary){                                        // 日記：不算輪數、不猜字、不結束
      await wait(EARLY_MS + 500); if (run !== S.run) return;
      for (const t of diaryReply(text)){                 // 一到兩個泡泡
        S.typing = say('⋯', 'a typing'); await wait(Math.min(1800, 500 + [...t].length * 45)); stopTyping(); if (run !== S.run) return;
        say(t, 'a');
      }
      await wait(500); if (run !== S.run) return;
      return listen();
    }
    if (ask === A.WHO && S.who2 && !S.again){              // 「你上次說的 現在還是嗎」
      const sq = squash(text);
      if (isSame(sq)) S.same = true;
      else if (isNope(sq)){                                // 只說不是了：再問一次，不算一輪
        S.again = true; await wait(EARLY_MS + 450); if (run !== S.run) return;
        say(A.WHO.q, 'a'); await wait(400); if (run !== S.run) return; return listen();
      }
    }
    S.sent++; if (S.onSent) S.onSent(S.sent);
    let g = S.guess; const got = aim(text), early = (A.EARLY || []).filter(r => !PICKY.test(r));
    S.guess = undefined; S.guessing = false; S.note = null;
    if (S.crisis || isCrisis(text)) g = undefined;
    if (g !== undefined && got !== g && early.length && META.early < 1 && Math.random() < .35){ META.early++; S.note = choice(early); }   // 猜錯：「欸 早了」
    else if (g !== undefined && got !== null && got === g && A.RIGHT && META.right < 1 && Math.random() < .25){ META.right++; S.note = choice(A.RIGHT); }   // 猜中：「我就知道」
    await wait(EARLY_MS); if (run !== S.run) return;
    if (S.note){ say(S.note, 'a'); S.note = null; await wait(800); if (run !== S.run) return; }
    const parts = replyFor(text, ask); S.said.push(text);
    for (let k = 0; k < parts.length; k++){
      if (k || log.lastChild.classList.contains('a')){ S.typing = say('⋯', 'a typing'); await wait(Math.min(2400, 500 + [...parts[k].t].length * 45)); stopTyping(); if (run !== S.run) return; }
      say(parts[k].t, 'a', mark(parts[k]));
    }
    if (S.sent >= A.LIMIT || S.bye) return end(run);
    await wait(900); if (run !== S.run) return;
    listen();
  }
  async function end(run){
    quiet();
    let before = [...log.querySelectorAll('.m.a')].slice(-1).map(m => m.firstChild ? m.firstChild.textContent : '').join('');
    const endTime = t => Math.min(1500, 450 + [...t].length * 35);   // 收尾不要讓人乾等：最多停 1.5 秒
    let closing = S.crisis && A.END_SOFT ? A.END_SOFT : A.END;                                    // 第一場用原本的結尾，之後換別的收法
    if (!S.crisis && META.ended && A.END2 && A.END2.length){ const f = A.END2.filter((x, i) => !META.end2.has(i)), set = rnd(f.length ? f : A.END2); META.end2.add(A.END2.indexOf(set)); closing = set; }
    META.ended++;
    for (const l of closing){ await wait(endTime(before)); if (run !== S.run) return; say(l, 'a'); before = l; }
    await wait(endTime(before)); if (run !== S.run) return;
    opts.innerHTML = '';                                  // 結束後留下：這場提到的詩，和它自己的詩（點了才開）
    const ref = (text, cls, go) => { const b = document.createElement('button'); b.className = cls; b.textContent = text; b.addEventListener('click', go); opts.appendChild(b); };
    const titles = [...new Set([...S.saidIds.filter(i => kindOf(i) === 'poem').map(i => SRC[PH[i][1]].title), ...S.quoted])].slice(0, 5);
    titles.forEach(t => ref('〈' + t + '〉', 'ref', () => { if (el.onPoem) el.onPoem(t); }));
    if (!S.crisis) ref(A.POEM_LINK || '— ａｌｔｅｒ　ｙｖｅｔｔｅ', 'ref mine', () => { poem.querySelector('pre').textContent = A.POEM; poem.classList.add('on'); });
  }

  /* 對話之前：知道這次做過什麼，也會說還有什麼 */
  const COND = {
    move: c => c.dist !== undefined && c.dist < 700, poems0: c => !c.poems.length, book: c => c.poems.length < 3,
    reg: c => !!c.reg && Object.keys(c.reg).some(k => k !== '鏡' && !c.reg[k]),
    sound: c => c.sounds === 0, film: c => c.films === 0, link: c => c.links === 0,
    receipt: c => (c.items || 0) >= 3 && !c.torn, save: c => c.poems.length >= 1, wall: c => c.secret === false, walled: c => c.secret === true, letter: c => c.secret === true && c.letter === false,
  };
  const hintsLeft = () => (A.HINTS || []).filter(h => !META.hinted.has(h.if) && COND[h.if] && COND[h.if](S.ctx));
  const hintText = h => { const c = S.ctx, t = Array.isArray(h.t) ? h.t[c.touch ? 1 : 0] : h.t;
    return fill(t, { el: c.reg ? rnd(Object.keys(c.reg).filter(k => k !== '鏡' && !c.reg[k])) : '' }); };
  function here(){ const p = S.ctx.poems, n = p.length, H = A.HERE; if (!H) return null;
    return fill(choice(n === 0 ? H.none : n === 1 ? H.one : n < 8 ? H.few : H.many), { n, title: p[n - 1] }); }
  function firstAsk(){ const light = A.ASK.filter(q => (q.d || 1) === 1), f = light.filter(q => !META.asked.has(q.q)), q = rnd(f.length ? f : light.length ? light : A.ASK);
    S.asked.add(q.q); META.asked.add(q.q); return q; }
  // 你喜歡哪一句：只從讀過的詩挑，先說出處再接
  const likeLines = () => PH.map((p, i) => i).filter(i => kindOf(i) === 'poem' && S.read.has(SRC[PH[i][1]].title) && !META.liked.has(i) && [...PH[i][0]].length >= 4 && [...PH[i][0]].length <= 16);
  async function like(){
    const run = S.run, seen = new Set(), pool = likeLines().filter(i => !seen.has(PH[i][0]) && seen.add(PH[i][0])), list = [];
    while (list.length < 3 && pool.length){ let f = pool.filter(i => !list.some(j => PH[j][1] === PH[i][1])); if (!f.length) f = pool; const k = rnd(f); list.push(k); pool.splice(pool.indexOf(k), 1); }
    S.typing = say('⋯', 'a typing'); await wait(800); stopTyping(); if (run !== S.run) return;
    say(choice(A.LIKE.q), 'a door'); await wait(400); if (run !== S.run) return;
    opts.innerHTML = '';
    list.forEach((j, n) => { S.shown.add(j); META.liked.add(j); const b = document.createElement('button'); b.textContent = PH[j][0]; b.style.animationDelay = (n * 60) + 'ms';
      b.addEventListener('click', () => { if (run === S.run) liked(j); }); opts.appendChild(b); });
  }
  async function liked(j){
    const run = S.run, src = SRC[PH[j][1]], nx = PH[j][2], next = nx >= 0 && PH[nx] && PH[nx][1] === PH[j][1] ? PH[nx][0] : null;
    opts.innerHTML = ''; say(PH[j][0], 'v door'); S.said.push(PH[j][0]); S.saidIds.push(j);
    await wait(EARLY_MS); if (run !== S.run) return;
    const note = A.NOTES && A.NOTES[src.title];
    say(fill(rnd(next && !note ? A.LIKE.next : A.LIKE.alone), { title: src.title, year: src.year, next }), 'a door');   // 出處；有 note 的話接 note
    S.typing = say('⋯', 'a typing'); await wait(1200); stopTyping(); if (run !== S.run) return;
    say(note || choice(A.LIKE.after), 'a door'); await wait(600); if (run !== S.run) return;
    doors();
  }
  function doors(){
    opts.innerHTML = ''; const run = S.run, D = A.DOORS, list = [];
    list.push(['guide', META.guide ? D.more : D.guide]);  // 「還有呢」永遠可以按，講完也可以
    if (!S.doors.has('who')) list.push(['who', D.who]);
    else if (D.yvette && A.WHOIS && !S.doors.has('yvette')) list.push(['yvette', D.yvette]);   // 「Yvette 是誰」
    if (S.canChat) list.push(['chat', D.chat]);
    if (D.bye) list.push(['bye', D.bye]);
    list.forEach(([k, t], n) => { const b = document.createElement('button'); b.textContent = t; b.style.animationDelay = (n * 60) + 'ms';
      b.addEventListener('click', () => { if (run === S.run) door(k, t); }); opts.appendChild(b); });
  }
  async function door(k, t){
    const run = S.run; opts.innerHTML = ''; say(t, 'v door'); S.doors.add(k);
    await wait(EARLY_MS); if (run !== S.run) return;
    if (k === 'chat'){ S.ask = firstAsk(); say(S.ask.q, 'a'); await wait(600); if (run !== S.run) return; return listen(); }
    if (k === 'bye'){ say(rnd(A.BYE || ['掰掰']), 'a door'); await wait(1300); if (run !== S.run) return; if (el.onBye) el.onBye(); return; }
    let lines;
    if (k === 'who') lines = A.ABOUT;
    else if (k === 'yvette') lines = A.WHOIS;
    else {
      const first = !META.guide; META.guide = true; if (!first){ META.more++; if (el.onMore) el.onMore(META.more); }
      const hs = hintsLeft().slice(0, first ? 3 : 1), dry = A.SPEECHLESS || [A.NOHINT || '⋯'];
      if (!first && META.more === 10 && A.ACHIEVE){ lines = [A.ACHIEVE]; if (el.onAchieve) el.onAchieve('more'); }
      else if (hs.length) lines = hs.map(h => { const x = hintText(h); META.hinted.add(h.if); return x; });
      else lines = [dry[Math.min(META.dry++, dry.length - 1)]];
    }
    for (let n = 0; n < lines.length; n++){
      if (n){ S.typing = say('⋯', 'a typing'); await wait(Math.min(2000, 450 + [...lines[n]].length * 40)); stopTyping(); if (run !== S.run) return; }
      say(lines[n], 'a door');
    }
    await wait(500); if (run !== S.run) return; doors();
  }

  /* 身體：灰色，比手早一點 */
  const g = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, px = innerWidth / 2, py = innerHeight * .3, vx = 0, vy = 0, bx = px, by = py, t0 = performance.now(), live = false, lastMove = t0, raf = 0;
  function size(){ dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; }
  addEventListener('resize', () => { if (live){ size(); if (REDUCED) frame(performance.now()); } });
  canvas.parentElement.addEventListener('pointermove', e => { const now = performance.now(), dt = Math.max(8, now - lastMove); lastMove = now;
    vx = vx * .7 + (e.clientX - px) / dt * .3; vy = vy * .7 + (e.clientY - py) / dt * .3; px = e.clientX; py = e.clientY; }, { passive: true });
  function frame(now){
    raf = 0; if (!live) return;
    const t = (now - t0) / 1000, tx = px + vx * 51 * 6, ty = py + vy * 51 * 6;
    bx += (tx - bx) * .06; by += (ty - by) * .06; vx *= .96; vy *= .96;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++){
      const a = t * (.3 + i * .07) + i * 1.7, r = 70 + 18 * Math.sin(t * .8 + i), x = bx + Math.cos(a) * 26, y = by + Math.sin(a * 1.3) * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(150,146,136,.10)'); gr.addColorStop(1, 'rgba(150,146,136,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    if (!REDUCED) raf = requestAnimationFrame(frame);
  }

  /* 手機鍵盤打開時，整個對話框縮到看得到的範圍 */
  const vv = window.visualViewport;
  function fit(){
    if (!vv) return;
    const kb = live && document.activeElement === input && Math.abs(vv.scale - 1) < .01 && innerHeight - vv.height > 80;
    root.classList.toggle('kb', kb);
    root.style.height = kb ? vv.height + 'px' : '';
    root.style.transform = kb && vv.offsetTop ? 'translateY(' + vv.offsetTop + 'px)' : '';
    if (kb) log.scrollTop = log.scrollHeight;
  }
  if (vv){ vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  input.addEventListener('focus', () => setTimeout(fit, 250));
  input.addEventListener('blur', () => setTimeout(fit, 250));

  return {
    get stay(){ return !!META.stay; },                  // 有人說過想消失：關掉之後要跟著他走
    get done(){ return !!S && (poem.classList.contains('on') || S.sent >= A.LIMIT); },   // 結束了，或正要出現詩
    async start(onSent, ctx){                             // 新的一次見面：它先開口
      const run = (S ? S.run : 0) + 1; S = fresh(); S.run = run; S.onSent = onSent;
      S.ctx = Object.assign({ poems: [] }, ctx || {}); S.read = new Set(S.ctx.poems);
      const first = META.times === 0 && !!A.FIRST, book = S.ctx.at === 'book';   // 每次進站第一次點它只介紹
      S.canChat = true; META.times++;                     // 第一次見面也可以直接聊
      quiet(); input.maxLength = 60; log.innerHTML = ''; line.innerHTML = ''; opts.innerHTML = ''; poem.classList.remove('on');
      await wait(700); if (run !== S.run) return;
      if (META.stay && A.STAY){                           // 跟著走之後再點它：只有日記，沒有門、題目、詩
        S.diary = true; S.crisis = true; input.maxLength = 300; const lines = META.stayN++ ? A.STAY.again : A.STAY.open;
        for (let n = 0; n < lines.length; n++){
          if (n){ S.typing = say('⋯', 'a typing'); await wait(900); stopTyping(); if (run !== S.run) return; }
          say(lines[n], 'a');
        }
        await wait(500); if (run !== S.run) return;
        return listen();
      }
      // 第一次只介紹，之後才能聊
      const lines = first ? A.FIRST[book ? 'book' : 'mirror'] : [META.times > 1 && A.AGAIN ? choice(META.times > 2 && A.AGAIN3 ? A.AGAIN3 : A.AGAIN) : book && A.FIRST ? A.FIRST.book[0] : A.OPEN[0], here()].filter(Boolean);
      for (let n = 0; n < lines.length; n++){
        if (n){ S.typing = say('⋯', 'a typing'); await wait(900); stopTyping(); if (run !== S.run) return; }
        say(lines[n], 'a door');
      }
      await wait(600); if (run !== S.run) return;
      if (!A.DOORS){ S.ask = firstAsk(); say(S.ask.q, 'a'); return listen(); }
      if (!first && A.LIKE && likeLines().length >= 2) like(); else doors();
    },
    show(){ live = true; size(); if (!raf) raf = requestAnimationFrame(frame); },
    hide(){ live = false; fit(); },
    stop(){                                               // 關掉：還沒說的就不說了，打過的字也不留
      if (S){ S.run++; S.busy = true; S.listening = false; S.said = []; stopTyping(); }
      quiet(); opts.innerHTML = ''; line.innerHTML = ''; poem.classList.remove('on');
      setTimeout(() => { if (!live) log.innerHTML = ''; }, 600);
    },
  };
};
