// 컴퓨터 상대. 사람이 고른 카드는 절대 참조하지 않고, 공개된 정보만으로 판단합니다.
(function (root) {
  'use strict';
  const EB = root.EB || require('./engine.js');
  const pick = (a, rng) => a[Math.floor(rng() * a.length)];

  function playout(s, rng) {
    for (let n = 0; n < 60 && s.phase !== 'over'; n++) {
      if (s.phase === 'next') EB.beginRound(s, rng);
      else if (s.phase === 'draft') EB.draft(s, EB.drafter(s), pick(s.pool, rng));
      else EB.battle(s, s.players.map((p) => pick(p.hand, rng)), rng);
    }
    return s;
  }
  function value(s, me) {
    const r = EB.result(s);
    return (r.winner === me ? 10 : r.winner === null ? 0 : -10) + (r.pts[me] - Math.max(...r.pts.filter((_, i) => i !== me)));
  }
  function chooseDraft(s, me, level, rng = Math.random) {
    if (level === 0 || s.pool.length === 1) return pick(s.pool, rng);
    const N = level === 2 ? 120 : 14;
    let best = null, bv = -Infinity;
    for (const id of s.pool) {
      let t = 0;
      for (let k = 0; k < N; k++) { const c = EB.clone(s); EB.draft(c, me, id); t += value(playout(c, rng), me); }
      if (t > bv) { bv = t; best = id; }
    }
    return best;
  }
  function chooseBattle(s, me, level, rng = Math.random) {
    const n = s.players.length, mine = s.players[me].hand;
    if (level === 0 || mine.length === 1) return pick(mine, rng);
    const N = level === 2 ? 60 : 8;
    if (n > 2) { // 3인전: 상대들이 아무 카드나 낸다고 가정한 기댓값
      const T = N * 4;
      const e = mine.map((a) => {
        let t = 0;
        for (let k = 0; k < T; k++) { const c = EB.clone(s); EB.battle(c, c.players.map((p, i) => (i === me ? a : pick(p.hand, rng))), rng); t += value(playout(c, rng), me); }
        return t;
      });
      return mine[e.indexOf(Math.max(...e))];
    }
    const opp = s.players[1 - me].hand;
    const M = mine.map((a) => opp.map((b) => {
      let t = 0;
      for (let k = 0; k < N; k++) {
        const c = EB.clone(s);
        EB.battle(c, me === 0 ? [a, b] : [b, a], rng);
        t += value(playout(c, rng), me);
      }
      return t / N;
    }));
    if (level === 1) { // 상대가 아무 카드나 낸다고 가정
      const e = M.map((r) => r.reduce((x, y) => x + y, 0));
      return mine[e.indexOf(Math.max(...e))];
    }
    // 어려움: 가상 대국(fictitious play)으로 혼합 전략을 구해 추첨
    const cr = mine.map(() => 0), cc = opp.map(() => 0), sr = mine.map(() => 0), sc = opp.map(() => 0);
    let r = 0, c = 0;
    for (let k = 0; k < 600; k++) {
      cr[r]++; cc[c]++;
      for (let i = 0; i < mine.length; i++) sr[i] += M[i][c];
      for (let j = 0; j < opp.length; j++) sc[j] += M[r][j];
      r = sr.indexOf(Math.max(...sr)); c = sc.indexOf(Math.min(...sc));
    }
    let x = rng() * 600;
    for (let i = 0; i < mine.length; i++) { x -= cr[i]; if (x < 0) return mine[i]; }
    return mine[mine.length - 1];
  }
  root.EBAI = { chooseDraft, chooseBattle, playout };
  if (typeof module !== 'undefined') module.exports = root.EBAI;
})(typeof window !== 'undefined' ? window : globalThis);
