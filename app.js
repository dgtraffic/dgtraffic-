'use strict';
/* =====================================================================
   학원 퀘스트 - 숙제 히어로즈
   - 매일: 학원 출석 + (지난 수업) 숙제 체크 → 코인
   - 하루 과업 올클리어 → 축포/꽃가루 + 보너스 코인
   - 상점: 무기/방어구 구매 → 캐릭터 성장
   - 일요일: 두 아이가 함께 보스 레이드 (주간 과업 100%여야만 승리 가능)
   - 승리: 레벨업(연속 누적), 코인 보너스, 게임 10분 쿠폰
   ===================================================================== */

const $ = (s, el = document) => el.querySelector(s);
const STORE = 'hq-state-v1';
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const COIN = { att: 10, hw: 15, day: 30, week: 50, win: 100 };
const ROUNDS = 8;               // 보스전 라운드 수
const BASE_STEP = 8;            // 레벨당 아이 1명 기준 권장 전투력 증가량
const AWAKEN = 1.25;            // 두 아이 모두 주간 100% 달성 시 '완벽 각성' 배율
const BOSS_HP_FACTOR = 1.1;     // 각성(1.25)이면 이기고, 아니면(최대 0.95) 반드시 지도록 설정

/* ---------------------------- 날짜 ---------------------------- */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
const weekStart = (d) => { const wd = d.getDay(); return addDays(d, wd === 0 ? -6 : 1 - wd); }; // 월요일 시작
const weekKey = (d) => ymd(weekStart(d));
const now = () => (S && S.settings.fakeDate ? parseYmd(S.settings.fakeDate) : new Date());
const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------------------- 영웅 ---------------------------- */
// 발로란트/오버워치 같은 '전술 히어로 슈터' 느낌의 오리지널 캐릭터
const HEROES = {
  raven: { name: '레이븐', role: '잠입 요원', skin: '#e9bf9b', hair: '#17171f', hairStyle: 'short', suit: '#22262e', suit2: '#22262e', accent: '#8b5cf6', eye: '#3b2a1a', base: { atk: 11, def: 4, hp: 100 } },
  blaze: { name: '블레이즈', role: '돌격 듀얼리스트', skin: '#f1c9a5', hair: '#c2410c', hairStyle: 'spiky', suit: '#2b201e', suit2: '#2b201e', accent: '#f97316', eye: '#5b3a1a', base: { atk: 12, def: 3, hp: 95 } },
  titan: { name: '타이탄', role: '방어 탱커', skin: '#c48a60', hair: '#24170e', hairStyle: 'buzz', suit: '#222b33', suit2: '#222b33', accent: '#22c55e', eye: '#2a1a10', base: { atk: 8, def: 8, hp: 108 } },
  nova: { name: '노바', role: '테크 서포터', skin: '#f3d4bb', hair: '#dfe3ea', hairStyle: 'long', suit: '#1c2436', suit2: '#1c2436', accent: '#06b6d4', eye: '#2b5a7a', base: { atk: 10, def: 5, hp: 100 } },
  luna: { name: '루나', role: '정밀 저격수', skin: '#efc6a6', hair: '#3b1d6e', hairStyle: 'ponytail', suit: '#251f30', suit2: '#251f30', accent: '#ec4899', eye: '#3a2560', base: { atk: 12, def: 4, hp: 92 } },
  kai: { name: '카이', role: '바람 검객', skin: '#e4b48c', hair: '#0f172a', hairStyle: 'swept', suit: '#1c2723', suit2: '#1c2723', accent: '#14b8a6', eye: '#1e293b', base: { atk: 11, def: 5, hp: 95 } },
};

/* ---------------------------- 아이템 ---------------------------- */
// 로블록스 라이벌(Rivals) 스타일의 무기 계열을 참고한 오리지널 아이템
const TIER = { common: '일반', rare: '희귀', epic: '영웅', legendary: '전설' };
const SLOTS = [
  ['primary', '주무기', '🔫'], ['secondary', '보조무기', '🔫'], ['melee', '근접', '🗡️'], ['utility', '유틸', '💣'],
  ['helmet', '헬멧', '⛑️'], ['armor', '갑옷', '🦺'], ['gloves', '장갑', '🧤'], ['boots', '신발', '🥾'],
];
const ITEMS = [
  // 주무기
  ['p_sling', 'primary', '연습용 새총', 'slingshot', 'common', 60, { atk: 6 }],
  ['p_paint', 'primary', '페인트볼 건', 'paintball', 'common', 120, { atk: 10 }],
  ['p_bow', 'primary', '사냥꾼의 활', 'bow', 'rare', 220, { atk: 15 }],
  ['p_burst', 'primary', '버스트 라이플', 'burst', 'rare', 300, { atk: 20 }],
  ['p_ar', 'primary', '어설트 라이플', 'ar', 'rare', 400, { atk: 26 }],
  ['p_shotgun', 'primary', '전투 샷건', 'shotgun', 'epic', 520, { atk: 33 }],
  ['p_xbow', 'primary', '강철 석궁', 'crossbow', 'epic', 600, { atk: 37 }],
  ['p_sniper', 'primary', '스나이퍼 라이플', 'sniper', 'epic', 750, { atk: 45 }],
  ['p_flame', 'primary', '화염방사기', 'flamethrower', 'epic', 850, { atk: 50 }],
  ['p_energy', 'primary', '에너지 라이플', 'energy', 'legendary', 1000, { atk: 58 }],
  ['p_freeze', 'primary', '냉동 광선총', 'freeze', 'legendary', 1150, { atk: 62, def: 6 }],
  ['p_minigun', 'primary', '미니건', 'minigun', 'legendary', 1400, { atk: 76 }],
  ['p_rpg', 'primary', '로켓 런처', 'rpg', 'legendary', 1700, { atk: 90 }],
  // 보조무기
  ['s_pistol', 'secondary', '핸드건', 'pistol', 'common', 80, { atk: 5 }],
  ['s_revolver', 'secondary', '리볼버', 'revolver', 'rare', 200, { atk: 12 }],
  ['s_uzi', 'secondary', '우지', 'uzi', 'rare', 280, { atk: 16 }],
  ['s_flare', 'secondary', '플레어 건', 'flare', 'epic', 450, { atk: 24 }],
  ['s_exo', 'secondary', '엑소건', 'exogun', 'legendary', 800, { atk: 38 }],
  // 근접
  ['m_fist', 'melee', '강화 너클', 'knuckle', 'common', 50, { atk: 3 }],
  ['m_dagger', 'melee', '전술 단검', 'dagger', 'rare', 160, { atk: 9 }],
  ['m_katana', 'melee', '카타나', 'katana', 'epic', 420, { atk: 22 }],
  ['m_scythe', 'melee', '사신의 낫', 'scythe', 'legendary', 750, { atk: 36 }],
  ['m_chainsaw', 'melee', '체인소', 'chainsaw', 'legendary', 1000, { atk: 46 }],
  // 유틸
  ['u_smoke', 'utility', '연막탄', 'smoke', 'common', 90, { def: 6 }],
  ['u_grenade', 'utility', '수류탄', 'grenade', 'rare', 150, { atk: 8 }],
  ['u_flash', 'utility', '섬광탄', 'flash', 'rare', 180, { atk: 5, def: 5 }],
  ['u_heal', 'utility', '회복 수류탄', 'heal', 'epic', 320, { hp: 70 }],
  // 헬멧
  ['h_beanie', 'helmet', '전술 비니', 'beanie', 'common', 40, { def: 2, hp: 10 }],
  ['h_tac', 'helmet', '택티컬 헬멧', 'tactical', 'rare', 220, { def: 9, hp: 30 }],
  ['h_visor', 'helmet', '바이저 헬멧', 'visor', 'epic', 520, { def: 18, hp: 60 }],
  ['h_crown', 'helmet', '전설의 사령관 헬멧', 'crown', 'legendary', 1100, { def: 32, hp: 100 }],
  // 갑옷
  ['a_hood', 'armor', '후드 재킷', 'hoodie', 'common', 80, { def: 4, hp: 20 }],
  ['a_vest', 'armor', '방탄 조끼', 'vest', 'rare', 260, { def: 12, hp: 50 }],
  ['a_heavy', 'armor', '강화 아머', 'heavy', 'epic', 620, { def: 25, hp: 100 }],
  ['a_nano', 'armor', '나노 슈트', 'nano', 'legendary', 1250, { def: 42, hp: 170 }],
  // 장갑
  ['g_tac', 'gloves', '전술 장갑', 'tglove', 'common', 60, { atk: 2, def: 2 }],
  ['g_power', 'gloves', '파워 건틀릿', 'gauntlet', 'epic', 420, { atk: 8, def: 10 }],
  // 신발
  ['b_sneak', 'boots', '러닝화', 'sneaker', 'common', 50, { def: 2, hp: 10 }],
  ['b_tac', 'boots', '전술 부츠', 'tboot', 'rare', 220, { def: 8, hp: 30 }],
  ['b_jet', 'boots', '제트 부츠', 'jet', 'legendary', 700, { atk: 5, def: 15, hp: 60 }],
].map(([id, slot, name, style, tier, price, st]) => ({ id, slot, name, style, tier, price, atk: st.atk || 0, def: st.def || 0, hp: st.hp || 0 }));
const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const TIERCOL = { common: '#9ca3af', rare: '#3b82f6', epic: '#a855f7', legendary: '#f59e0b' };

/* ---------------------------- 보스 ---------------------------- */
const BOSSES = [
  { name: '용병단장 크로우', head: 'gasmask', armor: '#2f343c', trim: '#9f1239', eye: '#ef4444', aura: '#ef4444', weapon: 'cannon', cape: '#3b0a12' },
  { name: '독소 변이체 베놈', head: 'mutant', armor: '#3b4a1f', skin: '#58743a', trim: '#a3e635', eye: '#ecfccb', aura: '#84cc16', weapon: 'claws', organic: true },
  { name: '망령 기사 스컬로드', head: 'skull', armor: '#3f3f46', trim: '#94a3b8', eye: '#22d3ee', aura: '#22d3ee', weapon: 'greatsword', cape: '#1e293b' },
  { name: '용암 골렘 마그누스', head: 'golem', armor: '#3b2418', trim: '#f97316', eye: '#fde047', aura: '#f97316', weapon: 'fists', rock: true },
  { name: '서리 늑대전사 펜리르', head: 'wolf', armor: '#334155', skin: '#6b7d93', trim: '#bae6fd', eye: '#e0f2fe', aura: '#7dd3fc', weapon: 'axe', cape: '#0f172a' },
  { name: '전투 메크 T-90', head: 'mech', armor: '#4b525c', trim: '#f59e0b', eye: '#ef4444', aura: '#f59e0b', weapon: 'cannon' },
  { name: '심연의 군주 크라켄', head: 'squid', armor: '#16403e', skin: '#3d6b66', trim: '#2dd4bf', eye: '#fef08a', aura: '#2dd4bf', weapon: 'trident', cape: '#06201f' },
  { name: '천둥 성기사 아스트라', head: 'knight', armor: '#3b3f6b', trim: '#d4a017', eye: '#fde047', aura: '#a5b4fc', weapon: 'spear', wings: '#312e81' },
  { name: '암흑 마법사 녹스', head: 'hood', armor: '#1c1b22', trim: '#7c3aed', eye: '#e879f9', aura: '#a855f7', weapon: 'staff', robe: true, cape: '#110f17' },
  { name: '혼돈의 드래곤 제왕', head: 'dragon', armor: '#4a1414', skin: '#7f1d1d', trim: '#f59e0b', eye: '#fde047', aura: '#f59e0b', weapon: 'greatsword', wings: '#450a0a' },
];
const ROMAN = ['', '', ' Ⅱ', ' Ⅲ', ' Ⅳ', ' Ⅴ', ' Ⅵ', ' Ⅶ', ' Ⅷ', ' Ⅸ', ' Ⅹ'];

/* ---------------------------- 기본 시간표 ---------------------------- */
// 요일: 0=일, 1=월 ... 6=토 / hw: 숙제 있는 학원
const A = (name, start, end, emoji, hw = true) => ({ id: uid(), name, start, end, emoji, hw });
function defaultSchedules() {
  return {
    k1: { // 승현
      1: [A('코어영어', '16:30', '19:00', '🔤')],
      3: [A('지혜의숲', '17:00', '19:00', '🌳'), A('빡샘수학', '20:40', '22:40', '➗')],
      4: [A('코이영어', '16:30', '19:00', '🔤')],
      5: [A('농구', '19:30', '21:00', '🏀', false)],
      6: [A('빡샘수학', '10:40', '12:40', '➗')],
      0: [A('빡샘수학', '15:30', '17:30', '➗')],
    },
    k2: { // 주형
      1: [A('코어영어', '16:30', '19:00', '🔤'), A('국어', '20:05', '21:05', '📖')],
      2: [A('노쌤수학', '14:30', '16:30', '➗')],
      3: [A('노쌤수학', '15:00', '16:30', '➗')],
      4: [A('노쌤수학', '14:30', '15:30', '➗'), A('코어영어', '16:30', '19:00', '🔤'), A('한국사', '20:00', '21:00', '🏯')],
      5: [A('과학', '15:00', '16:10', '🔬'), A('노쌤수학', '16:30', '18:30', '➗')],
    },
  };
}

function newKid(id, name, hero, schedule) {
  return { id, name, hero, coins: 0, owned: [], equip: {}, schedule, checks: {}, paid: {}, updatedAt: Date.now() };
}
function defaultState() {
  const sc = defaultSchedules();
  return {
    v: 1,
    setup: false,
    me: 'k1',            // 이 기기 주인: 'k1' | 'k2' | 'both'
    view: 'k1',
    tab: 'home',
    settings: { pin: '0000', failRule: 'down1', sound: true, fakeDate: '', parentUnlockUntil: 0 },
    kids: { k1: newKid('k1', '승현', 'blaze', sc.k1), k2: newKid('k2', '주형', 'luna', sc.k2) },
    team: { level: 1, streak: 0, best: 1, results: {}, lastWeek: '', rewards: [], history: [], updatedAt: Date.now() },
  };
}

/* ---------------------------- 저장 ---------------------------- */
let S = null;
function load() {
  try { S = JSON.parse(localStorage.getItem(STORE)); } catch (e) { S = null; }
  if (!S || !S.kids) S = defaultState();
  const d = defaultState();
  S.settings = Object.assign(d.settings, S.settings || {});
  S.team = Object.assign(d.team, S.team || {});
  for (const k of ['k1', 'k2']) S.kids[k] = Object.assign(newKid(k, '', 'raven', {}), S.kids[k] || {});
}
function save() { localStorage.setItem(STORE, JSON.stringify(S)); }
function touchKid(k) { S.kids[k].updatedAt = Date.now(); }
function touchTeam() { S.team.updatedAt = Date.now(); }

/* ---------------------------- 과업 계산 ---------------------------- */
function sessionsOn(kid, date) {
  return (kid.schedule[date.getDay()] || []).slice().sort((a, b) => a.start.localeCompare(b.start));
}
function tasksOn(kid, date) {
  const out = [];
  for (const s of sessionsOn(kid, date)) {
    out.push({ key: s.id + ':att', type: 'att', s });
    if (s.hw) out.push({ key: s.id + ':hw', type: 'hw', s });
  }
  return out;
}
const isDone = (kid, ds, key) => !!(kid.checks[ds] && kid.checks[ds][key]);
function dayProgress(kid, date) {
  const t = tasksOn(kid, date); const ds = ymd(date);
  return { total: t.length, done: t.filter((x) => isDone(kid, ds, x.key)).length };
}
function weekProgress(kid, ref) {
  const ws = weekStart(ref); let total = 0, done = 0;
  for (let i = 0; i < 7; i++) { const p = dayProgress(kid, addDays(ws, i)); total += p.total; done += p.done; }
  return { total, done, rate: total ? done / total : 1 };
}
function prevSessionName(kid, date, s) {
  // '전일(지난 수업)' 숙제 안내: 같은 학원의 직전 수업 요일 찾기
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, -i);
    if ((kid.schedule[d.getDay()] || []).some((x) => x.name === s.name)) return `${DAYS[d.getDay()]}요일 수업 숙제`;
  }
  return '지난 수업 숙제';
}

