// 글을 목소리로 바꾸는 세 가지 방법을 한 가지 사용법으로 묶는다.
//  file   : 발행할 때 미리 변환해 둔 음성 파일 (화면이 꺼져도 재생)
//  neural : 이 기기 안에서 AI가 바로 변환 (최초 1회 내려받기)
//  device : 휴대폰에 들어 있는 기본 음성
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const MODEL = 'onnx-community/Supertonic-TTS-2-ONNX';
const VOICE = `https://huggingface.co/${MODEL}/resolve/main/voices/M5.bin`;

const D = '영일이삼사오육칠팔구';
const sino = n => {
  if (!n) return '영'; let o = '';
  for (const [u, k] of [[1e8, '억'], [1e4, '만']]) if (n >= u) { const q = Math.floor(n / u); o += (q === 1 ? '' : sino(q)) + k; n %= u; }
  for (const [u, k] of [[1000, '천'], [100, '백'], [10, '십']]) { const q = Math.floor(n / u); n %= u; if (q) o += (q === 1 ? '' : D[q]) + k; }
  return o + (n ? D[n] : '');
};
const N1 = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'], N10 = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
// 인터넷 주소와 이메일. 화면에는 그대로 보이고 음성에서는 건너뛴다 (tools/publish.py의 URL과 같게 유지)
const URL_ = String.raw`(?:(?:https?:\/\/|www\.)[^\s\/가-힣<>"'“”‘’()]*[^\s\/가-힣<>"'“”‘’().,!?…](?:\/(?:[^\s<>"'“”‘’()]*[^\s<>"'“”‘’().,!?…])?)?|(?:[A-Za-z0-9_.-]+@)?(?:[A-Za-z0-9-]+\.)+(?:com|net|org|kr|me|be|io|gl|ly|tv|app|site)(?![A-Za-z0-9-])(?:\/(?:[^\s<>"'“”‘’()]*[^\s<>"'“”‘’().,!?…])?)?)`;
const SENT = new RegExp(`(?:${URL_}|[^.!?…])+(?:[.!?…]+["”’')\\]]*\\s*|$)|[.!?…]+\\s*`, 'g');
export const split = p => (p.match(SENT) || [p]).map(s => s.trim()).filter(Boolean);
export const spoken = s => s.replace(new RegExp(URL_, 'g'), ' ').replace(/\([A-Za-z ,.'-]+\)/g, '').replace(/[†✝*#_•]/g, ' ')
  .replace(/(\d+)\s*,\s*(\d+)\s*[-–]\s*(\d+)/g, (_, a, b, c) => `${sino(+a)}장 ${sino(+b)}절에서 ${sino(+c)}절`)
  .replace(/(\d),(?=\d{3})/g, '$1')
  .replace(/(\d+)\s*(명|사람|분(?!의)|살|시간|시(?!대)|개(?!월|년)|번째|마리|가지)?/g, (_, n, u) => u && n < 100 ? (+n === 20 ? '스무' : N10[Math.floor(n / 10)] + N1[n % 10]) + ' ' + u : sino(+n) + (u || ''))
  .replace(/[“”‘’"'「」『』]/g, '').replace(/\s+/g, ' ').trim();

let pipe = null, embed = null, loading = null;
export const neuralReady = () => !!pipe;
export function loadNeural(onProgress) {
  return loading ||= (async () => {
    const { pipeline } = await import(LIB), files = {};
    const make = device => pipeline('text-to-speech', MODEL, { dtype: 'fp32', device, progress_callback: e => { if (e.status === 'progress' && e.total) { files[e.file] = [e.loaded, e.total]; const v = Object.values(files); onProgress?.(v.reduce((a, b) => a + b[0], 0), 263e6); } } });
    const p = await (navigator.gpu ? make('webgpu').catch(() => make('wasm')) : make('wasm'));
    embed = new Float32Array(await (await fetch(VOICE)).arrayBuffer()); pipe = p;
  })().catch(e => { loading = null; throw e; });
}
const toWav = (x, sr) => {
  const pad = Math.floor(sr * .45), v = new DataView(new ArrayBuffer(44 + (x.length + pad) * 2)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt()));
  w(0, 'RIFF'); v.setUint32(4, v.byteLength - 8, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, v.byteLength - 44, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32000, true);
  return new Blob([v], { type: 'audio/wav' });
};
async function synth(text) { const a = await pipe(`<ko>${text}</ko>`, { speaker_embeddings: embed, num_inference_steps: 6, speed: .9 }); return toWav(a.data ?? a.audio, a.sampling_rate); }

function deviceVoice() {
  const ko = speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang)), male = /injoon|hyunsu|bongjin|gookmin|minsu|male|남성|koc|kod|rocko|reed|eddy|grandpa/i;
  return ko.find(v => male.test(v.name) && !/female/i.test(v.name)) || ko[0];
}
export const hasDeviceVoice = () => 'speechSynthesis' in window;
if (hasDeviceVoice()) speechSynthesis.getVoices();

export class Reader {
  constructor(cb) {
    this.cb = cb; this.a = new Audio(); this.a.preload = 'auto'; this.playing = false; this.i = 0; this.rate = 1; this.token = 0; this.cache = new Map();
    this.a.addEventListener('timeupdate', () => {
      if (this.mode !== 'file') return; const t = this.a.currentTime + .08; let k = 0; while (k + 1 < this.marks.length && this.marks[k + 1] <= t) k++;
      if (t >= this.marks[0] && k !== this.shown) { this.i = this.shown = k; cb.at(k); }
    });
    this.a.addEventListener('ended', () => { if (this.mode === 'file') { this.set(false); cb.end(); } else if (this.mode === 'neural' && this.playing && this.a.src === this.url) this.next(); });
    this.a.addEventListener('pause', () => { if (this.mode === 'file' && this.playing && !this.a.ended) this.set(false); });
    this.a.addEventListener('play', () => { if (this.mode === 'file') this.set(true); });
  }
  set(p) { this.playing = p; this.cb.state(p); }
  async load(h) {
    this.stop(); this.h = h; this.sents = h.paras.flat().map(spoken); this.i = 0; this.cache.clear(); this.marks = h.marks?.flat(); this.src = null; this.mode = null; this.seek = this.broken = false; this.shown = -1; this.preload();
  }
  // 저장해 둔 음성이 있으면 미리 꺼내 둔다
  async preload() {
    const h = this.h; if (!h.audio || !('caches' in window)) return;
    try { const r = await (await caches.open('malsseum-audio')).match(h.audio); if (r) { const b = await r.blob(); if (h === this.h && !this.src) this.setSrc(URL.createObjectURL(b)); } } catch { }
  }
  setSrc(u) { this.src = u; this.a.src = u; this.a.playbackRate = this.rate; }
  async keep(url) { try { const c = await caches.open('malsseum-audio'); if (!await c.match(url)) await c.add(url); } catch { } }
  async play() {
    this.token++; this.set(true);
    if (this.h.audio && !this.broken) {
      this.mode = 'file';
      if (!this.src) { this.setSrc(this.h.audio); this.keep(this.h.audio); }
      if (this.seek) { this.seek = false; this.a.currentTime = this.marks[this.i]; }
      try { await this.a.play(); return; } catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError') return this.set(false); this.broken = true; this.src = null; }
    }
    this.mode = pipe ? 'neural' : 'device';
    // iOS는 손가락이 닿은 순간에만 소리를 허용하므로 미리 열어 둔다
    if (pipe && !this.unlocked) { this.unlocked = true; this.a.src = URL.createObjectURL(toWav(new Float32Array(64), 24000)); this.a.play().catch(() => {}); }
    this.speak();
  }
  wav(i) { if (!this.cache.has(i)) { const s = this.sents[i]; this.cache.set(i, this.q = (this.q || Promise.resolve()).catch(() => {}).then(() => synth(s))); } return this.cache.get(i); }
  async speak() {
    const tk = ++this.token, s = this.sents[this.i]; this.cb.at(this.i);
    if (!s || !/[가-힣A-Za-z]/.test(s)) return this.next();
    if (this.mode === 'neural') {
      try {
        const p = this.wav(this.i); for (const k of [1, 2]) if (this.i + k < this.sents.length) this.wav(this.i + k);
        const b = await p; if (tk !== this.token || !this.playing) return;
        if (this.url) URL.revokeObjectURL(this.url); this.a.src = this.url = URL.createObjectURL(b); this.a.playbackRate = this.rate; this.cache.delete(this.i - 3); await this.a.play();
      } catch (e) { if (tk === this.token) { console.warn(e); this.mode = 'device'; this.speak(); } }
      return;
    }
    if (!hasDeviceVoice()) { this.set(false); return this.cb.error('이 브라우저는 음성 읽기를 지원하지 않습니다.'); }
    speechSynthesis.cancel(); const u = this.u = new SpeechSynthesisUtterance(s), v = deviceVoice();
    if (v) u.voice = v; u.lang = 'ko-KR'; u.pitch = .55; u.rate = .86 * this.rate;
    u.onend = () => { if (tk === this.token && this.playing) setTimeout(() => tk === this.token && this.next(), 350); };
    u.onerror = e => { if (tk === this.token && !/cancel|interrupt/.test(e.error)) { this.set(false); this.cb.error('이 기기에서 한국어 음성을 찾지 못했습니다.'); } };
    speechSynthesis.speak(u);
  }
  next() { if (this.i + 1 >= this.sents.length) { this.token++; this.set(false); this.i = 0; return this.cb.end(); } this.i++; this.speak(); }
  pause() { this.token++; this.a.pause(); if (hasDeviceVoice()) speechSynthesis.cancel(); this.set(false); }
  stop() { this.pause(); if (this.src?.startsWith('blob:')) URL.revokeObjectURL(this.src); this.a.removeAttribute('src'); this.src = null; }
  toggle() { this.playing ? this.pause() : this.play(); }
  jump(i) {
    this.i = Math.max(0, Math.min(this.sents.length - 1, i)); this.cb.at(this.i);
    if (this.h.audio && !this.broken) { if (this.src) this.a.currentTime = this.marks[this.i]; else this.seek = true; if (this.playing) this.a.play().catch(() => {}); } else if (this.playing && this.mode) { this.a.pause(); this.speak(); }
  }
  setRate(r) { this.rate = r; this.a.playbackRate = r; if (this.playing && this.mode === 'device') this.speak(); }
}
