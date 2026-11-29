'use strict';

// /vip ($1 por 14 días): un GET anónimo nunca crea sesión de Stripe, el botón firmado del bot
// va directo, y el webhook activa 14 días y le avisa al usuario por Telegram.
const http = require('http');

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('geoip-lite', () => ({ lookup: jest.fn(() => null) }));
jest.mock('stripe', () => {
  const constructEvent = jest.fn();
  const create = jest.fn();
  const Stripe = jest.fn(() => ({
    webhooks: { constructEvent },
    checkout: { sessions: { create } },
    customers: { create: jest.fn(), retrieve: jest.fn() },
    subscriptions: { retrieve: jest.fn() },
  }));
  Stripe.constructEvent = constructEvent;
  Stripe.sessionCreate = create;
  return Stripe;
});

const Stripe = require('stripe');
const { cleanEnv } = require('./helpers');
const { reset, col } = require('../src/database');
const rateLimit = require('../src/services/rateLimit');
const webSession = require('../src/web/webSession');
const stripePay = require('../src/services/payments/stripe');
const bot = require('../src/bot');
const { createApp } = require('../src/app');
const seo = require('../src/web/seo');

function request(app, method, urlPath, { body = '', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const req = http.request({
        port: server.address().port,
        path: urlPath,
        method,
        headers: { 'accept-encoding': 'identity', 'content-type': 'application/x-www-form-urlencoded', 'content-length': Buffer.byteLength(body), ...headers },
      }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => server.close(() => resolve({ status: res.statusCode, location: res.headers.location || '', body: Buffer.concat(chunks).toString('utf8') })));
      });
      req.on('error', reject);
      req.end(body);
    });
  });
}

beforeEach(() => {
  cleanEnv();
  reset();
  if (rateLimit.reset) rateLimit.reset();
  Stripe.sessionCreate.mockReset();
  Stripe.constructEvent.mockReset();
  process.env.NODE_ENV = 'test';
  process.env.FEATURE_PAYMENTS_STRIPE = 'on';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
  process.env.PUBLIC_BASE_URL = 'http://local.test';
  Stripe.sessionCreate.mockResolvedValue({ id: 'cs_test_vip', url: 'https://checkout.stripe.test/cs_test_vip' });
});

afterEach(() => {
  cleanEnv();
  process.env.NODE_ENV = 'test';
  jest.restoreAllMocks();
});

test('GET /vip sin token (landing, crawler, preview) muestra confirmación y NO crea sesión', async () => {
  const res = await request(createApp(), 'GET', '/vip');
  expect(res.status).toBe(200);
  expect(res.body).toContain('<form method="post" action="/vip">');
  expect(res.body).toContain('noindex');
  expect(Stripe.sessionCreate).not.toHaveBeenCalled();
});

test('POST /vip crea el checkout de $1 por 14 días', async () => {
  const res = await request(createApp(), 'POST', '/vip');
  expect(res.status).toBe(303);
  expect(res.location).toBe('https://checkout.stripe.test/cs_test_vip');
  const args = Stripe.sessionCreate.mock.calls[0][0];
  expect(args.metadata.plan).toBe('vip14d');
  expect(args.line_items[0].price_data.unit_amount).toBe(100);
});

test('GET /vip con token firmado del bot va directo a Stripe con el usuario', async () => {
  const token = webSession.sign('321', { origin: 'tg_vip' });
  const res = await request(createApp(), 'GET', `/vip?s=${encodeURIComponent(token)}`);
  expect(res.status).toBe(303);
  const ref = Stripe.sessionCreate.mock.calls[0][0].client_reference_id;
  const checkout = await col('Checkout').findOne({ externalReference: ref });
  expect(String(checkout.telegramUserId)).toBe('321');
});

test('GET /vip con token falso no crea sesión', async () => {
  const res = await request(createApp(), 'GET', '/vip?s=falso');
  expect(res.status).toBe(200);
  expect(Stripe.sessionCreate).not.toHaveBeenCalled();
});

test('robots.txt no deja indexar /vip', () => {
  expect(seo.robots()).toContain('Disallow: /vip');
});

test('webhook VIP: activa 14 días, embudo once_14d y DM al usuario', async () => {
  const sendMessage = jest.fn().mockResolvedValue({});
  jest.spyOn(bot, 'getBot').mockReturnValue({ sendMessage });
  Stripe.constructEvent.mockImplementation((b) => JSON.parse(b.toString()));
  await col('Checkout').create({ externalReference: 'ref-vip', telegramUserId: '555', provider: 'stripe', currency: 'USD' });
  const event = {
    id: 'evt_vip',
    type: 'checkout.session.completed',
    created: Math.floor(Date.now() / 1000),
    data: { object: { id: 'cs_live_vip', currency: 'usd', amount_total: 100, client_reference_id: 'ref-vip', metadata: { plan: 'vip14d', external_reference: 'ref-vip' } } },
  };
  const out = await stripePay.handleWebhook({ body: Buffer.from(JSON.stringify(event)), headers: { 'stripe-signature': 't' } });
  expect(out.status).toBe(200);

  const ent = await col('Entitlement').findOne({ telegramUserId: '555' });
  const days = (new Date(ent.proUntil).getTime() - Date.now()) / 86400000;
  expect(days).toBeGreaterThan(13.9);
  expect(days).toBeLessThan(14.1);

  const paid = await col('FunnelEvent').findOne({ event: 'pro_paid' });
  expect(paid.interval).toBe('once_14d');

  const dm = sendMessage.mock.calls.find((c) => String(c[0]) === '555');
  expect(dm && dm[1]).toMatch(/VIP activo hasta/);
});

test('GET /vip con link del resumen diario (vip-link) va directo y sin cookie de /pro', async () => {
  const res = await request(createApp(), 'GET', `/vip?s=${encodeURIComponent(webSession.signVipLink('777'))}`);
  expect(res.status).toBe(303);
  const ref = Stripe.sessionCreate.mock.calls[0][0].client_reference_id;
  const checkout = await col('Checkout').findOne({ externalReference: ref });
  expect(String(checkout.telegramUserId)).toBe('777');
});

test('IndexNow: sirve la clave solo si coincide con INDEXNOW_KEY', async () => {
  process.env.INDEXNOW_KEY = 'a'.repeat(32);
  const ok = await request(createApp(), 'GET', `/${'a'.repeat(32)}.txt`);
  expect(ok.status).toBe(200);
  expect(ok.body).toBe('a'.repeat(32));
  const bad = await request(createApp(), 'GET', `/${'b'.repeat(32)}.txt`);
  expect(bad.status).toBe(404);
  delete process.env.INDEXNOW_KEY;
});
