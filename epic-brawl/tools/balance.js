// 카드 균형·AI 난이도 점검: node test/balance.js [판수]
const EB = require('../www/engine.js'), AI = require('../www/ai.js');
const N = +process.argv[2] || 150, w = {}, n = {}, lead = [0, 0]; let rounds = 0;
function game(l0, l1, leader) {
  const L = [l0, l1], s = EB.newGame(Math.random, leader);
  while (s.phase !== 'over') {
    if (s.phase === 'next') EB.beginRound(s);
    else if (s.phase === 'draft') { const d = EB.drafter(s); EB.draft(s, d, AI.chooseDraft(s, d, L[d])); }
    else {
      const a = AI.chooseBattle(s, 0, L[0]), b = AI.chooseBattle(s, 1, L[1]);
      const r = EB.battle(s, a, b);
      if (l0 === l1) [a, b].forEach((id, i) => { n[id] = (n[id] || 0) + 1; if (r.winner === i) w[id] = (w[id] || 0) + 1; });
    }
  }
  rounds += s.round - 1;
  return EB.result(s).winner;
}
const vs = (a, b) => { let k = 0; for (let i = 0; i < N; i++) if (game(a, b, i % 2) === 0) k++; return (100 * k / N).toFixed(0) + '%'; };
console.log('보통 vs 쉬움', vs(1, 0)); console.log('어려움 vs 쉬움', vs(2, 0)); console.log('어려움 vs 보통', vs(2, 1));
for (let i = 0; i < N * 3; i++) { const x = game(1, 1, 0); if (x !== null) lead[x]++; }
console.log('선공 승률', (100 * lead[0] / (lead[0] + lead[1])).toFixed(0) + '%', '평균 라운드', (rounds / (N * 6)).toFixed(1));
console.log(Object.keys(n).sort((a, b) => (w[b] || 0) / n[b] - (w[a] || 0) / n[a]).map((k) => `${EB.BY_ID[k].name} ${(100 * (w[k] || 0) / n[k]).toFixed(0)}%`).join(' · '));