/* ---------------------------- 전투력 ---------------------------- */
function stats(kid) {
  const b = (HEROES[kid.hero] || HEROES.raven).base;
  const s = { atk: b.atk, def: b.def, hp: b.hp };
  for (const [slot] of SLOTS) { const it = ITEM[kid.equip[slot]]; if (it) { s.atk += it.atk; s.def += it.def; s.hp += it.hp; } }
  s.cp = Math.round(s.atk + 0.6 * s.def + 0.2 * s.hp);
  return s;
}
const baselineCP = (L) => 33 + BASE_STEP * (L - 1);
function bossInfo(L = S.team.level) {
  const b = BOSSES[(L - 1) % BOSSES.length];
  const tier = Math.floor((L - 1) / BOSSES.length) + 1;
  const c1 = stats(S.kids.k1).cp, c2 = stats(S.kids.k2).cp;
  const r1 = Math.max(c1, baselineCP(L)), r2 = Math.max(c2, baselineCP(L));
  const hp = Math.ceil(BOSS_HP_FACTOR * ROUNDS * (r1 + r2));
  const atk = 26 + 9 * L;
  return { ...b, name: b.name + (ROMAN[tier] ?? ` ${tier}`), L, hp, atk, need: baselineCP(L) };
}
function readiness() {
  const ref = now(); const L = S.team.level; const need = baselineCP(L);
  const p1 = weekProgress(S.kids.k1, ref), p2 = weekProgress(S.kids.k2, ref);
  const c1 = stats(S.kids.k1).cp, c2 = stats(S.kids.k2).cp;
  const issues = [];
  if (p1.done < p1.total) issues.push(`${S.kids.k1.name} 과업 ${p1.total - p1.done}개 남음`);
  if (p2.done < p2.total) issues.push(`${S.kids.k2.name} 과업 ${p2.total - p2.done}개 남음`);
  if (c1 < need) issues.push(`${S.kids.k1.name} 전투력 ${need - c1} 부족 (상점에서 장비 구매!)`);
  if (c2 < need) issues.push(`${S.kids.k2.name} 전투력 ${need - c2} 부족 (상점에서 장비 구매!)`);
  return { p1, p2, c1, c2, need, issues, ok: issues.length === 0 };
}

/* ---------------------------- 주간 정산 ---------------------------- */
function processWeeks() {
  const cur = weekKey(now()); const T = S.team;
  if (!T.lastWeek) { T.lastWeek = cur; return; }
  let wk = parseYmd(T.lastWeek); let changed = false;
  while (ymd(wk) < cur) {
    const k = ymd(wk);
    if (T.results[k] !== 'win') {
      const before = T.level;
      if (S.settings.failRule === 'reset') T.level = 1; else T.level = Math.max(1, T.level - 1);
      T.streak = 0;
      T.history.unshift({ week: k, result: 'miss', from: before, to: T.level });
      changed = true;
    }
    wk = addDays(wk, 7);
  }
  if (T.lastWeek !== cur) { T.lastWeek = cur; changed = true; }
  if (changed) { touchTeam(); save(); }
}

/* ---------------------------- 권한 ---------------------------- */
const parentOn = () => Date.now() < S.settings.parentUnlockUntil;
const canEdit = (k) => parentOn() || S.me === 'both' || S.me === k;
function askPin(then) {
  if (parentOn()) return then();
  modal(`<h3>🔒 부모님 확인</h3><p class="sub">부모님 비밀번호(PIN)를 입력하세요. 처음 비밀번호는 <b>0000</b> 입니다.</p>
    <input id="pin" type="password" inputmode="numeric" maxlength="8" placeholder="PIN">
    <div class="row mt"><button class="btn grow" data-act="closeModal">취소</button><button class="btn primary grow" id="pinok">확인</button></div>`);
  const go = () => {
    if ($('#pin').value === S.settings.pin) { S.settings.parentUnlockUntil = Date.now() + 10 * 60 * 1000; save(); closeModal(); toast('👨‍👩‍👧 부모 모드 10분간 열림'); then(); }
    else { $('#pin').value = ''; $('#modal .box').classList.add('shake'); setTimeout(() => $('#modal .box') && $('#modal .box').classList.remove('shake'), 500); }
  };
  $('#pinok').onclick = go; $('#pin').onkeydown = (e) => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#pin').focus(), 50);
}

/* ---------------------------- 체크 ---------------------------- */
function toggleTask(kidId, ds, key, el) {
  const kid = S.kids[kidId];
  const today = ymd(now());
  if (!canEdit(kidId)) return toast(`👀 ${kid.name}의 기록은 ${kid.name} 폰에서 체크해요`);
  if (ds !== today && !parentOn()) return askPin(() => toggleTask(kidId, ds, key, el));
  kid.checks[ds] = kid.checks[ds] || {};
  const v = !kid.checks[ds][key];
  if (v) kid.checks[ds][key] = 1; else delete kid.checks[ds][key];
  let gained = 0, dayDone = false, weekDone = false;
  // 코인은 과업마다 1번만 지급 (체크 해제 후 재체크해도 중복 지급 없음)
  if (v && !kid.paid[ds + '|' + key]) { kid.paid[ds + '|' + key] = 1; gained = key.endsWith(':hw') ? COIN.hw : COIN.att; }
  const p = dayProgress(kid, parseYmd(ds));
  if (v && p.total > 0 && p.done === p.total && !kid.paid[ds + '|day']) { kid.paid[ds + '|day'] = 1; gained += COIN.day; dayDone = true; }
  const wp = weekProgress(kid, parseYmd(ds)); const wk = weekKey(parseYmd(ds));
  if (v && wp.done === wp.total && !kid.paid[wk + '|week']) { kid.paid[wk + '|week'] = 1; gained += COIN.week; weekDone = true; }
  kid.coins += gained;
  touchKid(kidId); save(); render();
  if (v) {
    sfx('tick'); vibrate(20);
    if (gained) coinFly(el, `+${gained} 🪙`);
    if (weekDone) celebrate('🏆', '이번 주 과업 올클리어!', `${kid.name} 완벽해요! +${COIN.day + COIN.week} 코인 · 일요일 보스전 준비 완료`, true);
    else if (dayDone) celebrate('🎉', '오늘 미션 완료!', `${kid.name} 최고야! 보너스 +${COIN.day} 코인`, true);
  }
}

/* ---------------------------- 상점 ---------------------------- */
function buy(kidId, id) {
  const kid = S.kids[kidId]; const it = ITEM[id];
  if (!canEdit(kidId)) return toast('자기 폰에서만 구매할 수 있어요');
  if (kid.owned.includes(id)) return;
  if (kid.coins < it.price) { sfx('nope'); return toast(`🪙 코인이 ${it.price - kid.coins}개 부족해요`); }
  kid.coins -= it.price; kid.owned.push(id);
  const cur = ITEM[kid.equip[it.slot]];
  const val = (x) => x.atk + 0.6 * x.def + 0.2 * x.hp;
  if (!cur || val(it) >= val(cur)) kid.equip[it.slot] = id;
  touchKid(kidId); save(); render();
  sfx('buy'); vibrate([20, 40, 20]);
  FX.burst(innerWidth / 2, innerHeight / 2, 90);
  toast(`✨ ${it.name} 획득! 자동 장착`);
}
function equip(kidId, id) {
  const kid = S.kids[kidId]; const it = ITEM[id];
  if (!canEdit(kidId)) return;
  kid.equip[it.slot] = kid.equip[it.slot] === id ? undefined : id;
  touchKid(kidId); save(); render(); sfx('tick');
}

/* =====================================================================
   SVG 그래픽: 영웅 / 장비 / 무기 / 보스
   ===================================================================== */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

// 무기: 손잡이(0,0) 기준, +x 방향을 향함
function weaponSVG(style, tier) {
  const t = TIERCOL[tier] || '#9ca3af';
  const m = '#2b2f3a', m2 = '#454b5c', m3 = '#5f6678';
  const glow = tier === 'legendary' ? `filter="url(#glow)"` : '';
  switch (style) {
    case 'slingshot': return `<g><rect x="-3" y="-4" width="6" height="18" rx="3" fill="#8b5a2b"/><path d="M0,-4 L-9,-22 M0,-4 L9,-22" stroke="#8b5a2b" stroke-width="5" stroke-linecap="round"/><path d="M-9,-22 Q0,-10 9,-22" stroke="${t}" stroke-width="2" fill="none"/></g>`;
    case 'paintball': return `<g><rect x="-26" y="-9" width="20" height="8" rx="2" fill="${m2}"/><rect x="-8" y="-12" width="42" height="11" rx="3" fill="${t}"/><rect x="34" y="-9" width="20" height="5" rx="2" fill="${m}"/><ellipse cx="8" cy="-20" rx="9" ry="8" fill="#f472b6"/><circle cx="5" cy="-22" r="2" fill="#fde047"/><rect x="-4" y="-2" width="7" height="13" rx="2" fill="${m}"/></g>`;
    case 'bow': return `<g ${glow}><path d="M6,-46 Q36,0 6,46" stroke="${t}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M6,-46 L-2,0 L6,46" stroke="#e5e7eb" stroke-width="1.2" fill="none"/><rect x="-2" y="-6" width="12" height="12" rx="3" fill="#7c4a1e"/><path d="M-2,0 L50,0" stroke="#d6d3d1" stroke-width="2"/><path d="M50,0 l-8,-4 v8z" fill="${m3}"/></g>`;
    case 'burst': case 'ar': return `<g ${glow}><path d="M-34,-10 h22 v10 h-18 z" fill="${m2}"/><rect x="-12" y="-14" width="44" height="12" rx="2" fill="${m}"/><rect x="-10" y="-13" width="40" height="3" fill="${t}"/><rect x="32" y="-11" width="${style === 'ar' ? 30 : 22}" height="5" rx="1" fill="${m2}"/><rect x="2" y="-21" width="18" height="6" rx="2" fill="#111"/><circle cx="20" cy="-18" r="2.5" fill="${t}"/><path d="M6,-2 l9,0 l-3,18 l-9,-2 z" fill="${m2}"/><rect x="-6" y="-3" width="7" height="13" rx="2" fill="${m}"/></g>`;
    case 'shotgun': return `<g ${glow}><path d="M-34,-9 h24 v10 h-20 z" fill="#7c4a1e"/><rect x="-10" y="-13" width="30" height="12" rx="2" fill="${m}"/><rect x="20" y="-13" width="46" height="7" rx="2" fill="${m2}"/><rect x="26" y="-6" width="22" height="6" rx="2" fill="${t}"/><rect x="-6" y="-2" width="7" height="12" rx="2" fill="${m}"/></g>`;
    case 'crossbow': return `<g ${glow}><rect x="-30" y="-6" width="76" height="8" rx="2" fill="${m}"/><path d="M40,-30 Q30,-2 40,26" stroke="${t}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M40,-30 L18,-2 L40,26" stroke="#e5e7eb" stroke-width="1"/><rect x="-4" y="1" width="7" height="12" rx="2" fill="${m2}"/><path d="M18,-2 h34" stroke="#d6d3d1" stroke-width="2"/></g>`;
    case 'sniper': return `<g ${glow}><path d="M-36,-10 h26 v12 h-22 z" fill="${m2}"/><rect x="-10" y="-13" width="40" height="11" rx="2" fill="${m}"/><rect x="30" y="-10" width="52" height="4" rx="1" fill="${m2}"/><rect x="0" y="-24" width="26" height="8" rx="4" fill="#111"/><circle cx="26" cy="-20" r="4" fill="${t}"/><path d="M60,-6 l-4,14 M64,-6 l4,14" stroke="${m3}" stroke-width="2"/><rect x="-6" y="-3" width="7" height="13" rx="2" fill="${m}"/></g>`;
    case 'flamethrower': return `<g ${glow}><rect x="-26" y="-22" width="18" height="30" rx="8" fill="#b91c1c"/><rect x="-8" y="-12" width="44" height="12" rx="4" fill="${m}"/><rect x="36" y="-10" width="14" height="8" rx="2" fill="${m2}"/><path d="M50,-6 q14,-12 26,-2 q-6,6 4,10 q-16,6 -30,-2z" fill="#f97316"/><path d="M52,-6 q8,-6 14,0 q-6,4 -14,2z" fill="#fde047"/><rect x="-4" y="-1" width="7" height="12" rx="2" fill="${m2}"/></g>`;
    case 'energy': return `<g filter="url(#glow)"><path d="M-30,-8 q4,-8 20,-8 h50 q10,0 16,6 h12 v5 h-12 q-6,5 -16,5 h-50 q-16,0 -20,-8z" fill="#e5e7eb"/><path d="M-20,-8 h70" stroke="${t}" stroke-width="3"/><circle cx="10" cy="-8" r="5" fill="${t}"/><rect x="-6" y="-2" width="7" height="13" rx="2" fill="${m}"/></g>`;
    case 'freeze': return `<g filter="url(#glow)"><rect x="-20" y="-14" width="40" height="14" rx="7" fill="#e0f2fe"/><rect x="20" y="-11" width="22" height="8" rx="3" fill="#7dd3fc"/><circle cx="48" cy="-7" r="6" fill="#bae6fd" stroke="#38bdf8" stroke-width="2"/><path d="M-10,-7 h28" stroke="${t}" stroke-width="2"/><rect x="-5" y="-1" width="7" height="12" rx="2" fill="${m}"/></g>`;
    case 'minigun': return `<g ${glow}><rect x="-20" y="-20" width="34" height="24" rx="5" fill="${m}"/><circle cx="-8" cy="8" r="9" fill="${m2}"/><rect x="14" y="-17" width="50" height="4" fill="${m3}"/><rect x="14" y="-11" width="50" height="4" fill="${m3}"/><rect x="14" y="-5" width="50" height="4" fill="${m3}"/><rect x="40" y="-19" width="6" height="20" fill="${t}"/><rect x="-4" y="2" width="7" height="12" rx="2" fill="${m2}"/></g>`;
    case 'rpg': return `<g ${glow}><rect x="-36" y="-16" width="86" height="12" rx="4" fill="#4d5b3a"/><path d="M50,-19 l20,9 l-20,9 z" fill="${t}"/><rect x="50" y="-14" width="6" height="8" fill="#374151"/><rect x="-6" y="-22" width="14" height="8" rx="2" fill="#111"/><rect x="-6" y="-4" width="7" height="13" rx="2" fill="${m}"/><rect x="14" y="-4" width="6" height="10" rx="2" fill="${m}"/></g>`;
    case 'pistol': return `<g><rect x="-6" y="-13" width="32" height="9" rx="2" fill="${m}"/><rect x="-4" y="-12" width="28" height="2" fill="${t}"/><path d="M-6,-5 h10 l-2,17 h-9 z" fill="${m2}"/></g>`;
    case 'revolver': return `<g><rect x="10" y="-12" width="26" height="5" rx="1" fill="${m2}"/><circle cx="6" cy="-8" r="6" fill="${m}" stroke="${t}" stroke-width="1.5"/><path d="M-6,-12 h8 v8 l-4,15 h-9 z" fill="#7c4a1e"/></g>`;
    case 'uzi': return `<g><rect x="-8" y="-13" width="34" height="11" rx="2" fill="${m}"/><rect x="26" y="-10" width="8" height="4" fill="${m2}"/><rect x="2" y="-2" width="6" height="18" rx="1" fill="${m2}"/><rect x="-6" y="-12" width="30" height="2" fill="${t}"/></g>`;
    case 'flare': return `<g ${glow}><rect x="-6" y="-14" width="34" height="11" rx="4" fill="#ea580c"/><rect x="28" y="-12" width="6" height="7" fill="${m}"/><path d="M-4,-4 h9 l-2,15 h-8z" fill="${m}"/><circle cx="34" cy="-9" r="3" fill="#fde047"/></g>`;
    case 'exogun': return `<g filter="url(#glow)"><path d="M-6,-16 h30 q10,0 12,8 q-2,8 -12,8 h-30z" fill="#f8fafc"/><circle cx="12" cy="-8" r="5" fill="${t}"/><path d="M36,-8 h8" stroke="${t}" stroke-width="3"/><path d="M-4,0 h9 l-2,12 h-8z" fill="${m}"/></g>`;
    case 'knuckle': return `<g><rect x="-6" y="-8" width="20" height="14" rx="5" fill="${m3}" stroke="${t}" stroke-width="2"/><circle cx="-1" cy="-8" r="3" fill="${t}"/><circle cx="6" cy="-8" r="3" fill="${t}"/><circle cx="13" cy="-8" r="3" fill="${t}"/></g>`;
    case 'dagger': return `<g><rect x="-10" y="-3" width="12" height="6" rx="2" fill="#1f2937"/><rect x="2" y="-6" width="4" height="12" rx="1" fill="${t}"/><path d="M6,-3 L34,0 L6,3z" fill="#e5e7eb"/></g>`;
    case 'katana': return `<g ${glow}><rect x="-18" y="-3" width="20" height="6" rx="2" fill="#111827"/><path d="M-16,-3 l3,6 M-11,-3 l3,6 M-6,-3 l3,6" stroke="${t}" stroke-width="1.5"/><ellipse cx="3" cy="0" rx="3" ry="7" fill="#d4af37"/><path d="M6,-3 Q50,-8 88,-10 Q52,0 6,3z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width=".8"/></g>`;
    case 'scythe': return `<g ${glow}><rect x="-30" y="-2.5" width="110" height="5" rx="2" fill="#3f3f46"/><path d="M76,-2 Q66,-38 26,-40 Q60,-28 68,-2z" fill="${t}" stroke="#e5e7eb" stroke-width="1"/><circle cx="80" cy="0" r="4" fill="${t}"/></g>`;
    case 'chainsaw': return `<g ${glow}><rect x="-14" y="-16" width="28" height="22" rx="5" fill="#ea580c"/><rect x="14" y="-12" width="52" height="12" rx="6" fill="#d1d5db"/><path d="M16,-12 ${Array.from({ length: 8 }, (_, i) => `l3,-3 l3,3`).join(' ')}" stroke="#374151" stroke-width="1.2" fill="none"/><rect x="-10" y="-22" width="16" height="6" rx="3" fill="${m}"/></g>`;
    case 'smoke': return `<g><rect x="-6" y="-12" width="12" height="22" rx="3" fill="#6b7280"/><rect x="-6" y="-6" width="12" height="4" fill="${t}"/><circle cx="10" cy="-16" r="6" fill="#d1d5db" opacity=".7"/></g>`;
    case 'grenade': return `<g><ellipse cx="0" cy="0" rx="9" ry="11" fill="#4d7c0f"/><path d="M-9,0 h18 M0,-11 v22" stroke="#365314" stroke-width="1.2"/><rect x="-3" y="-15" width="6" height="5" fill="${m}"/><circle cx="6" cy="-15" r="3" fill="none" stroke="${t}" stroke-width="1.5"/></g>`;
    case 'flash': return `<g><rect x="-7" y="-12" width="14" height="22" rx="4" fill="#e5e7eb"/><rect x="-7" y="-4" width="14" height="5" fill="${t}"/><path d="M10,-14 l6,-6 M12,-8 l8,-2" stroke="#fde047" stroke-width="2"/></g>`;
    case 'heal': return `<g filter="url(#glow)"><ellipse cx="0" cy="0" rx="10" ry="11" fill="#16a34a"/><path d="M-5,0 h10 M0,-5 v10" stroke="#fff" stroke-width="3"/><rect x="-3" y="-15" width="6" height="5" fill="${m}"/></g>`;
    default: return '';
  }
}

