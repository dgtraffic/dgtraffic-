const test = require('node:test'), assert = require('node:assert');
const EB = require('../www/engine.js'), AI = require('../www/ai.js');
function rngOf(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a가 0번, b가 1번으로 싸우는 상황 만들기
function fight(a, b, o = {}) {
  const s = EB.newGame(rngOf(1), o.leader ?? 0);
  s.phase = 'battle';
  const rest = EB.CARDS.map((c) => c.id).filter((x) => x !== a && x !== b);
  s.players[0].hand = [a, ...rest.splice(0, o.h0 ?? 2)]; s.players[1].hand = [b, ...rest.splice(0, o.h1 ?? 2)];
  s.pool = o.pool ?? rest;
  Object.assign(s.players[0], o.p0); Object.assign(s.players[1], o.p1);
  const r = EB.battle(s, a, b, rngOf(2));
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
test('여우: 승리 시 은 2 추가, 상대 은 1', () => { const { A, B } = fight('fox', 'cat', { p1: { debuff: 1 } }); assert.deepEqual(loot(A), [1, 4, 0]); assert.equal(B.silver, 3); });

test('무작위 대전 5000판: 항상 끝나고, 카드는 유일하며, 전리품이 음수가 아님', () => {
  for (let g = 0; g < 5000; g++) {
    const rng = rngOf(g), s = EB.newGame(rng); let n = 0;
    while (s.phase !== 'over') {
      assert.ok(n++ < 60);
      if (s.phase === 'next') EB.beginRound(s, rng);
      else if (s.phase === 'draft') EB.draft(s, EB.drafter(s), s.pool[Math.floor(rng() * s.pool.length)]);
      else EB.battle(s, ...s.players.map((p) => p.hand[Math.floor(rng() * p.hand.length)]), rng);
      const all = [...s.pool, ...s.players.flatMap((p) => [...p.hand, ...p.used])];
      assert.equal(new Set(all).size, 14); assert.equal(all.length, 14);
      s.players.forEach((p) => loot(p).forEach((v) => assert.ok(v >= 0)));
    }
  }
});
module.exports = { rngOf };
