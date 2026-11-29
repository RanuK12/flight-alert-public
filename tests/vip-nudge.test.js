'use strict';

// Aviso VIP en el resumen diario: solo a usuarios free, solo si una alerta suya ya está en o bajo su
// techo, uno cada 7 días, y con un link que sirve horas después pero solo para el checkout de $1.
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../src/bot/notifier', () => ({ send: jest.fn().mockResolvedValue(true), sendDocument: jest.fn().mockResolvedValue(true) }));

const { cleanEnv } = require('./helpers');
const clock = require('../src/utils/clock');
const { reset, col } = require('../src/database');
const notifier = require('../src/bot/notifier');
const daily = require('../src/services/dailyReport');
const webSession = require('../src/web/webSession');

const NOW = '2026-10-24T15:00:00.000Z';
const ago = (h) => new Date(Date.parse(NOW) - h * 3600000).toISOString();
const DEAL = { origin: 'COR', destination: 'MAD', tripType: 'roundtrip', notify: 'drop', outboundDate: '2026-11-10', returnDate: '2026-11-24', priceThreshold: 1200, lastPriceEur: 1069, foundAt: ago(5) };
const ABOVE = { ...DEAL, destination: 'BCN', priceThreshold: 900, lastPriceEur: 1127 };

async function seed(id, routes, plan = 'free', lang = 'es') {
  await col('Entitlement').create({ telegramUserId: String(id), plan, proUntil: plan === 'pro' ? '2026-12-31T00:00:00Z' : null, telegramChatId: String(id) });
  await col('User').create({ telegramUserId: String(id), lang, firstName: 'U' });
  for (const r of routes) await col('Route').create({ ...r, telegramUserId: String(id), paused: false });
}
const nudges = () => notifier.send.mock.calls.filter((c) => /Pase VIP|VIP Pass|Passe VIP/.test(String(c[2])));

beforeEach(() => {
  cleanEnv(); reset(); clock.reset(); clock.setNow(new Date(NOW));
  notifier.send.mockClear();
  process.env.FEATURE_PAYMENTS_STRIPE = 'on';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fixture';
  process.env.PUBLIC_BASE_URL = 'https://fa.example';
});
afterEach(() => { cleanEnv(); clock.reset(); });

test('free con precio bajo su techo: 1 aviso con link /vip firmado, y no se repite en 7 días', async () => {
  await seed(1, [DEAL, ABOVE]);
  const out = await daily.runDailyDigest({});
  expect(out.nudged).toBe(1);
  const [call] = nudges();
  expect(call[2]).toContain('COR → MAD está en €1069, por debajo de tu techo de €1200');
  expect(call[2]).toContain('sin renovación automática');
  const url = call[3].reply_markup.inline_keyboard[0][0].url;
  expect(url.startsWith('https://fa.example/vip?s=')).toBe(true);
  const token = decodeURIComponent(url.split('s=')[1]);
  clock.setNow(new Date(Date.parse(NOW) + 48 * 3600000));          // se lee 2 días después: sigue sirviendo
  expect(webSession.verifyVipLink(token)).toBe('1');
  expect(webSession.verifySession(token)).toBeNull();                  // no abre sesión web de /pro
  clock.setNow(new Date(Date.parse(NOW) + 3 * 86400000));
  notifier.send.mockClear();
  await daily.runDailyDigest({});
  expect(nudges()).toHaveLength(0);
  clock.setNow(new Date(Date.parse(NOW) + 8 * 86400000));
  await col('Route').updateMany({}, { $set: { foundAt: new Date(Date.parse(NOW) + 8 * 86400000 - 3600000).toISOString() } });
  await daily.runDailyDigest({});
  expect(nudges()).toHaveLength(1);
});

test('sin precio bajo el techo, Pro, o pagos apagados: no hay aviso', async () => {
  await seed(1, [ABOVE]);
  await seed(2, [DEAL], 'pro');
  expect((await daily.runDailyDigest({})).nudged).toBe(0);
  delete process.env.FEATURE_PAYMENTS_STRIPE;
  await seed(3, [DEAL]);
  expect((await daily.runDailyDigest({})).nudged).toBe(0);
  expect(nudges()).toHaveLength(0);
});

test('alerta en modo "solo resumen": no se le ofrece aviso instantáneo', async () => {
  await seed(1, [{ ...DEAL, notify: 'daily' }]);
  expect((await daily.runDailyDigest({})).nudged).toBe(0);
});

test('precio viejo no cuenta como oferta', async () => {
  await seed(1, [{ ...DEAL, foundAt: ago(80) }]);
  expect((await daily.runDailyDigest({})).nudged).toBe(0);
});

test('link VIP falso o vencido no sirve', () => {
  const t = webSession.signVipLink('9', 1);
  expect(webSession.verifyVipLink(t)).toBe('9');
  expect(webSession.verifyVipLink(t.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')))).toBeNull();
  expect(webSession.verifyVipLink(webSession.sign('9'))).toBeNull();
  clock.setNow(new Date(Date.parse(NOW) + 2 * 3600000));
  expect(webSession.verifyVipLink(t)).toBeNull();
});
