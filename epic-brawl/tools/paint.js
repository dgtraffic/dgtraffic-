// 원화가 없는 캐릭터의 SVG에 명암·질감을 입혀 www/art/*.webp 로 저장: node tools/paint.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = path.join(__dirname, '../www/art/');
const IDS = ['villager', 'golem', 'goblin', 'frog', 'iz', 'lightmage', 'knight', 'crow', 'turtle'];
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 492, height: 600 } });
  await p.setContent('<body style="margin:0"></body>');
  await p.addScriptTag({ path: path.join(__dirname, 'art-src.js') });
  for (const id of IDS) {
    await p.evaluate((id) => {
      const [a, c, f] = EBArt.raw(id);
      const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(id.length * 7919 + id.charCodeAt(0));
      const sparks = Array.from({ length: 26 }, () => `<circle cx="${rnd() * 164}" cy="${rnd() * 200}" r="${0.4 + rnd() * 1.3}" fill="#fff6d0" opacity="${0.3 + rnd() * 0.6}"/>`).join('');
      document.body.innerHTML = `<svg width="492" height="600" viewBox="0 0 164 200"><defs>
        <radialGradient id="bg" cx=".5" cy=".38" r=".8"><stop stop-color="${a}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="#120d14"/></radialGradient>
        <linearGradient id="sh" x1="0" y1="0" x2=".35" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0b0618" stop-opacity=".72"/></linearGradient>
        <filter id="smoke" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".012 .022" numOctaves="5" seed="${id.length + id.charCodeAt(1)}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  2.2 0 0 0 -.95"/></filter>
        <filter id="paint" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" result="n"/>
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" result="d"/>
          <feColorMatrix in="d" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .4 .5 .2 0 0" result="lum"/><feComposite in="lum" in2="d" operator="in"/><feGaussianBlur stdDeviation="3.4" result="h"/>
          <feDiffuseLighting in="h" surfaceScale="7" diffuseConstant="1.15" lighting-color="#fff3dc" result="l"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
          <feComposite in="d" in2="l" operator="arithmetic" k1="1.05" k2=".12" result="lit"/>
          <feTurbulence type="fractalNoise" baseFrequency=".09 .3" numOctaves="3" seed="9"/><feColorMatrix values=".3 0 0 0 .78 .3 0 0 0 .77 .3 0 0 0 .75 0 0 0 0 1" result="g"/>
          <feBlend in="lit" in2="g" mode="multiply"/><feComposite in2="d" operator="in"/>
        </filter>
        <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.5"/><feGaussianBlur stdDeviation="5"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .92  0 0 0 0 .7  0 0 0 .75 0"/></filter></defs>
        <rect width="164" height="200" fill="url(#bg)"/><rect width="164" height="200" filter="url(#smoke)" opacity=".4"/>
        <g id="who" transform="translate(-13 3) scale(.95)" stroke="#1a1018" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" filter="url(#glow)">${f()}</g>
        <g transform="translate(-13 3) scale(.95)" stroke="#1a1018" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" filter="url(#paint)">${f()}</g>
        ${sparks}<rect width="164" height="200" fill="url(#sh)"/></svg>`;
    }, id);
    const png = await p.screenshot();
    const webp = await p.evaluate(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = 492; c.height = 600; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.82).split(',')[1]; }, png.toString('base64'));
    fs.writeFileSync(out + id + '.webp', Buffer.from(webp, 'base64'));
  }
  await b.close();
})();
