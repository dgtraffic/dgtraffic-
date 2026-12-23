(function () {
  'use strict';
  const EB = window.EB, AI = window.EBAI, Art = window.EBArt, Ads = window.EBAds;
  const $ = (q) => document.querySelector(q), app = $('#app'), modal = $('#modal');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const LEVELS = ['쉬움', '보통', '어려움'];
  const REWARD = { win: [10, 20, 35], draw: 8, lose: 5, local: 5 };
  const SHOP = [
    { kind: 'arena', id: 'sand', name: '콜로세움', price: 0 }, { kind: 'arena', id: 'lava', name: '용암 투기장', price: 150 },
    { kind: 'arena', id: 'ice', name: '얼음 궁전', price: 250 }, { kind: 'arena', id: 'moon', name: '달빛 숲', price: 400 },
    { kind: 'back', id: 'royal', name: '왕실 뒷면', price: 0 }, { kind: 'back', id: 'fire', name: '불꽃 뒷면', price: 80 },
    { kind: 'back', id: 'sea', name: '바다 뒷면', price: 80 }, { kind: 'back', id: 'leaf', name: '숲 뒷면', price: 120 },
  ];
  // ---------- 저장 ----------
  const KEY = 'epic-brawl-v1';
  const save = Object.assign({ coins: 0, wins: 0, games: 0, streak: 0, owned: ['sand', 'royal'], arena: 'sand', back: 'royal', sound: true, seen: false },
    (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 불가 환경 */ } };
  const skin = () => { app.dataset.arena = save.arena; document.body.dataset.back = save.back; };
  // ---------- 소리 ----------
  let ac;
  function beep(notes, type = 'triangle') {
    if (!save.sound) return;
    try {
      ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
      notes.forEach(([f, at, d]) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
        o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.13, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
      });
    } catch { /* 소리 없이 진행 */ }
  }
  const sfx = {
    tap: () => beep([[420, 0, .07]]), flip: () => beep([[190, 0, .16], [120, .06, .2]], 'square'),
    win: () => beep([[523, 0, .15], [659, .12, .15], [784, .24, .3]]), lose: () => beep([[330, 0, .2], [247, .16, .35]]),
  };
  // ---------- 공용 조각 ----------
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { back: icon('M15 5l-7 7 7 7'), gear: icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6'), x: icon('M6 6l12 12M18 6L6 18'), book: icon('M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.1') };
  const amt = (k, n, label) => `<span class="coin ${k}" title="${label}" aria-label="${label} ${n}"><i></i>${n}</span>`;
  const card = (id, attr = '', cls = '') => `<button class="card ${cls}" data-card="${id}" ${attr} aria-label="${EB.BY_ID[id].name}, 전투력 ${EB.BY_ID[id].val}"><span class="art">${Art.svg(id)}</span><b>${EB.BY_ID[id].name}</b><span class="v">${EB.BY_ID[id].val}</span></button>`;
  const header = (t, extra = '') => `<div class="top"><button class="ico" data-a="home" aria-label="뒤로">${I.back}</button><h2>${t}</h2>${extra}</div>`;
  const floor = `<svg class="floor" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="400" fill="var(--wall2)"/>${Array.from({ length: 24 }, (_, i) => `<path d="M-14 -290H14V-222A14 14 0 0 0 -14 -222Z" transform="translate(200 200) rotate(${i * 15})" fill="var(--wall1)"/>`).join('')}<circle cx="200" cy="200" r="204" fill="var(--sand2)" stroke="var(--ring)" stroke-width="5"/><circle cx="200" cy="200" r="172" fill="var(--sand1)"/><circle cx="200" cy="200" r="118" fill="none" stroke="var(--sand2)" stroke-width="4" stroke-dasharray="26 12"/><path d="M200 105L282 248H118Z M200 295L118 152H282Z" fill="none" stroke="var(--sand2)" stroke-width="3" opacity=".6"/></svg>`;
  let toastT;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800); }
  function open(html) { modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; modal.hidden = false; }
  function close() { modal.hidden = true; modal.innerHTML = ''; }
  // 팝업에서 버튼 하나를 고를 때까지 기다림
  const ask = (html) => new Promise((res) => { open(html); modal.onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) { modal.onclick = null; close(); sfx.tap(); res(b.dataset.r); } }; });

  // ---------- 화면 ----------
  let G = null, screen = 'home';
  const screens = {
    home() {
      app.innerHTML = `<div class="screen home"><div class="bar">${amt('c', save.coins, '코인')}<span>${save.games ? `${save.games}전 ${save.wins}승` : ''}</span><button class="ico" data-a="settings" aria-label="설정">${I.gear}</button></div>
      <div class="hero"><h1>에픽난투</h1><div class="fan">${card('frost')}${card('crow')}${card('shield')}</div></div>
      <div class="menu"><button class="btn pri" data-a="solo">컴퓨터와 대전</button><button class="btn" data-a="local">둘이서 대전<small>휴대폰 한 대로 번갈아 플레이</small></button>
      <div class="two"><button class="btn" data-a="rules">규칙과 카드</button><button class="btn" data-a="shop">상점</button></div></div></div>`;
    },
    rules() {
      app.innerHTML = `<div class="screen">${header('규칙과 카드')}<div class="rules">
      <div><h3>목표</h3><p>카드가 다 떨어질 때까지 싸워 점수가 높은 쪽이 승리합니다. 금은 3점, 은과 토큰은 1점. 은 2개를 갖고 시작합니다.</p></div>
      <div><h3>한 라운드</h3><ul><li><b>영입</b> 선공부터 중앙에서 카드 1장씩 가져옵니다. 한쪽이 가진 카드는 상대가 가질 수 없습니다.</li><li><b>교전</b> 카드 1장을 골라 동시에 공개합니다. 전투력이 높으면 승리해 금 1개를 얻습니다.</li><li>동률이면 양쪽 모두 패배입니다.</li><li>쓴 카드는 사라지고 선공이 바뀝니다.</li></ul></div>
      <div><h3>능력 처리 순서</h3><p>서리 마녀의 봉인 → 전투력 계산 → 승패와 방패 방어 → 전리품 → 이즈의 교환</p></div>
      <div><h3>점수가 같으면</h3><p>마지막 교전에서 이긴 쪽, 그래도 없으면 손패가 많은 쪽이 승리합니다.</p></div></div>
      <h2>캐릭터 ${EB.CARDS.length}명</h2><div class="list">${EB.CARDS.map((c) => `<div class="row">${card(c.id)}<div><h3>${c.name}</h3><p>${c.text}</p></div></div>`).join('')}</div></div>`;
    },
    shop() {
      const li = (kind) => SHOP.filter((x) => x.kind === kind).map((x) => {
        const own = save.owned.includes(x.id), on = save[kind] === x.id;
        return `<div class="item"><div class="sw ${kind === 'arena' ? 'ar' : 'back'}" data-${kind}="${x.id}"></div><div class="n f">${x.name}</div><button class="btn ${on || own ? '' : 'pri'}" data-buy="${x.id}" ${on ? 'disabled' : ''}>${on ? '사용 중' : own ? '사용' : x.price + ' 코인'}</button></div>`;
      }).join('');
      app.innerHTML = `<div class="screen">${header('상점', amt('c', save.coins, '코인'))}
      ${Ads.available() ? '<button class="btn pri" data-a="adcoin">광고 보고 30 코인 받기</button>' : ''}
      <h2>투기장</h2><div class="list">${li('arena')}</div><h2>카드 뒷면</h2><div class="list">${li('back')}</div></div>`;
    },
    settings() {
      app.innerHTML = `<div class="screen">${header('설정')}<button class="set" data-a="sound"><span>효과음</span><b>${save.sound ? '켜짐' : '꺼짐'}</b></button>
      <a class="set" href="privacy.html">개인정보처리방침</a>${Ads.needsPrivacy() ? '<button class="set" data-a="adprivacy">광고 개인정보 설정</button>' : ''}
      <button class="set" data-a="reset">기록과 코인 초기화</button></div>`;
    },
  };
  function go(name) { screen = name; G = null; close(); skin(); screens[name](); }

  // ---------- 대전 ----------
  // view: 화면 아래쪽에 앉은 플레이어 (둘이서 대전 때 바뀜)
  function startMatch(mode, level) {
    screen = 'game'; close(); skin();
    G = { mode, level, view: 0, s: EB.newGame(), names: mode === 'solo' ? ['나', `컴퓨터 (${LEVELS[level]})`] : ['1P', '2P'], act: null, msg: '', duel: null };
    loop(G).catch((e) => { console.error(e); toast('문제가 생겨 처음 화면으로 돌아갑니다'); go('home'); });
  }
  const alive = (g) => G === g;
  function bar(i) {
    const p = G.s.players[i];
    return `<div class="pbar ${i ? 'opp' : ''}"><div class="n">${G.names[i]}${G.s.leader === i ? '<em>선공</em>' : ''}${p.debuff ? `<em>약화 -${p.debuff}</em>` : ''}</div>${amt('g', p.gold, '금')}${amt('s', p.silver, '은')}${amt('t', p.tokens, '토큰')}<span class="pts" aria-label="점수">${EB.score(p)}점</span></div>`;
  }
  function render() {
    const s = G.s, v = G.view, o = 1 - v, d = G.duel;
    const slot = (i) => {
      const id = d && d.ids[i];
      const cls = d && d.values ? (d.winner === i ? 'win' : d.draw ? '' : 'lose') : '';
      return `<div class="slot ${cls} ${d && d.flip ? 'flip' : ''}">${id === 'back' ? '<div class="card back"></div>' : id ? card(id) : '<div class="empty"></div>'}<div class="pw">${d && d.values ? d.values[i] : ''}</div></div>`;
    };
    const mid = G.act === 'draft' || (s.phase === 'draft' && !d)
      ? `<div class="pool">${s.pool.map((id) => card(id, 'data-from="pool"', G.act === 'draft' ? 'pick' : '')).join('')}</div>`
      : `<div class="duel">${slot(v)}<div class="vs">VS</div>${slot(o)}</div>`;
    app.innerHTML = `<div class="game">${bar(o)}<div class="mini">${s.players[o].hand.map((id) => card(id)).join('')}</div>
      <div class="arena">${floor}<div class="pill">${s.phase === 'over' ? '마지막 라운드' : `${d && d.values ? s.round - 1 : s.round}라운드`} · ${G.msg}</div>${mid}
      ${d && d.log ? `<div class="log">${d.log.map((l) => `<p class="${l.p === null ? '' : 'p' + l.p}">${l.text}</p>`).join('')}</div><button class="btn pri" data-a="next" style="max-width:220px">계속</button>` : ''}</div>
      <div class="hand">${s.players[v].hand.map((id) => card(id, 'data-from="hand"', G.act === 'battle' ? 'pick' : '')).join('')}</div>
      <div style="display:flex;gap:8px"><div style="flex:1;min-width:0">${bar(v)}</div><button class="ico" data-a="quit" aria-label="나가기">${I.x}</button></div></div>`;
  }
  // 사람의 선택을 기다림 (act: draft | battle | next)
  const input = (g, act, msg) => new Promise((res) => { g.act = act; g.msg = msg; g.resolve = (x) => { g.act = null; res(x); }; render(); });
  async function pass(g, i) {
    if (g.mode === 'solo') return;
    await ask(`<h2>${g.names[i]} 차례</h2><p>휴대폰을 ${g.names[i]}에게 건네주세요.</p><button class="btn pri" data-r="ok">준비됐어요</button>`);
    g.view = i;
  }
  async function loop(g) {
    const s = g.s, solo = g.mode === 'solo';
    if (!save.seen) { save.seen = true; store(); await ask(`<h2>처음 오셨네요!</h2><p>매 라운드 카드 1장을 영입하고, 1장을 내서 겨룹니다. 전투력이 높으면 금(3점)을 얻어요.</p><p>카드를 누르면 능력을 볼 수 있어요. 상대 손패도 보이니 무엇을 낼지 예상해 보세요.</p><button class="btn pri" data-r="ok">시작</button>`); }
    while (alive(g) && s.phase !== 'over') {
      if (s.phase === 'next') { const ev = EB.beginRound(s); if (ev.length) toast(ev.map((e) => `${g.names[e.p]}: ${e.text}`).join(' / ')); continue; }
      if (s.phase === 'draft') {
        const i = EB.drafter(s);
        if (solo && i === 1) {
          g.msg = '상대가 영입 중'; render(); await wait(650); if (!alive(g)) return;
          const id = AI.chooseDraft(s, 1, g.level); EB.draft(s, 1, id); toast(`상대가 ${EB.BY_ID[id].name} 영입`);
        } else {
          if (g.view !== i) await pass(g, i); if (!alive(g)) return;
          const id = await input(g, 'draft', solo ? '영입할 카드를 고르세요' : `${g.names[i]} 영입`); if (!alive(g)) return;
          EB.draft(s, i, id);
        }
        continue;
      }
      // 교전: 컴퓨터는 사람이 고르기 전에 먼저 결정
      const pick = [null, null], order = solo ? [0] : g.view === 0 ? [0, 1] : [1, 0];
      if (solo) pick[1] = AI.chooseBattle(s, 1, g.level);
      for (const i of order) {
        if (g.view !== i) await pass(g, i); if (!alive(g)) return;
        pick[i] = await input(g, 'battle', solo ? '출전할 카드를 고르세요' : `${g.names[i]} 출전`); if (!alive(g)) return;
      }
      g.duel = { ids: ['back', 'back'] }; g.msg = '공개!'; render(); await wait(600); if (!alive(g)) return;
      const r = EB.battle(s, pick[0], pick[1]);
      sfx.flip(); setTimeout(() => alive(g) && (solo && r.winner !== 0 ? sfx.lose : sfx.win)(), 320);
      g.duel = { ...r, flip: true };
      const m = r.draw ? '무승부' : r.winner === null ? '동률, 양쪽 패배' : solo ? (r.winner ? '교전 패배' : '교전 승리!') : `${g.names[r.winner]} 승리!`;
      await input(g, 'next', m); if (!alive(g)) return;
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
    save.coins += gain; store();
    (solo && r.winner === 1 ? sfx.lose : sfx.win)();
    let doubled = false;
    for (;;) {
      const a = await ask(`<div class="final">${title}</div><p>${g.names[0]} ${r.pts[0]}점 : ${r.pts[1]}점 ${g.names[1]}${r.winner !== null && r.reason !== '점수' ? `<br>동점이라 '${r.reason}'(으)로 결정` : ''}</p>
        ${solo && save.streak > 1 ? `<p>${save.streak}연승 중!</p>` : ''}<p>${amt('c', '+' + gain * (doubled ? 2 : 1), '코인')}</p>
        ${Ads.available() && !doubled ? '<button class="btn red" data-r="double">광고 보고 코인 2배</button>' : ''}
        <button class="btn pri" data-r="again">다시 대전</button><button class="btn" data-r="home">처음으로</button>`);
      if (a === 'double') {
        if (await Ads.reward()) { doubled = true; save.coins += gain; store(); } else toast('지금은 광고를 불러올 수 없어요');
        continue;
      }
      if (!doubled) await Ads.afterMatch();
      if (!alive(g)) return;
      return a === 'again' ? startMatch(g.mode, g.level) : go('home');
    }
  }
  async function showCard(id, from) {
    const c = EB.BY_ID[id], g = G;
    const act = g && ((g.act === 'draft' && from === 'pool') ? '영입하기' : (g.act === 'battle' && from === 'hand') ? '출전!' : '');
    const a = await ask(`${card(id, 'tabindex="-1"')}<h2>${c.name}</h2><p>${c.text}</p>${act ? `<button class="btn pri" data-r="go">${act}</button>` : ''}<button class="btn" data-r="x">닫기</button>`);
    if (a === 'go' && G === g && g.resolve) g.resolve(id);
  }
  async function quit() {
    if (await ask(`<h2>대전을 그만둘까요?</h2><p>이번 대전은 기록되지 않습니다.</p><button class="btn" data-r="n">계속하기</button><button class="btn red" data-r="y">그만두기</button>`) === 'y') go('home');
  }
  const actions = {
    home: () => go('home'), rules: () => go('rules'), shop: () => go('shop'), settings: () => go('settings'), quit,
    async solo() { const l = await ask(`<h2>난이도</h2>${LEVELS.map((n, i) => `<button class="btn ${i === 0 ? 'pri' : ''}" data-r="${i}">${n}<small>승리 시 ${REWARD.win[i]} 코인</small></button>`).join('')}<button class="btn" data-r="x">닫기</button>`); if (l !== 'x') startMatch('solo', +l); },
    local: () => startMatch('local', 0),
    next: () => G && G.act === 'next' && G.resolve(),
    sound() { save.sound = !save.sound; store(); screens.settings(); },
    adprivacy: () => Ads.showPrivacy(),
    async adcoin() { if (await Ads.reward()) { save.coins += 30; store(); if (screen === 'shop') screens.shop(); toast('30 코인을 받았어요'); } else toast('지금은 광고를 불러올 수 없어요'); },
    async reset() { if (await ask('<h2>정말 초기화할까요?</h2><p>코인, 전적, 구매한 꾸미기가 모두 사라집니다.</p><button class="btn" data-r="n">취소</button><button class="btn red" data-r="y">초기화</button>') === 'y') { localStorage.removeItem(KEY); location.reload(); } },
  };
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a],[data-card],[data-buy]'); if (!b) return;
    sfx.tap();
    if (b.dataset.a) return actions[b.dataset.a]();
    if (b.dataset.card) return showCard(b.dataset.card, b.dataset.from);
    const it = SHOP.find((x) => x.id === b.dataset.buy);
    if (!save.owned.includes(it.id)) {
      if (save.coins < it.price) return toast(`코인이 ${it.price - save.coins}개 부족해요`);
      save.coins -= it.price; save.owned.push(it.id);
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
  go('home');
  Ads.init();
})();