/* ---- 실사풍 8등신 히어로 (viewBox 0 0 240 360) ----
   머리 중심 (120,46) / 어깨 y≈90 / 허리 y≈176 / 발 y≈334 */
function helmetSVG(style, tier, accent) {
  const t = TIERCOL[tier];
  switch (style) {
    case 'beanie': return `<path d="M101,41 C100,24 109,17 120,17 C131,17 140,24 139,41 Z" fill="${shade('#2a2f38', 0)}"/><path d="M104,24 C112,19 128,19 136,24" stroke="#3a404b" stroke-width="1.2" fill="none"/><rect x="99.5" y="35" width="41" height="8" rx="3.5" fill="#1d2128"/><rect x="113" y="37" width="14" height="4" rx="1" fill="${t}"/>`;
    case 'tactical': return `<path d="M99.5,45 C98.5,23 108,15 120,15 C132,15 141.5,23 140.5,45 C134,38.5 128,36.5 120,36.5 C112,36.5 106,38.5 99.5,45Z" fill="url(#hg)"/><path d="M101,33 C112,27 128,27 139,33" stroke="${t}" stroke-width="2" fill="none"/><rect x="97" y="33" width="6" height="11" rx="1.5" fill="#22261f"/><rect x="137" y="33" width="6" height="11" rx="1.5" fill="#22261f"/><rect x="114.5" y="15.5" width="11" height="7" rx="1.5" fill="#1a1d18"/><path d="M101,45 Q103,61 111,68 M139,45 Q137,61 129,68" stroke="#15171a" stroke-width="1.8" fill="none"/>`;
    case 'visor': return `<path d="M98.5,55 C96.5,25 108,14 120,14 C132,14 143.5,25 141.5,55 L138.5,59 C130,55 110,55 101.5,59Z" fill="url(#hv)"/><path d="M102,41.5 C112,37.5 128,37.5 138,41.5 L137,53 C128,50 112,50 103,53Z" fill="${t}" opacity=".88" filter="url(#glow)"/><path d="M105,43 C112,40.5 120,40.5 126,41" stroke="#fff" stroke-width="1.2" opacity=".75" fill="none"/><path d="M101,28 C112,20 128,20 139,28" stroke="${accent}" stroke-width="1.6" fill="none"/><path d="M98.5,55 L101.5,59" stroke="#64748b" stroke-width="1"/>`;
    case 'crown': return `<path d="M98,58 C96,25 108,13 120,12 C132,13 144,25 142,58 L133,71 L107,71Z" fill="url(#hc)"/><path d="M106,44.5 H134 V49.5 H123 V64 H117 V49.5 H106Z" fill="${t}" filter="url(#glow)"/><path d="M120,12 V40" stroke="#d4a017" stroke-width="2.2"/><path d="M98,40 L86,24 L101,32Z M142,40 L154,24 L139,32Z" fill="#d4a017"/><path d="M100,58 L107,71 M140,58 L133,71" stroke="#d4a017" stroke-width="1.6"/><path d="M103,28 C112,22 128,22 137,28" stroke="#fde68a" stroke-width="1" opacity=".6" fill="none"/>`;
    default: return '';
  }
}

function armorSVG(style, tier, accent) {
  const t = TIERCOL[tier];
  switch (style) {
    case 'hoodie': return `<path d="M81,88 C96,79 144,79 159,88 L163,99 L157,134 L152,180 L88,180 L83,134 L77,99Z" fill="url(#aj)"/><path d="M107,81 L120,97 L133,81 L138,86 L120,106 L102,86Z" fill="#14161b"/><path d="M120,106 V180" stroke="#9ca3af" stroke-width="1"/><rect x="92" y="112" width="18" height="14" rx="2" fill="#000" opacity=".25"/><rect x="130" y="112" width="18" height="14" rx="2" fill="#000" opacity=".25"/><rect x="141" y="96" width="12" height="7" rx="1.5" fill="${t}"/><path d="M88,150 C104,156 136,156 152,150" stroke="#000" stroke-opacity=".25" fill="none"/>`;
    case 'vest': return `<path d="M93,86 h8 v14 h-8z M139,86 h8 v14 h-8z" fill="#2e3528"/><path d="M89,98 L151,98 L153,170 L87,170Z" fill="url(#av)"/><path d="M95,102 L145,102 L143,133 L97,133Z" fill="#4c5842"/><path d="M95,102 L145,102" stroke="#6b7a5c" stroke-width="1"/><rect x="108" y="106" width="24" height="6" rx="1" fill="${t}"/>${[93, 109, 125, 141].map((x) => `<rect x="${x - 2}" y="139" width="14" height="22" rx="2" fill="#2c3326"/><rect x="${x - 2}" y="139" width="14" height="5" rx="1" fill="#384130"/>`).join('')}<path d="M89,120 h6 M89,126 h6 M145,120 h6 M145,126 h6" stroke="#20251c" stroke-width="2"/>`;
    case 'heavy': return `<path d="M85,90 C100,83 140,83 155,90 L151,140 L89,140Z" fill="url(#am)"/><path d="M93,96 C104,92 136,92 147,96" stroke="#cbd5e1" stroke-width="1.2" opacity=".5" fill="none"/>${[142, 154, 166].map((y, i) => `<path d="M${91 + i * 2},${y} L${149 - i * 2},${y} L${147 - i * 2},${y + 10} L${93 + i * 2},${y + 10}Z" fill="url(#am)" stroke="#1e293b" stroke-width="1"/>`).join('')}<path d="M64,98 C63,82 79,78 95,86 L93,105 C84,100 73,102 64,98Z M176,98 C177,82 161,78 145,86 L147,105 C156,100 167,102 176,98Z" fill="url(#am)" stroke="${t}" stroke-width="1.6"/><circle cx="120" cy="116" r="5" fill="${t}" filter="url(#glow)"/><path d="M104,116 h10 M126,116 h10" stroke="${t}" stroke-width="1.5"/>`;
    case 'nano': return `<path d="M81,88 C96,80 144,80 159,88 L162,99 L156,134 L151,180 L89,180 L84,134 L78,99Z" fill="#0a0f1a"/><path d="M90,96 C104,112 136,112 150,96 M92,132 C104,140 136,140 148,132 M120,112 V180 M96,162 H144" stroke="${t}" stroke-width="1.6" fill="none" filter="url(#glow)"/><path d="M63,99 C62,83 78,79 94,87 L92,104 C83,100 72,102 63,99Z M177,99 C178,83 162,79 146,87 L148,104 C157,100 168,102 177,99Z" fill="#111827" stroke="${t}" stroke-width="1.4"/><path d="M113,118 l7,-7 l7,7 l-7,7z" fill="${accent}" filter="url(#glow)"/>`;
    default: return '';
  }
}

