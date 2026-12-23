// 에픽난투 2인용 규칙 엔진 (화면과 무관한 순수 로직)
(function (root) {
  'use strict';
  const CARDS = [
    { id: 'villager', name: '작은 주민', base: 2, val: '2', text: '패배하면 상대의 은 1개를 빼앗고, 상대의 다음 교전 전투력 -1' },
    { id: 'golem', name: '골렘', base: 3, val: '3', text: '승리하면 금 대신 은 1개를 얻고 상대의 금 1개를 파괴 (금이 없으면 은 1개 추가)' },
    { id: 'goblin', name: '쾅쾅 고블린', base: 3, val: '3+2', text: '고블린 토큰을 공개해 전투력 +2. 패배하면 토큰을 상대에게 넘김' },
    { id: 'frog', name: '소환사 개구리', base: 3, val: '3(5)', text: '내가 선공이면 전투력이 5로 고정 (감소 효과도 무시)' },
    { id: 'iz', name: '이즈', base: 4, val: '4', text: '교전이 끝난 뒤 서로의 손패 1장을 무작위로 맞바꿈' },
    { id: 'lightmage', name: '빛의 마법사', base: 4, val: '4', text: '동률이면 양쪽 패배 대신 무승부. 패배 효과가 발동하지 않음' },
    { id: 'knight', name: '백기사', base: 1, val: '?', text: '전투력 = 이 카드를 포함한 내 손패 수 (최대 6). 승리하면 카드 1장 드로우' },
    { id: 'crow', name: '마도사 까마귀', base: 1, val: '1(7)', text: '은(없으면 금) 1개를 내고 마도사 토큰을 얻어 전투력 7. 패배하면 토큰 소멸' },
    { id: 'turtle', name: '전략가 거북이', base: 2, val: '?', text: '전투력 = 내가 이미 사용한 카드 수 × 2 (최소 2)' },
    { id: 'cat', name: '의적 고양이', base: 2, val: '2', text: '교전 전, 상대의 전리품 점수가 나보다 높으면 은 1개를 훔침' },
    { id: 'alchemist', name: '화염 연금술사', base: 3, val: '3', text: '패배하면 폭발! 상대의 다음 교전 전투력 -2, 이번 교전의 전리품 획득 취소' },
    { id: 'frost', name: '서리 마녀', base: 3, val: '3', text: '상대 카드의 능력과 토큰 효과를 모두 봉인' },
    { id: 'shield', name: '방패 전사', base: 4, val: '4', text: '이 교전에서 전리품을 잃지 않음. 패배하면 다음 턴에 카드 1장 드로우' },
    { id: 'fox', name: '음유시인 여우', base: 2, val: '2', text: '승리하면 금 1개에 더해 은 2개를 얻고, 상대도 은 1개를 얻음' },
  ];
  const BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  const START_SILVER = 2, HAND = 3;

  const score = (p) => p.gold * 3 + p.silver + p.tokens;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function newGame(rng = Math.random, leader) {
    const pool = shuffle(CARDS.map((c) => c.id), rng);
    const mk = () => ({ hand: pool.splice(0, HAND), gold: 0, silver: START_SILVER, tokens: 0, used: [], debuff: 0, bonusDraw: 0 });
    const s = { players: [mk(), mk()], pool, leader: leader ?? (rng() < 0.5 ? 0 : 1), round: 1, phase: 'draft', drafted: 0, lastWinner: null };
    return s;
  }
  function clone(s) {
    return { ...s, pool: s.pool.slice(), players: s.players.map((p) => ({ ...p, hand: p.hand.slice(), used: p.used.slice() })) };
  }
  function drawRandom(s, i, rng) {
    if (!s.pool.length) return null;
    const id = s.pool.splice(Math.floor(rng() * s.pool.length), 1)[0];
    s.players[i].hand.push(id);
    return id;
  }
  // 드래프트 차례인 플레이어 (선공 먼저)
  const drafter = (s) => (s.drafted === 0 ? s.leader : 1 - s.leader);

  // 라운드 시작 처리: 방패 전사의 추가 드로우, 풀이 비었으면 바로 교전 단계로
  function beginRound(s, rng = Math.random) {
    const events = [];
    for (const i of [s.leader, 1 - s.leader]) {
      while (s.players[i].bonusDraw > 0) {
        s.players[i].bonusDraw--;
        const id = drawRandom(s, i, rng);
        if (id) events.push({ p: i, text: `방패 전사 효과로 ${BY_ID[id].name} 드로우` });
      }
    }
    s.drafted = 0;
    s.phase = s.pool.length ? 'draft' : 'battle';
    checkEnd(s);
    return events;
  }
  function draft(s, i, id) {
    if (s.phase !== 'draft' || drafter(s) !== i) throw new Error('드래프트 차례가 아닙니다');
    const k = s.pool.indexOf(id);
    if (k < 0) throw new Error('가져올 수 없는 카드입니다');
    s.pool.splice(k, 1);
    s.players[i].hand.push(id);
    s.drafted++;
    if (s.drafted === 2 || !s.pool.length) { s.phase = 'battle'; checkEnd(s); }
  }
  function checkEnd(s) {
    if (s.phase === 'battle' && s.players.some((p) => !p.hand.length)) s.phase = 'over';
  }

  function battle(s, a, b, rng = Math.random) {
    if (s.phase !== 'battle') throw new Error('교전 단계가 아닙니다');
    const ids = [a, b], P = s.players, log = [];
    const say = (p, text) => log.push({ p, text });
    ids.forEach((id, i) => { if (!P[i].hand.includes(id)) throw new Error('손에 없는 카드입니다'); });
    const handSize = P.map((p) => p.hand.length);
    // ① 봉인
    const sealed = [ids[1] === 'frost', ids[0] === 'frost'];
    sealed.forEach((x, i) => x && say(1 - i, `서리 마녀가 ${BY_ID[ids[i]].name}의 능력을 봉인!`));
    const has = (i, id) => ids[i] === id && !sealed[i];
    const guard = (i) => has(i, 'shield');
    const steal = (from, to) => {
      if (guard(from)) { say(from, '방패 전사가 전리품을 지켜냈다!'); return; }
      if (P[from].silver > 0) { P[from].silver--; P[to].silver++; say(to, '은 1개를 빼앗았다!'); }
    };
    // ② 교전 전 효과와 전투력
    const rich = [score(P[0]), score(P[1])];
    for (const i of [0, 1]) if (has(i, 'cat') && rich[1 - i] > rich[i]) steal(1 - i, i);
    const held = [0, 0];
    const values = [0, 1].map((i) => {
      const p = P[i];
      let v = BY_ID[ids[i]].base, fixed = false;
      if (!sealed[i]) {
        if (ids[i] === 'goblin') { v += 2; held[i] = 1; say(i, '고블린 토큰 공개! 전투력 +2'); }
        if (ids[i] === 'frog' && s.leader === i) { v = 5; fixed = true; say(i, '선공! 개구리 토큰으로 전투력 5 고정'); }
        if (ids[i] === 'knight') { v = Math.min(6, handSize[i]); say(i, `백기사 전투력 ${v} (손패 ${handSize[i]}장)`); }
        if (ids[i] === 'crow' && (p.silver || p.gold)) {
          if (p.silver) p.silver--; else p.gold--;
          v = 7; held[i] = 1; say(i, '전리품을 바쳐 마도사 토큰 획득! 전투력 7');
        }
        if (ids[i] === 'turtle') { v = Math.max(2, p.used.length * 2); say(i, `전략가 거북이 전투력 ${v} (사용한 카드 ${p.used.length}장)`); }
      }
      if (p.debuff && !fixed) { v = Math.max(0, v - p.debuff); say(i, `약화 효과로 전투력 -${p.debuff}`); }
      return v;
    });
    P.forEach((p) => { p.debuff = 0; });
    // ③ 승패
    let winner = values[0] === values[1] ? null : values[0] > values[1] ? 0 : 1;
    const draw = winner === null && (has(0, 'lightmage') || has(1, 'lightmage'));
    const lost = [0, 1].map((i) => !draw && winner !== i);
    if (draw) say(has(0, 'lightmage') ? 0 : 1, '빛의 마법사: 무승부!');
    else if (winner === null) say(null, '동률! 양쪽 모두 패배');
    const boom = [0, 1].some((i) => lost[i] && has(i, 'alchemist'));
    // ④ 전리품
    for (const i of [0, 1]) if (held[i]) {
      if (!lost[i]) P[i].tokens++;
      else if (ids[i] === 'goblin') { P[1 - i].tokens++; say(1 - i, '고블린 토큰을 넘겨받았다'); }
    }
    if (winner !== null && !boom) {
      const w = P[winner], l = 1 - winner;
      if (has(winner, 'golem')) {
        w.silver++;
        if (P[l].gold && !guard(l)) { P[l].gold--; say(winner, '은 1개 획득, 상대의 금 1개 파괴!'); }
        else if (P[l].gold) say(l, '방패 전사가 금을 지켜냈다!');
        else { w.silver++; say(winner, '은 2개 획득!'); }
      } else { w.gold++; say(winner, '금 1개 획득!'); }
      if (has(winner, 'fox')) { w.silver += 2; P[l].silver++; say(winner, '승전가! 은 2개 추가, 상대도 은 1개'); }
    }
    for (const i of [0, 1]) if (lost[i]) {
      if (has(i, 'alchemist')) { P[1 - i].debuff += 2; say(i, '폭발! 전리품 획득 취소, 상대의 다음 전투력 -2'); }
      if (has(i, 'villager')) { steal(1 - i, i); P[1 - i].debuff += 1; say(i, '상대의 다음 전투력 -1'); }
      if (has(i, 'shield')) { P[i].bonusDraw++; say(i, '다음 턴에 카드 1장 드로우'); }
    }
    // 카드 소진
    ids.forEach((id, i) => { P[i].hand.splice(P[i].hand.indexOf(id), 1); P[i].used.push(id); });
    if (winner !== null && has(winner, 'knight')) { const id = drawRandom(s, winner, rng); if (id) say(winner, `${BY_ID[id].name} 드로우`); }
    for (const i of [0, 1]) if (has(i, 'iz') && P[0].hand.length && P[1].hand.length) {
      const k = P.map((p) => Math.floor(rng() * p.hand.length));
      const [x, y] = [P[0].hand[k[0]], P[1].hand[k[1]]];
      P[0].hand[k[0]] = y; P[1].hand[k[1]] = x;
      say(i, `이즈의 교환: ${BY_ID[x].name} ↔ ${BY_ID[y].name}`);
    }
    if (winner !== null) s.lastWinner = winner;
    s.leader = 1 - s.leader;
    s.round++;
    s.phase = 'next';
    if (P.some((p) => !p.hand.length) && !s.pool.length) s.phase = 'over';
    return { ids, values, winner, draw, sealed, log };
  }
  // 최종 승자: 점수 → 직전 교전 승자 → 남은 손패
  function result(s) {
    const pts = s.players.map(score);
    let winner = null, reason = '점수';
    if (pts[0] !== pts[1]) winner = pts[0] > pts[1] ? 0 : 1;
    else if (s.lastWinner !== null) { winner = s.lastWinner; reason = '마지막 교전 승리'; }
    else { const h = s.players.map((p) => p.hand.length); if (h[0] !== h[1]) { winner = h[0] > h[1] ? 0 : 1; reason = '남은 손패'; } }
    return { pts, winner, reason };
  }
  root.EB = { CARDS, BY_ID, score, newGame, clone, drafter, beginRound, draft, battle, result };
  if (typeof module !== 'undefined') module.exports = root.EB;
})(typeof window !== 'undefined' ? window : globalThis);
