(function () {
  'use strict';
  const EB = window.EB, AI = window.EBAI, Ads = window.EBAds, snd = window.EBSound.play;
  const $ = (q) => document.querySelector(q), app = $('#app'), modal = $('#modal');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const LEVELS = ['쉬움', '보통', '어려움', '전설'], AI_LV = [1, 2, 3, 5]; // 난이도별 상대 캐릭터 레벨
  const REWARD = { win: [15, 30, 50, 80], draw: 8, lose: 5, local: 5, perGold: 3 };
  const SHOP = [
    { kind: 'arena', id: 'sand', name: '콜로세움', price: 0 }, { kind: 'arena', id: 'lava', name: '용암 투기장', price: 150 },
    { kind: 'arena', id: 'ice', name: '얼음 투기장', price: 250 }, { kind: 'arena', id: 'moon', name: '달빛 투기장', price: 400 },
    { kind: 'back', id: 'royal', name: '왕실 뒷면', price: 0 }, { kind: 'back', id: 'fire', name: '불꽃 뒷면', price: 80 },
    { kind: 'back', id: 'sea', name: '바다 뒷면', price: 80 }, { kind: 'back', id: 'leaf', name: '숲 뒷면', price: 120 },
  ];
  // ---------- 저장 ----------
  const KEY = 'epic-brawl-v1';
  const save = Object.assign({ coins: 60, train: {}, wins: 0, games: 0, streak: 0, owned: ['sand', 'royal'], arena: 'sand', back: 'royal', sound: true, seen: false },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 불가 환경 */ } };
  const skin = () => { document.body.dataset.arena = save.arena; document.body.dataset.back = save.back; };
  window.EBSound.enable(save.sound);
  // ---------- 육성 ----------
  const train = (id) => save.train[id] || { lv: 1 };
  const uniform = (lv, path) => Object.fromEntries(EB.CARDS.map((c) => [c.id, { lv, path: path || Object.keys(EB.PATHS)[Math.floor(Math.random() * 3)] }]));
  // 함께 대전은 공평하게 모두 기본 능력, 그림은 정예 모습
  const FAIR = { lv: 2, art: 2 };
  const pic = (id, t) => `art/${id}-${t.art || EB.stage(t.lv)}.webp`;
  const STAGE = ['', '수련생', '정예', '전설'];
  const perkText = (t) => {
    const n = t.lv >= 5 ? 2 : t.lv >= 3 ? 1 : 0, base = t.lv === 1 ? '전투력 -1' : t.lv >= 4 ? '전투력 +1' : '';
    return [base, n && t.path ? `${EB.PATHS[t.path].name}: ${EB.PATHS[t.path].unit(n)}` : ''].filter(Boolean).join(' · ') || '기본 능력';
  };
  // ---------- 공용 조각 ----------
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { back: icon('M15 5l-7 7 7 7'), gear: icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6'), x: icon('M6 6l12 12M18 6L6 18'), book: icon('M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1') };
  const amt = (k, n, label) => `<span class="coin ${k}" title="${label}" aria-label="${label} ${n}"><i></i>${n}</span>`;
  const art = (id, t) => `<span class="art"><img src="${pic(id, t)}" alt="" draggable="false"></span>`;
  const pips = (t) => (t.art ? '' : `<span class="lv s${EB.stage(t.lv)}">Lv.${t.lv}</span>`);
  const card = (id, attr = '', cls = '', t = train(id)) => `<button class="card ${cls} st${t.art || EB.stage(t.lv)}" style="--c:${EB.BY_ID[id].color}" data-card="${id}" ${attr} aria-label="${EB.BY_ID[id].name}, ${t.art ? '' : `레벨 ${t.lv}, `}전투력 ${EB.shownVal(id, t)}">${art(id, t)}<b>${EB.BY_ID[id].name}</b><span class="v">${EB.shownVal(id, t)}</span>${pips(t)}</button>`;
  // 원본 카드처럼 왼쪽에 글, 오른쪽에 그림
  const banner = (id, attr = '', t = train(id)) => { const c = EB.BY_ID[id]; return `<div class="banner" style="--c:${c.color}" ${attr}>${art(id, t)}<div><h3>${c.name}</h3><p>${c.text}</p>${t.art ? '' : `<p class="pk">Lv.${t.lv} ${STAGE[EB.stage(t.lv)]} · ${perkText(t)}</p>`}<strong>전투 수치 : ${EB.shownVal(id, t)}</strong></div></div>`; };
  const header = (t, extra = '') => `<div class="top"><button class="ico" data-a="home" aria-label="뒤로">${I.back}</button><h2>${t}</h2>${extra}</div>`;
  let toastT;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }
  function open(html) { modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; modal.hidden = false; }
  function close() { modal.hidden = true; modal.innerHTML = ''; }
  // 팝업에서 버튼 하나를 고를 때까지 기다림
  const ask = (html) => new Promise((res) => { open(html); modal.onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) { modal.onclick = null; close(); snd('tap'); res(b.dataset.r); } }; });

  // ---------- 화면 ----------
  let G = null, screen = 'home';
  const best = () => { const ids = ['frost', 'tiger', 'fox', ...EB.CARDS.map((c) => c.id)].filter((x, i, a) => a.indexOf(x) === i).sort((a, b) => train(b).lv - train(a).lv); return [ids[1], ids[0], ids[2]]; };
  const cost = (id) => EB.COST[train(id).lv];
  const ready = () => EB.CARDS.filter((c) => train(c.id).lv < EB.MAX_LV && cost(c.id) <= save.coins).length;
  const screens = {
    grow() {
      app.innerHTML = `<div class="screen">${header('캐릭터 육성', amt('c', save.coins, '보유 금'))}<p>대전에서 번 금으로 강화하면 전투력이 오르고 모습이 바뀝니다. Lv.3에서는 훈련의 길을 고릅니다.</p>
      <div class="roster">${EB.CARDS.map((c) => { const t = train(c.id), max = t.lv >= EB.MAX_LV; return `<div>${card(c.id, 'data-grow')}<div class="cost ${max ? 'max' : cost(c.id) <= save.coins ? 'ok' : ''}">${max ? '최고 레벨' : amt('c', cost(c.id), '강화 비용')}</div></div>`; }).join('')}</div></div>`;
    },
    home() {
      app.innerHTML = `<div class="screen home"><div class="bar">${amt('c', save.coins, '보유 금')}<span>${save.games ? `${save.games}전 ${save.wins}승` : ''}</span><button class="ico" data-a="settings" aria-label="설정">${I.gear}</button></div>
      <div class="hero"><h1>에픽난투</h1><div class="fan">${best().map((id) => card(id)).join('')}</div></div>
      <div class="menu"><button class="btn pri" data-a="solo">컴퓨터와 대전</button><button class="btn red" data-a="grow">캐릭터 육성<small>${ready() ? `지금 강화할 수 있는 캐릭터 ${ready()}명` : '금을 모아 캐릭터를 강화하세요'}</small></button><button class="btn" data-a="local">함께 대전<small>휴대폰 한 대로 2~3명</small></button>
      <div class="two"><button class="btn" data-a="rules">규칙과 카드</button><button class="btn" data-a="shop">상점</button></div></div></div>`;
    },
    rules() {
      app.innerHTML = `<div class="screen">${header('규칙과 카드')}<div class="rules">
      <div><h3>목표</h3><p>카드가 다 떨어질 때까지 싸워 점수가 높은 쪽이 승리합니다. 금은 3점, 은과 토큰은 1점. 은 2개를 갖고 시작합니다.</p></div>
      <div><h3>한 라운드</h3><ul><li><b>영입</b> 선공부터 중앙에서 카드 1장씩 가져옵니다. 한쪽이 가진 카드는 다른 사람이 가질 수 없습니다.</li><li><b>교전</b> 카드 1장을 골라 동시에 공개합니다. 전투력이 높으면 승리해 금 1개를 얻습니다.</li><li>가장 높은 전투력이 동률이면 모두 패배입니다.</li><li>쓴 카드는 사라지고 선공이 바뀝니다.</li></ul></div>
      <div><h3>능력 처리 순서</h3><p>서리 마녀의 봉인 → 전투력 계산 → 승패와 방패 방어 → 전리품 → 이즈의 교환</p></div>
      <div><h3>캐릭터 육성</h3><p>모든 캐릭터는 약한 수련생(Lv.1)으로 시작합니다. 대전 보상으로 받은 금으로 강화하세요. Lv.3에 정예, Lv.5에 전설로 모습이 바뀝니다. 컴퓨터 상대도 난이도가 높을수록 레벨이 높습니다. 함께 대전은 모두 같은 능력으로 겨룹니다.</p></div>
      <div><h3>3인전</h3><p>가장 높은 전투력 한 명만 승리합니다. 승리 효과는 점수가 가장 높은 상대에게, 패배 효과는 승자에게 적용됩니다. 서리 마녀는 모두를 봉인합니다.</p></div>
      <div><h3>점수가 같으면</h3><p>마지막 교전에서 이긴 쪽, 그래도 없으면 손패가 많은 쪽이 승리합니다.</p></div></div>
      <h2>캐릭터 ${EB.CARDS.length}명</h2><div class="list">${EB.CARDS.map((c) => banner(c.id)).join('')}</div></div>`;
    },
    shop() {
      const li = (kind) => SHOP.filter((x) => x.kind === kind).map((x) => {
        const own = save.owned.includes(x.id), on = save[kind] === x.id;
        return `<div class="item"><div class="sw ${kind === 'arena' ? 'ar' : 'back'}" data-${kind}="${x.id}"></div><div class="n f">${x.name}</div><button class="btn ${on || own ? '' : 'pri'}" data-buy="${x.id}" ${on ? 'disabled' : ''}>${on ? '사용 중' : own ? '사용' : '금 ' + x.price}</button></div>`;
      }).join('');
      app.innerHTML = `<div class="screen">${header('상점', amt('c', save.coins, '보유 금'))}
      ${Ads.available() ? '<button class="btn pri" data-a="adcoin">광고 보고 금 30 받기</button>' : ''}
      <h2>투기장</h2><div class="list">${li('arena')}</div><h2>카드 뒷면</h2><div class="list">${li('back')}</div></div>`;
    },
    settings() {
      app.innerHTML = `<div class="screen">${header('설정')}<button class="set" data-a="sound"><span>효과음</span><b>${save.sound ? '켜짐' : '꺼짐'}</b></button>
      <a class="set" href="privacy.html">개인정보처리방침</a>${Ads.needsPrivacy() ? '<button class="set" data-a="adprivacy">광고 개인정보 설정</button>' : ''}
      <button class="set" data-a="reset">기록과 육성 초기화</button></div>`;
    },
  };
  function go(name) { screen = name; G = null; close(); skin(); screens[name](); }

  // ---------- 대전 ----------
  // view: 화면 아래쪽에 앉은 플레이어 (둘이서 대전 때 바뀜)
  function startMatch(mode, level, n) {
    screen = 'game'; close(); skin();
    G = { mode, level, view: 0, s: EB.newGame(Math.random, n, undefined, mode === 'solo' ? [Object.fromEntries(EB.CARDS.map((c) => [c.id, train(c.id)])), ...Array.from({ length: n - 1 }, () => uniform(AI_LV[level]))] : []), names: mode === 'solo' ? ['나', ...(n === 2 ? [`컴퓨터 (${LEVELS[level]})`] : ['컴퓨터 1', '컴퓨터 2'])] : ['1P', '2P', '3P'].slice(0, n), act: null, msg: '', duel: null };
    loop(G).catch((e) => { console.error(e); toast('문제가 생겨 처음 화면으로 돌아갑니다'); go('home'); });
  }
  const lvOf = (i, id) => (G.mode === 'solo' ? G.s.players[i].train[id] : FAIR);
  const alive = (g) => G === g;
  function bar(i) {
    const p = G.s.players[i];
    return `<div class="pbar c${i}"><div class="n">${G.names[i]}${G.s.leader === i ? '<em>선공</em>' : ''}${p.debuff ? `<em>약화 -${p.debuff}</em>` : ''}</div>${amt('g', p.gold, '금')}${amt('s', p.silver, '은')}${amt('t', p.tokens, '토큰')}<span class="pts" aria-label="점수">${EB.score(p)}점</span></div>`;
  }
  const LINE = 420; // 교전 기록 한 줄이 나오는 간격(ms), 효과음과 맞춤
  function render() {
    const s = G.s, n = s.players.length, v = G.view, d = G.duel, opps = Array.from({ length: n - 1 }, (_, k) => (v + 1 + k) % n);
    // 보드의 카드 자리: 내 카드는 왼쪽 아래, 상대는 오른쪽 아래, 셋째는 위
    const slot = (i, seat) => {
      const id = d && d.ids[i];
      if (!id) return '';
      const cls = d.values ? (d.winner === i ? 'win' : d.draw ? '' : 'lose') : '';
      return `<div class="slot seat${seat} c${i} ${cls} ${d.flip ? 'flip' : ''}">${id === 'back' ? '<div class="card back"></div>' : card(id, `data-o="${i}"`, '', lvOf(i, id))}${d.values ? `<div class="pw" aria-label="${G.names[i]} 전투력 ${d.values[i]}">${d.values[i]}</div>` : ''}</div>`;
    };
    const pool = s.phase === 'draft' && !d;
    app.innerHTML = `<div class="game"><div class="opps n${n}">${opps.map((o) => `<div>${bar(o)}<div class="mini">${s.players[o].hand.map((id) => card(id, `data-o="${o}"`, '', lvOf(o, id))).join('')}</div></div>`).join('')}</div>
      <div class="arena"><div class="board"></div><div class="pill">${d && d.values ? s.round - 1 : s.round}라운드 · ${G.msg}</div>
      ${pool ? `<div class="pool" style="--rows:${Math.ceil(s.pool.length / 4)}">${s.pool.map((id) => card(id, `data-from="pool" data-o="${v}"`, G.act === 'draft' ? 'pick' : '', lvOf(v, id))).join('')}</div>` : [v, ...opps].map(slot).join('')}
      ${d && d.log ? `<div class="after"><div class="log">${d.log.map((l, k) => `<p style="animation-delay:${900 + k * LINE}ms" class="${l.p === null ? '' : 'c' + l.p}">${l.text}</p>`).join('')}</div><button class="btn pri" data-a="next">계속</button></div>` : ''}</div>
      <div class="hand">${s.players[v].hand.map((id) => card(id, `data-from="hand" data-o="${v}"`, G.act === 'battle' ? 'pick' : '', lvOf(v, id))).join('')}</div>
      <div class="mebar">${bar(v)}<button class="ico" data-a="quit" aria-label="나가기">${I.x}</button></div></div>`;
  }
  // 사람의 선택을 기다림 (act: draft | battle | next)
  const input = (g, act, msg) => new Promise((res) => { if (act !== 'next') snd('turn'); g.act = act; g.msg = msg; g.resolve = (x) => { g.act = null; res(x); }; render(); });
  async function pass(g, i) {
    if (g.mode === 'solo') return;
    await ask(`<h2>${g.names[i]} 차례</h2><p>휴대폰을 ${g.names[i]}에게 건네주세요.</p><button class="btn pri" data-r="ok">준비됐어요</button>`);
    g.view = i;
  }
  async function loop(g) {
    const s = g.s, solo = g.mode === 'solo';
    render(); snd('deal'); await wait(350); if (!alive(g)) return;
    if (!save.seen) { save.seen = true; store(); await ask(`<h2>처음 오셨네요!</h2><p>매 라운드 카드 1장을 영입하고, 1장을 내서 겨룹니다. 전투력이 높으면 금(3점)을 얻어요.</p><p>카드를 누르면 능력을 볼 수 있어요. 상대 손패도 보이니 무엇을 낼지 예상해 보세요.</p><button class="btn pri" data-r="ok">시작</button>`); }
    while (alive(g) && s.phase !== 'over') {
      if (s.phase === 'next') { const ev = EB.beginRound(s); if (ev.length) snd(ev.some((e) => e.text.includes('은')) ? 'coin' : 'card'); if (ev.length) toast(ev.map((e) => `${g.names[e.p]}: ${e.text}`).join(' / ')); continue; }
      if (s.phase === 'draft') {
        const i = EB.drafter(s);
        if (solo && i) {
          g.msg = `${g.names[i]} 영입 중`; render(); await wait(s.players.length > 2 ? 450 : 650); if (!alive(g)) return;
          const id = AI.chooseDraft(s, i, Math.min(2, g.level)); EB.draft(s, i, id); snd('foeDraft'); toast(`${g.names[i]}: ${EB.BY_ID[id].name} 영입`);
        } else {
          if (g.view !== i) await pass(g, i); if (!alive(g)) return;
          const id = await input(g, 'draft', solo ? '영입할 카드를 고르세요' : `${g.names[i]} 영입`); if (!alive(g)) return;
          EB.draft(s, i, id); snd('draft'); g.msg = '영입 완료'; render(); await wait(200); if (!alive(g)) return;
        }
        continue;
      }
      // 교전: 컴퓨터는 사람이 고르기 전에 먼저 결정
      const n = s.players.length, pick = s.players.map((_, i) => (solo && i ? AI.chooseBattle(s, i, Math.min(2, g.level)) : null));
      const order = solo ? [0] : pick.map((_, k) => (g.view + k) % n);
      for (const i of order) {
        if (g.view !== i) await pass(g, i); if (!alive(g)) return;
        pick[i] = await input(g, 'battle', solo ? '출전할 카드를 고르세요' : `${g.names[i]} 출전`); if (!alive(g)) return;
      }
      g.duel = { ids: pick.map(() => 'back') }; g.msg = '공개!'; render(); snd('place'); await wait(220); snd('drum'); await wait(620); if (!alive(g)) return;
      const r = EB.battle(s, pick);
      // 충돌 → 승자 등장음 → 기록 한 줄마다 효과음 → 승패음. '계속'을 누르면 남은 소리는 취소
      const cues = [], cue = (ms, f) => cues.push(setTimeout(() => alive(g) && f(), ms));
      snd('clash');
      cue(260, () => snd(r.ids[r.winner ?? 0]));
      r.log.forEach((l, k) => cue(900 + k * LINE, () => window.EBSound.line(l.text)));
      cue(900 + r.log.length * LINE, () => snd(r.winner === null ? 'roundDraw' : solo && r.winner ? 'roundLose' : 'roundWin'));
      g.duel = { ...r, flip: true };
      const m = r.draw ? '무승부' : r.winner === null ? '동률, 모두 패배' : solo && !r.winner ? '교전 승리!' : solo && n === 2 ? '교전 패배' : `${g.names[r.winner]} 승리!`;
      await input(g, 'next', m); cues.forEach(clearTimeout); if (!alive(g)) return;
      g.duel = null;
    }
    if (alive(g)) await finish(g);
  }
  async function finish(g) {
    const r = EB.result(g.s), solo = g.mode === 'solo';
    let gain = REWARD.local, title = r.winner === null ? '무승부' : `${g.names[r.winner]} 승리!`;
    if (solo) {
      save.games++;
      if (r.winner === 0) { save.wins++; save.streak++; gain = REWARD.win[g.level]; title = '승리!'; }
      else { save.streak = 0; gain = r.winner === null ? REWARD.draw : REWARD.lose; title = r.winner === null ? '무승부' : '패배'; }
    }
    if (solo) gain += g.s.players[0].gold * REWARD.perGold; // 대전에서 모은 금도 보상으로
    save.coins += gain; store();
    snd(solo && r.winner ? 'defeat' : r.winner === null ? 'roundDraw' : 'victory'); setTimeout(() => snd('coin'), 1500);
    let doubled = false;
    for (;;) {
      const a = await ask(`<div class="final">${title}</div><p>${r.pts.map((x, i) => `<span class="res c${i}">${g.names[i]} <b>${x}점</b></span>`).join('')}${r.winner !== null && r.reason !== '점수' ? `<br>동점이라 '${r.reason}'(으)로 결정` : ''}</p>
        ${solo && save.streak > 1 ? `<p>${save.streak}연승 중!</p>` : ''}<p class="gain">받은 금 ${amt('c', '+' + gain * (doubled ? 2 : 1), '받은 금')}</p>
        ${Ads.available() && !doubled ? '<button class="btn red" data-r="double">광고 보고 금 2배</button>' : ''}
        <button class="btn pri" data-r="again">다시 대전</button>${ready() ? `<button class="btn red" data-r="grow">캐릭터 강화하기</button>` : ''}<button class="btn" data-r="home">처음으로</button>`);
      if (a === 'double') {
        if (await Ads.reward()) { doubled = true; save.coins += gain; store(); } else toast('지금은 광고를 불러올 수 없어요');
        continue;
      }
      if (!doubled) await Ads.afterMatch();
      if (!alive(g)) return;
      return a === 'again' ? startMatch(g.mode, g.level, g.s.players.length) : go(a === 'grow' ? 'grow' : 'home');
    }
  }
  async function showCard(id, from, owner) {
    const g = G; snd('open');
    const act = g && ((g.act === 'draft' && from === 'pool') ? '영입하기' : (g.act === 'battle' && from === 'hand') ? '출전!' : '');
    const a = await ask(`${banner(id, 'data-big', g ? lvOf(+owner, id) : undefined)}${act ? `<button class="btn pri" data-r="go">${act}</button>` : ''}<button class="btn" data-r="x">닫기</button>`);
    if (a === 'go' && G === g && g.resolve) g.resolve(id);
  }
  // 육성 화면의 캐릭터 상세: 단계 미리보기, 강화, 길 변경
  const RESET_COST = 30;
  async function showGrow(id) {
    snd('open');
    for (;;) {
      const t = train(id), max = t.lv >= EB.MAX_LV, c = cost(id), next = { lv: t.lv + 1, path: t.path }, st = EB.stage(t.lv);
      const gainText = max ? '' : t.lv === 1 ? '약점 해소 (전투력 -1이 사라짐)' : t.lv === 2 ? '훈련의 길 선택 + 정예로 성장' : t.lv === 4 ? `${EB.PATHS[t.path].name} 효과 2배 + 전설로 성장` : perkText(next);
      const a = await ask(`${banner(id, 'data-big')}
        <div class="stages">${[1, 2, 3].map((n) => `<div class="${n === st ? 'now' : n > st ? 'yet' : ''}"><img src="art/${id}-${n}.webp" alt=""><span>${STAGE[n]}<br>Lv.${[0, 1, 3, 5][n]}</span></div>`).join('')}</div>
        ${max ? '<p>최고 레벨에 도달했습니다!</p>' : `<p>다음 레벨: ${gainText}</p><button class="btn pri" data-r="up">강화 ${amt('c', c, '강화 비용')}</button>`}
        ${t.path ? `<button class="btn" data-r="path">길 바꾸기 ${amt('c', RESET_COST, '비용')}</button>` : ''}<button class="btn" data-r="x">닫기</button>`);
      if (a === 'x') return screens.grow();
      const price = a === 'up' ? c : RESET_COST;
      if (save.coins < price) { snd('deny'); toast(`금이 ${price - save.coins} 부족해요. 대전에서 벌어 보세요!`); continue; }
      let path = t.path;
      if (a === 'path' || t.lv === 2) {
        path = await ask(`<h2>훈련의 길 선택</h2><p>${EB.BY_ID[id].name}, 어떻게 키울까요? Lv.5에서 효과가 2배가 됩니다.</p>${Object.entries(EB.PATHS).map(([k, x]) => `<button class="btn ${k === t.path ? '' : 'pri'}" data-r="${k}" ${k === t.path ? 'disabled' : ''}>${x.name}<small>${x.unit(1)}</small></button>`).join('')}<button class="btn" data-r="x">취소</button>`);
        if (path === 'x') continue;
      }
      save.coins -= price; save.train[id] = { lv: a === 'up' ? t.lv + 1 : t.lv, path }; store();
      const n = train(id), grew = EB.stage(n.lv) !== st;
      screens.grow();
      if (a === 'up' && grew) {
        snd('evolve');
        await ask(`<h2>${EB.BY_ID[id].name} 성장!</h2><div class="evolve"><img src="art/${id}-${st}.webp" alt=""><img src="art/${id}-${st + 1}.webp" alt=""></div><div class="final">${STAGE[st + 1]}</div><p>Lv.${n.lv} · ${perkText(n)}</p><button class="btn pri" data-r="ok">확인</button>`);
      } else { snd('upgrade'); toast(a === 'up' ? `Lv.${n.lv} 강화 성공! ${perkText(n)}` : `${EB.PATHS[path].name}로 바꿨어요`); }
    }
  }
  async function quit() {
    if (await ask(`<h2>대전을 그만둘까요?</h2><p>이번 대전은 기록되지 않습니다.</p><button class="btn" data-r="n">계속하기</button><button class="btn red" data-r="y">그만두기</button>`) === 'y') go('home');
  }
  const count = (t) => ask(`<h2>${t}</h2><button class="btn pri" data-r="2">2인전</button><button class="btn" data-r="3">3인전<small>아레나 보드의 세 자리를 모두 사용</small></button><button class="btn" data-r="x">닫기</button>`);
  const actions = {
    home: () => go('home'), rules: () => go('rules'), shop: () => go('shop'), grow: () => go('grow'), settings: () => go('settings'), quit,
    async solo() { const n = await count('컴퓨터와 대전'); if (n === 'x') return; const l = await ask(`<h2>난이도</h2>${LEVELS.map((n, i) => `<button class="btn ${i === 0 ? 'pri' : ''}" data-r="${i}">${n}<small>상대 캐릭터 Lv.${AI_LV[i]} · 승리 시 금 ${REWARD.win[i]}</small></button>`).join('')}<button class="btn" data-r="x">닫기</button>`); if (l !== 'x') startMatch('solo', +l, +n); },
    async local() { const n = await count('함께 대전'); if (n !== 'x') startMatch('local', 0, +n); },
    next: () => G && G.act === 'next' && G.resolve(),
    sound() { save.sound = !save.sound; store(); window.EBSound.enable(save.sound); snd('coin'); screens.settings(); },
    adprivacy: () => Ads.showPrivacy(),
    async adcoin() { if (await Ads.reward()) { save.coins += 30; store(); if (screen === 'shop') screens.shop(); toast('금 30을 받았어요'); } else toast('지금은 광고를 불러올 수 없어요'); },
    async reset() { if (await ask('<h2>정말 초기화할까요?</h2><p>금, 육성한 캐릭터, 전적, 구매한 꾸미기가 모두 사라집니다.</p><button class="btn" data-r="n">취소</button><button class="btn red" data-r="y">초기화</button>') === 'y') { localStorage.removeItem(KEY); location.reload(); } },
  };
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a],[data-card],[data-buy]'); if (!b) return;
    if (!b.dataset.card) snd('tap');
    if (b.dataset.a) return actions[b.dataset.a]();
    if (b.dataset.card) return 'grow' in b.dataset ? showGrow(b.dataset.card) : showCard(b.dataset.card, b.dataset.from, b.dataset.o);
    const it = SHOP.find((x) => x.id === b.dataset.buy);
    if (!save.owned.includes(it.id)) {
      if (save.coins < it.price) { snd('deny'); return toast(`금이 ${it.price - save.coins} 부족해요`); }
      snd('buy'); save.coins -= it.price; save.owned.push(it.id);
    }
    save[it.kind] = it.id; store(); skin(); const top = $('.screen').scrollTop; screens.shop(); $('.screen').scrollTop = top;
  });
  // 안드로이드 뒤로 가기
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
    const App = cap.registerPlugin('App');
    App.addListener('backButton', () => {
      if (!modal.hidden) { const x = modal.querySelector('[data-r=x],[data-r=n]'); if (x) x.click(); return; }
      if (screen === 'game') return quit();
      if (screen !== 'home') return go('home');
      App.exitApp();
    });
  }
  // 광고가 늦게 준비되면 상점·설정 화면을 그 자리에서 갱신
  window.addEventListener('eb-ads', () => {
    if (screen !== 'shop' && screen !== 'settings') return;
    const top = $('.screen').scrollTop; screens[screen](); $('.screen').scrollTop = top;
  });
  go('home');
  Ads.init();
})();