function heroDefs(id, H) {
  const sk = H.skin, su = H.suit;
  const g = (n, a, b, c) => `<linearGradient id="${id}${n}" x1="0" x2="1"><stop offset="0" stop-color="${a}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
  return `<defs>
    ${g('sk', shade(sk, 16), sk, shade(sk, -42))}
    ${g('su', shade(su, 34), su, shade(su, -16))}
    ${g('pa', shade(su, 22), shade(su, -4), shade(su, -22))}
    ${g('hr', shade(H.hair, 30), H.hair, shade(H.hair, -25))}
    <radialGradient id="${id}fc" cx="38%" cy="38%" r="75%"><stop offset="0" stop-color="${shade(sk, 18)}"/><stop offset=".6" stop-color="${sk}"/><stop offset="1" stop-color="${shade(sk, -40)}"/></radialGradient>
    <linearGradient id="hg" x1="0" x2="1"><stop offset="0" stop-color="#5a6650"/><stop offset=".5" stop-color="#46503d"/><stop offset="1" stop-color="#2c3326"/></linearGradient>
    <linearGradient id="hv" x1="0" x2="1"><stop offset="0" stop-color="#f1f5f9"/><stop offset=".5" stop-color="#cbd5e1"/><stop offset="1" stop-color="#7c8797"/></linearGradient>
    <linearGradient id="hc" x1="0" x2="1"><stop offset="0" stop-color="#4b5563"/><stop offset=".45" stop-color="#1f2937"/><stop offset="1" stop-color="#0b0f17"/></linearGradient>
    <linearGradient id="aj" x1="0" x2="1"><stop offset="0" stop-color="#3a3f4a"/><stop offset=".45" stop-color="#262a33"/><stop offset="1" stop-color="#15181e"/></linearGradient>
    <linearGradient id="av" x1="0" x2="1"><stop offset="0" stop-color="#55614a"/><stop offset=".45" stop-color="#414b38"/><stop offset="1" stop-color="#2a3124"/></linearGradient>
    <linearGradient id="am" x1="0" x2="1"><stop offset="0" stop-color="#94a3b8"/><stop offset=".4" stop-color="#64748b"/><stop offset="1" stop-color="#334155"/></linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>`;
}

function heroSVG(kid, opts = {}) {
  const H = HEROES[kid.hero] || HEROES.raven;
  const eq = (slot) => ITEM[kid.equip[slot]];
  const helmet = eq('helmet'), armor = eq('armor'), gloves = eq('gloves'), boots = eq('boots');
  const prim = eq('primary'), sec = eq('secondary'), mel = eq('melee'), util = eq('utility');
  const id = 'h' + uid();
  const U = (n) => `url(#${id}${n})`;
  const skD = shade(H.skin, -45);
  const brow = H.hair === '#dfe3ea' ? '#8b8f98' : shade(H.hair, 5);

  const hairBack = {
    long: `<path d="M101,40 C96,70 98,94 104,104 L136,104 C142,94 144,70 139,40Z" fill="${U('hr')}"/>`,
    ponytail: `<path d="M134,33 C152,40 154,72 145,100 C142,82 140,62 136,48Z" fill="${U('hr')}"/>`,
  }[H.hairStyle] || '';
  const hairFront = {
    short: `<path d="M101.5,47 C99.5,29 108,18.5 121,18.5 C133.5,18.5 141,28 138.5,47 C137,38 133.5,32.5 127,31 C119,34 109.5,33.5 104,39 Z" fill="${U('hr')}"/>`,
    spiky: `<path d="M101.5,47 L100.5,32 L105.5,30 L104.5,20 L111.5,25 L114.5,14.5 L121,22 L127.5,13.5 L130.5,23 L137.5,19 L135.5,29 L140.5,31.5 L138.5,47 C136.5,37.5 131,32 122,32 C112,32 106,37 101.5,47Z" fill="${U('hr')}"/>`,
    buzz: `<path d="M103,42 C103,27 110,20.5 120,20.5 C130,20.5 137,27 137,42 C133,32.5 127,28.5 120,28.5 C113,28.5 107,32.5 103,42Z" fill="${U('hr')}" opacity=".85"/>`,
    long: `<path d="M101.5,54 C98.5,30 108,18.5 120,18.5 C132,18.5 141.5,30 138.5,54 C136.5,40 132,32 124,30 C116,35 108,40 101.5,54Z" fill="${U('hr')}"/>`,
    ponytail: `<path d="M101.5,46 C99.5,29 108,18.5 120.5,18.5 C133,18.5 140.5,28 138.5,46 C135,36 129,31.5 119,31.5 C110,32 105,37 101.5,46Z" fill="${U('hr')}"/><rect x="134" y="33" width="5" height="4" rx="1" fill="${H.accent}"/>`,
    swept: `<path d="M101.5,48 C98.5,28 112,17.5 124,18.5 C136,19.5 141,30 138.5,46 C134.5,34 124,28 110,34 C106,37.5 103.5,42 101.5,48Z" fill="${U('hr')}"/><path d="M108,31 C116,26 128,26 136,32" stroke="${shade(H.hair, 45)}" stroke-width="1" opacity=".6" fill="none"/>`,
  }[H.hairStyle];

  const hand = (x, y) => gloves
    ? (gloves.style === 'gauntlet'
      ? `<path d="M${x - 9},${y - 10} h18 l2,10 q-2,12 -11,12 q-9,0 -11,-12z" fill="url(#am)" stroke="${TIERCOL[gloves.tier]}" stroke-width="1.4"/><circle cx="${x}" cy="${y - 3}" r="2.4" fill="${TIERCOL[gloves.tier]}" filter="url(#glow)"/>`
      : `<path d="M${x - 7.5},${y - 9} h15 l1.5,9 q-1,11 -9,11 q-8,0 -9,-11z" fill="#1c1f25"/><path d="M${x - 6},${y - 5} h12" stroke="${TIERCOL[gloves.tier]}" stroke-width="1.5"/><path d="M${x - 4},${y + 5} v4 M${x},${y + 6} v4 M${x + 4},${y + 5} v4" stroke="${shade(H.skin, -10)}" stroke-width="2.4" stroke-linecap="round"/>`)
    : `<path d="M${x - 6.5},${y - 9} h13 l1.5,9 q-1,11 -8,11 q-7,0 -8,-11z" fill="${U('sk')}"/><path d="M${x - 3},${y + 3} v5 M${x + 1},${y + 4} v5" stroke="${skD}" stroke-width=".8" opacity=".6"/>`;

  const feet = boots
    ? (boots.style === 'jet'
      ? `<path d="M93,300 L114,300 L115,322 L118,334 L86,334 Q86,324 92,318Z M126,300 L147,300 L148,318 Q154,324 154,334 L122,334 L125,322Z" fill="url(#am)" stroke="${TIERCOL[boots.tier]}" stroke-width="1.4"/><path d="M94,336 q6,16 12,0 M132,336 q6,16 12,0" fill="#fb923c" filter="url(#glow)"/><path d="M96,336 q4,8 8,0 M134,336 q4,8 8,0" fill="#fef08a"/>`
      : boots.style === 'tboot'
        ? `<path d="M94,294 L114,294 L114,321 L118,334 L86,334 Q86,325 93,319Z M126,294 L146,294 L147,319 Q154,325 154,334 L122,334 L126,321Z" fill="#3a332b"/><path d="M96,300 h16 M128,300 h16" stroke="${TIERCOL[boots.tier]}" stroke-width="1.6"/><path d="M99,305 l10,4 M99,311 l10,4 M131,305 l10,4 M131,311 l10,4" stroke="#1f1a14" stroke-width="1.2"/><rect x="86" y="331" width="32" height="3" fill="#15120e"/><rect x="122" y="331" width="32" height="3" fill="#15120e"/>`
        : `<path d="M95,316 L113,316 L116,334 L86,334 Q86,324 95,316Z M127,316 L145,316 Q154,324 154,334 L124,334Z" fill="#e5e7eb"/><path d="M87,330 h29 M124,330 h30" stroke="${TIERCOL[boots.tier]}" stroke-width="2.4"/><path d="M98,320 l8,3 M136,320 l-8,3" stroke="#9ca3af" stroke-width="1"/>`)
    : `<path d="M95,316 L113,316 L115,334 L87,334 Q87,324 95,316Z M127,316 L145,316 Q153,324 153,334 L125,334Z" fill="#1b1d22"/><rect x="87" y="331" width="28" height="3" fill="#0e0f12"/><rect x="125" y="331" width="28" height="3" fill="#0e0f12"/>`;

  return `<svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg">${heroDefs(id, H)}
  ${mel ? `<g transform="translate(132,168) rotate(-68) scale(1.2)">${weaponSVG(mel.style, mel.tier)}</g>` : ''}
  ${hairBack}
  <!-- 다리 -->
  <path d="M88,198 L119,198 L114,262 L94,262Z" fill="${U('pa')}"/><path d="M121,198 L152,198 L146,262 L126,262Z" fill="${U('pa')}"/>
  <path d="M94,260 L114,260 L111.5,322 L97,322Z" fill="${U('pa')}"/><path d="M126,260 L146,260 L143,322 L128.5,322Z" fill="${U('pa')}"/>
  <path d="M93,250 L115,250 L113.5,268 L95,268Z M125,250 L147,250 L145,268 L126.5,268Z" fill="#16181d"/>
  <path d="M96,254 h16 M128,254 h16" stroke="${H.accent}" stroke-width="1.2" opacity=".8"/>
  <path d="M104,204 L103,246 M136,204 L137,246" stroke="#000" stroke-opacity=".18"/>
  ${feet}
  ${sec ? `<rect x="83" y="208" width="15" height="27" rx="3" fill="#121418"/><g transform="translate(90,212) rotate(90) scale(.85)">${weaponSVG(sec.style, sec.tier)}</g><path d="M84,214 h13 M84,230 h13" stroke="#2a2e36" stroke-width="2"/>` : ''}
  <path d="M88,176 L152,176 L154,204 L86,204Z" fill="${U('pa')}"/>
  <!-- 몸통 -->
  <path d="M84,86 C96,80 108,79 120,80 C132,79 144,80 156,86 L162,97 L156,132 L150,178 L90,178 L84,132 L78,97Z" fill="${U('su')}"/>
  <path d="M95,104 C104,112 114,113 119,110 M145,104 C136,112 126,113 121,110" stroke="#000" stroke-opacity=".22" stroke-width="1.2" fill="none"/>
  <path d="M108,82 L120,92 L132,82" stroke="${shade(H.suit, -30)}" stroke-width="3" fill="none"/>
  <path d="M120,92 V176" stroke="#000" stroke-opacity=".2"/>
  <path d="M80,98 L92,92 M160,98 L148,92" stroke="${H.accent}" stroke-width="2.4"/>
  <path d="M92,150 C106,156 134,156 148,150" stroke="#000" stroke-opacity=".18" fill="none"/>
  ${armor ? armorSVG(armor.style, armor.tier, H.accent) : ''}
  <rect x="87" y="172" width="66" height="10" rx="2" fill="#121317"/><rect x="114" y="173" width="12" height="8" rx="1.5" fill="#6b7280"/><rect x="117" y="175" width="6" height="4" fill="${H.accent}"/>
  ${util ? `<g transform="translate(101,188) scale(.62)">${weaponSVG(util.style, util.tier)}</g>` : ''}
  <!-- 왼팔 -->
  <ellipse cx="82" cy="95" rx="11" ry="10" fill="${U('su')}"/>
  <path d="M72,93 L91,97 L85,147 L68,144Z" fill="${U('su')}"/>
  <path d="M68,142 L85,146 L77,198 L63,196Z" fill="${U('su')}"/>
  <path d="M67,140 L85,144" stroke="#000" stroke-opacity=".3" stroke-width="2"/>
  ${hand(70, 205)}
  <!-- 목/머리 -->
  <path d="M111,64 L111,82 L129,82 L129,64Z" fill="${U('sk')}"/>
  <path d="M111,70 C116,76 124,76 129,70 L129,74 C124,79 116,79 111,74Z" fill="#000" opacity=".25"/>
  <ellipse cx="103.5" cy="49" rx="3" ry="5.5" fill="${skD}"/><ellipse cx="136.5" cy="49" rx="3" ry="5.5" fill="${skD}"/>
  <path d="M103,44 C103,28 110,22 120,22 C130.5,22 137,28 137,44 C137,52 136,58 133,63 C130,68 125,72 120,72 C115,72 110,68 107,63 C104,58 103,52 103,44Z" fill="${U('fc')}"/>
  <path d="M133,52 C133,60 129,67 122,71 C128,70 134,64 136,54Z" fill="#000" opacity=".16"/>
  <path d="M107,55 C109,61 112,66 116,69" stroke="#000" stroke-opacity=".08" stroke-width="2" fill="none"/>
  <path d="M106.5,42.6 Q111.5,40.3 117,42.2 M123,42.2 Q128.5,40.3 133.5,42.6" stroke="${brow}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
  <path d="M108,47.3 Q112.5,44.3 117,47.1 Q112.5,49.4 108,47.3Z M123,47.1 Q127.5,44.3 132,47.3 Q127.5,49.4 123,47.1Z" fill="#f3efe9"/>
  <circle cx="112.6" cy="47" r="1.75" fill="${H.eye}"/><circle cx="127.4" cy="47" r="1.75" fill="${H.eye}"/>
  <circle cx="112.6" cy="47" r=".8" fill="#0b0b0b"/><circle cx="127.4" cy="47" r=".8" fill="#0b0b0b"/>
  <circle cx="113.2" cy="46.4" r=".45" fill="#fff"/><circle cx="128" cy="46.4" r=".45" fill="#fff"/>
  <path d="M107.6,47 Q112.5,43.6 117.3,46.8 M122.7,46.8 Q127.5,43.6 132.4,47" stroke="#2a1e18" stroke-width="1" fill="none"/>
  <path d="M109,49.6 Q112.5,50.8 116,49.6 M124,49.6 Q127.5,50.8 131,49.6" stroke="${skD}" stroke-width=".6" opacity=".6" fill="none"/>
  <path d="M120.5,47.5 L121.6,56 Q120,57.4 118.5,56.6" stroke="${skD}" stroke-width="1" opacity=".7" fill="none"/>
  <path d="M116.6,57.6 Q118,59 120,58.6 Q122,59 123.4,57.6" stroke="${skD}" stroke-width=".9" fill="none"/>
  <path d="M115.2,63.4 Q117.6,62.4 120,63 Q122.4,62.4 124.8,63.4 Q120,64.4 115.2,63.4Z" fill="#9b5a4c"/>
  <path d="M116,63.8 Q120,66.6 124,63.8" stroke="#b8776a" stroke-width="1.2" fill="none" opacity=".8"/>
  ${hairFront}
  ${helmet ? helmetSVG(helmet.style, helmet.tier, H.accent) : ''}
  <!-- 오른팔 + 주무기 -->
  <ellipse cx="158" cy="95" rx="11" ry="10" fill="${U('su')}"/>
  <path d="M149,97 L168,93 L174,142 L157,146Z" fill="${U('su')}"/>
  <path d="M157,144 L174,141 L172,188 L158,189Z" fill="${U('su')}"/>
  <path d="M156,142 L174,139" stroke="#000" stroke-opacity=".3" stroke-width="2"/>
  ${prim ? `<g transform="translate(166,196) rotate(-12)">${weaponSVG(prim.style, prim.tier)}</g>` : ''}
  ${hand(165, 196)}
  ${opts.label ? `<text x="120" y="356" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">${esc(opts.label)}</text>` : ''}
</svg>`;
}

const cropSVG = (svg, vb) => svg.replace('viewBox="0 0 240 360"', `viewBox="${vb}"`);
function faceSVG(kid) { return cropSVG(heroSVG(kid), '91 16 58 58'); }
function heroPickSVG(id) { return cropSVG(heroSVG({ hero: id, equip: {} }), '62 10 116 200'); }

function itemArtSVG(it) {
  const fake = { hero: 'raven', equip: { [it.slot]: it.id } };
  const defs = heroDefs('ia' + uid(), HEROES.raven);
  const sil = '#3a4166';
  if (['primary', 'secondary', 'melee', 'utility'].includes(it.slot)) {
    const big = it.slot === 'utility' || it.slot === 'secondary' || it.style === 'knuckle' || it.style === 'dagger' ? 1.9 : 1.05;
    const cx = it.slot === 'utility' ? 0 : -18 * big + 4;
    return `<svg viewBox="-60 -40 120 80">${defs}<g transform="translate(${cx},${it.slot === 'utility' ? 0 : 6}) scale(${big})">${weaponSVG(it.style, it.tier)}</g></svg>`;
  }
  if (it.slot === 'helmet') return `<svg viewBox="88 6 64 70">${defs}<path d="M103,44 C103,28 110,22 120,22 C130.5,22 137,28 137,44 C137,52 136,58 133,63 C130,68 125,72 120,72 C115,72 110,68 107,63 C104,58 103,52 103,44Z" fill="${sil}"/>${helmetSVG(it.style, it.tier, '#a78bfa')}</svg>`;
  if (it.slot === 'armor') return `<svg viewBox="58 74 124 112">${defs}<path d="M84,86 C96,80 144,80 156,86 L162,97 L156,132 L150,178 L90,178 L84,132 L78,97Z" fill="${sil}"/>${armorSVG(it.style, it.tier, '#a78bfa')}</svg>`;
  if (it.slot === 'gloves') return cropSVG(heroSVG(fake), '44 178 152 44');
  if (it.slot === 'boots') return cropSVG(heroSVG(fake), '78 288 84 56');
  return '';
}

/* ---- 보스: 위압적인 실사풍 갑옷 거인 (viewBox 0 0 240 260) ---- */
function bossHead(b, id) {
  const E = `filter="url(#${id}g)"`;
  const eyes = (y, rx = 5, ry = 2.4, dx = 10) => `<ellipse cx="${120 - dx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${b.eye}" ${E} transform="rotate(12 ${120 - dx} ${y})"/><ellipse cx="${120 + dx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${b.eye}" ${E} transform="rotate(-12 ${120 + dx} ${y})"/>`;
  switch (b.head) {
    case 'gasmask': return `<path d="M96,54 C94,26 108,15 120,15 C132,15 146,26 144,54 L140,70 L100,70Z" fill="url(#${id}m)"/><path d="M98,34 C110,27 130,27 142,34" stroke="${b.trim}" stroke-width="3" fill="none"/><circle cx="109" cy="46" r="8" fill="#0b0b0b" stroke="#52525b" stroke-width="2"/><circle cx="131" cy="46" r="8" fill="#0b0b0b" stroke="#52525b" stroke-width="2"/><circle cx="109" cy="46" r="5" fill="${b.eye}" opacity=".85" ${E}/><circle cx="131" cy="46" r="5" fill="${b.eye}" opacity=".85" ${E}/><path d="M110,56 L130,56 L135,76 L105,76Z" fill="#27272a"/><path d="M112,62 h16 M111,67 h18 M110,72 h20" stroke="#52525b" stroke-width="1.5"/><circle cx="101" cy="72" r="7" fill="#3f3f46" stroke="#18181b" stroke-width="2"/><circle cx="139" cy="72" r="7" fill="#3f3f46" stroke="#18181b" stroke-width="2"/>`;
    case 'mutant': return `<path d="M97,50 C95,24 110,14 123,15 C138,16 147,30 143,52 C141,68 132,78 120,79 C107,78 99,67 97,50Z" fill="url(#${id}s)"/><path d="M104,30 q6,10 2,20 M138,34 q-8,8 -4,18 M114,20 q4,8 0,14" stroke="${b.trim}" stroke-width="1.4" fill="none" ${E} opacity=".8"/>${eyes(46, 6, 2.6, 11)}<path d="M106,64 Q120,58 134,64 L132,70 Q120,74 108,70Z" fill="#1a0f0a"/><path d="M109,64 l3,5 l3,-5 l3,6 l3,-6 l3,6 l3,-6 l3,5 l3,-5" stroke="#e7e5d8" stroke-width="1.4" fill="none"/>`;
    case 'skull': return `<path d="M96,40 C96,18 110,10 120,10 C130,10 144,18 144,40 L142,48 L98,48Z" fill="url(#${id}m)"/><path d="M120,0 L120,22" stroke="${b.trim}" stroke-width="4"/><path d="M100,44 C99,30 108,22 120,22 C132,22 141,30 140,44 C140,56 136,62 132,64 L130,74 L110,74 L108,64 C104,62 100,56 100,44Z" fill="#d6d3d1"/><path d="M100,44 C110,40 130,40 140,44" stroke="#78716c" stroke-width="1" fill="none"/><ellipse cx="111" cy="49" rx="7" ry="6" fill="#0c0a09"/><ellipse cx="129" cy="49" rx="7" ry="6" fill="#0c0a09"/><circle cx="111" cy="49" r="2.6" fill="${b.eye}" ${E}/><circle cx="129" cy="49" r="2.6" fill="${b.eye}" ${E}/><path d="M118,56 l2,5 l2,-5z" fill="#0c0a09"/><path d="M111,66 h18 M113,66 v7 M117,66 v8 M121,66 v8 M125,66 v8 M129,66 v7" stroke="#44403c" stroke-width="1.2"/>`;
    case 'golem': return `<path d="M99,42 L108,20 L132,18 L143,38 L141,64 L125,76 L104,72Z" fill="url(#${id}m)"/><path d="M108,20 L116,40 L132,18 M99,42 L116,40 L141,64 M116,40 L125,76" stroke="#1c0f0a" stroke-width="1.2" fill="none"/><path d="M110,30 l6,10 l12,-4 M104,58 l12,4 l6,10" stroke="${b.trim}" stroke-width="1.8" fill="none" ${E}/>${eyes(48, 6, 2.2, 11)}<path d="M108,64 L132,62" stroke="${b.trim}" stroke-width="2.5" ${E}/>`;
    case 'wolf': return `<path d="M100,34 L95,6 L114,24Z M140,34 L145,6 L126,24Z" fill="url(#${id}s)"/><path d="M101,28 L99,14 L109,24Z M139,28 L141,14 L131,24Z" fill="#1e293b"/><path d="M97,46 C97,27 108,19 120,19 C132,19 143,27 143,46 L137,62 L129,82 L111,82 L103,62Z" fill="url(#${id}s)"/><path d="M110,56 L130,56 L127,82 L113,82Z" fill="${shade(b.skin, 40)}"/><ellipse cx="120" cy="60" rx="5.5" ry="3.5" fill="#0b0b0b"/><path d="M114,76 l2,7 l2,-6 M126,76 l-2,7 l-2,-6" fill="#f1f5f9"/><path d="M98,46 l-6,10 l8,-2 M142,46 l6,10 l-8,-2" fill="${shade(b.skin, -20)}"/>${eyes(44, 5, 2.2, 10)}<path d="M104,38 l10,4 M136,38 l-10,4" stroke="#0f172a" stroke-width="2"/>`;
    case 'mech': return `<path d="M100,28 L140,28 L147,46 L140,70 L100,70 L93,46Z" fill="url(#${id}m)"/><path d="M102,42 L138,42 L136,52 L104,52Z" fill="#0b0b0b"/><path d="M106,45 L134,45 L133,49 L107,49Z" fill="${b.eye}" ${E}/><circle cx="120" cy="47" r="3" fill="#fff" ${E}/><path d="M104,58 h32 M106,62 h28 M108,66 h24" stroke="#1f2937" stroke-width="1.5"/><path d="M136,28 L140,10" stroke="${b.trim}" stroke-width="2.5"/><circle cx="140" cy="9" r="2.5" fill="${b.eye}" ${E}/><path d="M93,46 L86,44 L86,56 L95,56" fill="#27272a"/><path d="M147,46 L154,44 L154,56 L145,56" fill="#27272a"/>`;
    case 'squid': return `${[100, 108, 116, 124, 132, 140].map((x, i) => `<path d="M${x},62 C${x + (i % 2 ? 6 : -6)},80 ${x + (i % 2 ? -8 : 8)},92 ${x + (i % 2 ? 2 : -2)},${104 + (i % 3) * 6}" stroke="url(#${id}s)" stroke-width="${7 - Math.abs(i - 2.5)}" stroke-linecap="round" fill="none"/>`).join('')}<path d="M97,48 C95,22 110,12 120,12 C130,12 145,22 143,48 C143,60 134,68 120,68 C106,68 97,60 97,48Z" fill="url(#${id}s)"/><path d="M104,24 q16,-8 32,0" stroke="${b.trim}" stroke-width="1.2" fill="none" opacity=".7"/>${eyes(46, 5.5, 2.4, 11)}`;
    case 'knight': return `<path d="M120,14 C110,4 112,-8 120,-14 C126,-4 132,2 120,14Z" fill="${b.trim}" opacity=".9"/><path d="M97,58 C95,26 108,14 120,14 C132,14 145,26 143,58 L136,76 L104,76Z" fill="url(#${id}m)"/><path d="M104,44 H136 V49 H123 V68 H117 V49 H104Z" fill="#0b0b0b"/><path d="M106,45.5 H134 V47.5 H106Z" fill="${b.eye}" ${E}/><path d="M97,40 L80,22 L84,40 L74,34 L96,52Z M143,40 L160,22 L156,40 L166,34 L144,52Z" fill="${b.trim}"/><path d="M120,14 V42" stroke="${b.trim}" stroke-width="2"/>`;
    case 'hood': return `<path d="M90,78 C86,40 103,10 120,8 C137,10 154,40 150,78 C142,66 132,62 120,62 C108,62 98,66 90,78Z" fill="url(#${id}m)"/><path d="M98,72 C100,44 108,30 120,28 C132,30 140,44 142,72Z" fill="#050507"/>${eyes(52, 4, 1.8, 8)}<path d="M120,8 C126,30 128,50 120,62" stroke="${b.trim}" stroke-width="1" opacity=".5" fill="none"/>`;
    case 'dragon': return `<path d="M101,32 C86,20 80,4 86,-8 C92,8 102,16 110,24Z M139,32 C154,20 160,4 154,-8 C148,8 138,16 130,24Z" fill="#e7e5e4"/><path d="M96,44 C96,26 108,18 120,18 C132,18 144,26 144,44 L140,60 L131,88 L109,88 L100,60Z" fill="url(#${id}s)"/><path d="M104,32 l8,6 l8,-6 l8,6 l8,-6" stroke="${shade(b.skin, -35)}" stroke-width="1.2" fill="none"/><path d="M109,66 L131,66 L128,88 L112,88Z" fill="${shade(b.skin, -20)}"/><ellipse cx="114" cy="72" rx="2" ry="1.2" fill="#000"/><ellipse cx="126" cy="72" rx="2" ry="1.2" fill="#000"/><path d="M111,82 l2,8 l2,-7 M129,82 l-2,8 l-2,-7 M118,86 l2,5 l2,-5" fill="#f5f5f4"/>${eyes(46, 6, 2.4, 11)}<path d="M101,40 l12,4 M139,40 l-12,4" stroke="#000" stroke-width="2.2"/>`;
    default: return '';
  }
}

function bossSVG(b, L) {
  const id = 'b' + uid();
  const sc = 1 + Math.min(0.2, (L - 1) * 0.015);
  const ar = b.armor, tr = b.trim, skin = b.skin || ar;
  const organic = !!b.organic, rock = !!b.rock;
  const body = organic ? `url(#${id}s)` : `url(#${id}m)`;
  const mir = (d) => d; // 좌우 대칭 경로는 직접 기술
  const spikeCol = b.head === 'skull' || b.head === 'dragon' ? '#e7e5e4' : tr;
  const wings = b.wings ? `<g opacity=".95"><path d="M80,88 C44,52 18,42 4,18 C16,58 8,92 20,124 C28,110 38,114 44,128 C50,116 60,118 68,130Z" fill="${shade(b.wings, -10)}" stroke="${shade(b.wings, 40)}" stroke-width="1.5"/><path d="M80,88 L20,124 M80,88 L44,128 M80,88 L68,130" stroke="${shade(b.wings, 40)}" stroke-width="1.2"/><path d="M160,88 C196,52 222,42 236,18 C224,58 232,92 220,124 C212,110 202,114 196,128 C190,116 180,118 172,130Z" fill="${shade(b.wings, -10)}" stroke="${shade(b.wings, 40)}" stroke-width="1.5"/><path d="M160,88 L220,124 M160,88 L196,128 M160,88 L172,130" stroke="${shade(b.wings, 40)}" stroke-width="1.2"/></g>` : '';
  const cape = b.cape ? `<path d="M74,84 L166,84 L194,254 Q120,242 46,254Z" fill="url(#${id}c)"/><path d="M96,110 L86,250 M120,110 L120,244 M144,110 L156,250" stroke="#000" stroke-opacity=".3" stroke-width="2"/>` : '';
  const legs = b.robe
    ? `<path d="M80,150 L160,150 L186,254 L54,254Z" fill="url(#${id}m)"/><path d="M58,246 L182,246" stroke="${tr}" stroke-width="3"/><path d="M100,160 L90,250 M140,160 L150,250 M120,160 V250" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`
    : `<path d="M86,166 L117,166 L113,212 L90,212Z M123,166 L154,166 L150,212 L127,212Z" fill="${body}"/>
       <path d="M88,210 L114,210 L112,246 L84,248Z M126,210 L152,210 L156,248 L128,246Z" fill="${body}" stroke="#000" stroke-opacity=".35"/>
       <ellipse cx="101" cy="212" rx="13" ry="9" fill="${body}" stroke="${tr}" stroke-width="1.5"/><ellipse cx="139" cy="212" rx="13" ry="9" fill="${body}" stroke="${tr}" stroke-width="1.5"/>
       <path d="M78,246 L114,243 L117,255 L74,255Z M126,243 L162,246 L166,255 L123,255Z" fill="${shade(ar, -25)}"/>`;
  const chest = organic
    ? `<path d="M74,80 C96,70 144,70 166,80 L160,122 L152,156 L88,156 L80,122Z" fill="${body}"/><path d="M86,92 C100,100 116,100 119,90 M154,92 C140,100 124,100 121,90 M100,116 h40 M102,130 h36 M104,144 h32 M120,100 V156" stroke="#000" stroke-opacity=".28" stroke-width="1.6" fill="none"/><path d="M90,100 q10,20 4,40 M150,104 q-8,18 -2,38" stroke="${tr}" stroke-width="1.4" fill="none" filter="url(#${id}g)" opacity=".8"/>`
    : `<path d="M74,80 C96,70 144,70 166,80 L160,122 L152,156 L88,156 L80,122Z" fill="${body}"/>
       <path d="M84,86 C100,80 116,82 119,84 L118,120 C104,122 92,118 86,112Z M156,86 C140,80 124,82 121,84 L122,120 C136,122 148,118 154,112Z" fill="${body}" stroke="#000" stroke-opacity=".4"/>
       <path d="M88,88 C100,84 110,84 116,86 M152,88 C140,84 130,84 124,86" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/>
       ${[124, 135, 146].map((y) => `<rect x="${98 + (y - 124) / 6}" y="${y}" width="${44 - (y - 124) / 3}" height="9" rx="2" fill="${shade(ar, -20)}" stroke="#000" stroke-opacity=".4"/>`).join('')}
       <circle cx="120" cy="104" r="6" fill="${b.eye}" filter="url(#${id}g)"/><circle cx="120" cy="104" r="9" fill="none" stroke="${tr}" stroke-width="2"/>
       ${rock ? `<path d="M90,96 l14,10 l-4,14 l12,8 M150,92 l-10,14 l6,12 M100,140 l14,6 l14,-6" stroke="${tr}" stroke-width="2" fill="none" filter="url(#${id}g)"/>` : ''}`;
  const pauld = `<path d="M50,98 C46,74 66,62 92,74 L88,98 C76,92 62,94 50,98Z M190,98 C194,74 174,62 148,74 L152,98 C164,92 178,94 190,98Z" fill="${body}" stroke="${tr}" stroke-width="2"/>
       <path d="M56,80 C66,72 78,70 88,74 M184,80 C174,72 162,70 152,74" stroke="#fff" stroke-opacity=".3" stroke-width="1.5" fill="none"/>
       ${b.head === 'hood' || b.head === 'squid' ? '' : `<path d="M58,78 L44,54 L68,70Z M74,70 L68,44 L84,66Z M182,78 L196,54 L172,70Z M166,70 L172,44 L156,66Z" fill="${spikeCol}"/>`}`;
  const arms = `<path d="M58,94 L82,98 L78,140 L58,136Z M158,98 L182,94 L184,136 L162,140Z" fill="${organic ? body : `url(#${id}s)`}"/>
       <path d="M55,134 L80,138 L76,184 L51,180Z" fill="${body}" stroke="#000" stroke-opacity=".35"/>
       ${b.weapon === 'cannon' ? '' : `<path d="M162,136 L187,132 L191,176 L166,180Z" fill="${body}" stroke="#000" stroke-opacity=".35"/>`}
       <ellipse cx="63" cy="190" rx="13" ry="12" fill="${shade(organic ? skin : ar, -15)}"/>`;
  const W = {
    greatsword: `<path d="M173,178 L183,178 L186,30 L178,10 L170,30Z" fill="url(#${id}st)"/><path d="M178,32 L178,172" stroke="#475569" stroke-width="1.2"/><rect x="160" y="174" width="36" height="7" rx="2" fill="${tr}"/><rect x="174" y="181" width="8" height="18" fill="#1c1917"/>`,
    axe: `<path d="M178,252 L182,36" stroke="#3f2a1d" stroke-width="7" stroke-linecap="round"/><path d="M181,50 C212,36 226,70 216,104 C206,90 194,88 181,92Z" fill="url(#${id}st)" stroke="${tr}" stroke-width="1.5"/><path d="M181,50 C170,44 160,56 164,70 C170,66 176,66 181,68Z" fill="url(#${id}st)"/>`,
    cannon: `<path d="M158,132 L194,128 L198,202 L156,204Z" fill="url(#${id}m)" stroke="#000" stroke-opacity=".4"/><path d="M160,150 h36 M160,166 h37 M159,182 h38" stroke="#111" stroke-width="2"/><ellipse cx="177" cy="204" rx="16" ry="6" fill="#0b0b0b"/><ellipse cx="177" cy="204" rx="9" ry="3.5" fill="${b.eye}" filter="url(#${id}g)"/>`,
    trident: `<path d="M178,252 L180,30" stroke="#0f766e" stroke-width="6" stroke-linecap="round"/><path d="M164,46 L166,18 L170,40 L176,40 L180,10 L184,40 L190,40 L194,18 L196,46Z" fill="url(#${id}st)" stroke="${tr}" stroke-width="1.5"/>`,
    staff: `<path d="M176,254 L182,40" stroke="#27272a" stroke-width="6" stroke-linecap="round"/><path d="M170,46 C172,26 192,26 194,46" stroke="${tr}" stroke-width="3" fill="none"/><circle cx="182" cy="34" r="10" fill="${b.eye}" filter="url(#${id}g)"/><circle cx="182" cy="34" r="16" fill="${b.eye}" opacity=".2"/>`,
    spear: `<path d="M176,254 L184,20" stroke="#78350f" stroke-width="5" stroke-linecap="round"/><path d="M184,0 L192,28 L184,36 L176,28Z" fill="url(#${id}st)"/><path d="M196,8 l-8,14 l10,-2 l-8,16" stroke="${b.eye}" stroke-width="2" fill="none" filter="url(#${id}g)"/>`,
    claws: `<path d="M170,184 C178,204 186,214 196,220 M176,182 C186,198 196,206 206,208 M180,176 C192,186 202,190 212,190" stroke="#e7e5d8" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M50,190 C42,208 36,216 26,222 M56,194 C52,210 48,220 40,228" stroke="#e7e5d8" stroke-width="3" stroke-linecap="round" fill="none"/>`,
    fists: `<ellipse cx="179" cy="186" rx="17" ry="16" fill="url(#${id}m)"/><path d="M168,186 l10,-6 l10,8" stroke="${tr}" stroke-width="2" fill="none" filter="url(#${id}g)"/>`,
  }[b.weapon] || '';
  const embers = Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 53) % 230 + 5}" cy="${(i * 97) % 200 + 30}" r="${(i % 3) * 0.6 + 0.8}" fill="${b.aura}" opacity="${0.3 + (i % 4) * 0.15}"/>`).join('');
  return `<svg viewBox="-6 -26 252 290" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}m" x1="0" x2="1"><stop offset="0" stop-color="${shade(ar, 55)}"/><stop offset=".35" stop-color="${ar}"/><stop offset="1" stop-color="${shade(ar, -35)}"/></linearGradient>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="${shade(skin, 40)}"/><stop offset=".4" stop-color="${skin}"/><stop offset="1" stop-color="${shade(skin, -35)}"/></linearGradient>
      <linearGradient id="${id}st" x1="0" x2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset=".5" stop-color="#cbd5e1"/><stop offset="1" stop-color="#64748b"/></linearGradient>
      <linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(b.cape || '#111', 20)}"/><stop offset="1" stop-color="${shade(b.cape || '#111', -25)}"/></linearGradient>
      <radialGradient id="${id}au" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="${b.aura}" stop-opacity=".45"/><stop offset="1" stop-color="${b.aura}" stop-opacity="0"/></radialGradient>
      <filter id="${id}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="x"/><feMerge><feMergeNode in="x"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <ellipse cx="120" cy="140" rx="118" ry="124" fill="url(#${id}au)"/>
    <ellipse cx="120" cy="254" rx="90" ry="8" fill="#000" opacity=".5"/>
    <g transform="translate(120,256) scale(${sc}) translate(-120,-256)">
      ${wings}${cape}${legs}${chest}
      <path d="M86,152 L154,152 L156,166 L84,166Z" fill="#141416"/><rect x="112" y="152" width="16" height="14" rx="2" fill="${tr}"/>
      ${b.robe ? '' : `<path d="M88,164 L106,164 L104,192 L90,188Z M134,164 L152,164 L150,188 L136,192Z" fill="${body}" stroke="#000" stroke-opacity=".4"/>`}
      ${arms}${W}${pauld}
      <path d="M108,62 L132,62 L134,82 L106,82Z" fill="${shade(organic ? skin : ar, -30)}"/>
      ${bossHead(b, id)}
    </g>
    ${embers}
  </svg>`;
}

