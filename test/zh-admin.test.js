'use strict';

// Dedicated zh-CN coverage: locale completeness, language wiring, first-paint
// metadata, localized 404 pages, Chinese sample menu and WhatsApp template samples.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');

const H = { 'Content-Type': 'application/json', 'X-Dukkan': '1' };
let server;
let base;
let dir;
let cookie = '';

async function call(method, url, body, { auth = false } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { ...H, ...(auth ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* html */ }
  return { status: res.status, json, text, headers: res.headers };
}

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dukkan-zh-'));
  const app = createApp({ dataDir: dir, setupCode: 'ZH-CODE', quiet: true });
  await new Promise((r) => (server = app.listen(0, '127.0.0.1', r)));
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await call('POST', '/api/setup', {
    setupCode: 'ZH-CODE', name: '中文店', whatsapp: '15550001111', currency: 'CNY', lang: 'zh-CN', password: 'supersecret', sample: true,
  });
  assert.equal(r.status, 200, 'setup in Chinese');
  cookie = r.headers.get('set-cookie').split(';')[0];
});

after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('zh-CN locale is complete and actually translated', () => {
  const en = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'en.json'), 'utf8'));
  const zh = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'zh-CN.json'), 'utf8'));
  assert.deepEqual(zh.meta, { name: '简体中文', dir: 'ltr' });
  for (const section of ['store', 'admin']) {
    assert.deepEqual(Object.keys(zh[section]).sort(), Object.keys(en[section]).sort(), `${section} keys`);
    for (const [k, v] of Object.entries(zh[section])) assert.ok(typeof v === 'string' && v.length, `${section}.${k} is non-empty`);
  }
  // Values the gate flagged as left in English.
  for (const k of ['logo', 'cxIntegrationIds', 'cxPublicKey', 'cxPhoneNumberId', 'cxAccessToken']) {
    assert.notEqual(zh.admin[k], en.admin[k], `admin.${k} is translated`);
  }
});

test('zh-CN is offered to the admin and the storefront', async () => {
  const state = await call('GET', '/api/state');
  assert.deepEqual(state.json.languages.find((l) => l.code === 'zh-CN'), { code: 'zh-CN', name: '简体中文', dir: 'ltr' });
  const i18n = await call('GET', '/api/i18n/zh-CN');
  assert.equal(i18n.status, 200);
  assert.equal(i18n.json.strings.save, '保存');
  assert.equal(i18n.json.strings.dir, 'ltr');
  assert.equal(i18n.json.strings.language, '语言', 'language control label is Chinese');
  assert.ok(i18n.json.languages.some((l) => l.code === 'zh-CN'));
});

test('storefront renders in Chinese', async () => {
  const r = await call('GET', '/?lang=zh-CN');
  assert.match(r.text, /<html lang="zh-CN" dir="ltr">/);
  assert.match(r.text, /搜索菜单/);
});

test('admin first paint is Chinese, not Arabic', async () => {
  const r = await call('GET', '/admin');
  assert.match(r.text, /<html lang="zh-CN" dir="ltr">/);
  assert.match(r.text, /<title>Dukkan 后台管理<\/title>/);
  const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'admin.js'), 'utf8');
  assert.match(js, /aria-label="\$\{esc\(T\('language'\)\)\}"/, 'language select label is localized');
  assert.match(js, /lang === 'zh-CN' \? 'zh_CN'/, 'WhatsApp template language defaults to zh_CN');
});

test('404 pages are localized and keep a way back', async () => {
  const page = await call('GET', '/does-not-exist?lang=zh-CN');
  assert.equal(page.status, 404);
  assert.match(page.text, /页面不存在/);
  assert.match(page.text, /href="\/"/);

  const adminPage = await call('GET', '/admin/does-not-exist?lang=zh-CN');
  assert.equal(adminPage.status, 404);
  assert.match(adminPage.text, /页面不存在/);
  assert.match(adminPage.text, /href="\/admin"/);
  assert.match(adminPage.text, /首页/);

  const api = await call('GET', '/api/does-not-exist?lang=zh-CN');
  assert.equal(api.status, 404);
  assert.equal(api.json.error, 'not_found');
  assert.equal(api.json.message, '页面不存在');

  // No ?lang falls back to the shop's own language (zh-CN here).
  const plain = await call('GET', '/does-not-exist');
  assert.equal(plain.status, 404);
  assert.match(plain.text, /页面不存在/);
});

test('sample menu is seeded in Chinese', async () => {
  const data = await call('GET', '/api/admin/data', undefined, { auth: true });
  const names = data.json.categories.map((c) => c.name);
  assert.ok(names.includes('咖啡'), names.join(','));
  assert.ok(data.json.products.some((p) => p.name === '拿铁'), 'Chinese product names seeded');
});

test('WhatsApp default templates include Chinese samples', async () => {
  const w = await call('GET', '/api/admin/whatsapp', undefined, { auth: true });
  assert.ok(w.json.kinds.length >= 2);
  for (const kind of w.json.kinds) {
    assert.ok(kind.sample['zh-CN'], `${kind.key} has a zh-CN sample`);
    assert.match(kind.sample['zh-CN'], /你好/);
  }
  assert.doesNotMatch(JSON.stringify(w.json.kinds.map((k) => k.sample['zh-CN'])), /Hi \{\{1\}\}/);
});
