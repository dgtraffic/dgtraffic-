import { createWorld, CATHEDRALS, AVATARS } from './world.js';
import { talk, rulesFor, okProject, secret, sha } from './talk.js';
import { Reader, loadNeural, neuralReady, split } from './voice.js';

const REPO = 'dgtraffic/dgtraffic-', $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('ms.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ms.' + k, JSON.stringify(v)); } catch { } } };
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const toast = (m, ms = 3800) => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), ms); };

// ---------- 저장소: 직접 넣은 말씀은 IndexedDB에 보관하고 지우는 기능을 두지 않는다 ----------
const db = new Promise((ok, no) => { const r = indexedDB.open('malsseum', 1); r.onupgradeneeded = () => r.result.createObjectStore('h', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const store = async (m, f) => { const t = (await db).transaction('h', m), r = f(t.objectStore('h')); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
const allLocal = () => store('readonly', s => s.getAll()).catch(() => []);
const dropLocal = (...ids) => store('readwrite', s => { ids.forEach(i => s.delete(i)); });
const putLocal = (...hs) => store('readwrite', s => { hs.forEach(h => s.put(h)); });

function parse(text) {
  const ps = text.replace(/\r/g, '').split(/\n\s*\n|\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const title = ps.length > 1 && ps[0].length <= 60 ? ps.shift() : (ps[0] || '').slice(0, 24) + '…';
  return { title, paras: ps.map(split) };
}
const json = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });

let items = [], priests = [], chosen = null, open = null, world, place = null, wake = null, dDone = false, openedAt = 0;
const done = new Set(LS.get('done', []));
let social = null; const counts = new Map();
let waiting = LS.get('waiting', []);          // 올리거나 지웠지만 아직 모두의 목록에 반영되지 않은 글
const key = h => h.date + '|' + h.title;

async function load() {
  let [pub, loc, pr] = await Promise.all([json('data/list.json').catch(() => null), allLocal(), json('data/priests.json').catch(() => [])]);
  const okList = !!pub; pub ||= []; sig = JSON.stringify(pub);
  // 올리기와 지우기가 끝난 것을 정리한다. 모두의 목록에서 지워졌으면 이 기기의 원본도 지운다
  const got = !okList ? [] : waiting.filter(w => w.del ? !pub.some(p => p.id === w.id) : pub.some(p => p.rev === w.rev));
  if (got.length) { const gone = got.flatMap(w => w.twins || []); if (gone.length) { await dropLocal(...gone); loc = loc.filter(h => !gone.includes(h.id)); } waiting = waiting.filter(w => !got.includes(w)); LS.set('waiting', waiting); }
  const seen = new Set(pub.map(key)), edits = LS.get('priests', {});
  // 발행된 글에 그림이 없으면 이 기기에 넣어 둔 그림을 보여 준다
  const mine = new Map(loc.filter(h => h.pics?.length).map(h => [key(h), h.pics])); for (const h of pub) if (!h.pic && mine.has(key(h))) h.pics = mine.get(key(h));
  // 내가 올린 글은 공개본의 id와 짝지어 둔다. 공개본의 제목을 고쳐도 옛 글이 겹쳐 보이지 않는다
  const sent = LS.get('sent', {}); for (const [id, v] of Object.entries(sent)) { const p = typeof v === 'number' && pub.find(p => p.rev === v); if (p) sent[id] = p.id; } LS.set('sent', sent);
  items = [...pub, ...loc.filter(h => !seen.has(key(h)) && !pub.some(p => p.id === sent[h.id])).map(h => ({ ...h, local: true, excerpt: h.paras.flat().join(' ').slice(0, 90) }))].sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
  priests = pr.map(p => ({ ...p, ...edits[p.id] })); return got;
}
const pname = id => priests.find(p => p.id === String(id))?.name || '';

function choose(h) { chosen = h; $('chosen').textContent = h ? `${h.title}` : '말씀을 넣고 성당으로 들어가 보세요'; }
function draw() {
  $('talkSet').hidden = !LS.get('pub', false); $('talkSet').textContent = social ? '좋아요와 댓글 설정' : '좋아요와 댓글 켜기'; $('pub').checked = LS.get('pub', false); $('keyBtn').textContent = LS.get('key', '') ? '발행 열쇠 바꾸기' : '발행 열쇠 넣기';
  const box = $('list'), q = $('find').value.trim(); box.replaceChildren(); $('find').hidden = items.length < 8;
  let month = ''; const shown = items.filter(h => !q || (h.title + h.excerpt + (h.paras ? h.paras.flat().join(' ') : '')).includes(q));
  for (const h of shown) {
    const [y, m, d] = h.date.split('-'); if (month !== y + m) { month = y + m; box.append(el('p', 'month', `${y}년 ${+m}월`)); }
    const r = el('div', 'item' + (done.has(h.id) ? ' done' : '')), D = el('div', 'd', +d); D.append(el('small', '', new Date(h.date + 'T00:00').toLocaleDateString('ko-KR', { weekday: 'long' })));
    const t = el('h3'), b = el('button', '', h.title); b.onclick = () => { choose(h); scrollTo({ top: 0, behavior: 'smooth' }); toast('들어갈 성당을 골라 주세요'); }; t.append(b);
    const src = h.pics?.[0] || h.pic; let th = null; if (src) { th = el('img', 'thumb'); th.src = src; th.alt = ''; th.loading = 'lazy'; }
    const M = el('div', 'm'); if (pname(h.priest)) M.append(el('span', '', pname(h.priest))); if (h.secs) M.append(el('span', '', `듣기 ${Math.round(h.secs / 60)}분`)); if (done.has(h.id)) M.append(el('span', '', '✝ 묵상함'));
    const act = (x, f) => { const e = el('button', '', x); e.onclick = f; M.append(e); };
    act('공유', () => shareItem(h)); const boss = LS.get('pub', false); if (isWaiting(h)) M.append(el('span', 'sending', isWaiting(h).del ? '지우는 중…' : '모두에게 올리는 중…')); else { if (h.local) act('고치기', () => write(h)); else if (boss) act('고치기', async () => { try { write({ ...await json(`data/homilies/${h.id}.json`) }); } catch { toast('말씀을 불러오지 못했습니다.'); } }); if (h.local && boss) act('모두에게 올리기', () => publish(h)); if (h.local || boss) act('삭제', () => remove(h)); }
    if (!h.local) talkButtons(M, h);
    if (th) t.prepend(th); r.append(D, t, el('p', '', h.excerpt), M); box.append(r);
  }
  if (!shown.length) box.append(el('p', '', q ? '찾는 말씀이 없습니다.' : '아직 말씀이 없습니다. ‘오늘의 말씀 넣기’로 첫 글을 넣어 주세요.'));
  $('priests').replaceChildren(...priests.map((p, i) => {
    const e = el('div', 'priest'), b = el('button', '', p.name ? '고치기' : '소개 적기'); b.onclick = () => editPriest(p);
    e.append(el('i', '', '✝'), el('h3', '', p.name || `신부님 ${i + 1}`), el('small', '', p.role), ...(p.intro ? [el('p', '', p.intro)] : []), b); return e;
  }));
}

// ---------- 말씀 넣기 ----------
let editing = null, pics = [];
const PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const drawPics = () => { $('pics').replaceChildren(...pics.map((p, i) => { const d = el('div'), m = el('img'), x = el('button', '', '✕'); m.src = p; m.alt = `그림 ${i + 1}`; x.type = 'button'; x.setAttribute('aria-label', `그림 ${i + 1} 빼기`); x.onclick = () => { pics.splice(i, 1); drawPics(); }; d.append(m, x); return d; })); $('addPic').hidden = pics.length >= 4; };
async function shrink(f) {     // 휴대폰 사진은 크므로 긴 변 1600px로 줄여 보관한다
  const u = URL.createObjectURL(f), m = new Image(); m.src = u; try { await m.decode(); } finally { URL.revokeObjectURL(u); }
  const k = Math.min(1, 1600 / Math.max(m.naturalWidth, m.naturalHeight)), c = el('canvas'); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(m, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .86);
}
$('addPic').onclick = () => $('picFile').click();
$('picFile').onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; for (const f of fs) { if (pics.length >= 4) { toast('그림은 4장까지 넣을 수 있습니다.'); break; } try { pics.push(await shrink(f)); } catch { toast('이 그림은 열 수 없습니다. JPG나 PNG로 넣어 주세요.'); } } drawPics(); };
function write(h) {
  editing = h || null; pics = [...(h?.pics || [])]; drawPics(); $('dlgT').textContent = h ? '말씀 고치기' : '오늘의 말씀 넣기'; $('text').value = h ? h.title + '\n\n' + h.paras.map(p => p.join(' ')).join('\n\n') : ''; $('date').value = h?.date || today();
  $('priest').replaceChildren(...priests.map((p, i) => new Option(p.name || `신부님 ${i + 1}`, p.id))); $('priest').value = h?.priest || LS.get('lastPriest', '1'); $('save').textContent = LS.get('pub', false) ? '모두에게 올리기' : '목록에 넣기'; $('dlg').showModal();
}
$('openWrite').onclick = () => write(); $('cancel').onclick = () => $('dlg').close();
$('form').onsubmit = async e => {
  e.preventDefault(); const p = parse($('text').value); if (!p.paras.length) return toast('본문을 넣어 주세요.');
  if (editing && !editing.at) { $('dlg').close(); return publish({ ...p, id: editing.id, date: $('date').value, priest: $('priest').value, pics }); }   // 이미 모두에게 공개된 글 고치기
  const h = { ...p, id: editing?.id || 'my-' + Date.now(), at: editing?.at || Date.now(), date: $('date').value, priest: $('priest').value, pics };
  try { await putLocal(h); } catch { return toast('이 브라우저에 저장하지 못했습니다. 비공개 창이 아닌지 확인해 주세요.'); }
  navigator.storage?.persist?.(); LS.set('lastPriest', h.priest); $('dlg').close(); await load(); draw(); choose(items.find(x => x.id === h.id) || items[0]); scrollTo({ top: 0, behavior: 'smooth' }); if (LS.get('pub', false)) publish({ ...h, local: true }); else toast('목록에 넣었습니다. 성당을 골라 들어가세요.');
};
// ---------- 모두에게 올리기: 발행 열쇠로 저장소에 글을 보내면 GitHub가 음성으로 바꿔 모두의 목록에 넣는다 ----------
const gh = (path, o = {}, k = LS.get('key', '')) => fetch(`https://api.github.com/repos/${REPO}${path}`, { ...o, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + k } });
const keyUrl = () => `https://github.com/settings/personal-access-tokens/new?name=cathedral-app-${Date.now().toString(36)}&description=${encodeURIComponent('말씀의 성당 앱에서 묵상 글 올리기')}&expires_in=366&contents=write`;
let after = null;
const askKey = (then, msg = '') => { after = then || null; $('key').value = ''; $('kErr').textContent = msg; $('keyLink').href = keyUrl(); $('kdlg').showModal(); };
$('kCancel').onclick = () => $('kdlg').close(); $('keyBtn').onclick = () => askKey();
$('kform').onsubmit = async e => {
  e.preventDefault(); const k = $('key').value.trim(), b = $('kSave'); b.disabled = true; $('kErr').textContent = '';
  try {
    const r = await gh('', {}, k), d = r.ok ? await r.json() : null;
    if (r.status === 401) $('kErr').textContent = '열쇠가 맞지 않거나 기간이 끝났습니다. 다시 복사해 주세요.';
    else if (!d?.permissions?.push) $('kErr').textContent = '이 열쇠로는 글을 올릴 수 없습니다. dgtraffic- 저장소를 선택했는지, 저장소 주인 계정인지 확인해 주세요.';
    else { LS.set('key', k); LS.set('pub', true); $('kdlg').close(); draw(); toast('열쇠를 저장했습니다.'); after?.(); }
  } catch { $('kErr').textContent = 'GitHub에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'; } b.disabled = false;
};
const b64 = s => { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(o); };
const isWaiting = h => waiting.find(w => w.id === h.id && Date.now() - w.rev < 36e5);
async function post(rev, message, data, again) {
  let r; try { r = await gh(`/contents/cathedral/inbox/${rev}.json`, { method: 'PUT', body: JSON.stringify({ message, content: b64(JSON.stringify(data)) }) }); } catch { toast('보내지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.', 7000); return false; }
  if (r.ok) return true; if (r.status === 401) { LS.set('key', ''); askKey(again, '열쇠 기간이 끝났습니다. 새로 만들어 넣어 주세요.'); }
  else askKey(again, `보내지 못했습니다(${r.status}). 열쇠에 Contents 쓰기 권한이 있는지 확인해 주세요.`); return false;
}
async function remove(h, sure) {
  if (!sure && !confirm(h.local ? `‘${h.title}’을(를) 이 기기에서 지울까요?\n되돌릴 수 없습니다.` : `‘${h.title}’을(를) 모두의 목록에서 지울까요?\n앱을 공유받은 모든 분에게서 사라지며, 되돌릴 수 없습니다.`)) return;
  if (h.local) { await dropLocal(h.id); await load(); draw(); if (chosen?.id === h.id) choose(items[0]); return toast('지웠습니다.'); }
  if (!LS.get('key', '')) return askKey(() => remove(h, true));
  const rev = Date.now(); toast('지우고 있습니다…', 20000); if (!await post(rev, '묵상 말씀 지우기', { id: h.id, rev, delete: true }, () => remove(h, true))) return;
  const sent = LS.get('sent', {}), twins = (await allLocal()).filter(l => key(l) === key(h) || sent[l.id] === h.id).map(l => l.id);
  waiting = [...waiting.filter(w => w.id !== h.id), { id: h.id, rev, del: true, twins }]; LS.set('waiting', waiting); draw(); toast('지우기를 요청했습니다. 5분쯤 뒤 모두의 목록에서 사라집니다.', 8000); watch();
}
async function publish(h) {
  if (!LS.get('key', '')) return askKey(() => publish(h));
  const rev = Date.now(); toast('올리고 있습니다…', 20000);
  if (!await post(rev, '묵상 말씀 보내기', { id: h.local ? '' : h.id, rev, title: h.title, date: h.date, priest: h.priest, text: h.paras.map(p => p.join(' ')).join('\n\n'), pics: h.pics || [] }, () => publish(h))) return;
  waiting = [...waiting.filter(w => w.id !== h.id), { id: h.id, rev }]; LS.set('waiting', waiting); if (h.local) LS.set('sent', { ...LS.get('sent', {}), [h.id]: rev }); draw(); toast('올렸습니다. 음성으로 바꾼 뒤 5~10분 안에 모두에게 보입니다.', 8000); watch();
}

// ---------- 새 말씀 받기: 열어 둔 앱도 스스로 새 목록을 받아 온다 ----------
let sig = '', polled = 0;
async function refresh() {
  if (document.hidden || !navigator.onLine) return; polled = Date.now(); let pub; try { pub = await json('data/list.json'); } catch { return; }
  const now = JSON.stringify(pub); if (now === sig) return;
  const had = new Set(items.filter(h => !h.local).map(h => h.id)), top = items[0], got = await load();
  draw(); const fresh = pub.filter(h => !had.has(h.id));
  if (!chosen || chosen.id === top?.id) choose(items[0]); else choose(items.find(h => h.id === chosen.id || key(h) === key(chosen)) || items[0]);
  if (got.length) toast(got.some(w => !w.del) ? '이제 모두에게 보입니다.' : '모두의 목록에서 지웠습니다.', 6000); else if (fresh.length) toast(`새 말씀이 올라왔습니다: ${fresh[0].title}`, 7000);
}
const watch = () => { clearTimeout(watch.t); watch.t = setTimeout(async () => { waiting = waiting.filter(w => Date.now() - w.rev < (w.del ? 30 * 864e5 : 36e5)); await refresh(); draw(); watch(); }, waiting.length ? 25000 : 300000); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - polled > 15000) { refresh(); watch(); } });
addEventListener('online', refresh);