/* =====================================================================
   축하 효과: 캔버스 꽃가루/색종이/불꽃놀이 + 사운드
   ===================================================================== */
const FX = (() => {
  let cv, ctx, parts = [], raf = null, W = 0, H = 0;
  const COLORS = ['#f43f5e', '#f59e0b', '#fde047', '#22c55e', '#06b6d4', '#6366f1', '#a855f7', '#ec4899', '#ffffff'];
  const PETAL = ['#fbcfe8', '#f9a8d4', '#fda4af', '#fff1f2', '#fde68a', '#f5d0fe'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function ensure() {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; document.body.appendChild(cv); ctx = cv.getContext('2d'); addEventListener('resize', size); }
    size(); cv.style.display = 'block';
  }
  function size() { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function start() { if (!raf) raf = requestAnimationFrame(loop); }
  function burst(x, y, n = 120, power = 9) {
    ensure();
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(power * 0.3, power);
      parts.push({ k: 'c', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, r: rnd(0, 6), vr: rnd(-.3, .3), w: rnd(6, 11), h: rnd(3, 6), c: pick(COLORS), life: rnd(120, 200) });
    }
    start();
  }
  function cannons() {
    ensure();
    for (const side of [0, 1]) {
      for (let i = 0; i < 110; i++) {
        const a = side ? rnd(-2.4, -1.9) : rnd(-1.25, -0.75), v = rnd(10, 20);
        parts.push({ k: 'c', x: side ? W : 0, y: H, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(0, 6), vr: rnd(-.3, .3), w: rnd(6, 12), h: rnd(3, 6), c: pick(COLORS), life: rnd(160, 240) });
      }
    }
    start();
  }
  function petals(n = 90) {
    ensure();
    for (let i = 0; i < n; i++) parts.push({ k: 'p', x: rnd(0, W), y: rnd(-H * 0.8, -10), vx: rnd(-.6, .6), vy: rnd(1.2, 2.6), r: rnd(0, 6), vr: rnd(-.05, .05), s: rnd(5, 10), c: pick(PETAL), ph: rnd(0, 6), life: 420 });
    start();
  }
  function rockets(n = 6) {
    ensure();
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        parts.push({ k: 'r', x: rnd(W * 0.15, W * 0.85), y: H + 10, vx: rnd(-1, 1), vy: rnd(-13, -10), ty: rnd(H * 0.12, H * 0.4), c: pick(COLORS), life: 200 });
        start(); sfx('whoosh');
      }, i * 380);
    }
  }
  function explode(x, y, c) {
    sfx('boom');
    const n = 70;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, v = rnd(2.5, 6);
      parts.push({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: Math.random() < .25 ? '#fff' : c, life: rnd(50, 80), max: 80 });
    }
  }
  function loop() {
    ctx.clearRect(0, 0, W, H);
    const next = [];
    for (const p of parts) {
      p.life--;
      if (p.k === 'c') { p.vy += 0.28; p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr; }
      else if (p.k === 'p') { p.ph += 0.05; p.x += p.vx + Math.sin(p.ph) * 1.1; p.y += p.vy; p.r += p.vr; }
      else if (p.k === 'r') { p.x += p.vx; p.y += p.vy; p.vy += 0.12; if (p.y <= p.ty || p.vy >= -1) { explode(p.x, p.y, p.c); p.life = 0; } }
      else if (p.k === 's') { p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.06; p.x += p.vx; p.y += p.vy; }
      if (p.life <= 0 || p.y > H + 40) continue;
      next.push(p);
      ctx.save();
      if (p.k === 'c') { ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); }
      else if (p.k === 'p') { ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(-p.s * .3, 0, p.s * .3, p.s * .15, 0, 0, Math.PI * 2); ctx.fill(); }
      else if (p.k === 'r') { ctx.fillStyle = '#fff'; ctx.shadowColor = p.c; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); }
      else if (p.k === 's') { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c; ctx.shadowColor = p.c; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    parts = next;
    if (parts.length) raf = requestAnimationFrame(loop); else { raf = null; cv.style.display = 'none'; }
  }
  return { burst, cannons, petals, rockets };
})();

