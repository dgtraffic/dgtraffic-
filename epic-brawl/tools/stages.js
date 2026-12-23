// 성장 단계별 카드 그림 생성: node tools/stages.js
// tools/art/<id>.webp (정예 원화) → www/art/<id>-1.webp 수련생, -2 정예, -3 전설
// 단계별 원화가 생기면 www/art 의 해당 파일(492x600)만 바꾸면 됩니다.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const EB = require('../www/engine.js'), out = path.join(__dirname, '../www/art/');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 492, height: 600 } });
  await p.setContent('<body style="margin:0"></body>'); await p.addScriptTag({ path: path.join(__dirname, 'art-src.js') });
  for (const { id, color } of EB.CARDS) {
    const src = 'data:image/webp;base64,' + fs.readFileSync(path.join(__dirname, 'art', id + '.webp')).toString('base64');
    for (const st of [1, 2, 3]) {
      await p.evaluate(async ({ id, src, st, color }) => {
        let seed = id.length * 7919 + id.charCodeAt(0); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const wrap = (x) => { document.body.innerHTML = `<svg width="492" height="600" viewBox="0 0 164 200">${x}</svg>`; };
        if (st === 1) {
          const [a, c, f] = EBArt.raw(id), k = 'stroke="#6b4a2c" stroke-width="1.2"';
          wrap(`<defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="#f4e6c4"/></linearGradient></defs>
            <rect width="164" height="200" fill="url(#s)"/><path d="M0 118Q40 100 82 112T164 106V200H0Z" fill="${c}" opacity=".35"/>
            ${[4, 30, 56, 82, 108, 134].map((x) => `<path d="M${x} 176V112L${x + 11} 104L${x + 22} 112V176Z" fill="#c79a62" ${k}/>`).join('')}<path d="M0 124H164V131H0ZM0 154H164V161H0Z" fill="#a87a48" ${k}/>
            <rect y="172" width="164" height="28" fill="#d9b679"/><ellipse cx="82" cy="190" rx="52" ry="8" fill="#0003"/>
            <g transform="translate(3 34) scale(.79)" stroke="#3a2618" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M42 204H158" stroke="none"/>${f()}<path d="M40 204H160" fill="none"/></g>
            <path d="M12 192q3-12 6 0q2-15 6 0M140 194q3-12 6 0q2-15 6 0" fill="none" stroke="#6d9a3f" stroke-width="2.5"/>`);
        } else {
          const spark = Array.from({ length: 46 }, () => { const x = rnd() * 164, y = rnd() * 200, r = 0.5 + rnd() * 2.1; return `<path d="M${x} ${y - r * 2}L${x + r * .5} ${y - r * .5}L${x + r * 2} ${y}L${x + r * .5} ${y + r * .5}L${x} ${y + r * 2}L${x - r * .5} ${y + r * .5}L${x - r * 2} ${y}L${x - r * .5} ${y - r * .5}Z" fill="#fff3b0" opacity="${.45 + rnd() * .55}"/>`; }).join('');
          const rays = Array.from({ length: 18 }, (_, i) => `<path d="M0 0L-7 -230L7 -230Z" transform="translate(82 84) rotate(${i * 20 + 7})" fill="#ffe9a0"/>`).join('');
          const corner = (t) => `<g transform="${t}"><path d="M4 40V10Q4 4 10 4H40Q26 8 22 14Q18 20 14 22Q8 26 4 40Z" fill="url(#au)" stroke="#6b3f08" stroke-width="1"/><path d="M13 13l4-5 4 5-4 5Z" fill="#ff5d4a" stroke="#6b3f08" stroke-width=".8"/></g>`;
          wrap(st === 2 ? `<image href="${src}" width="164" height="200" preserveAspectRatio="none" style="filter:saturate(.86) brightness(.95)"/>`
            : `<defs><linearGradient id="au" x2="1" y2="1"><stop stop-color="#fff6c2"/><stop offset=".5" stop-color="#f2b632"/><stop offset="1" stop-color="#a86410"/></linearGradient>
              <radialGradient id="r" cx=".5" cy=".42" r=".62"><stop offset=".3" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><mask id="m"><rect width="164" height="200" fill="url(#r)"/></mask>
              <radialGradient id="v" cx=".5" cy=".42" r=".75"><stop offset=".45" stop-color="#ffcf4a" stop-opacity="0"/><stop offset="1" stop-color="#ff9d1e" stop-opacity=".62"/></radialGradient></defs>
              <image href="${src}" x="-8" y="-4" width="180" height="219.5" preserveAspectRatio="none" style="filter:saturate(1.35) contrast(1.12) brightness(1.1)"/>
              <g mask="url(#m)" style="mix-blend-mode:screen" opacity=".55">${rays}</g><rect width="164" height="200" fill="url(#v)" style="mix-blend-mode:screen"/>
              ${spark}<rect x="4" y="4" width="156" height="192" rx="6" fill="none" stroke="url(#au)" stroke-width="3.5"/>${corner('')}${corner('translate(164 0) scale(-1 1)')}${corner('translate(0 200) scale(1 -1)')}${corner('translate(164 200) scale(-1 -1)')}`);
        }
        const im = document.querySelector('image'); if (im) { const i = new Image(); i.src = src; await i.decode(); }
      }, { id, src, st, color });
      const png = (await p.screenshot()).toString('base64');
      const webp = await p.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = 492; c.height = 600; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png);
      fs.writeFileSync(`${out}${id}-${st}.webp`, Buffer.from(webp, 'base64'));
    }
  }
  await b.close();
})();
