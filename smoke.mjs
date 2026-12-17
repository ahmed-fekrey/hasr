import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
const html = fs.readFileSync('dist/index.html','utf8');
const js = fs.readFileSync('dist/app.js','utf8');

const ROOM = { id: 'r1', name: 'أوضة', type: 'غرفة', l: '3', w: '3', open: '0', ow: '0', sk: true };
const SUP = [{
  id: 's1', name: 'شركة تجريبية', type: 'بلاط', cat: 'tiles', phone: '01001234567', place: 'مدينة نصر',
  link: 'https://example.com/prices', core: true,
  prices: [{ id: 'p1', material: 'سيراميك', unit: 'م²', price: '185', date: '2026-12-13' }],
}];

const CAT = { v: 1, suppliers: [{ id: 'x1', name: 'مورد احصرلى تجريبي', cat: 'cement', phone: '01000000000', link: 'https://example.com/c', materials: [{ material: 'أسمنت بورتلاندي', unit: 'شيكارة', price: '210', date: '2026-12-10' }] }] };

async function mount(hash, seed, catalog) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && e.message || e)));
  vc.on('error', (...a) => errors.push('console.error ' + a.join(' ')));
  const dom = new JSDOM(html, { runScripts: 'outside-only', virtualConsole: vc, url: 'https://example.test/hasr/' });
  if (seed) dom.window.localStorage.setItem('takeoff.v2', JSON.stringify(seed));
  if (catalog) dom.window.localStorage.setItem('takeoff.catalog', JSON.stringify(catalog));
  dom.window.location.hash = hash;
  try { dom.window.eval(js); } catch (e) { errors.push('eval: ' + e.message); }
  await new Promise(r => setTimeout(r, 700));
  const root = dom.window.document.getElementById('root');
  const text = root ? root.textContent.replace(/\s+/g,' ') : '';
  console.log('---', hash, seed ? '(seeded)' : '', 'len=' + (root ? root.innerHTML.length : -1), 'errors=' + JSON.stringify(errors.slice(0,2)));
  console.log('text:', text.slice(0, 240));
  dom.window.close();
  return text;
}

for (const h of ['#/', '#/rooms', '#/makayasa', '#/suppliers', '#/settings', '#/sheet', '#/sanayeya', '#/finishing', '#/suppliers/new']) await mount(h);
await mount('#/suppliers', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP });
const det = await mount('#/suppliers/s1', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP }, CAT);
const want = ['قائمة الأسعار', 'افتح الموقع', 'واتساب', 'اتصال', '185', 'مورد أساسي'];
for (const w of want) console.log((det.indexOf(w) !== -1 ? 'OK   ' : 'MISS ') + w);

const grouped = await mount('#/suppliers', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP }, CAT);
for (const w of ['أسمنت وحديد', 'بلاط وسيراميك', 'موردين احصرلى', 'مورد احصرلى تجريبي', '210', 'تعديل']) console.log((grouped.indexOf(w) !== -1 ? 'OK   ' : 'MISS ') + w);
const catDet = await mount('#/suppliers/cat-x1', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP }, CAT);
for (const w of ['موردين احصرلى', 'أسمنت بورتلاندي', '210', 'حدّث الأسعار', 'امسح المورد']) console.log((w === 'حدّث الأسعار' || w === 'امسح المورد') ? ((catDet.indexOf(w) === -1 ? 'OK absent ' : 'BAD present ') + w) : ((catDet.indexOf(w) !== -1 ? 'OK   ' : 'MISS ') + w));

const home = await mount('#/', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP });
for (const w of ['الشيت', 'المقايسة', 'الموردين', 'الصنايعية', 'قريبًا', 'ابدأ من هنا']) console.log((home.indexOf(w) !== -1 ? 'OK   ' : 'MISS ') + w);

const FIN = { title: 'تشطيب', priceLabel: 'أسعار ١٢ ديسمبر ٢٠٢٦', priceDate: '2026-12-12', trades: [{ key: 'paint', name: 'دهانات', items: [{ id: 'paint-8', name: 'دهان بلاستيك', basis: 'مساحة الحوائط', unit: 'م²', price: 163, waste: 8 }] }], excluded: ['تكييف سبليت'] };
async function mountFin(hash, seed, fin) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(String(e && e.message || e)));
  const dom = new JSDOM(html, { runScripts: 'outside-only', virtualConsole: vc, url: 'https://example.test/hasr/' });
  if (seed) dom.window.localStorage.setItem('takeoff.v2', JSON.stringify(seed));
  dom.window.localStorage.setItem('takeoff.finishing', JSON.stringify(fin));
  dom.window.location.hash = hash;
  try { dom.window.eval(js); } catch (e) { errors.push('eval: ' + e.message); }
  await new Promise(r => setTimeout(r, 700));
  const root = dom.window.document.getElementById('root');
  const text = root ? root.textContent.replace(/\s+/g, ' ') : '';
  console.log('---', hash, 'errors=' + JSON.stringify(errors.slice(0,2)), 'len=' + (root ? root.innerHTML.length : -1));
  console.log('text:', text.slice(0, 260));
  dom.window.close();
  return text;
}
const finSeeded = await mountFin('#/finishing', { v: 4, rooms: [ROOM], s: {}, p: {}, sup: SUP, fin: { 'paint-8': '20' } }, FIN);
for (const w of ['دهانات', 'دهان بلاستيك', '163', '3,260', 'أسعار ١٢ ديسمبر ٢٠٢٦', 'بنود مش داخلة']) console.log((finSeeded.indexOf(w) !== -1 ? 'OK   ' : 'MISS ') + w);
