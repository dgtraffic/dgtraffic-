// 아이콘·스토어 이미지 생성: node tools/assets.js (playwright 필요)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), url = 'file://' + R + '/www/index.html', res = R + '/android/app/src/main/res/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1100 } });
  const fox = 'data:image/webp;base64,' + fs.readFileSync(R + '/tools/art/fox.webp').toString('base64');
  // 여우 원화를 정사각형으로. pad = 어댑티브 아이콘의 잘리는 테두리만큼 축소
  const icon = (pad, r = 0) => `<svg viewBox="0 0 200 200"><defs><clipPath id="c"><rect width="200" height="200" rx="${r}"/></clipPath><linearGradient id="m" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".12" stop-color="#fff"/></linearGradient><mask id="k"><rect x="${pad}" y="${pad}" width="${200 - 2 * pad}" height="300" fill="url(#m)"/></mask></defs><g clip-path="url(#c)"><rect width="200" height="200" fill="#e9bd70"/><image href="${fox}" x="${pad}" y="${pad}" width="${200 - 2 * pad}" height="${(200 - 2 * pad) * 1.22}" ${pad ? 'mask="url(#k)"' : ''}/></g></svg>`;
  const png = async (s, size, file) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`);
    await p.screenshot({ path: file, clip: { x: 0, y: 0, width: size, height: size }, omitBackground: true });
  };
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await png(icon(22), 108 * k, `${res}mipmap-${d}/ic_launcher_background.png`);
    await png('<svg></svg>', 108 * k, `${res}mipmap-${d}/ic_launcher_foreground.png`);
  }
  await png(icon(0), 512, R + '/store/icon-512.png');
  // 그래픽 이미지 1024x500
  const g = await b.newPage({ viewport: { width: 1024, height: 500 } });
  await g.goto(url);
  await g.evaluate(async () => {
    const card = (id, x, r) => `<div class="card" style="--c:${EB.BY_ID[id].color};position:absolute;width:172px;left:${x}px;top:225px;transform:rotate(${r}deg)"><span class="art"><img src="art/${id}-2.webp"></span><b>${EB.BY_ID[id].name}</b><span class="v">${EB.BY_ID[id].val}</span></div>`;
    document.body.innerHTML = `<div style="width:1024px;height:500px;position:relative;overflow:hidden;background:linear-gradient(#1b140ecc,#1b140e33),url(art/board.webp) center/cover"><h1 style="text-align:center;padding-top:34px;font-size:150px;color:#ffcf4a;text-shadow:0 7px 0 #8a3b12,0 12px 0 #0008">에픽난투</h1>${card('alchemist', 80, -14)}${card('frost', 252, -6)}${card('tiger', 426, 0)}${card('shield', 600, 6)}${card('fox', 774, 14)}</div>`;
    await document.fonts.load('40px BHS', '에픽난투');
  });
  await g.waitForTimeout(200); await g.screenshot({ path: R + '/store/feature-1024x500.png' });
  // 휴대전화 스크린샷 1080x1920
  const s = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
  const shot = (n) => s.screenshot({ path: `${R}/store/screenshot-${n}.png` });
  await s.goto(url); await s.evaluate(() => localStorage.setItem('epic-brawl-v1', JSON.stringify({ seen: true, sound: false, coins: 240, train: Object.fromEntries(EB.CARDS.map((c, i) => [c.id, { lv: { frost: 4, tiger: 5, fox: 3, hunter: 4, smith: 3, shield: 5, deer: 3, alchemist: 3 }[c.id] || 1 + (i % 2), path: 'power' }])) }))); await s.reload();
  await s.waitForTimeout(300); await shot('1-home');
  await s.click('[data-a=grow]'); await s.waitForTimeout(300); await shot('5-grow'); await s.click('[data-a=home]');
  await s.click('[data-a=solo]'); await s.click('[data-r="3"]'); await s.click('[data-r="1"]');
  await s.waitForSelector('.pool .pick'); await s.waitForTimeout(2000); await shot('2-draft');
  await s.click('.pool .pick >> nth=0'); await shot('3-card'); await s.click('[data-r=go]');
  await s.waitForSelector('.hand .pick'); await s.click('.hand .pick >> nth=0'); await s.click('[data-r=go]');
  await s.waitForSelector('[data-a=next]'); await s.waitForTimeout(4200); await shot('4-battle');
  await s.reload(); await s.click('[data-a=rules]'); await s.evaluate(() => { document.querySelector('.screen').scrollTop = document.querySelector('.screen>h2').offsetTop - 20; }); await shot('6-cards');
  await p.setContent(`<style>*{margin:0}svg{width:192px;height:192px;display:block}</style>${icon(0, 40)}`);
  const w = await p.screenshot({ clip: { x: 0, y: 0, width: 192, height: 192 }, omitBackground: true });
  const d = await p.evaluate(async (x) => { const i = new Image(); i.src = 'data:image/png;base64,' + x; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 192; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.85).split(',')[1]; }, w.toString('base64'));
  fs.writeFileSync(R + '/www/icon.webp', Buffer.from(d, 'base64'));
  await b.close();
})();