let ep = null; const editPriest = p => { ep = p; $('pName').value = p.name; $('pRole').value = p.role; $('pIntro').value = p.intro; $('pdlg').showModal(); };
$('pCancel').onclick = () => $('pdlg').close();
$('pform').onsubmit = async e => { e.preventDefault(); const a = LS.get('priests', {}); a[ep.id] = { name: $('pName').value.trim(), role: $('pRole').value.trim(), intro: $('pIntro').value.trim() }; LS.set('priests', a); $('pdlg').close(); await load(); draw(); };

// ---------- 공유, 설치, 백업 ----------
async function share(d) { try { if (navigator.share) return await navigator.share(d); await navigator.clipboard.writeText([d.text, d.url].filter(Boolean).join('\n')); toast('복사했습니다. 대화창에 붙여 넣으세요.'); } catch (e) { if (e.name !== 'AbortError') toast('공유하지 못했습니다.'); } }
const base = location.origin + location.pathname;
const shareItem = h => h.local ? share({ title: h.title, text: h.title + '\n\n' + h.paras.map(p => p.join(' ')).join('\n\n') }) : share({ title: h.title, text: h.title, url: `${base}?h=${h.id}` });
$('shareApp').onclick = () => share({ title: '말씀의 성당', text: '성당 안에서 매일의 말씀을 읽고 들어 보세요. 열어서 ‘앱 설치’를 누르면 홈 화면에 둘 수 있습니다.', url: base });
// 설치: 카카오톡 같은 앱 안의 브라우저에서는 설치가 안 되므로 먼저 기본 브라우저로 넘긴다
const UA = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), droid = /Android/.test(UA);
const standalone = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;
const kakao = /KAKAOTALK/i.test(UA), line = /\bLine\//i.test(UA), inapp = kakao || line || /NAVER\(inapp|FBAN|FBAV|FB_IAB|Instagram|DaumApps|BAND\/|; wv\)/i.test(UA);
let installed = standalone;
const outUrl = () => { const u = new URL(location.href); u.searchParams.set('install', '1'); if (line) u.searchParams.set('openExternalBrowser', '1'); return u; };
function goOut() {
  const u = outUrl();
  if (kakao) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u.href);
  else if (line) location.href = u.href;
  else location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(u.href)};end`;
}
function guide() {
  let text, steps = [], go = '', run = null;
  if (inapp) {
    text = '지금 화면에서는 설치할 수 없어, 인터넷 브라우저로 옮겨 가야 합니다.';
    if (kakao || line || droid) { go = '브라우저로 열기'; run = goOut; steps = ['아래 ‘브라우저로 열기’를 누릅니다.', '새로 열린 화면에서 설치를 이어갑니다.']; }
    else steps = ['‘주소 복사’를 누릅니다.', 'Safari를 열고 주소창에 붙여 넣습니다.', '다시 ‘앱 설치’를 누릅니다.'];
  } else if (window.__bip) { text = '‘설치’를 누르면 홈 화면에 말씀의 성당이 생깁니다. 앱스토어는 필요 없습니다.'; go = '설치'; run = async () => { const p = window.__bip; window.__bip = null; $('idlg').close(); p.prompt(); await p.userChoice; }; }
  else if (ios) { text = '아이폰과 아이패드에서는 이렇게 설치합니다.'; steps = ['화면의 공유 버튼(네모에서 화살표가 위로 나온 모양)을 누릅니다. 보이지 않으면 ‘…’ 버튼을 먼저 누르세요.', '목록을 내려 ‘홈 화면에 추가’를 누릅니다.', '오른쪽 위 ‘추가’를 누르면 끝입니다.']; }
  else if (droid) { text = '이미 설치했다면 홈 화면에서 찾아보세요. 아직이라면 이렇게 설치합니다.'; steps = ['브라우저의 메뉴 버튼(⋮ 또는 ☰)을 누릅니다.', '‘홈 화면에 추가’ 또는 ‘앱 설치’를 누릅니다.', '‘설치’를 누르면 끝입니다.']; }
  else { text = '휴대폰에서 이 주소를 열면 앱으로 설치할 수 있습니다. 컴퓨터에서는 이렇게 합니다.'; steps = ['Chrome, Edge: 주소창 오른쪽의 설치 버튼을 누릅니다.', 'Mac의 Safari: 파일 메뉴에서 ‘Dock에 추가’를 고릅니다.']; }
  $('iText').textContent = text; $('iSteps').replaceChildren(...steps.map(t => el('li', '', t)));
  $('iGo').hidden = !go; $('iGo').textContent = go; $('iGo').onclick = run; $('iCopy').hidden = !inapp;
  if (!$('idlg').open) $('idlg').showModal();
}
const showInstall = () => { $('install').hidden = installed; $('getApp').hidden = installed || LS.get('noInstall', 0) > Date.now(); };
$('install').onclick = $('getGo').onclick = guide; $('iClose').onclick = () => $('idlg').close();
$('getNo').onclick = () => { LS.set('noInstall', Date.now() + 14 * 864e5); showInstall(); };      // 닫으면 2주 동안 띄우지 않는다
$('iCopy').onclick = async () => { try { await navigator.clipboard.writeText(outUrl().href); toast('주소를 복사했습니다.'); } catch { prompt('이 주소를 길게 눌러 복사하세요.', outUrl().href); } };
addEventListener('beforeinstallprompt', () => { if ($('idlg').open) guide(); });
addEventListener('appinstalled', () => { installed = true; if ($('idlg').open) $('idlg').close(); showInstall(); toast('설치했습니다. 홈 화면에서 열어 보세요.', 6000); });
showInstall();
{ const u = new URL(location.href); if (u.searchParams.has('install') || u.searchParams.has('openExternalBrowser')) { const want = u.searchParams.has('install') && !installed; u.searchParams.delete('install'); u.searchParams.delete('openExternalBrowser'); history.replaceState(null, '', u); if (want) guide(); } }
$('export').onclick = async () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ homilies: await allLocal(), priests: LS.get('priests', {}), prayers: LS.get('prayers', []) }, null, 1)], { type: 'application/json' })); a.download = `말씀의성당-백업-${today()}.json`; a.click(); };
$('import').onclick = () => $('file').click();
$('file').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text()), ok = (d.homilies || []).filter(h => h && typeof h.id === 'string' && typeof h.title === 'string' && /^\d{4}-\d\d-\d\d$/.test(h.date) && Array.isArray(h.paras) && h.paras.every(p => Array.isArray(p) && p.every(s => typeof s === 'string'))).map(h => ({ ...h, pics: (Array.isArray(h.pics) ? h.pics : []).filter(p => PIC.test(p)).slice(0, 4) }));
    await putLocal(...ok); if (Array.isArray(d.prayers)) { const a = LS.get('prayers', []), h = new Set(a.map(p => p.d + p.t)); LS.set('prayers', [...a, ...d.prayers.filter(p => typeof p?.d === 'string' && typeof p?.t === 'string' && !h.has(p.d + p.t))]); }
    if (d.priests) LS.set('priests', { ...LS.get('priests', {}), ...d.priests }); await load(); draw(); toast(`${ok.length}편을 불러왔습니다.`);
  } catch { toast('백업 파일을 읽지 못했습니다.'); } e.target.value = '';
};
$('pub').checked = LS.get('pub', false); $('pub').onchange = e => { LS.set('pub', e.target.checked); draw(); if (e.target.checked && !LS.get('key', '')) askKey(); };
$('find').oninput = draw;

// ---------- 성당 안 ----------
let sents = [];
const rd = new Reader({
  at(i) { sents.forEach((s, k) => s.classList.toggle('now', k === i)); if (rd.playing || rd.mode) { const s = sents[i], b = $('scroll'); if (s && Date.now() - lastTouch > 4000) b.scrollTo({ top: s.offsetTop - b.offsetTop - b.clientHeight * .35, behavior: 'smooth' }); } setProg(); },
  state(p) { for (const b of [$('play'), $('dPlay')]) { b.classList.toggle('on', p); b.setAttribute('aria-label', p ? '멈춤' : '듣기'); } if ('mediaSession' in navigator) navigator.mediaSession.playbackState = p ? 'playing' : 'paused'; duck(p); p ? lock() : 0; },
  end() { heard = true; if (!$('driving').hidden) { finish(); const n = step(1); if (n) setTimeout(() => !$('driving').hidden && drive(n), 6000); } else finish(); },
  error: toast,
});
let lastTouch = 0, heard = false;
const setProg = () => { const b = $('scroll'), s = b.scrollTop / Math.max(1, b.scrollHeight - b.clientHeight), a = sents.length ? rd.i / sents.length : 0; world?.setProgress(Math.min(1, Math.max(s, rd.playing ? a : 0))); };
const lock = async () => { try { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen'); } catch { } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && rd.playing) lock(); });

async function openItem(h) {   // 고친 글은 rev가 달라져 다시 연다
  const full = h.paras ? h : await json(`data/homilies/${encodeURIComponent(h.id)}.json`); if (open?.id === h.id && open.at === h.at && open.rev === full.rev) return; open = full; dDone = heard = false; await rd.load(full);
  $('hMeta').textContent = [h.date.replace(/-/g, '. '), pname(h.priest)].filter(Boolean).join(' · '); $('art').replaceChildren(...(full.pics || h.pics || []).map((p, i) => { const b = el('button'), m = el('img'); m.src = p; m.alt = `${h.title} 그림 ${i + 1}`; b.setAttribute('aria-label', '그림 크게 보기'); b.onclick = () => { const z = $('zoom').querySelector('img'); z.src = p; z.alt = m.alt; $('zoom').showModal(); }; b.append(m); return b; }));
  $('hTitle').textContent = $('dTitle').textContent = h.title; $('dMeta').textContent = $('hMeta').textContent;
  sents = []; $('body').replaceChildren(...full.paras.map(p => { const e = el('p'); p.forEach(s => { const x = el('span', '', s), k = sents.length; x.onclick = () => rd.jump(k); sents.push(x); e.append(x, ' '); }); return e; })); $('scroll').scrollTop = 0;
  $('hTalk').replaceChildren(); if (!h.local) talkButtons($('hTalk'), h);
  $('better').hidden = !!full.audio || neuralReady(); $('better').textContent = '신부님처럼 낮고 차분한 AI 목소리로 바꾸기 (처음 한 번 약 260MB)';
  if ('mediaSession' in navigator && window.MediaMetadata) { navigator.mediaSession.metadata = new MediaMetadata({ title: h.title, artist: pname(h.priest) || '말씀의 성당', album: '말씀의 성당', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }); }
}
if ('mediaSession' in navigator) for (const [a, f] of [['play', () => rd.play()], ['pause', () => rd.pause()], ['seekbackward', () => rd.jump(rd.i - 1)], ['seekforward', () => rd.jump(rd.i + 1)], ['previoustrack', () => rd.jump(rd.i - 1)], ['nexttrack', () => rd.jump(rd.i + 1)]]) try { navigator.mediaSession.setActionHandler(a, f); } catch { }

const tip = (m, ms) => { $('tip').textContent = m; $('tip').style.opacity = 1; clearTimeout(tip.t); if (ms) tip.t = setTimeout(() => $('tip').style.opacity = 0, ms); };
async function enter(id) {
  if (!chosen) { toast('먼저 말씀을 넣어 주세요.'); world.lobby(); return write(); }
  try { await openItem(chosen); } catch { world.lobby(); return toast('말씀을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  place = id; scrollTo(0, 0); document.body.classList.add('in'); $('home').hidden = true; $('inside').hidden = false; $('where').textContent = CATHEDRALS[id].name; $('begin').hidden = false; $('panel').hidden = true;
  world.enter(id, LS.get('real', true)); $('view').textContent = LS.get('real', true) ? '3D로' : '사진으로'; history.pushState({ in: 1 }, ''); tip('바닥을 누르면 걸어가고, 십자가·성모상·봉헌초를 만지면 성가가 들립니다', 7000);
}
function leave() {
  rd.pause(); stopChoir(); wake?.release?.(); wake = null; document.body.classList.remove('in', 'blessed'); $('inside').hidden = $('driving').hidden = $('blessing').hidden = true; $('home').hidden = false; world.setReading(false); world.lobby(); draw();
}
$('view').onclick = () => { LS.set('real', !LS.get('real', true)); const re = LS.get('real', true); $('view').textContent = re ? '3D로' : '사진으로'; world.enter(place, re); setProg(); };
$('leave').onclick = () => history.back(); addEventListener('popstate', () => { if (!$('inside').hidden) leave(); });
const wide = matchMedia('(min-width:860px) and (min-aspect-ratio:1/1)');
function panel(v) { $('panel').hidden = !v; $('begin').hidden = v; if (v) { openedAt = Date.now(); tip('', 1); world.setReading(true, wide.matches ? $('panel').clientWidth : 0, wide.matches ? 0 : $('panel').clientHeight * .9); $('scroll').focus({ preventScroll: true }); } else world.setReading(false); }
$('begin').onclick = () => panel(true); $('fold').onclick = () => panel(false);
$('play').onclick = () => rd.toggle(); $('prev').onclick = () => rd.jump(rd.i - 1); $('next').onclick = () => rd.jump(rd.i + 1);
$('rate').onclick = () => { const r = { 1: 1.15, 1.15: .85, .85: 1 }[rd.rate]; rd.setRate(r); $('rate').textContent = r.toFixed(2).replace(/0$/, '') + '배'; };
for (const ev of ['wheel', 'touchmove']) $('scroll').addEventListener(ev, () => lastTouch = Date.now(), { passive: true });
$('scroll').addEventListener('scroll', () => { setProg(); const b = $('scroll'); if (!rd.playing && b.scrollTop + b.clientHeight >= b.scrollHeight - 12 && b.scrollHeight > b.clientHeight + 40) finish(); });
$('better').onclick = async () => {
  const b = $('better'); b.disabled = true; const was = rd.playing; if (was) rd.pause();
  try { b.textContent = '목소리를 준비하고 있습니다…'; await loadNeural((a, t) => b.textContent = `목소리 내려받는 중 ${Math.min(99, Math.round(a / t * 100))}%`); b.hidden = true; toast('목소리가 준비됐습니다. 듣기를 누르세요.'); }
  catch (e) { console.warn(e); b.textContent = '내려받지 못했습니다. 다시 누르면 이어서 시도합니다.'; } b.disabled = false;
};

$('zClose').onclick = () => $('zoom').close(); $('zoom').onclick = () => $('zoom').close();

// ---------- 강복 ----------
function finish() {
  if (dDone) return; dDone = true; done.add(open.id); LS.set('done', [...done]); bells(); if ($('inside').hidden || !$('driving').hidden) return;
  rd.pause(); document.body.classList.add('blessed'); world.setReading(true, 0, 0); world.setProgress(1); world.bless(); $('begin').hidden = true; $('blessing').hidden = false;
}
$('amen').onclick = () => { document.body.classList.remove('blessed'); $('blessing').hidden = true; $('panel').hidden = true; $('begin').hidden = false; world.setReading(false); world.unbless(); tip('마음에 머문 한 말씀을 품고 잠시 머물러 보세요', 6000); };

let ac; const ctx = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return ac; };
function bells() { try { const c = ctx(); [0, 1.6, 3.2].forEach((d, k) => [[.5, .5], [1, 1], [1.19, .5], [1.5, .35], [2, .5], [2.74, .2], [3, .15]].forEach(([r, g], j) => { const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + d; o.frequency.value = [392, 329.6, 261.6][k] * r; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g * .07, t + .01); a.gain.exponentialRampToValueAtTime(1e-4, t + 5 / (1 + j * .35)); o.connect(a).connect(c.destination); o.start(t); o.stop(t + 5); })); } catch { } }

// ---------- 성가: 빈 소년 합창단 (유튜브 재생기) ----------
let songs = {}, yt = null, pad = null, ytApi = null;
const loadYT = () => ytApi ||= new Promise((ok, no) => { if (window.YT?.Player) return ok(); window.onYouTubeIframeAPIReady = ok; const s = el('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytApi = null; no(); }; document.head.append(s); setTimeout(no, 9000); });
const duck = p => { try { yt?.setVolume?.(p ? 18 : 80); } catch { } if (pad) pad.gain.gain.setTargetAtTime(p ? .03 : .1, ac.currentTime, .6); };
async function sing(k, label) {
  const s = songs[k]; if (!s) return; stopChoir(); const me = sing.n = (sing.n || 0) + 1; $('choir').hidden = false; $('cTitle').textContent = `${label} · ${s.title}`; $('cLink').href = 'https://www.youtube.com/watch?v=' + s.yt; $('cLink').textContent = '빈 소년 합창단 · 유튜브에서 듣기'; $('cBox').hidden = false; ctx();
  const fail = () => { if (me !== sing.n) return; try { yt?.destroy(); } catch { } yt = null; $('cBox').replaceChildren(); $('cBox').hidden = true; $('cTitle').textContent = '합창 영상을 열 수 없어 오르간 울림을 들려드립니다'; hum(); };
  try { await loadYT(); if (me !== sing.n) return; const d = el('div'); $('cBox').replaceChildren(d); const slow = setTimeout(fail, 9000); yt = new YT.Player(d, { host: 'https://www.youtube-nocookie.com', videoId: s.yt, playerVars: { autoplay: 1, playsinline: 1, rel: 0 }, events: { onReady: e => { clearTimeout(slow); e.target.setVolume(rd.playing ? 18 : 80); e.target.playVideo(); }, onError: fail } }); } catch { fail(); }
}
function hum() {      // 합창을 틀 수 없을 때의 오르간 화음
  const c = ctx(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1300; g.gain.value = 0; g.gain.setTargetAtTime(rd.playing ? .03 : .1, c.currentTime, 1.2); f.connect(g).connect(c.destination);
  const P = [[48, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67], [45, 60, 64, 69], [41, 57, 60, 65], [43, 59, 62, 67], [48, 60, 64, 67]]; const os = [];
  const chord = (ns, t, d) => ns.forEach(n => [1, 2, 3, 4].forEach((h, i) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = 440 * 2 ** ((n - 69) / 12) * h * (1 + (i % 2 ? .0012 : -.0012)); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.22 / (h * h), t + 1.1); a.gain.setValueAtTime(.22 / (h * h), t + d - .4); a.gain.linearRampToValueAtTime(0, t + d + 1); o.connect(a).connect(f); o.start(t); o.stop(t + d + 1.1); os.push(o); }));
  for (let r = 0; r < 4; r++) P.forEach((ns, i) => chord(ns, c.currentTime + (r * P.length + i) * 4.6, 4.6)); pad = { gain: g, os };
}
function stopChoir() { sing.n = (sing.n || 0) + 1; try { yt?.destroy(); } catch { } yt = null; if (pad) { const p = pad; pad = null; p.gain.gain.cancelScheduledValues(0); p.gain.gain.setTargetAtTime(0, ac.currentTime, .4); setTimeout(() => p.os.forEach(o => { try { o.stop(); } catch { } }), 1800); } $('cBox').replaceChildren(); $('choir').hidden = true; }
$('cClose').onclick = stopChoir;

// ---------- 좋아요와 댓글 ----------
const heart = (b, on, n) => { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `좋아요 ${n || 0}개`); b.replaceChildren(on ? '♥ ' : '♡ ', el('b', '', n || '')); };
const paint = id => { const c = counts.get(id) || {}, on = !!LS.get('likes', {})[id]; document.querySelectorAll(`[data-talk="${id}"]`).forEach(b => b.classList.contains('like') ? heart(b, on, Math.max(c.likes || 0, on ? 1 : 0)) : b.replaceChildren('댓글 ', el('b', '', c.notes || ''))); };
async function count(id, now) {
  const c = counts.get(id); if (!now && c && Date.now() - c.at < 60000) return; counts.set(id, { ...c, at: Date.now() });
  try { const [likes, notes] = await Promise.all([social.count('likes', id), social.count('notes', id)]); if (!liking.has(id)) { counts.set(id, { likes, notes, at: Date.now() }); paint(id); } } catch (e) { console.warn(e); }
}
const seenTalk = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seenTalk.unobserve(e.target); count(e.target.dataset.talk); } })) : null;
function talkButtons(box, h) {
  if (!social) return; const a = el('button', 'like'), b = el('button', 'note'); a.dataset.talk = b.dataset.talk = h.id;
  a.onclick = () => like(h.id); b.onclick = () => openTalk(h); box.append(a, b); const c = counts.get(h.id) || {}, on = !!LS.get('likes', {})[h.id];
  heart(a, on, Math.max(c.likes || 0, on ? 1 : 0)); b.append('댓글 ', el('b', '', c.notes || '')); seenTalk ? seenTalk.observe(a) : count(h.id);
}
const liking = new Set();
async function like(id) {
  if (liking.has(id)) return; liking.add(id); const all = LS.get('likes', {}), mine = all[id], c = counts.get(id) || { likes: 0, notes: 0, at: 0 }, d = mine ? -1 : 1;
  const put = v => { const l = LS.get('likes', {}); if (v) l[id] = v; else delete l[id]; LS.set('likes', l); };
  const add = n => { const x = counts.get(id) || c; counts.set(id, { ...x, likes: Math.max(0, (x.likes || 0) + n) }); };
  put(mine ? null : { id: '' }); add(d); paint(id);          // 먼저 보여 주고, 실패하면 되돌린다
  try { if (mine) await social.hide('likes', mine.id, mine.key); else put(await social.add('likes', { p: id })); }
  catch { put(mine); add(-d); paint(id); toast('하트를 전하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); } liking.delete(id); count(id, true);
}
let talking = null;
async function openTalk(h) { talking = h; $('tTitle').textContent = h.title; $('tName').value = LS.get('name', ''); $('tList').replaceChildren(el('li', 'none', '댓글을 불러오고 있습니다…')); $('tdlg').showModal(); showNotes(); }
async function showNotes() {
  const id = talking.id; let ns; try { ns = await social.notes(id); } catch { return $('tList').replaceChildren(el('li', 'none', '댓글을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.')); }
  if (talking?.id !== id) return; counts.set(id, { ...counts.get(id), notes: ns.length }); paint(id); const mine = LS.get('notes', {}), mod = LS.get('mod', '');
  $('tList').replaceChildren(...ns.map(n => {
    const li = el('li'), t = new Date(n.at); li.append(el('b', '', n.name), el('small', '', `${t.getMonth() + 1}월 ${t.getDate()}일`), el('p', '', n.text)); const key = mine[n.id] || (LS.get('pub', false) && mod);
    if (key) { const b = el('button', '', '삭제'); b.onclick = async () => { if (!confirm('이 댓글을 지울까요? 되돌릴 수 없습니다.')) return; try { await social.hide('notes', n.id, key); showNotes(); } catch { toast('댓글을 지우지 못했습니다.'); } }; li.append(b); } return li;
  })); if (!ns.length) $('tList').append(el('li', 'none', '아직 댓글이 없습니다. 첫 마음을 나눠 주세요.')); $('tList').scrollTop = 1e6;
}
$('tClose').onclick = () => $('tdlg').close();
$('tform').onsubmit = async e => {
  e.preventDefault(); const name = $('tName').value.trim(), text = $('tText').value.trim(); if (!name || !text) return toast('이름과 댓글을 적어 주세요.'); $('tSend').disabled = true;
  try { const r = await social.add('notes', { p: talking.id, name, text }); LS.set('notes', { ...LS.get('notes', {}), [r.id]: r.key }); LS.set('name', name); $('tText').value = ''; await showNotes(); } catch { toast('댓글을 남기지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); } $('tSend').disabled = false;
};
// 켜기: 관리자 비밀값은 이 기기에서 만들고, 저장소 규칙에는 그 지문(해시)만 들어간다
$('talkSet').onclick = () => { $('sErr').textContent = ''; $('sdlg').showModal(); }; $('sCancel').onclick = () => $('sdlg').close();
$('sRules').onclick = async () => { let m = LS.get('mod', ''); if (!m) LS.set('mod', m = secret()); const t = rulesFor(await sha(m)); try { await navigator.clipboard.writeText(t); toast('규칙을 복사했습니다. Firestore의 규칙 탭에 붙여 넣으세요.', 6000); } catch { prompt('이 내용을 모두 복사하세요.', t); } };
$('sform').onsubmit = e => { e.preventDefault(); turnOn($('sId').value.trim()); };
async function turnOn(project) {
  const err = t => { $('sErr').textContent = t; }; err(''); if (!okProject(project)) return err('프로젝트 ID는 영어 소문자, 숫자, 줄표로 되어 있습니다. 다시 확인해 주세요.'); if (!LS.get('mod', '')) return err('먼저 3번의 ‘규칙 복사’를 눌러 붙여 넣어 주세요.');
  $('sGo').disabled = true;
  try {
    const t = talk(project), p = '0000-00-00-000000'; await t.count('likes', p); const r = await t.add('likes', { p });      // 실제로 쓰고 지워 보며 규칙을 확인한다
    try { await t.hide('likes', r.id, LS.get('mod', '')); } catch (x) { await t.hide('likes', r.id, r.key).catch(() => {}); throw x; }
    if (!LS.get('key', '')) { $('sdlg').close(); askKey(() => $('sdlg').showModal()); }
    else if (await post(Date.now(), '좋아요와 댓글 켜기', { social: project }, () => $('sdlg').showModal())) { $('sdlg').close(); social = t; draw(); toast('켰습니다. 5분쯤 뒤 모두에게 하트와 댓글이 보입니다.', 8000); }
  } catch (x) { err(x.status === 403 ? '저장소는 찾았지만 규칙이 맞지 않습니다. ‘규칙 복사’를 다시 눌러 붙여 넣고 ‘게시’한 뒤 1분쯤 있다가 눌러 주세요.' : x.status === 404 ? '저장소를 찾지 못했습니다. 프로젝트 ID와 2번의 데이터베이스 만들기를 확인해 주세요.' : '연결하지 못했습니다. 프로젝트 ID와 인터넷 연결을 확인해 주세요.'); }
  $('sGo').disabled = false;
}

// ---------- 봉헌초: 기도 지향을 적어 초를 밝힌다 ----------
function touch(k, label) { sing(k, label); if (k === 'candle' && $('panel').hidden) { const a = LS.get('prayers', []); $('prayers').replaceChildren(...a.slice(-5).reverse().map(p => el('li', '', `${p.d.slice(5).replace('-', '. ')}  ${p.t}`))); $('pray').value = ''; $('cdlg').showModal(); } }
$('cCancel').onclick = () => $('cdlg').close();
$('cform').onsubmit = e => { e.preventDefault(); const t = $('pray').value.trim(); if (t) LS.set('prayers', [...LS.get('prayers', []), { d: today(), t }]); $('cdlg').close(); world.light(); tip('초를 밝혔습니다. 주님께서 그 마음을 아십니다.', 6000); };

// ---------- 운전 모드 ----------
const step = d => { const i = items.findIndex(x => x.id === open?.id); return items[i + d]; };
async function drive(h) { rd.pause(); chosen = h; try { await openItem(h); } catch { return toast('말씀을 불러오지 못했습니다.'); } rd.play(); }
$('drive').onclick = () => { $('driving').hidden = false; if (!rd.playing) rd.play(); lock(); };
$('dPlay').onclick = () => rd.toggle(); $('dPrev').onclick = () => { const h = step(-1); h ? drive(h) : rd.jump(0); }; $('dNext').onclick = () => { const h = step(1); h ? drive(h) : toast('마지막 말씀입니다.'); };
$('dExit').onclick = () => { $('driving').hidden = true; if (dDone && heard) { dDone = false; finish(); } };

// ---------- 시작 ----------
(async () => {
  let so; [songs, so] = await Promise.all([json('data/choir.json').catch(() => ({})), json('data/social.json').catch(() => ({})), load()]); if (okProject(so.project || '')) social = talk(so.project); draw();
  const want = new URLSearchParams(location.search).get('h'); choose(items.find(h => h.id === want) || items[0]);
  for (const [id, c] of Object.entries(CATHEDRALS)) { const b = el('button', '', c.name); b.append(el('small', '', c.place)); b.onclick = () => world ? world.portal(id) : toast('이 기기에서는 3D 성당을 열 수 없습니다.'); document.querySelector('.doors').append(b); }
  const av = LS.get('avatar', 0); AVATARS.forEach((a, i) => { const b = el('button', '', a.name); b.setAttribute('aria-pressed', i === av); b.onclick = () => { LS.set('avatar', i); world?.setAvatar(i); [...$('avatars').children].forEach((x, k) => x.setAttribute('aria-pressed', k === i)); }; $('avatars').append(b); });
  $('credits').innerHTML = '사진: 성 베드로 대성당 <a href="https://commons.wikimedia.org/wiki/File:Nave_of_Saint_Peter%27s_Basilica_towards_the_apse.jpg">Wilfredor</a>(CC0) · 사그라다 파밀리아 <a href="https://commons.wikimedia.org/wiki/File:Sagrada_Familia_inside_View_Benches.jpg">Bxalber</a>(<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko">CC BY-SA 4.0</a>) · 밀라노 대성당 <a href="https://commons.wikimedia.org/wiki/File:Milano_-_Duomo_di_Milano_interno_-_Veduta_prospettica_della_Navata_Centrale_verso_il_Presbiterio.jpg">Angels1964</a>(<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ko">CC BY-SA 4.0</a>). 크기를 줄이고 잘라 썼습니다.';
  try { world = createWorld($('world'), { avatar: av, images: Object.fromEntries(Object.entries(CATHEDRALS).map(([k, c]) => [k, c.img])), onPortal: enter, onTouch: touch }); } catch (e) { console.error(e); }
  watch(); refresh();
  if (/localhost|127\./.test(location.hostname)) window.__w = world; else navigator.serviceWorker?.register('sw.js').catch(() => {});
})();
