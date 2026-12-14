/** Browser smoke test for the single-page dark edition: it loads, its parts work, nothing overflows a phone. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = await mkdtemp(join(tmpdir(), 'sbrs-smoke-'));
const port = 9243;
const browser = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  pathToFileURL(resolve('index.html')).href,
], { windowsHide: true, stdio: 'ignore' });
let socket;
const sleep = ms => new Promise(done => setTimeout(done, ms));

try {
  let tab;
  for (let attempt = 0; attempt < 80 && !tab; attempt++) {
    try { tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page' && t.url.includes('index.html')); } catch {}
    if (!tab) await sleep(100);
  }
  assert.ok(tab, 'Chromium opened the local page');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.addEventListener('open', done, { once: true }); socket.addEventListener('error', fail, { once: true }); });
  const pending = new Map(); const errors = []; let requestId = 0;
  socket.addEventListener('message', event => {
    const m = JSON.parse(event.data);
    if (m.id && pending.has(m.id)) { const { done, fail } = pending.get(m.id); pending.delete(m.id); m.error ? fail(Error(m.error.message)) : done(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' '));
  });
  const command = (method, params = {}) => new Promise((done, fail) => { const id = ++requestId; pending.set(id, { done, fail }); socket.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expression => {
    const r = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await command('Runtime.enable');
  await command('Page.reload');
  await sleep(2000);

  const parts = await evaluate(`({
    styles: document.querySelectorAll('link[rel=stylesheet]').length,
    scripts: document.querySelectorAll('script[src]').length,
    sections: [...document.querySelectorAll('main > section')].map(s => s.className.split(' ')[0]),
    works: document.querySelectorAll('.work').length,
    tracks: document.querySelectorAll('.track-list li').length,
    objectives: document.querySelectorAll('.obj li').length,
    roles: document.querySelectorAll('.roles li').length,
    dates: document.querySelectorAll('.tl-item').length,
    tables: document.querySelectorAll('.tbl').length,
    tiers: document.querySelectorAll('.spo').length,
    members: document.querySelectorAll('.committee-list li:not(.dup)').length,
    lede: document.querySelector('.about-lede').textContent.slice(0, 60),
    theme: (document.querySelector('#statement .vh') || document.getElementById('statement')).textContent,
    lenis: typeof window.Lenis,
    ready: document.documentElement.classList.contains('ready'),
    speakers: document.querySelectorAll('.sp').length,
    opens: document.querySelectorAll('[data-open]').length,
    body: getComputedStyle(document.body).fontFamily
  })`);
  assert.equal(parts.styles, 1, 'one stylesheet');
  assert.equal(parts.scripts, 6, 'lenis, config, countries, forms, the cell field and the page script');
  assert.deepEqual(parts.sections, ['hero', 'flyer-band', 'orgs', 'about', 'about-sbrs', 'highlights', 'tracks', 'speakers', 'partners', 'partners', 'dates', 'fees', 'sponsors', 'donate', 'venue', 'stay', 'explore', 'committee', 'partners']);
  // the professor's content, as on the main site
  assert.equal(parts.lede, 'The Sustainable Biomanufacturers & Research Society (SBRS) i', 'the introduction is the given text');
  assert.equal(parts.theme, 'Advanced Materials Meet Intelligent Design and Sustainable Healthcare Innovation');
  assert.equal(parts.objectives, 5); assert.equal(parts.roles, 12); assert.equal(parts.dates, 7);
  assert.equal(parts.tables, 2); assert.equal(parts.tiers, 4); assert.equal(parts.members, 58);

  // the mark: a dragged piece follows the pointer, and springs home once let go
  const pc = await evaluate(`(() => { const r = document.querySelector('.mark .p4').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', x: pc[0], y: pc[1], button: 'left', clickCount: 1 });
  for (let k = 1; k <= 6; k++) await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pc[0] - k * 20, y: pc[1] + k * 15, button: 'left' });
  const dragged = await evaluate(`document.querySelector('.mark .p4').style.transform`);
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pc[0] - 120, y: pc[1] + 90, button: 'left', clickCount: 1 });
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  await sleep(3500);
  const home = await evaluate(`document.querySelector('.mark .p4').style.transform`);
  assert.match(dragged, /translate\(-\d/, 'a dragged piece follows the pointer');
  assert.match(home, /translate\(-?0(\.0+)?px,\s*-?0(\.0+)?px\) rotate\(-?0(\.0+)?deg\)/, 'and springs home');
  assert.equal(parts.works, 4); assert.equal(parts.tracks, 11); assert.equal(parts.speakers, 29, '21 speakers and 8 committee portraits');
  assert.equal(parts.opens, 8, 'eight buttons open a form');

  // a track row opens the abstract form with that track chosen
  const track = await evaluate(`(() => {
    document.querySelectorAll('.tk-go')[7].click();
    const d = document.getElementById('dlgAbstract'), v = document.getElementById('a-track').value, open = d.open;
    d.close(); document.documentElement.style.overflow = '';
    return [document.querySelectorAll('.tk-go').length, open, v];
  })()`);
  assert.deepEqual(track, [11, true, 'Bioelectronics, Neural Engineering and Human–Machine Interfaces'], 'each track starts its own abstract');

  // About: a pinned story at a desktop size. Scrolled to the end, the last objective holds the screen at "5 / 5".
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(400);
  const storyState = await evaluate(`(async () => {
    const sec = document.getElementById('about');
    window.dispatchEvent(new Event('resize'));
    await new Promise(r => setTimeout(r, 200));
    const on = sec.classList.contains('story');
    window.scrollTo(0, sec.offsetTop + sec.offsetHeight - innerHeight - 5);
    await new Promise(r => setTimeout(r, 400));
    const last = sec.querySelectorAll('.obj li')[4];
    return { on, count: sec.querySelector('.story-count span').textContent, last: getComputedStyle(last).opacity, lede: getComputedStyle(sec.querySelector('.story-intro')).opacity };
  })()`);
  assert.ok(storyState.on, 'the About story runs at 1440x900');
  assert.equal(storyState.count, '5 / 5'); assert.equal(storyState.last, '1'); assert.equal(storyState.lede, '0');
  await evaluate('window.scrollTo(0, 0)');

  // the fee finder answers from the published tables: a foreign student with membership, late rate, pays $600
  const fee = await evaluate(`(async () => {
    const set = (n, v) => { const i = document.querySelector('input[name="' + n + '"][value="' + v + '"]'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); };
    set('ff-category', '1'); set('ff-origin', 'foreign'); set('ff-package', 'member'); set('ff-rate', 'late');
    await new Promise(r => setTimeout(r, 500));
    return [document.getElementById('finderPrice').textContent, document.querySelector('.tbl td.is-picked').textContent.trim()];
  })()`);
  assert.deepEqual(fee, ['$600', '$600'], 'the finder shows the price and marks its cell');
  assert.equal(parts.lenis, 'function', 'smooth scroll loaded');
  assert.ok(parts.ready, 'hero entrance ran');
  assert.match(parts.body, /Archivo/);

  // every Register and Submit-an-abstract button opens its form; a filled form offers ways to send it
  const forms = await evaluate(`(async () => {
    const out = [];
    for (const a of document.querySelectorAll('[data-open]')) {
      a.click();
      const d = document.querySelector(a.dataset.open === 'register' ? '#dlgRegister' : '#dlgAbstract');
      out.push(d.open); d.close(); document.documentElement.style.overflow = '';
    }
    const d = document.getElementById('dlgRegister'); d.showModal();
    const f = document.getElementById('form-registration');
    for (const el of f.querySelectorAll('[data-req]')) {
      if (el.tagName === 'SELECT') { el.selectedIndex = el.options.length > 1 ? 1 : 0; el.dispatchEvent(new Event('change')); }
      else el.value = el.type === 'email' ? 'test@example.org' : 'Test value';
    }
    const phone = f.querySelector('[data-phone]'); if (phone) phone.value = '9876543210';
    f.requestSubmit();
    await new Promise(r => setTimeout(r, 200));
    const st = f.querySelector('.dlg-status');
    const res = { opened: out, status: st.className, gmail: !!st.querySelector('a[href^="https://mail.google.com"]'), bad: [...f.querySelectorAll('.f.bad label')].map(l => l.textContent) };
    d.close();
    return res;
  })()`);
  assert.ok(forms.opened.every(Boolean), 'every form button opens its dialog');
  assert.deepEqual(forms.bad, [], 'filled form validates');
  assert.equal(forms.status, 'dlg-status ok', 'a filled form is accepted');
  assert.ok(forms.gmail, 'with no endpoint, the form offers Gmail');

  // every image loads, once lazy images are pulled in
  await evaluate(`document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager')`);
  await sleep(1500);
  const broken = await evaluate(`[...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src'))`);
  assert.deepEqual(broken, [], 'every image loads');


  // the menu opens and Escape closes it
  const menu = await evaluate(`(() => { const b = document.querySelector('.menu-btn'), p = document.getElementById('menuPanel'); b.click(); const a = p.hidden; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return [a, p.hidden]; })()`);
  assert.deepEqual(menu, [false, true], 'menu opens and closes');

  // no sideways scroll on phones
  for (const width of [390, 375, 360, 320]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: true });
    await sleep(300);
    const over = await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    assert.ok(over <= 0, `no horizontal overflow at ${width}px (${over}px)`);
  }
  assert.deepEqual(errors, [], 'no console errors');
  console.log('Static site smoke test passed');
} finally {
  try { socket?.close(); } catch {}
  browser.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