let AC = null;
function sfx(type) {
  if (!S || !S.settings.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const t0 = AC.currentTime;
    const tone = (f, t, d, wave = 'triangle', vol = 0.18) => {
      const o = AC.createOscillator(), g = AC.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t0 + t);
      g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(vol, t0 + t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t0 + t + d);
      o.connect(g).connect(AC.destination); o.start(t0 + t); o.stop(t0 + t + d + 0.05);
    };
    const noise = (t, d, vol = 0.3, freq = 800) => {
      const len = AC.sampleRate * d, buf = AC.createBuffer(1, len, AC.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
      s.buffer = buf; s.connect(f).connect(g).connect(AC.destination); s.start(t0 + t);
    };
    if (type === 'tick') { tone(880, 0, .08); tone(1320, .06, .12); }
    else if (type === 'buy') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .07, .2, 'square', .08)); }
    else if (type === 'nope') { tone(220, 0, .15, 'sawtooth', .08); tone(180, .12, .2, 'sawtooth', .08); }
    else if (type === 'fanfare') { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .12, .3, 'square', .09)); [523, 659, 784, 1047].forEach((f) => tone(f, .75, 1.1, 'triangle', .1)); }
    else if (type === 'boom') noise(0, .6, .35, 900);
    else if (type === 'whoosh') noise(0, .35, .08, 3000);
    else if (type === 'hit') { noise(0, .15, .3, 1800); tone(140, 0, .12, 'square', .1); }
    else if (type === 'bosshit') { noise(0, .3, .4, 500); tone(90, 0, .3, 'sawtooth', .12); }
    else if (type === 'lose') { [392, 349, 311, 262].forEach((f, i) => tone(f, i * .22, .4, 'triangle', .12)); }
  } catch (e) { /* 소리 미지원 */ }
}
const vibrate = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };

function celebrate(emoji, t1, t2, huge) {
  sfx('fanfare'); vibrate([60, 40, 60, 40, 160]);
  FX.cannons(); FX.petals(huge ? 140 : 80); if (huge) FX.rockets(7);
  const el = document.createElement('div');
  el.className = 'celebrate';
  el.innerHTML = `<div class="msg"><span class="em">${emoji}</span><div class="t1">${esc(t1)}</div><div class="t2">${esc(t2)}</div></div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3700);
}
function coinFly(el, text) {
  const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  const d = document.createElement('div'); d.className = 'coinfly'; d.textContent = text;
  d.style.left = r.left + r.width / 2 - 30 + 'px'; d.style.top = r.top - 10 + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
  sfx('buy');
}
function toast(msg) { const d = document.createElement('div'); d.textContent = msg; $('#toast').appendChild(d); setTimeout(() => d.remove(), 2500); }
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="box">${html}</div>`; m.hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }

/* =====================================================================
   화면 렌더링
   ===================================================================== */
const curKid = () => S.kids[S.view];

function header() {
  const k = curKid(); const st = stats(k);
  return `
  <div class="top">
    <div class="face">${faceSVG(k)}</div>
    <div class="grow">
      <div class="name">${esc(k.name)} <span class="sub" style="font-size:12px">· ${HEROES[k.hero].name}</span></div>
      <div class="row" style="gap:6px;margin-top:3px"><span class="pill gold">🪙 ${k.coins}</span><span class="pill">⚔️ 전투력 ${st.cp}</span><span class="pill lv">팀 Lv.${S.team.level}</span></div>
    </div>
  </div>
  <div class="kidswitch">${['k1', 'k2'].map((id) => `<button class="${S.view === id ? 'on' : ''}" data-act="view" data-k="${id}">${esc(S.kids[id].name)}${S.me === id ? ' (나)' : ''}</button>`).join('')}</div>`;
}

function sessionRow(kid, date, s, editable) {
  const ds = ymd(date);
  const att = isDone(kid, ds, s.id + ':att'); const hw = s.hw && isDone(kid, ds, s.id + ':hw');
  const all = att && (!s.hw || hw);
  const btn = (key, done, icon, label) => `<button class="chk ${done ? 'done' : ''} ${editable ? '' : 'locked'}" data-act="chk" data-k="${kid.id}" data-d="${ds}" data-key="${key}"><span class="i">${done ? '✅' : icon}</span>${label}</button>`;
  return `<div class="sess ${all ? 'alldone' : ''}">
    <div class="time">${s.start}<small>~${s.end}</small></div>
    <div class="grow"><div class="ac"><span class="emoji">${s.emoji || '📚'}</span> ${esc(s.name)}</div>
      <div class="sub">${s.hw ? '📝 ' + prevSessionName(kid, date, s) : '숙제 없음'}</div></div>
    <div class="checks">${btn(s.id + ':att', att, '🏫', '출석')}${s.hw ? btn(s.id + ':hw', hw, '📝', '숙제') : ''}</div>
  </div>`;
}

function renderHome() {
  const k = curKid(); const today = now(); const tmr = addDays(today, 1);
  const editable = canEdit(k.id);
  const todaySess = sessionsOn(k, today); const tmrSess = sessionsOn(k, tmr);
  const dp = dayProgress(k, today);
  const ws = weekStart(today);
  const R = readiness(); const boss = bossInfo();
  const daysToSun = (7 - today.getDay()) % 7;
  const unused = S.team.rewards.filter((r) => !r.used);
  return `${header()}
  <div class="card">
    <div class="dayhead"><span class="big">📅 오늘</span><span class="sub">${md(today)} (${DAYS[today.getDay()]})</span>
      <span class="grow"></span>${dp.total ? `<span class="pill ${dp.done === dp.total ? 'gold' : ''}">${dp.done}/${dp.total}</span>` : ''}</div>
    ${dp.total ? `<div class="bar" style="margin-bottom:10px"><i style="width:${(dp.done / dp.total) * 100}%"></i></div>` : ''}
    ${todaySess.length ? todaySess.map((s) => sessionRow(k, today, s, editable)).join('') : `<div class="empty">🎈 오늘은 학원이 없는 날!<br>푹 쉬고 내일 숙제를 미리 챙겨요</div>`}
    ${dp.total && dp.done === dp.total ? `<div class="verdict ok">🎉 오늘 미션 완료! 정말 멋져요</div>` : dp.total ? `<div class="sub mt">✔️ 하나 체크할 때마다 출석 +${COIN.att}, 숙제 +${COIN.hw} · 다 하면 보너스 +${COIN.day} 🪙</div>` : ''}
  </div>

  <div class="card">
    <div class="dayhead"><span class="big">🌙 내일</span><span class="sub">${md(tmr)} (${DAYS[tmr.getDay()]})</span></div>
    ${tmrSess.length ? tmrSess.map((s) => `<div class="sess"><div class="time">${s.start}<small>~${s.end}</small></div><div class="grow"><div class="ac"><span class="emoji">${s.emoji || '📚'}</span> ${esc(s.name)}</div></div></div>`).join('') : `<div class="empty">내일은 학원 없음 😎</div>`}
    ${tmrSess.some((s) => s.hw) ? `<div class="hwtip">📝 <b>오늘 밤 할 숙제:</b> ${tmrSess.filter((s) => s.hw).map((s) => esc(s.name)).join(', ')} — 내일 체크하면 코인!</div>` : ''}
  </div>

  <div class="card">
    <h2>🗓️ 이번 주 <span class="right">${weekProgress(k, today).done}/${weekProgress(k, today).total} 완료</span></h2>
    <div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = addDays(ws, i); const p = dayProgress(k, d);
      const isT = ymd(d) === ymd(today); const full = p.total && p.done === p.total;
      const icon = i === 6 ? (S.team.results[ymd(ws)] === 'win' ? '🏆' : '👹') : !p.total ? '·' : full ? '⭐' : d < addDays(today, 0) && !isT ? '❌' : `${p.done}/${p.total}`;
      return `<div class="d ${isT ? 'today' : ''} ${full ? 'full' : ''}" ${parentOn() ? `data-act="pastday" data-d="${ymd(d)}"` : ''}>${DAYS[d.getDay()]}<b style="${icon.length > 2 ? 'font-size:12px' : ''}">${icon}</b></div>`;
    }).join('')}</div>
    ${parentOn() ? `<div class="sub mt">👨‍👩‍👧 부모 모드: 요일을 누르면 지난 기록을 고칠 수 있어요</div>` : ''}
  </div>

  <div class="card" data-act="tab" data-t="boss">
    <h2>👹 일요일 보스 레이드 <span class="right">${daysToSun === 0 ? '오늘 결전!' : `D-${daysToSun}`}</span></h2>
    <div class="row"><div style="width:84px;flex:none">${bossSVG(boss, boss.L)}</div>
      <div class="grow"><b>${esc(boss.name)}</b> <span class="pill lv">Lv.${boss.L}</span>
        <div class="sub mt">${esc(S.kids.k1.name)} ${Math.round(R.p1.rate * 100)}%</div><div class="bar"><i style="width:${R.p1.rate * 100}%"></i></div>
        <div class="sub" style="margin-top:4px">${esc(S.kids.k2.name)} ${Math.round(R.p2.rate * 100)}%</div><div class="bar"><i style="width:${R.p2.rate * 100}%"></i></div>
      </div></div>
    <div class="verdict ${R.ok ? 'ok' : 'no'}">${R.ok ? '⚡ 두 히어로 완벽 각성! 보스를 이길 수 있어요' : '🛡️ 둘이 함께 모든 과업을 끝내야 이길 수 있어요'}</div>
  </div>
  ${unused.length ? `<div class="card"><h2>🎮 게임 보너스 쿠폰</h2>${unused.map(voucherHTML).join('')}</div>` : ''}`;
}

function voucherHTML(r) {
  return `<div class="voucher ${r.used ? 'used' : ''}"><span class="big">🎮</span><div class="grow"><b>게임 +${r.minutes}분</b> · ${esc(S.kids[r.kid] ? S.kids[r.kid].name : '')}<div class="sub">${r.week} 주 보스 ${esc(r.boss || '')} 처치 보상</div></div>
    ${r.used ? '<span class="sub">사용 완료</span>' : `<button class="btn sm gold" data-act="usevoucher" data-id="${r.id}">사용</button>`}</div>`;
}

function renderHero() {
  const k = curKid(); const st = stats(k); const H = HEROES[k.hero];
  return `${header()}
  <div class="herostage">${heroSVG(k)}</div>
  <div class="center mt"><b style="font-size:18px">${H.name}</b> <span class="sub">· ${H.role}</span></div>
  <div class="stats"><div>공격<b>${st.atk}</b></div><div>방어<b>${st.def}</b></div><div>체력<b>${st.hp}</b></div><div>전투력<b style="color:var(--gold)">${st.cp}</b></div></div>
  <div class="card"><h2>🎒 장비 <span class="right">누르면 장착/해제</span></h2>
    <div class="slots">${SLOTS.map(([slot, label, ic]) => { const it = ITEM[k.equip[slot]]; return `<div class="slot ${it ? 'has t-' + it.tier : ''}">${it ? itemArtSVG(it) : `<div style="font-size:26px;height:44px;line-height:44px;opacity:.35">${ic}</div>`}<div>${it ? esc(it.name) : label}</div></div>`; }).join('')}</div>
  </div>
  <div class="card"><h2>📦 보유 아이템 (${k.owned.length})</h2>
    ${k.owned.length ? `<div class="items">${k.owned.map((id) => ITEM[id]).filter(Boolean).map((it) => `
      <div class="item t-${it.tier}"><div class="art">${itemArtSVG(it)}</div><div class="nm">${esc(it.name)}</div><div class="st">${statText(it)}</div>
      <button class="btn sm ${k.equip[it.slot] === it.id ? 'primary' : ''}" data-act="equip" data-id="${it.id}">${k.equip[it.slot] === it.id ? '장착중 ✓' : '장착'}</button></div>`).join('')}</div>`
      : `<div class="empty">아직 맨몸이에요! 💪<br>과업을 완료해 코인을 모으고 상점에서 장비를 사보세요</div>`}
  </div>
  <button class="btn block" data-act="pickhero">🧑‍🚀 히어로 바꾸기</button>`;
}

