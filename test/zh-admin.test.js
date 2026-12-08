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
  assert.equal(zh.admin.stepLogo, '上传您的标志', 'quick-start uses the same 标志 term as the design page');
});

// Technical proper nouns allowed to stay in Latin script — see docs/i18n-zh-whitelist.md.
const ZH_LATIN_WHITELIST = new Set([
  // brands and platforms
  'whatsapp', 'telegram', 'botfather', 'newbot', 'start', 'meta', 'business', 'system', 'users', 'manager', 'message', 'templates',
  'stripe', 'developers', 'api', 'keys', 'checkout.session.completed', 'sk_live_', 'sk_test_',
  'paymob', 'settings', 'payment', 'integrations', 'integration',
  'google', 'excel', 'instagram', 'tiktok', 'hostinger', 'iphone', 'dukkan', 'welcome10',
  'smtp', 'hmac', 'url', 'csv', 'cloud', 'egp', 'sar', 'usd',
  // connection-page field names and literals
  'token', 'id', 'phone', 'number', 'access', 'public', 'key', 'secret', 'webhook', 'code', 'setup', 'setup_code',
  'developers.facebook.com',
]);

test('zh-CN only keeps English for whitelisted technical terms', () => {
  const zh = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'zh-CN.json'), 'utf8'));
  const tokens = new Set();
  for (const section of ['store', 'admin']) {
    for (const value of Object.values(zh[section])) {
      const text = value.replace(/\{\{[^{}]*\}\}/g, ' ').replace(/\{[^{}]*\}/g, ' ');
      for (const m of text.match(/[A-Za-z][A-Za-z0-9_./:@%+-]*/g) || []) tokens.add(m.toLowerCase());
    }
  }
  const unexpected = [...tokens].filter((t) => !ZH_LATIN_WHITELIST.has(t)).sort();
  assert.deepEqual(unexpected, [], `Latin terms outside the whitelist: ${unexpected.join(', ')}`);
  // The connection-page terms the gate named must stay whitelisted.
  for (const term of ['token', 'integration', 'id', 'phone', 'number', 'access', 'public', 'key']) {
    assert.ok(ZH_LATIN_WHITELIST.has(term), `whitelist covers ${term}`);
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
  assert.match(js, /dk_admin_lang=\$\{encodeURIComponent\(lang\)\}/, 'admin language cookie is written');
});

async function freshApp(lang) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'dukkan-lang-'));
  const app = createApp({ dataDir: d, setupCode: 'X', quiet: true });
  app.locals.store.updateSettings({ lang });
  const srv = await new Promise((r) => { const x = app.listen(0, '127.0.0.1', () => r(x)); });
  return {
    base: `http://127.0.0.1:${srv.address().port}`,
    close() { srv.close(); fs.rmSync(d, { recursive: true, force: true }); },
  };
}

test('admin first paint follows the shop default language', async () => {
  const ar = await freshApp('ar');
  try {
    const html = await (await fetch(`${ar.base}/admin`)).text();
    assert.match(html, /<html lang="ar" dir="rtl">/);
    assert.match(html, /<title>لوحة تحكم Dukkan<\/title>/);
  } finally {
    ar.close();
  }
  const en = await freshApp('en');
  try {
    const html = await (await fetch(`${en.base}/admin`)).text();
    assert.match(html, /<html lang="en" dir="ltr">/);
    assert.match(html, /<title>Dukkan Admin<\/title>/);
  } finally {
    en.close();
  }
});

test('admin first paint honors the admin language cookie', async () => {
  const get = (cookie) => fetch(`${base}/admin`, { headers: cookie ? { Cookie: cookie } : {} }).then((r) => r.text());
  const ar = await get('dk_admin_lang=ar');
  assert.match(ar, /<html lang="ar" dir="rtl">/);
  assert.match(ar, /<title>لوحة تحكم Dukkan<\/title>/);
  const en = await get('dk_admin_lang=en');
  assert.match(en, /<html lang="en" dir="ltr">/);
  assert.match(en, /<title>Dukkan Admin<\/title>/);
  const bad = await get('dk_admin_lang=xx');
  assert.match(bad, /<html lang="zh-CN" dir="ltr">/, 'invalid cookie falls back to the shop default');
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

test('500 errors are localized', async () => {
  // A throwing branding hook makes every page/API render fail after setup, so the
  // error handler is exercised exactly like a real server error.
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'dukkan-zh-500-'));
  const app = createApp({ dataDir: dir2, setupCode: 'ZH-500', quiet: true, branding: () => { throw new Error('boom'); } });
  const srv = await new Promise((r) => { const x = app.listen(0, '127.0.0.1', () => r(x)); });
  const b = `http://127.0.0.1:${srv.address().port}`;
  const origError = console.error;
  console.error = () => {};
  try {
    const setup = await fetch(`${b}/api/setup`, {
      method: 'POST', headers: H, redirect: 'manual',
      body: JSON.stringify({ setupCode: 'ZH-500', name: '中文店', whatsapp: '15550001111', currency: 'CNY', lang: 'zh-CN', password: 'supersecret' }),
    });
    assert.equal(setup.status, 200);
    const page = await fetch(`${b}/?lang=zh-CN`, { redirect: 'manual' });
    assert.equal(page.status, 500);
    const html = await page.text();
    assert.match(html, /服务器出错了/);
    assert.match(html, /href="\/"/);
    const api = await fetch(`${b}/api/state?lang=zh-CN`, { headers: H });
    assert.equal(api.status, 500);
    const json = await api.json();
    assert.equal(json.error, 'server_error');
    assert.equal(json.message, '服务器出错了，请稍后重试。');
  } finally {
    console.error = origError;
    srv.close();
    fs.rmSync(dir2, { recursive: true, force: true });
  }
});
