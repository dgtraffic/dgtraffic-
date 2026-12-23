const test = require('node:test'), assert = require('node:assert');
const EB = require('../www/engine.js'), AI = require('../www/ai.js');
function rngOf(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a가 0번, b가 1번으로 싸우는 상황 만들기
function fight(a, b, o = {}) {
  const s = EB.newGame(rngOf(1), 2, o.leader ?? 0);
  s.phase = 'battle';
  const rest = EB.CARDS.map((c) => c.id).filter((x) => x !== a && x !== b);
  s.players[0].hand = [a, ...rest.splice(0, o.h0 ?? 2)]; s.players[1].hand = [b, ...rest.splice(0, o.h1 ?? 2)];
  s.pool = o.pool ?? rest;
  Object.assign(s.players[0], o.p0); Object.assign(s.players[1], o.p1);
  const r = EB.battle(s, [a, b], rngOf(2));
  return { s, r, A: s.players[0], B: s.players[1] };
}
const loot = (p) => [p.gold, p.silver, p.tokens];

test('기본 승리: 금 1개', () => { const { r, A, B } = fight('lightmage', 'cat'); assert.equal(r.winner, 0); assert.deepEqual(loot(A), [1, 2, 0]); assert.deepEqual(loot(B), [0, 2, 0]); });
test('작은 주민: 패배 시 은 강탈 + 약화', () => { const { A, B } = fight('villager', 'iz'); assert.deepEqual(loot(A), [0, 3, 0]); assert.deepEqual(loot(B), [1, 1, 0]); assert.equal(B.debuff, 1); });
test('골렘: 금 파괴 / 금 없으면 은 2', () => {
  let x = fight('golem', 'cat', { p1: { gold: 2 } }); assert.deepEqual(loot(x.A), [0, 3, 0]); assert.equal(x.B.gold, 1);
  x = fight('golem', 'cat'); assert.deepEqual(loot(x.A), [0, 4, 0]); });
test('고블린: +2, 승리 시 토큰 유지, 패배 시 양도', () => {
  let x = fight('goblin', 'iz'); assert.equal(x.r.values[0], 5); assert.deepEqual(loot(x.A), [1, 2, 1]);
  x = fight('goblin', 'crow'); assert.equal(x.r.winner, 1); assert.deepEqual(loot(x.A), [0, 2, 0]); assert.deepEqual(loot(x.B), [1, 1, 2]); });
test('개구리: 선공 5 고정, 후공 3', () => {
  assert.equal(fight('frog', 'iz', { p0: { debuff: 2 } }).r.values[0], 5); assert.equal(fight('frog', 'iz', { leader: 1 }).r.values[0], 3); });
test('이즈: 손패 교환, 총 장수 유지', () => { const { A, B, r } = fight('iz', 'cat'); assert.equal(A.hand.length, 2); assert.equal(B.hand.length, 2); assert.ok(r.log.some((l) => l.text.includes('교환'))); });
test('빛의 마법사: 동률 무승부, 패배 효과 없음', () => { const { r, A, B } = fight('lightmage', 'shield'); assert.ok(r.draw); assert.equal(r.winner, null); assert.equal(B.bonusDraw, 0); assert.deepEqual(loot(A), [0, 2, 0]); });
test('일반 동률: 양쪽 패배 효과 발동', () => { const { r, B } = fight('iz', 'shield'); assert.equal(r.winner, null); assert.equal(B.bonusDraw, 1); });
test('백기사: 손패 수, 승리 시 드로우', () => { const { r, A } = fight('knight', 'cat', { h0: 4 }); assert.equal(r.values[0], 5); assert.equal(A.hand.length, 5); });
test('까마귀: 은 우선 지불, 빈털터리면 1', () => {
  let x = fight('crow', 'iz'); assert.equal(x.r.values[0], 7); assert.deepEqual(loot(x.A), [1, 1, 1]);
  x = fight('crow', 'iz', { p0: { silver: 0, gold: 0 } }); assert.equal(x.r.values[0], 1); });
test('거북이: 사용 카드 ×2, 최소 2', () => { assert.equal(fight('turtle', 'iz').r.values[0], 2); assert.equal(fight('turtle', 'iz', { p0: { used: ['a', 'b', 'c'] } }).r.values[0], 6); });
test('고양이: 상대가 부유할 때만, 방패에는 막힘', () => {
  assert.equal(fight('cat', 'iz', { p1: { gold: 1 } }).A.silver, 3); assert.equal(fight('cat', 'iz').A.silver, 2);
  assert.equal(fight('cat', 'shield', { p1: { gold: 1 } }).B.silver, 2); });
test('연금술사: 패배 시 전리품 취소 + 약화 2', () => { const { A, B } = fight('alchemist', 'iz'); assert.equal(B.gold, 0); assert.equal(B.debuff, 2); assert.equal(A.gold, 0); });
test('서리 마녀: 능력·토큰 봉인', () => {
  const x = fight('frost', 'crow'); assert.deepEqual(x.r.values, [3, 1]); assert.equal(x.B.silver, 2);
  assert.equal(fight('frost', 'goblin').r.values[1], 3); assert.equal(fight('frost', 'turtle', { p1: { used: ['a', 'b', 'c', 'd'] } }).r.values[1], 2);
  assert.equal(fight('frost', 'shield').r.winner, 1); });
test('방패: 금 파괴 차단 + 다음 턴 드로우', () => {
  const x = fight('golem', 'shield', { p1: { gold: 1, debuff: 2 } }); assert.equal(x.r.winner, 0); assert.equal(x.B.gold, 1);
  const n = x.B.hand.length; EB.beginRound(x.s, rngOf(3)); assert.equal(x.B.hand.length, n + 1); });
test('여우: 승리 시 은 1 추가, 패배 시 승자 획득 1개 취소', () => {
  let x = fight('fox', 'cat', { p1: { debuff: 1 } }); assert.deepEqual(loot(x.A), [1, 3, 0]);
  x = fight('fox', 'iz'); assert.deepEqual(loot(x.B), [0, 2, 0]); });
test('호랑이: 은 우선 강탈, 다음 턴 드로우, 방패에는 막힘', () => {
  let x = fight('tiger', 'iz'); assert.deepEqual(loot(x.A), [1, 3, 0]); assert.equal(x.A.bonusDraw, 1);
  x = fight('tiger', 'iz', { p1: { silver: 0, gold: 1 } }); assert.deepEqual(loot(x.A), [2, 2, 0]);
  assert.equal(fight('tiger', 'shield').B.silver, 2); });
test('사슴: 패배해도 전리품 유지, 다음 라운드 은 1', () => {
  const x = fight('deer', 'tiger'); assert.equal(x.A.silver, 2); EB.beginRound(x.s, rngOf(3)); assert.equal(x.A.silver, 3); });
test('대장장이: 다음 교전 +2, 토큰 소모, 서리 마녀에 봉인', () => {
  const x = fight('smith', 'cat'); assert.deepEqual([x.A.tokens, x.A.forge], [1, 1]);
  let y = fight('golem', 'iz', { p0: { tokens: 1, forge: 1 } }); assert.equal(y.r.values[0], 5); assert.equal(y.A.tokens, 0);
  y = fight('golem', 'frost', { p0: { tokens: 1, forge: 1 } }); assert.equal(y.r.values[0], 3); });
test('사냥꾼: 손패 1장 제외, 은 강탈', () => {
  const x = fight('hunter', 'cat'); assert.equal(x.B.hand.length, 1); assert.equal(x.s.removed.length, 1); assert.deepEqual(loot(x.A), [1, 3, 0]); });
test('3인전: 최고 전투력 승리, 봉인은 전원, 동률은 전원 패배', () => {
  const g = (ids) => { const s = EB.newGame(rngOf(1), 3, 0); s.phase = 'battle'; ids.forEach((id, i) => { s.players[i].hand = [id]; }); return EB.battle(s, ids, rngOf(2)); };
  assert.equal(g(['cat', 'iz', 'golem']).winner, 1);
  assert.deepEqual(g(['frost', 'goblin', 'crow']).values, [3, 3, 1]);
  const t = g(['shield', 'iz', 'cat']); assert.equal(t.winner, null); assert.equal(t.draw, false);
  assert.ok(g(['lightmage', 'iz', 'cat']).draw); });

test('육성: 레벨과 길에 따른 전투력·은 보정', () => {
  const t = (id, lv, path) => ({ train: { [id]: { lv, path } } });
  assert.equal(fight('iz', 'cat', { p0: t('iz', 1) }).r.values[0], 3);
  assert.equal(fight('iz', 'cat', { p0: t('iz', 5, 'power') }).r.values[0], 7);
  assert.equal(fight('crow', 'cat', { p0: t('crow', 2) }).r.values[0], 7);
  const w = fight('iz', 'cat', { p0: t('iz', 3, 'wealth') }); assert.equal(w.r.values[0], 4); assert.deepEqual(loot(w.A), [1, 6, 0]);
  const g = fight('cat', 'iz', { p0: t('cat', 5, 'grit') }); assert.equal(g.r.values[0], 3); assert.equal(g.A.silver, 4);
  assert.equal(EB.shownVal('crow', { lv: 1 }), '0(6)'); assert.equal(EB.shownVal('goblin', { lv: 4, path: 'wealth' }), '6'); assert.equal(EB.shownVal('turtle', { lv: 1 }), '?-1');
  assert.deepEqual([1, 2, 3, 4, 5].map(EB.stage), [1, 1, 2, 2, 3]); });

for (const n of [2, 3]) test(`무작위 ${n}인전 4000판: 항상 끝나고, 카드는 유일하며, 전리품이 음수가 아님`, () => {
  for (let g = 0; g < 4000; g++) {
    const rng = rngOf(g), s = EB.newGame(rng, n); let k = 0;
    while (s.phase !== 'over') {
      assert.ok(k++ < 90);
      if (s.phase === 'next') EB.beginRound(s, rng);
      else if (s.phase === 'draft') EB.draft(s, EB.drafter(s), s.pool[Math.floor(rng() * s.pool.length)]);
      else EB.battle(s, s.players.map((p) => p.hand[Math.floor(rng() * p.hand.length)]), rng);
      const all = [...s.pool, ...s.removed, ...s.players.flatMap((p) => [...p.hand, ...p.used])];
      assert.equal(new Set(all).size, EB.CARDS.length); assert.equal(all.length, EB.CARDS.length);
      s.players.forEach((p) => loot(p).forEach((v) => assert.ok(v >= 0)));
    }
  }
});
module.exports = { rngOf };
