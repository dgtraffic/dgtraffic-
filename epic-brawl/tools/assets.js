// 아이콘·스토어 이미지 생성: node tools/assets.js (playwright 필요)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), url = 'file://' + R + '/www/index.html', res = R + '/android/app/src/main/res/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1100 } });
  await p.goto(url); await p.evaluate(() => document.fonts.load('40px BHS', '에픽난투'));
  const crow = await p.evaluate(() => window.EBArt.svg('crow'));
  const inner = crow.slice(crow.indexOf('<g '), -6), defs = crow.slice(crow.indexOf('<defs>'), crow.indexOf('</defs>') + 7);
  // 어댑티브 아이콘의 안전 영역에 맞춰 축소하고 몸통을 아래로 연장
  const art = (k) => `<g transform="translate(100 104) scale(${k}) translate(-100 -86)"><rect x="20" y="198" width="160" height="160" fill="#2b2145"/>${inner}</g>`;
  const svg = (bg, k, r = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${defs}<clipPath id="c"><rect width="200" height="200" rx="${r}"/></clipPath><g clip-path="url(#c)">${bg ? '<rect width="200" height="200" fill="url(#gcrow)"/>' : ''}${k ? art(k) : ''}</g></svg>`;
  fs.writeFileSync(R + '/www/icon.svg', svg(true, 0.92, 40));
  const png = async (s, size, file) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${s}`);
    await p.screenshot({ path: file, clip: { x: 0, y: 0, width: size, height: size }, omitBackground: true });
  };
  for (const [d, k] of [['mdpi', 1], ['hdpi', 1.5], ['xhdpi', 2], ['xxhdpi', 3], ['xxxhdpi', 4]]) {
    await png(svg(false, 0.6), 108 * k, `${res}mipmap-${d}/ic_launcher_foreground.png`);
    await png(svg(true, 0), 108 * k, `${res}mipmap-${d}/ic_launcher_background.png`);
  }
  await png(svg(true, 0.92), 512, R + '/store/icon-512.png');
  // 그래픽 이미지 1024x500
  const g = await b.newPage({ viewport: { width: 1024, height: 500 } });
  await g.goto(url);
  await g.evaluate(async () => {
    const card = (id, x, r) => `<div class="card" style="position:absolute;width:172px;left:${x}px;top:225px;transform:rotate(${r}deg)"><span class="art">${EBArt.svg(id)}</span><b>${EB.BY_ID[id].name}</b><span class="v">${EB.BY_ID[id].val}</span></div>`;
    document.body.innerHTML = `<div style="width:1024px;height:500px;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 120%,#e2b46f 0 34%,#a8703c 34.3% 43%,#fff0c4 43.2% 44%,#5b3a63 44.2%,#160f2b 90%)"><h1 style="text-align:center;padding-top:34px;font-size:150px;color:#ffcf4a;text-shadow:0 7px 0 #8a3b12,0 12px 0 #0008">에픽난투</h1>${card('goblin', 80, -14)}${card('frost', 252, -6)}${card('crow', 426, 0)}${card('shield', 600, 6)}${card('fox', 774, 14)}</div>`;
    await document.fonts.load('40px BHS', '에픽난투');
  });
  await g.waitForTimeout(200); await g.screenshot({ path: R + '/store/feature-1024x500.png' });
  // 휴대전화 스크린샷 1080x1920
  const s = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
  const shot = (n) => s.screenshot({ path: `${R}/store/screenshot-${n}.png` });
  await s.goto(url); await s.evaluate(() => localStorage.setItem('epic-brawl-v1', JSON.stringify({ seen: true, sound: false, coins: 120 }))); await s.reload();
  await s.waitForTimeout(300); await shot('1-home');
  await s.click('[data-a=solo]'); await s.click('[data-r="1"]');
  await s.waitForSelector('.pool .pick'); await s.waitForTimeout(2000); await shot('2-draft');
  await s.click('.pool .pick >> nth=0'); await shot('3-card'); await s.click('[data-r=go]');
  await s.waitForSelector('.hand .pick'); await s.click('.hand .pick >> nth=0'); await s.click('[data-r=go]');
  await s.waitForSelector('[data-a=next]'); await s.waitForTimeout(2000); await shot('4-battle');
  await s.reload(); await s.click('[data-a=rules]'); await s.evaluate(() => { document.querySelector('.screen').scrollTop = document.querySelector('.screen>h2').offsetTop - 20; }); await shot('5-cards');
  await b.close();
})();