const statText = (it) => [it.atk && `공격+${it.atk}`, it.def && `방어+${it.def}`, it.hp && `체력+${it.hp}`].filter(Boolean).join(' · ');
let shopCat = 'primary';
function renderShop() {
  const k = curKid();
  const list = ITEMS.filter((i) => i.slot === shopCat);
  return `${header()}
  <div class="cats">${SLOTS.map(([s, l, ic]) => `<button class="${shopCat === s ? 'on' : ''}" data-act="cat" data-c="${s}">${ic} ${l}</button>`).join('')}</div>
  <div class="items">${list.map((it) => {
    const own = k.owned.includes(it.id); const can = k.coins >= it.price;
    return `<div class="item t-${it.tier}"><div class="art">${itemArtSVG(it)}</div>
      <div class="tier">${TIER[it.tier]}</div><div class="nm">${esc(it.name)}</div><div class="st">${statText(it)}</div>
      ${own ? `<button class="btn sm ${k.equip[it.slot] === it.id ? 'primary' : ''}" data-act="equip" data-id="${it.id}">${k.equip[it.slot] === it.id ? '장착중 ✓' : '보유 · 장착'}</button>`
        : `<button class="btn sm ${can ? 'gold' : ''}" data-act="buy" data-id="${it.id}" ${can ? '' : 'style="opacity:.6"'}>🪙 ${it.price}</button>`}
    </div>`;
  }).join('')}</div>
  <p class="sub center mt">💡 공격력이 높을수록 보스에게 큰 피해! 방어·체력도 전투력에 더해져요.</p>`;
}

function renderBoss() {
  const boss = bossInfo(); const R = readiness(); const today = now();
  const isSun = today.getDay() === 0; const wk = weekKey(today); const res = S.team.results[wk];
  const k1 = S.kids.k1, k2 = S.kids.k2;
  return `
  <div class="card"><h2>👹 주간 보스 <span class="right">팀 Lv.${S.team.level} · 연속 ${S.team.streak}주 🔥</span></h2>
    <div class="arena" id="arena">
      <div class="ground"></div>
      <div class="unit h1" id="u1"><div class="uhp"><div class="bar hero"><i id="hp1" style="width:100%"></i></div></div>${heroSVG(k1)}</div>
      <div class="unit h2" id="u2"><div class="uhp"><div class="bar hero"><i id="hp2" style="width:100%"></i></div></div>${heroSVG(k2)}</div>
      <div class="unit boss" id="ub"><div class="uhp"><div class="bar hp"><i id="hpb" style="width:100%"></i></div></div>${bossSVG(boss, boss.L)}</div>
      <div class="flashbang" id="flash"></div>
    </div>
    <div class="center mt"><b style="font-size:18px">${esc(boss.name)}</b> <span class="pill lv">Lv.${boss.L}</span><div class="sub">체력 ${boss.hp.toLocaleString()} · 공격 ${boss.atk}</div></div>
    <div class="log" id="log">${res === 'win' ? '<b>🏆 이번 주 보스를 이미 물리쳤어요!</b>' : '일요일에 두 히어로가 함께 출동합니다.'}</div>
  </div>
  <div class="card"><h2>📋 출전 준비</h2>
    <div class="ready">${[[k1, R.p1, R.c1], [k2, R.p2, R.c2]].map(([k, p, c]) => `<div>
      <b>${esc(k.name)}</b> <span class="sub">${HEROES[k.hero].name}</span>
      <div class="sub mt">주간 과업 ${p.done}/${p.total}</div><div class="bar"><i style="width:${p.rate * 100}%"></i></div>
      <div class="sub mt">전투력 ${c} / 권장 ${R.need}</div><div class="bar"><i style="width:${Math.min(100, (c / R.need) * 100)}%;background:linear-gradient(90deg,#6366f1,#a855f7)"></i></div>
    </div>`).join('')}</div>
    <div class="verdict ${R.ok ? 'ok' : 'no'}">${R.ok ? '⚡ 완벽 각성 준비 완료! 두 히어로 합동 필살기 사용 가능' : '아직 이길 수 없어요:<br>' + R.issues.map((x) => '• ' + esc(x)).join('<br>')}</div>
    <button class="btn block primary mt" id="fight" data-act="fight" ${(isSun || parentOn()) && res !== 'win' ? '' : 'disabled'}>
      ${res === 'win' ? '🏆 이번 주 승리 완료' : isSun ? '⚔️ 보스전 시작!' : `🔒 일요일에 열려요 (D-${(7 - today.getDay()) % 7})`}</button>
    ${!isSun && parentOn() && res !== 'win' ? '<div class="sub mt center">👨‍👩‍👧 부모 모드: 미리 도전 가능</div>' : ''}
    <div class="sub mt">📱 각자 폰을 쓰면, 결전 전에 <b>설정 → 형제 동기화</b>로 서로의 진행상황을 받아오세요.</div>
  </div>
  <div class="card"><h2>📜 기록</h2>
    ${S.team.rewards.length ? S.team.rewards.slice(0, 6).map(voucherHTML).join('') : ''}
    ${S.team.history.length ? `<div class="list">${S.team.history.slice(0, 10).map((h) => `<div class="li"><span>${h.result === 'win' ? '🏆' : '💤'}</span><span class="grow">${h.week} 주</span><span class="sub">${h.result === 'win' ? `승리 Lv.${h.from}→${h.to}` : `미완료 Lv.${h.from}→${h.to}`}</span></div>`).join('')}</div>` : '<div class="empty">아직 기록이 없어요. 첫 보스를 무찔러 봐요!</div>'}
  </div>`;
}

function renderSettings() {
  const p = parentOn();
  return `
  <div class="card"><h2>📱 이 폰은 누구 거예요?</h2>
    <div class="kidswitch" style="margin:0">${[['k1', S.kids.k1.name], ['k2', S.kids.k2.name], ['both', '둘이 같이 씀']].map(([id, n]) => `<button class="${S.me === id ? 'on' : ''}" data-act="me" data-k="${id}">${esc(n)}</button>`).join('')}</div>
    <div class="sub mt">내 폰에서는 내 과업만 체크/구매할 수 있어요.</div>
  </div>
  <div class="card"><h2>🔄 형제 동기화</h2>
    <div class="sub">각자 폰을 쓰면 서로의 진행상황을 코드로 주고받아요. (카톡으로 보내고 붙여넣기)</div>
    <div class="row mt"><button class="btn grow primary" data-act="export">📤 내 기록 보내기</button><button class="btn grow" data-act="import">📥 받은 코드 넣기</button></div>
  </div>
  <div class="card"><h2>📲 홈 화면에 설치하기</h2>
    <div class="sub"><b>안드로이드(크롬)</b>: 오른쪽 위 ⋮ → <b>앱 설치</b> 또는 <b>홈 화면에 추가</b><br><b>아이폰(사파리)</b>: 아래 공유 버튼 ⬆️ → <b>홈 화면에 추가</b></div>
    ${deferredInstall ? '<button class="btn block gold mt" data-act="install">⬇️ 지금 설치하기</button>' : ''}
  </div>
  <div class="card"><h2>🔊 효과음 <span class="right"><input type="checkbox" data-act="sound" ${S.settings.sound ? 'checked' : ''}></span></h2></div>
  <div class="card"><h2>👨‍👩‍👧 부모님 메뉴 ${p ? '<span class="right">🔓 열림</span>' : ''}</h2>
    ${p ? `<div class="list">
      <div class="li"><button class="btn block" data-act="schedule">📅 학원 시간표 편집</button></div>
      <div class="li"><button class="btn block" data-act="names">✏️ 이름 · 히어로 변경</button></div>
      <div class="li"><button class="btn block" data-act="coins">🪙 코인 조정</button></div>
      <div class="li"><div class="grow">주간 실패 시 레벨</div><select data-act="failrule" style="width:auto"><option value="down1" ${S.settings.failRule === 'down1' ? 'selected' : ''}>1단계 내려감</option><option value="reset" ${S.settings.failRule === 'reset' ? 'selected' : ''}>Lv.1로 초기화</option></select></div>
      <div class="li"><div class="grow">테스트용 날짜</div><input type="date" data-act="fakedate" value="${S.settings.fakeDate}" style="width:auto"></div>
      <div class="li"><button class="btn block" data-act="pin">🔑 비밀번호 변경</button></div>
      <div class="li"><button class="btn block danger" data-act="reset">🗑️ 전체 초기화</button></div>
      <div class="li"><button class="btn block" data-act="lock">🔒 부모 모드 닫기</button></div>
    </div>` : `<button class="btn block" data-act="unlock">🔒 부모 모드 열기 (PIN)</button>`}
  </div>
  <div class="card"><h2>📖 규칙</h2><div class="sub">
    • 학원 출석 체크 +${COIN.att}🪙, 지난 수업 숙제 체크 +${COIN.hw}🪙<br>
    • 그날 과업을 모두 끝내면 보너스 +${COIN.day}🪙 + 축하 불꽃놀이 🎆<br>
    • 한 주 과업 올클리어 +${COIN.week}🪙<br>
    • 일요일 보스는 <b>두 아이 모두 주간 과업 100%</b>일 때만 '완벽 각성'으로 이길 수 있어요<br>
    • 승리: 각자 +${COIN.win}🪙, 게임 +10분 쿠폰, 팀 레벨 UP (다음 주 더 강한 보스)<br>
    • 주간 실패: 팀 레벨 ${S.settings.failRule === 'reset' ? 'Lv.1로 초기화' : '1단계 하락'}
  </div></div>`;
}

function renderOnboarding() {
  const k1 = S.kids.k1, k2 = S.kids.k2;
  return `<div class="onb">
    <div style="font-size:54px">🛡️⚔️</div>
    <h1>학원 퀘스트</h1>
    <p class="sub">매일 학원 출석·숙제를 체크해 코인을 모으고<br>히어로를 키워 일요일 보스를 함께 물리쳐요!</p>
  </div>
  ${[k1, k2].map((k) => `<div class="card"><h2>${k.id === 'k1' ? '🧒' : '👧'} ${esc(k.name)}의 히어로 선택</h2>
    <div class="heropick">${Object.entries(HEROES).map(([id, h]) => `<button class="${k.hero === id ? 'on' : ''}" data-act="sethero" data-k="${k.id}" data-h="${id}">${heroPickSVG(id)}${h.name}<div class="sub" style="font-size:10px">${h.role}</div></button>`).join('')}</div>
  </div>`).join('')}
  <div class="card"><h2>📱 이 폰은 누구 거예요?</h2>
    <div class="kidswitch" style="margin:0">${[['k1', k1.name], ['k2', k2.name], ['both', '둘이 같이']].map(([id, n]) => `<button class="${S.me === id ? 'on' : ''}" data-act="me" data-k="${id}">${esc(n)}</button>`).join('')}</div>
  </div>
  <button class="btn block primary" data-act="start" style="padding:15px;font-size:17px">🚀 모험 시작!</button>
  <p class="sub center mt">시간표는 승현·주형 시간표로 미리 넣어놨어요. (설정 → 부모님 메뉴에서 수정)</p>`;
}

function renderTabs() {
  const R = readiness(); const k = curKid(); const dp = dayProgress(k, now());
  const tabs = [['home', '🏠', '오늘', dp.total && dp.done < dp.total], ['hero', '🦸', '캐릭터'], ['shop', '🛒', '상점'], ['boss', '👹', '보스', now().getDay() === 0 && R.ok && S.team.results[weekKey(now())] !== 'win'], ['settings', '⚙️', '설정']];
  $('#tabbar').innerHTML = S.setup ? tabs.map(([t, ic, l, dot]) => `<button class="${S.tab === t ? 'on' : ''}" data-act="tab" data-t="${t}"><span class="ic">${ic}</span>${l}${dot ? '<span class="dot"></span>' : ''}</button>`).join('') : '';
}

function render() {
  const app = $('#app');
  if (!S.setup) app.innerHTML = renderOnboarding();
  else app.innerHTML = ({ home: renderHome, hero: renderHero, shop: renderShop, boss: renderBoss, settings: renderSettings }[S.tab] || renderHome)();
  renderTabs();
}

/* =====================================================================
   보스 전투
   ===================================================================== */
let fighting = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fight() {
  if (fighting) return; fighting = true;
  const boss = bossInfo(); const R = readiness();
  const k1 = S.kids.k1, k2 = S.kids.k2;
  const s1 = stats(k1), s2 = stats(k2);
  const awakened = R.p1.rate === 1 && R.p2.rate === 1;
  const m1 = awakened ? AWAKEN : R.p1.rate * 0.95, m2 = awakened ? AWAKEN : R.p2.rate * 0.95;
  const heroes = [
    { k: k1, s: s1, m: m1, hp: s1.hp, max: s1.hp, el: $('#u1'), bar: $('#hp1') },
    { k: k2, s: s2, m: m2, hp: s2.hp, max: s2.hp, el: $('#u2'), bar: $('#hp2') },
  ];
  let bhp = boss.hp;
  const log = $('#log'); const arena = $('#arena'); const ub = $('#ub');
  const L = (t) => { log.innerHTML += `<div>${t}</div>`; log.scrollTop = log.scrollHeight; };
  const dmgText = (target, txt, cls = '') => {
    const r = target.getBoundingClientRect(), a = arena.getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'dmg ' + cls; d.textContent = txt;
    d.style.left = r.left - a.left + r.width / 2 - 20 + (Math.random() * 30 - 15) + 'px'; d.style.top = r.top - a.top + 30 + 'px';
    arena.appendChild(d); setTimeout(() => d.remove(), 900);
  };
  const shot = (from) => {
    const r = from.getBoundingClientRect(), a = arena.getBoundingClientRect(), b = ub.getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'shot';
    d.style.left = r.right - a.left - 10 + 'px'; d.style.top = r.top - a.top + r.height * 0.6 + 'px'; d.style.width = b.left - r.right + 30 + 'px';
    arena.appendChild(d); setTimeout(() => d.remove(), 260);
  };
  $('#fight').disabled = true;
  arena.scrollIntoView({ behavior: 'smooth', block: 'center' });
  log.innerHTML = '';
  L(`<b>⚔️ ${esc(boss.name)}</b> 등장! (체력 ${boss.hp})`);
  if (awakened) { L('<b style="color:#fde047">⚡ 두 히어로 완벽 각성! 공격력 x1.25, 보호막 ON</b>'); FX.burst(innerWidth / 2, innerHeight / 3, 60); sfx('fanfare'); }
  else L(`과업 달성률 ${esc(k1.name)} ${Math.round(R.p1.rate * 100)}% · ${esc(k2.name)} ${Math.round(R.p2.rate * 100)}% — 힘이 다 나오지 않아요...`);
  await sleep(1200);

  let win = false, ultDone = false;
  for (let round = 1; round <= ROUNDS && !win; round++) {
    L(`— ${round}라운드 —`);
    // 마지막 일격이 가능하면 합동 필살기 연출
    const expect = heroes.filter((h) => h.hp > 0).reduce((a, h) => a + h.s.cp * h.m * 0.9, 0);
    if (awakened && !ultDone && bhp <= expect) {
      ultDone = true;
      const u = document.createElement('div'); u.className = 'ult'; u.innerHTML = `💥 합동 필살기 💥<br><span style="font-size:18px">${esc(k1.name)} × ${esc(k2.name)}</span>`; arena.appendChild(u);
      sfx('fanfare'); await sleep(900); $('#flash').classList.add('go'); FX.burst(innerWidth * 0.7, innerHeight * 0.3, 150, 12); sfx('boom');
      setTimeout(() => { u.remove(); $('#flash').classList.remove('go'); }, 1200);
    }
    for (const h of heroes) {
      if (h.hp <= 0 || bhp <= 0) continue;
      h.el.classList.add('lunge'); shot(h.el); sfx('hit');
      const crit = Math.random() < 0.15;
      const dmg = Math.max(1, Math.round(h.s.cp * h.m * (0.9 + Math.random() * 0.2)));
      bhp = Math.max(0, bhp - dmg);
      ub.classList.remove('hit'); void ub.offsetWidth; ub.classList.add('hit');
      dmgText(ub, (crit ? '💥' : '') + dmg, crit ? 'crit' : '');
      $('#hpb').style.width = (bhp / boss.hp) * 100 + '%';
      L(`${esc(h.k.name)}의 공격! <b>${dmg}</b> 피해`);
      await sleep(380); h.el.classList.remove('lunge'); await sleep(260);
    }
    if (bhp <= 0) { win = true; break; }
    // 보스 반격
    const alive = heroes.filter((h) => h.hp > 0);
    const tgt = alive[(Math.random() * alive.length) | 0];
    ub.classList.add('blunge'); await sleep(250); sfx('bosshit');
    arena.classList.remove('shake'); void arena.offsetWidth; arena.classList.add('shake');
    let bd = Math.round(boss.atk * (1 - tgt.s.def / (tgt.s.def + 60)) * (awakened ? 0.5 : 1.3));
    tgt.hp -= bd;
    if (awakened && tgt.hp < 1) { tgt.hp = 1; L(`🛡️ 각성 보호막이 ${esc(tgt.k.name)}를 지켰다!`); }
    tgt.bar.style.width = Math.max(0, (tgt.hp / tgt.max) * 100) + '%';
    tgt.el.classList.add('hit'); dmgText(tgt.el, '-' + bd);
    L(`${esc(boss.name)}의 반격! ${esc(tgt.k.name)} -${bd}`);
    await sleep(380); ub.classList.remove('blunge'); tgt.el.classList.remove('hit');
    if (tgt.hp <= 0) { tgt.el.classList.add('down'); L(`😵 ${esc(tgt.k.name)} 쓰러짐...`); }
    if (heroes.every((h) => h.hp <= 0)) break;
    await sleep(350);
  }
  fighting = false;
  if (win) onWin(boss); else onLose(boss, R);
}

