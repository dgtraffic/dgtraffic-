// 에픽난투 2~3인용 규칙 엔진 (화면과 무관한 순수 로직)
(function (root) {
  'use strict';
  const CARDS = [
    { id: 'villager', color: '#66752c', name: '작은 주민', base: 2, val: '2', text: '패배하면 상대의 은 1개를 빼앗고, 상대의 다음 교전 전투력 -1' },
    { id: 'golem', color: '#6a6054', name: '골렘', base: 3, val: '3', text: '승리하면 금 대신 은 1개를 얻고 상대의 금 1개를 파괴 (금이 없으면 은 1개 추가)' },
    { id: 'goblin', color: '#8c3d1c', name: '쾅쾅 고블린', base: 3, val: '3+2', text: '고블린 토큰을 공개해 전투력 +2. 패배하면 토큰을 상대에게 넘김' },
    { id: 'frog', color: '#1f6f62', name: '소환사 개구리', base: 3, val: '3(5)', text: '내가 선공이면 전투력 5 (감소 효과 무시)' },
    { id: 'iz', color: '#35509a', name: '이즈', base: 4, val: '4', text: '교전이 끝난 뒤 서로의 손패 1장을 무작위로 맞바꿈' },
    { id: 'lightmage', color: '#a9791f', name: '빛의 마법사', base: 4, val: '4', text: '동률이면 양쪽 패배 대신 무승부. 패배 효과가 발동하지 않음' },
    { id: 'knight', color: '#5a7295', name: '백기사', base: 1, val: '?', text: '전투력 = 이 카드를 포함한 내 손패 수 (최대 6). 승리하면 카드 1장 드로우' },
    { id: 'crow', color: '#4a2c78', name: '마도사 까마귀', base: 1, val: '1(7)', text: '은(없으면 금) 1개를 내고 마도사 토큰을 얻어 전투력 7. 패배하면 토큰 소멸' },
    { id: 'turtle', color: '#4a6b34', name: '전략가 거북이', base: 2, val: '?', text: '전투력 = 내가 이미 사용한 카드 수 × 2 (최소 2)' },
    { id: 'cat', color: '#585c33', name: '의적 고양이', base: 2, val: '2', text: '교전 전, 상대의 전리품 점수가 나보다 높으면 은 1개를 훔침' },
    { id: 'alchemist', color: '#a32626', name: '화염 연금술사', base: 3, val: '3', text: '패배하면 폭발! 상대의 다음 교전 전투력 -2, 이번 교전의 전리품 획득 취소' },
    { id: 'frost', color: '#4d86ad', name: '서리 마녀', base: 3, val: '3', text: '상대 카드의 능력과 토큰 효과를 모두 봉인' },
    { id: 'shield', color: '#35506f', name: '방패 전사', base: 4, val: '4', text: '이 교전에서 전리품을 잃지 않음. 패배하면 다음 턴에 카드 1장 드로우' },
    { id: 'fox', color: '#bd7d1c', name: '음유시인 여우', base: 2, val: '2', text: '승리하면 은 1개를 추가로 얻음. 패배하면 승자의 전리품 획득 1개를 취소' },
    { id: 'tiger', color: '#1d5ca8', name: '천둥 호랑이', base: 5, val: '5', text: '승리하면 상대의 전리품 1개를 빼앗고 (은 우선, 없으면 금) 다음 턴에 카드 1장 드로우' },
    { id: 'deer', color: '#1d5a38', name: '숲의 수호자 사슴', base: 2, val: '2', text: '이 교전에서 전리품을 잃지 않음. 패배하면 다음 라운드에 은 1개 획득' },
    { id: 'smith', color: '#7c3a22', name: '강철 대장장이', base: 4, val: '4', text: '승리하면 대장간 토큰을 만들어 다음 교전 전투력 +2' },
    { id: 'hunter', color: '#45305f', name: '그림자 사냥꾼', base: 3, val: '3', text: '승리하면 상대 손패 1장을 무작위로 제외하고 은 1개를 빼앗음' },
  ];
  const BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  // ---------- 육성 ----------
  // Lv.1 전투력 -1 → Lv.2 기본 → Lv.3 길 효과 → Lv.4 전투력 +1 → Lv.5 길 효과 2배
  const PATHS = {
    power: { name: '힘의 길', unit: (n) => `전투력 +${n}` },
    wealth: { name: '재물의 길', unit: (n) => `승리하면 은 ${n * 4}개 추가 획득` },
    grit: { name: '인내의 길', unit: (n) => `패배해도 은 ${n}개 획득` },
  };
  const MAX_LV = 5, COST = [0, 20, 50, 100, 200]; // COST[lv] = lv 에서 다음 레벨로 올리는 금
  const stage = (lv) => (lv >= 5 ? 3 : lv >= 3 ? 2 : 1);
  function perk(t) {
    if (!t) return { mod: 0, win: 0, lose: 0 };
    const n = t.lv >= 5 ? 2 : t.lv >= 3 ? 1 : 0, path = t.path || 'power';
    return { mod: (t.lv === 1 ? -1 : t.lv >= 4 ? 1 : 0) + (path === 'power' ? n : 0), win: path === 'wealth' ? n * 4 : 0, lose: path === 'grit' ? n : 0 };
  }
  // 카드에 표시할 전투력 (육성 보정 포함)
  function shownVal(id, t) {
    const m = perk(t).mod, v = BY_ID[id].val;
    if (!m) return v;
    if (v === '?') return m > 0 ? `?+${m}` : `?${m}`;
    if (v === '3+2') return String(Math.max(0, 5 + m));
    return v.replace(/\d+/g, (x) => Math.max(0, +x + m));
  }
  const START_SILVER = 2, HAND = 3;

  const score = (p) => p.gold * 3 + p.silver + p.tokens;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // trains[i] = i번 플레이어의 육성 상태 { 카드id: { lv, path } }. 생략하면 모두 기본 능력
  function newGame(rng = Math.random, n = 2, leader, trains = []) {
    const pool = shuffle(CARDS.map((c) => c.id), rng);
    const mk = (_, i) => ({ train: trains[i] || {}, hand: pool.splice(0, HAND), gold: 0, silver: START_SILVER, tokens: 0, used: [], debuff: 0, forge: 0, bonusDraw: 0, bonusSilver: 0 });
    return { players: Array.from({ length: n }, mk), pool, removed: [], leader: leader ?? Math.floor(rng() * n), round: 1, phase: 'draft', drafted: 0, lastWinner: null };
  }
  function clone(s) {
    return { ...s, pool: s.pool.slice(), removed: s.removed.slice(), players: s.players.map((p) => ({ ...p, hand: p.hand.slice(), used: p.used.slice() })) };
  }
  function drawRandom(s, i, rng) {
    if (!s.pool.length) return null;
    const id = s.pool.splice(Math.floor(rng() * s.pool.length), 1)[0];
    s.players[i].hand.push(id);
    return id;
  }
  // 드래프트 차례인 플레이어 (선공 먼저)
  const drafter = (s) => (s.leader + s.drafted) % s.players.length;

  // 라운드 시작 처리: 예약된 드로우와 은 지급. 풀이 비었으면 바로 교전 단계로
  function beginRound(s, rng = Math.random) {
    const events = [];
    for (let k = 0; k < s.players.length; k++) {
      const i = (s.leader + k) % s.players.length;
      if (s.players[i].bonusSilver) { s.players[i].silver += s.players[i].bonusSilver; s.players[i].bonusSilver = 0; events.push({ p: i, text: '숲의 수호자 사슴 효과로 은 1개 획득' }); }
      while (s.players[i].bonusDraw > 0) {
        s.players[i].bonusDraw--;
        const id = drawRandom(s, i, rng);
        if (id) events.push({ p: i, text: `추가 드로우로 ${BY_ID[id].name} 획득` });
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
    if (s.drafted === s.players.length || !s.pool.length) { s.phase = 'battle'; checkEnd(s); }
  }
  function checkEnd(s) {
    if (s.phase === 'battle' && s.players.some((p) => !p.hand.length)) s.phase = 'over';
  }

  // ids[i] = i번 플레이어가 낸 카드
  function battle(s, ids, rng = Math.random) {
    if (s.phase !== 'battle') throw new Error('교전 단계가 아닙니다');
    const P = s.players, all = P.map((_, i) => i), log = [];
    const say = (p, text) => log.push({ p, text });
    ids.forEach((id, i) => { if (!P[i].hand.includes(id)) throw new Error('손에 없는 카드입니다'); });
    const handSize = P.map((p) => p.hand.length);
    const others = (i) => all.filter((x) => x !== i);
    const richest = (i) => others(i).reduce((a, b) => (score(P[b]) > score(P[a]) ? b : a));
    const perks = ids.map((id, i) => perk(P[i].train[id]));
    // ① 봉인
    const sealed = ids.map((id, i) => id !== 'frost' && ids.includes('frost'));
    sealed.forEach((x, i) => x && say(ids.indexOf('frost'), `서리 마녀가 ${BY_ID[ids[i]].name}의 능력을 봉인!`));
    const has = (i, id) => ids[i] === id && !sealed[i];
    const guard = (i) => has(i, 'shield') || has(i, 'deer');
    const steal = (from, to, orGold) => {
      if (guard(from)) { say(from, `${BY_ID[ids[from]].name}이(가) 전리품을 지켜냈다!`); return; }
      const k = P[from].silver ? 'silver' : orGold && P[from].gold ? 'gold' : null;
      if (k) { P[from][k]--; P[to][k]++; say(to, `${k === 'gold' ? '금' : '은'} 1개를 빼앗았다!`); }
    };
    // ② 교전 전 효과와 전투력
    for (const i of all) if (has(i, 'cat')) { const t = richest(i); if (score(P[t]) > score(P[i])) steal(t, i); }
    const held = all.map(() => 0);
    const values = all.map((i) => {
      const p = P[i];
      let v = BY_ID[ids[i]].base, fixed = false;
      if (!sealed[i]) {
        if (ids[i] === 'goblin') { v += 2; held[i] = 1; say(i, '고블린 토큰 공개! 전투력 +2'); }
        if (ids[i] === 'frog' && s.leader === i) { v = 5; fixed = true; say(i, '선공! 개구리 토큰으로 전투력 5'); }
        if (ids[i] === 'knight') { v = Math.min(6, handSize[i]); say(i, `백기사 전투력 ${v} (손패 ${handSize[i]}장)`); }
        if (ids[i] === 'crow' && (p.silver || p.gold)) {
          if (p.silver) p.silver--; else p.gold--;
          v = 7; held[i] = 1; say(i, '전리품을 바쳐 마도사 토큰 획득! 전투력 7');
        }
        if (ids[i] === 'turtle') { v = Math.max(2, p.used.length * 2); say(i, `전략가 거북이 전투력 ${v} (사용한 카드 ${p.used.length}장)`); }
      }
      if (perks[i].mod) { v = Math.max(0, v + perks[i].mod); say(i, `${BY_ID[ids[i]].name} Lv.${p.train[ids[i]].lv} 전투력 ${perks[i].mod > 0 ? '+' : ''}${perks[i].mod}`); }
      if (p.forge) {
        p.forge = 0; p.tokens--;
        if (sealed[i]) say(i, '대장간 토큰이 봉인되어 사라졌다'); else { v += 2; say(i, '대장간 토큰 사용! 전투력 +2'); }
      }
      if (p.debuff && !fixed) { v = Math.max(0, v - p.debuff); say(i, `약화 효과로 전투력 -${p.debuff}`); }
      p.debuff = 0;
      return v;
    });
    // ③ 승패: 가장 높은 전투력이 혼자면 승리, 동률이면 전원 패배
    const top = Math.max(...values), tops = all.filter((i) => values[i] === top);
    const winner = tops.length === 1 ? tops[0] : null;
    const mage = tops.find((i) => has(i, 'lightmage'));
    const draw = winner === null && mage !== undefined;
    const lost = all.map((i) => !draw && winner !== i);
    if (draw) say(mage, '빛의 마법사: 무승부!');
    else if (winner === null) say(null, '동률! 모두 패배');
    // 패배 효과는 승자에게, 승자가 없으면 점수가 가장 높은 상대에게
    const foe = (i) => (winner !== null && winner !== i ? winner : richest(i));
    const boom = all.some((i) => lost[i] && has(i, 'alchemist'));
    const song = all.find((i) => lost[i] && has(i, 'fox'));
    // ④ 전리품
    for (const i of all) if (held[i]) {
      if (!lost[i]) P[i].tokens++;
      else if (ids[i] === 'goblin') { P[foe(i)].tokens++; say(foe(i), '고블린 토큰을 넘겨받았다'); }
    }
    if (winner !== null) {
      const w = P[winner], t = richest(winner);
      if (!boom) {
        const gain = has(winner, 'golem') ? { gold: 0, silver: 1 } : { gold: 1, silver: 0 };
        if (has(winner, 'golem')) {
          if (P[t].gold && !guard(t)) { P[t].gold--; say(winner, '상대의 금 1개 파괴!'); }
          else if (P[t].gold) say(t, `${BY_ID[ids[t]].name}이(가) 금을 지켜냈다!`);
          else gain.silver++;
        }
        if (has(winner, 'fox')) gain.silver++;
        gain.silver += perks[winner].win;
        if (song !== undefined) { gain[gain.gold ? 'gold' : 'silver']--; say(song, '여우의 노래! 승자의 전리품 획득 1개 취소'); }
        w.gold += gain.gold; w.silver += gain.silver;
        const got = [gain.gold && `금 ${gain.gold}개`, gain.silver && `은 ${gain.silver}개`].filter(Boolean).join(', ');
        if (got) say(winner, got + ' 획득!');
        if (has(winner, 'tiger')) steal(t, winner, true);
        if (has(winner, 'hunter')) steal(t, winner);
      }
      if (has(winner, 'smith')) { w.tokens++; w.forge = 1; say(winner, '대장간 토큰 제작! 다음 전투력 +2'); }
      if (has(winner, 'tiger')) { w.bonusDraw++; say(winner, '다음 턴에 카드 1장 드로우'); }
    }
    for (const i of all) if (lost[i]) {
      const t = P[foe(i)];
      if (perks[i].lose) { P[i].silver += perks[i].lose; say(i, `인내의 길: 은 ${perks[i].lose}개 획득`); }
      if (has(i, 'alchemist')) { t.debuff += 2; say(i, '폭발! 전리품 획득 취소, 상대의 다음 전투력 -2'); }
      if (has(i, 'villager')) { steal(foe(i), i); t.debuff += 1; say(i, '상대의 다음 전투력 -1'); }
      if (has(i, 'shield')) { P[i].bonusDraw++; say(i, '다음 턴에 카드 1장 드로우'); }
      if (has(i, 'deer')) { P[i].bonusSilver++; say(i, '다음 라운드에 은 1개 획득'); }
    }
    // 카드 소진
    ids.forEach((id, i) => { P[i].hand.splice(P[i].hand.indexOf(id), 1); P[i].used.push(id); });
    if (winner !== null && has(winner, 'hunter')) {
      const h = P[richest(winner)].hand;
      if (h.length) { const id = h.splice(Math.floor(rng() * h.length), 1)[0]; s.removed.push(id); say(winner, `사냥! ${BY_ID[id].name} 제외`); }
    }
    if (winner !== null && has(winner, 'knight')) { const id = drawRandom(s, winner, rng); if (id) say(winner, `${BY_ID[id].name} 드로우`); }
    for (const i of all) if (has(i, 'iz')) {
      const a = P[i].hand, b = P[foe(i)].hand;
      if (!a.length || !b.length) continue;
      const x = Math.floor(rng() * a.length), y = Math.floor(rng() * b.length);
      say(i, `이즈의 교환: ${BY_ID[a[x]].name} ↔ ${BY_ID[b[y]].name}`);
      [a[x], b[y]] = [b[y], a[x]];
    }
    if (winner !== null) s.lastWinner = winner;
    s.leader = (s.leader + 1) % P.length;
    s.round++;
    s.phase = P.some((p) => !p.hand.length) && !s.pool.length ? 'over' : 'next';
    return { ids, values, winner, draw, sealed, log };
  }
  // 최종 승자: 점수 → 직전 교전 승자 → 남은 손패
  function result(s) {
    const pts = s.players.map(score), top = Math.max(...pts);
    let tied = pts.map((_, i) => i).filter((i) => pts[i] === top), reason = '점수';
    if (tied.length > 1 && tied.includes(s.lastWinner)) { tied = [s.lastWinner]; reason = '마지막 교전 승리'; }
    if (tied.length > 1) {
      const m = Math.max(...tied.map((i) => s.players[i].hand.length));
      tied = tied.filter((i) => s.players[i].hand.length === m); reason = '남은 손패';
    }
    return { pts, winner: tied.length === 1 ? tied[0] : null, reason };
  }
  root.EB = { PATHS, MAX_LV, COST, stage, perk, shownVal, CARDS, BY_ID, score, newGame, clone, drafter, beginRound, draft, battle, result };
  if (typeof module !== 'undefined') module.exports = root.EB;
})(typeof window !== 'undefined' ? window : globalThis);