function onWin(boss) {
  const T = S.team; const wk = weekKey(now()); const from = T.level;
  T.results[wk] = 'win'; T.level += 1; T.streak += 1; T.best = Math.max(T.best, T.level);
  T.history.unshift({ week: wk, result: 'win', from, to: T.level });
  for (const k of ['k1', 'k2']) {
    S.kids[k].coins += COIN.win; touchKid(k);
    T.rewards.unshift({ id: uid(), kid: k, week: wk, minutes: 10, boss: boss.name, used: false });
  }
  touchTeam(); save();
  $('#ub').classList.add('down');
  celebrate('🏆', '보스 격파!!', `게임 +10분 쿠폰 획득! 각자 +${COIN.win}🪙 · 팀 Lv.${T.level}`, true);
  setTimeout(() => FX.rockets(8), 1800);
  setTimeout(() => FX.petals(120), 3000);
  setTimeout(render, 4200);
}
function onLose(boss, R) {
  sfx('lose');
  const wk = weekKey(now()); if (S.team.results[wk] !== 'win') S.team.results[wk] = 'lose';
  touchTeam(); save();
  modal(`<h3>💤 아쉽게 보스가 도망쳤어요</h3>
    <p class="sub">보스는 두 히어로가 <b>이번 주 과업을 100%</b> 끝냈을 때만 쓰러뜨릴 수 있어요.</p>
    <div class="verdict no">${R.issues.length ? R.issues.map((x) => '• ' + esc(x)).join('<br>') : '과업 달성률을 확인해 보세요'}</div>
    <p class="sub mt">괜찮아요! 실패는 성장의 재료예요 🌱 다음 주에는 매일 조금씩 체크해서 꼭 이겨봐요!</p>
    <button class="btn block primary mt" data-act="closeModal">다음 주에 다시 도전!</button>`);
  render();
}

/* =====================================================================
   동기화 (형제 폰 간 코드 교환)
   ===================================================================== */
function pruneKid(k) {
  const cut = ymd(addDays(now(), -21)); const c = {}, p = {};
  for (const d in k.checks) if (d >= cut) c[d] = k.checks[d];
  for (const key in k.paid) if (key.slice(0, 10) >= cut) p[key] = k.paid[key];
  return { ...k, checks: c, paid: p };
}
function exportCode() {
  const data = { v: 1, kids: { k1: pruneKid(S.kids.k1), k2: pruneKid(S.kids.k2) }, team: S.team };
  return 'HQ1:' + btoa(unescape(encodeURIComponent(JSON.stringify(data))));
}
function importCode(code) {
  code = code.trim(); const i = code.indexOf('HQ1:'); if (i < 0) throw new Error('코드 형식이 아니에요');
  const data = JSON.parse(decodeURIComponent(escape(atob(code.slice(i + 4).split(/\s/)[0]))));
  const got = [];
  for (const k of ['k1', 'k2']) {
    const inc = data.kids && data.kids[k];
    if (inc && (inc.updatedAt || 0) > (S.kids[k].updatedAt || 0)) {
      S.kids[k] = Object.assign(S.kids[k], inc, { checks: { ...S.kids[k].checks, ...inc.checks }, paid: { ...S.kids[k].paid, ...inc.paid } });
      got.push(S.kids[k].name);
    }
  }
  if (data.team && (data.team.updatedAt || 0) > (S.team.updatedAt || 0)) { S.team = Object.assign(S.team, data.team); got.push('팀 레벨/보상'); }
  save(); processWeeks(); return got;
}

/* =====================================================================
   부모님 메뉴 모달
   ===================================================================== */
let schedKid = 'k1';
function openSchedule() {
  const k = S.kids[schedKid];
  const order = [1, 2, 3, 4, 5, 6, 0];
  modal(`<h3>📅 학원 시간표</h3>
    <div class="kidswitch">${['k1', 'k2'].map((id) => `<button class="${schedKid === id ? 'on' : ''}" data-act="schedkid" data-k="${id}">${esc(S.kids[id].name)}</button>`).join('')}</div>
    ${order.map((d) => `<div class="sched-day"><h3>${DAYS[d]}요일</h3>
      ${(k.schedule[d] || []).slice().sort((a, b) => a.start.localeCompare(b.start)).map((s) => `<div class="sched-item"><span>${s.emoji || '📚'}</span><b class="grow">${esc(s.name)}</b><span class="sub">${s.start}~${s.end}${s.hw ? ' · 숙제' : ''}</span><button class="btn sm danger" data-act="delsess" data-d="${d}" data-id="${s.id}">삭제</button></div>`).join('') || '<div class="sub">없음</div>'}
    </div>`).join('')}
    <div class="card" style="margin-top:10px"><h2>➕ 학원 추가</h2>
      <div class="formgrid">
        <label>요일<select id="f_day">${order.map((d) => `<option value="${d}">${DAYS[d]}요일</option>`).join('')}</select></label>
        <label>이모지<input id="f_emoji" value="📚" maxlength="4"></label>
        <label class="full">학원 이름<input id="f_name" placeholder="예: 코어영어"></label>
        <label>시작<input id="f_start" type="time" value="16:00"></label>
        <label>끝<input id="f_end" type="time" value="18:00"></label>
        <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input id="f_hw" type="checkbox" checked> 숙제가 있는 학원</label>
      </div>
      <button class="btn block primary mt" data-act="addsess">추가하기</button>
    </div>
    <button class="btn block mt" data-act="closeModal">닫기</button>`);
}
function openNames() {
  modal(`<h3>✏️ 이름 · 히어로</h3>
    ${['k1', 'k2'].map((id) => `<label class="sub">아이 ${id === 'k1' ? 1 : 2} 이름</label><input id="n_${id}" value="${esc(S.kids[id].name)}" style="margin-bottom:8px">`).join('')}
    <button class="btn block primary" data-act="savenames">저장</button>
    <p class="sub">히어로는 각 아이의 '캐릭터' 탭 → 히어로 바꾸기에서 고를 수 있어요.</p>
    <button class="btn block mt" data-act="closeModal">닫기</button>`);
}
function openHeroPick() {
  const k = curKid();
  modal(`<h3>🧑‍🚀 ${esc(k.name)}의 히어로</h3><div class="heropick">${Object.entries(HEROES).map(([id, h]) => `<button class="${k.hero === id ? 'on' : ''}" data-act="sethero" data-k="${k.id}" data-h="${id}">${heroPickSVG(id)}${h.name}<div class="sub" style="font-size:10px">${h.role}</div></button>`).join('')}</div>
    <p class="sub">장비는 그대로 유지돼요.</p><button class="btn block mt" data-act="closeModal">완료</button>`);
}

/* =====================================================================
   이벤트
   ===================================================================== */
let deferredInstall = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (S && S.tab === 'settings') render(); });

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act; const d = el.dataset;
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
  switch (act) {
    case 'tab': S.tab = d.t; save(); render(); scrollTo(0, 0); break;
    case 'view': S.view = d.k; save(); render(); break;
    case 'chk': toggleTask(d.k, d.d, d.key, el); break;
    case 'cat': shopCat = d.c; render(); break;
    case 'buy': buy(S.view, d.id); break;
    case 'equip': equip(S.view, d.id); break;
    case 'pickhero': if (canEdit(S.view)) openHeroPick(); else toast('자기 폰에서만 바꿀 수 있어요'); break;
    case 'sethero': S.kids[d.k].hero = d.h; touchKid(d.k); save(); render(); if (!$('#modal').hidden) openHeroPick(); break;
    case 'me': S.me = d.k; if (d.k !== 'both') S.view = d.k; save(); render(); break;
    case 'start': S.setup = true; S.tab = 'home'; save(); render(); celebrate('🚀', '모험 시작!', '오늘 과업부터 체크해 볼까요?', false); break;
    case 'fight': fight(); break;
    case 'usevoucher': {
      const r = S.team.rewards.find((x) => x.id === d.id);
      askPin(() => { r.used = true; touchTeam(); save(); render(); toast('🎮 게임 10분 쿠폰 사용!'); });
      break;
    }
    case 'unlock': askPin(render); break;
    case 'lock': S.settings.parentUnlockUntil = 0; save(); render(); break;
    case 'schedule': openSchedule(); break;
    case 'schedkid': schedKid = d.k; openSchedule(); break;
    case 'delsess': {
      const k = S.kids[schedKid]; k.schedule[d.d] = (k.schedule[d.d] || []).filter((s) => s.id !== d.id); touchKid(schedKid); save(); openSchedule(); render(); break;
    }
    case 'addsess': {
      const name = $('#f_name').value.trim(); if (!name) return toast('학원 이름을 적어주세요');
      const k = S.kids[schedKid]; const day = $('#f_day').value;
      (k.schedule[day] = k.schedule[day] || []).push(A(name, $('#f_start').value, $('#f_end').value, $('#f_emoji').value || '📚', $('#f_hw').checked));
      touchKid(schedKid); save(); openSchedule(); render(); toast('추가 완료!'); break;
    }
    case 'names': openNames(); break;
    case 'savenames': for (const id of ['k1', 'k2']) { S.kids[id].name = $('#n_' + id).value.trim() || S.kids[id].name; touchKid(id); } save(); closeModal(); render(); break;
    case 'coins':
      modal(`<h3>🪙 코인 조정</h3>${['k1', 'k2'].map((id) => `<label class="sub">${esc(S.kids[id].name)} (현재 ${S.kids[id].coins})</label><input id="c_${id}" type="number" value="${S.kids[id].coins}" style="margin-bottom:8px">`).join('')}
        <button class="btn block primary" data-act="savecoins">저장</button><button class="btn block mt" data-act="closeModal">닫기</button>`); break;
    case 'savecoins': for (const id of ['k1', 'k2']) { S.kids[id].coins = Math.max(0, parseInt($('#c_' + id).value, 10) || 0); touchKid(id); } save(); closeModal(); render(); break;
    case 'pin':
      modal(`<h3>🔑 새 비밀번호</h3><input id="newpin" inputmode="numeric" maxlength="8" placeholder="숫자 4~8자리"><button class="btn block primary mt" data-act="savepin">저장</button><button class="btn block mt" data-act="closeModal">닫기</button>`); break;
    case 'savepin': { const v = $('#newpin').value.trim(); if (v.length < 4) return toast('4자리 이상'); S.settings.pin = v; save(); closeModal(); toast('비밀번호 변경 완료'); break; }
    case 'reset':
      modal(`<h3>⚠️ 전체 초기화</h3><p class="sub">이 폰의 모든 기록(코인, 아이템, 레벨)이 지워져요.</p><button class="btn block danger" data-act="doreset">정말 초기화</button><button class="btn block mt" data-act="closeModal">취소</button>`); break;
    case 'doreset': localStorage.removeItem(STORE); load(); closeModal(); render(); break;
    case 'export': {
      const code = exportCode(); const text = `[학원퀘스트 동기화 코드]\n${code}`;
      modal(`<h3>📤 내 기록 보내기</h3><p class="sub">아래 코드를 형제에게 보내주세요. 받은 사람은 설정 → 📥 받은 코드 넣기에 붙여넣으면 돼요.</p><textarea readonly id="codebox">${esc(code)}</textarea>
        <div class="row mt">${navigator.share ? '<button class="btn grow primary" data-act="share">카톡/문자로 공유</button>' : ''}<button class="btn grow" data-act="copy">복사</button></div><button class="btn block mt" data-act="closeModal">닫기</button>`);
      window.__shareText = text; break;
    }
    case 'share': try { await navigator.share({ text: window.__shareText }); } catch (er) { } break;
    case 'copy': try { await navigator.clipboard.writeText($('#codebox').value); toast('복사했어요!'); } catch (er) { $('#codebox').select(); document.execCommand('copy'); toast('복사했어요!'); } break;
    case 'import':
      modal(`<h3>📥 받은 코드 넣기</h3><textarea id="inbox" placeholder="HQ1:... 로 시작하는 코드를 붙여넣기"></textarea><button class="btn block primary mt" data-act="doimport">동기화</button><button class="btn block mt" data-act="closeModal">닫기</button>`); break;
    case 'doimport':
      try { const got = importCode($('#inbox').value); closeModal(); render(); toast(got.length ? `✅ 업데이트: ${got.join(', ')}` : '이미 최신 상태예요'); }
      catch (er) { toast('❌ 코드를 다시 확인해 주세요'); }
      break;
    case 'install': if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } break;
    case 'pastday': {
      const date = parseYmd(d.d); const k = curKid();
      modal(`<h3>✏️ ${md(date)} (${DAYS[date.getDay()]}) ${esc(k.name)} 기록 수정</h3>${sessionsOn(k, date).map((s) => sessionRow(k, date, s, true)).join('') || '<div class="empty">학원 없음</div>'}<button class="btn block mt" data-act="closeModal">닫기</button>`);
      break;
    }
    case 'closeModal': closeModal(); break;
  }
  if (act === 'chk' && !$('#modal').hidden && $('#modal h3') && $('#modal h3').textContent.includes('기록 수정')) {
    const date = parseYmd(d.d); const k = S.kids[d.k];
    $('#modal .box').innerHTML = `<h3>✏️ ${md(date)} (${DAYS[date.getDay()]}) ${esc(k.name)} 기록 수정</h3>${sessionsOn(k, date).map((s) => sessionRow(k, date, s, true)).join('')}<button class="btn block mt" data-act="closeModal">닫기</button>`;
  }
});
document.addEventListener('change', (e) => {
  const el = e.target; const act = el.dataset.act;
  if (act === 'sound') { S.settings.sound = el.checked; save(); }
  if (act === 'failrule') { S.settings.failRule = el.value; save(); render(); }
  if (act === 'fakedate') { S.settings.fakeDate = el.value; save(); processWeeks(); render(); toast(el.value ? `🧪 테스트 날짜: ${el.value}` : '실제 날짜로 복귀'); }
});
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

/* ---------------------------- 시작 ---------------------------- */
load(); processWeeks(); render();
// 자정이 지나면 화면 갱신
let lastDay = ymd(now());
setInterval(() => { if (ymd(now()) !== lastDay) { lastDay = ymd(now()); processWeeks(); render(); } }, 60 * 1000);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
