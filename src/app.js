'use strict';

const crypto = require('crypto');
const path = require('path');
const express = require('express');
const flags = require('./config/flags');
const plans = require('./config/plans');
const { summary } = require('./config');
const logger = require('./utils/logger').child('app');
const db = require('./database');
const rateLimit = require('./services/rateLimit');
const pages = require('./web/pages');
const { deviceHash, assertSecret: assertDeviceSecret } = require('./web/device');
const webSession = require('./web/webSession');
const { assertConfigured } = require('./services/payments/mode');
const { ipCountry, currencyFor } = require('./services/country');
const fx = require('./services/fx');
const { compress } = require('./web/compress');
const landing = require('./web/landing');
const seo = require('./web/seo');
const samplePrice = require('./services/samplePrice');
const mp = require('./services/payments/mp');
const stripePay = require('./services/payments/stripe');
const link = require('./services/payments/link');
const { runDailyDigest } = require('./services/dailyReport');
const { expire } = require('./services/entitlements');
const { startBot, getBot } = require('./bot');
const transport = require('./bot/transport');
const stars = require('./services/payments/stars');
const funnel = require('./services/funnel');

function clientIp(req) {
  return req.ip || (req.socket && req.socket.remoteAddress) || 'local';
}

function negotiate(header) {
  const items = String(header || '').split(',').map((part) => {
    const [tag, ...params] = part.trim().split(';');
    let q = 1;
    for (const param of params) {
      const match = /q=([0-9.]+)/.exec(param.trim());
      if (match) q = Number(match[1]);
    }
    return { tag: tag.trim().toLowerCase(), q };
  }).filter((item) => item.tag && item.q > 0).sort((a, b) => b.q - a.q);
  for (const item of items) {
    if (item.tag.startsWith('en')) return 'en';
    if (item.tag.startsWith('es')) return 'es';
    if (item.tag.startsWith('pt')) return 'pt';
  }
  return 'es';
}

function securityHeaders(_req, res, next) {
  const nonce = crypto.randomBytes(16).toString('hex');
  res.locals.cspNonce = nonce;
  res.set('Content-Security-Policy', [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://static.cloudflareinsights.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com",
    "font-src 'self' https://fonts.gstatic.com",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '));
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Content-Type-Options', 'nosniff');
  // HSTS: flightalert es DNS-only, Cloudflare no lo puede agregar. Solo en producción y sobre HTTPS.
  // Sin includeSubDomains: no está verificado que todos los subdominios de ranuk.dev sirvan HTTPS.
  if (process.env.NODE_ENV === 'production' && _req.secure) {
    res.set('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
}

function validEmail(value) {
  const email = String(value || '').trim();
  return email.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(require('./config/site').legacyRedirect);
  app.use(securityHeaders);
  app.use(require('./web/cfBeacon').middleware);
  app.use(compress);

  app.post('/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
    try {
      const result = await stripePay.handleWebhook(req);
      res.status(result.status).json({ ok: result.status === 200 });
    } catch (err) {
      logger.error('stripe webhook', err);
      res.status(400).json({ ok: false });
    }
  });

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));

  app.get('/health', (_req, res) => {
    const status = db.health();
    const body = { ok: status.ok, db: status.db, telegram: { mode: transport.mode(process.env) }, planConfig: plans.health() };
    if (body.telegram.mode === 'webhook') body.telegram.webhook = transport.webhookInfo();
    res.status(status.ok ? 200 : 503).json(body);
  });

  app.get('/favicon.ico', (_req, res) => res.status(204).end());
  // IndexNow (Bing/Yandex/Seznam): la clave es pública por diseño y vive en INDEXNOW_KEY.
  app.get('/:key([0-9a-f]{32}).txt', (req, res, next) => {
    if (!process.env.INDEXNOW_KEY || req.params.key !== process.env.INDEXNOW_KEY) return next();
    return res.type('text/plain').send(process.env.INDEXNOW_KEY);
  });

  app.get('/robots.txt', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('text/plain').send(seo.robots());
  });
  app.get('/sitemap.xml', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(seo.sitemap());
  });
  app.use(seo.htmlCache);

  app.use((req, res, next) => {
    if (req.path === '/health') return next();
    // Webhooks de Stripe/MP: los valida la firma, no el límite por IP.
    if (req.path.startsWith('/webhooks/')) return next();
    // Archivos estáticos: sin límite.
    if (/\.(css|js|png|jpe?g|svg|ico|webp|woff2?|txt|map)$/i.test(req.path)) return next();
    const ip = clientIp(req);
    // Páginas públicas: admiten ráfagas (120/min). El resto sigue estricto (20/min).
    // La Mini App hace varias llamadas por pantalla: mismo cupo que las páginas.
    const page = (req.method === 'GET' && (['/', '/es', '/en', '/pt', '/pro', '/vip', '/pro/listo'].includes(req.path) || Boolean(seo.byPath(req.path)))) || req.path === '/app' || req.path.startsWith('/app/');
    const bucket = page ? 'ip-page' : 'ip';
    const limit = page ? 120 : 20;
    if (rateLimit.limited(bucket, String(ip), limit, 60 * 1000)) {
      res.status(429).type('text/plain').send('Esperá un toque');
      return;
    }
    return next();
  });

  // Contador de visitas propio (sin cookies). Nunca bloquea: registra al terminar la respuesta.
  app.use(require('./services/visits').middleware((p) => ['/', '/es', '/en', '/pt', '/pro', '/app', '/app/'].includes(p) || Boolean(seo.byPath(p))));

  app.use('/public', express.static(path.join(__dirname, '..', 'public'), { maxAge: '30d' }));
  app.use('/app', require('./web/miniapp').router());

  app.use('/admin', require('./web/admin').router({
    clientIp,
    priceCheck: () => require('./services/instantAlerts').run(getBot(), { force: true }),
  }));

  app.get('/assets/:name', (req, res) => {
    const hit = landing.assetByName(req.params.name);
    if (!hit) return res.status(404).type('text/plain').send('No está');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Content-Type', hit.type);
    return res.send(hit.body);
  });

  async function resolveSample() {
    let sample = samplePrice.current();
    if (!sample) {
      try {
        const Route = db.col('Route');
        if (Route) {
          const lastRoute = await Route.findOne({ lastPriceEur: { $gt: 0 }, foundAt: { $ne: null } })
            .sort({ foundAt: -1 })
            .lean();
          if (lastRoute && lastRoute.lastPriceEur) {
            samplePrice.remember({
              origin: lastRoute.origin,
              destination: lastRoute.destination,
              price: lastRoute.lastPriceEur,
              currency: lastRoute.currency || 'EUR',
              departureDate: lastRoute.outboundDate,
              foundAt: lastRoute.foundAt,
              actual: true,
            });
            sample = samplePrice.current();
          }
        }
      } catch { /* mongo opcional */ }
    }
    return sample;
  }

  app.get('/api/sample-price', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const sample = await resolveSample();
    res.json({ ok: true, sample });
  });

  async function sendLanding(req, res, lang) {
    if (flags.kill()) {
      return res.status(503).type('html').send(pages.maintenance({ nonce: res.locals.cspNonce }));
    }
    deviceHash(req, res);
    try {
      const geo = await ipCountry(req);
      let quote = null;
      try { quote = await fx.latest(); } catch { quote = null; }
      const sample = await resolveSample();
      res.set('Cache-Control', 'no-cache');
      res.set('Vary', 'Accept-Language');
      return res.type('html').send(pages.home({
        lang,
        region: landing.regionFor(geo),
        ars: landing.arsFromQuote(quote),
        sample,
        nonce: res.locals.cspNonce,
        base: process.env.PUBLIC_BASE_URL || '',
      }));
    } catch (err) {
      logger.error('landing', err);
      return res.status(500).type('text/plain').send('No pude abrir la página.');
    }
  }

  app.get('/', (req, res) => sendLanding(req, res, negotiate(req.headers['accept-language'])));
  app.get('/en', (req, res) => sendLanding(req, res, 'en'));
  app.get('/es', (req, res) => sendLanding(req, res, 'es'));
  app.get('/pt', (req, res) => sendLanding(req, res, 'pt'));

  app.get(['/vuelos/:slug', '/en/flights/:slug'], async (req, res, next) => {
    const gone = seo.removedTarget(req.path);
    if (gone) return res.redirect(301, gone);
    const route = seo.byPath(req.path);
    if (!route) return next();
    if (flags.kill()) return res.status(503).type('html').send(pages.maintenance({ nonce: res.locals.cspNonce }));
    const lang = req.path.startsWith('/en/') ? 'en' : 'es';
    const price = await seo.cachedPrice(db, route.origen_iata, route.destino_iata);
    return res.type('html').send(seo.routePage(route, lang, price, res.locals.cspNonce));
  });

  // /vip: el botón del bot trae ?s=<token firmado> y va directo a Stripe (1 toque; los botones
  // inline de Telegram no generan previews). Sin token (landing, crawlers, previews de links) se
  // muestra una confirmación con botón POST: un GET anónimo nunca crea una sesión de Stripe.
  async function startVip(req, res, tgUserId) {
    const ip = clientIp(req);
    if (rateLimit.limited('checkout', ip, 8, 60 * 60 * 1000)) {
      return res.status(429).type('text/plain').send('Esperá un toque');
    }
    const hash = deviceHash(req, res);
    const geo = await ipCountry(req);
    const currency = require('./services/country').EU.has(String(geo || '').toUpperCase()) ? 'EUR' : 'USD';
    const base = require('./config/site').baseUrl();
    try {
      await funnel.record({
        event: 'pro_checkout_open',
        userId: tgUserId || hash,
        origin: 'vip14',
        method: 'stripe',
        interval: 'once_14d',
      });
      const externalReference = await link.newReference('stripe', {
        webUserKey: hash,
        telegramUserId: tgUserId,
        currency,
        origin: 'vip14',
      });
      const session = await stripePay.createTrialPassCheckout({
        externalReference,
        currency,
        successUrl: `${base}/pro/listo`,
        cancelUrl: `${base}/#precios`,
      });
      if (!session || !session.url) return res.redirect(302, '/pro');
      return res.redirect(303, session.url);
    } catch (err) {
      logger.error('vip checkout', err);
      return res.redirect(302, '/pro');
    }
  }

  app.get('/vip', async (req, res) => {
    if (flags.kill()) return res.status(503).type('html').send(pages.maintenance({ nonce: res.locals.cspNonce }));
    if (!flags.stripe()) return res.redirect(302, '/pro');
    if (req.query && req.query.s) {
      const vipUser = webSession.verifyVipLink(String(req.query.s));
      if (vipUser) return startVip(req, res, vipUser);
      const parsed = webSession.verifySession(String(req.query.s));
      if (parsed) {
        webSession.setCookie(res, String(req.query.s));
        return startVip(req, res, parsed.userId);
      }
    }
    res.set('X-Robots-Tag', 'noindex');
    return res.type('html').send(pages.vipConfirm({ nonce: res.locals.cspNonce, lang: req.query && req.query.lang }));
  });

  app.post('/vip', async (req, res) => {
    if (flags.kill()) return res.status(503).type('html').send(pages.maintenance({ nonce: res.locals.cspNonce }));
    if (!flags.stripe()) return res.redirect(302, '/pro');
    const sess = webSession.sessionFromRequest(req);
    return startVip(req, res, sess ? sess.userId : null);
  });

  app.get('/pro', async (req, res) => {
    if (flags.kill()) return res.status(503).type('html').send(pages.maintenance({ nonce: res.locals.cspNonce }));
    // Botón del bot: ?s=<token firmado>. Se pasa a cookie HttpOnly y se saca de la URL.
    if (req.query && req.query.s) {
      const token = String(req.query.s);
      if (webSession.verify(token)) webSession.setCookie(res, token);
      const qs = new URLSearchParams();
      if (req.query.pais) qs.set('pais', String(req.query.pais));
      if (req.query.lang) qs.set('lang', String(req.query.lang));
      if (req.query.origin) qs.set('origin', String(req.query.origin));
      const rest = qs.toString() ? `?${qs}` : '';
      return res.redirect(303, `/pro${rest}`);
    }
    deviceHash(req, res);
    const geo = await ipCountry(req);
    const choice = req.query && req.query.pais ? String(req.query.pais) : '';
    const sess = webSession.sessionFromRequest(req);
    const origin = (sess && sess.origin) || funnel.sanitizeOrigin(req.query && (req.query.origin || req.query.from)) || '';
    let quote = null;
    try { quote = await fx.latest(); } catch { quote = null; }
    res.type('html').send(pages.pro({
      ars: landing.arsFromQuote(quote),
      choice,
      ipCountry: geo,
      language: req.headers['accept-language'] || '',
      lang: req.query && req.query.lang ? String(req.query.lang) : '',
      nonce: res.locals.cspNonce,
      origin,
    }));
  });

  app.post('/pro/checkout', async (req, res) => {
    if (flags.kill()) return res.status(503).send(pages.maintenance({ nonce: res.locals.cspNonce }));
    const ip = clientIp(req);
    if (rateLimit.limited('checkout', ip, 5, 60 * 60 * 1000)) {
      return res.status(429).type('text/plain').send('Esperá un toque');
    }
    const email = req.body && req.body.email;
    if (!validEmail(email)) {
      return res.status(400).type('text/plain').send('El email no es válido.');
    }
    const choice = req.body && req.body.pais;
    const geo = await ipCountry(req);
    const offer = currencyFor(choice, geo);
    const hash = deviceHash(req, res);
    const sess = webSession.sessionFromRequest(req);
    const tgUserId = sess ? sess.userId : null;
    const origin = (sess && sess.origin) || funnel.sanitizeOrigin(req.body && req.body.origin) || null;
    const base = require('./config/site').baseUrl();
    try {
      if (offer.rail === 'mp') {
        if (!flags.mp()) return res.status(403).type('text/plain').send('Mercado Pago no está prendido.');
        const quote = await fx.latest();
        const amount = quote ? Number(quote.publishedArs) : NaN;
        if (!Number.isFinite(amount) || amount <= 0) {
          return res.status(400).type('text/plain').send('No tengo una cotización en pesos para cobrar. Probá más tarde.');
        }
        await funnel.record({
          event: 'pro_checkout_open',
          userId: tgUserId || hash,
          origin,
          method: 'mp',
          interval: 'monthly',
        });
        const externalReference = await link.newReference('mp', {
          webUserKey: hash,
          telegramUserId: tgUserId,
          amount,
          currency: 'ARS',
          origin,
        });
        const created = await mp.createPreapproval({
          amount,
          externalReference,
          payerEmail: String(email).trim(),
          backUrl: `${base}/pro/listo`,
        });
        const url = mp.checkoutUrl(created);
        if (!url) return res.status(502).type('text/plain').send('No pude abrir el pago. Probá de nuevo en un rato.');
        return res.redirect(303, url);
      }
      if (!flags.stripe()) return res.status(403).type('text/plain').send('La tarjeta no está prendida.');
      await funnel.record({
        event: 'pro_checkout_open',
        userId: tgUserId || hash,
        origin,
        method: 'stripe',
        interval: 'monthly',
      });
      const externalReference = await link.newReference('stripe', {
        webUserKey: hash,
        telegramUserId: tgUserId,
        currency: offer.currency,
        origin,
      });
      const session = await stripePay.createCheckout({
        externalReference,
        currency: offer.currency,
        unitAmount: offer.unitAmount,
        customerEmail: String(email).trim(),
        successUrl: `${base}/pro/listo`,
        cancelUrl: `${base}/pro`,
      });
      if (!session || !session.url) {
        return res.status(502).type('text/plain').send('No pude abrir el pago. Probá de nuevo en un rato.');
      }
      return res.redirect(303, session.url);
    } catch (err) {
      logger.error('checkout', err);
      return res.status(502).type('text/plain').send('No pude abrir el pago. Probá de nuevo en un rato.');
    }
  });

  app.get('/pro/listo', async (req, res) => {
    if (flags.kill()) return res.status(503).send(pages.maintenance({ nonce: res.locals.cspNonce }));
    const hash = deviceHash(req, res);
    const created = await link.createLink(hash);
    res.type('html').send(pages.listo(created.url, { nonce: res.locals.cspNonce }));
  });

  app.post(transport.WEBHOOK_PATH, transport.webhookHandler(getBot));

  app.post('/webhooks/mp', async (req, res) => {
    try {
      const result = await mp.handleWebhook(req);
      res.status(result.status).json({ ok: result.status === 200 });
    } catch (err) {
      logger.error('mp webhook', err);
      res.status(401).json({ ok: false });
    }
  });

  return app;
}

function schedule() {
  if (flags.kill()) return;
  if (!process.env.TELEGRAM_BOT_TOKEN && !flags.any()) return;
  if (process.env.NODE_ENV === 'test') return;
  // Todo corre dentro de este proceso. El lock en Mongo evita corridas dobles y la ventana vigente
  // se recupera al arrancar si el servicio estaba dormido.
  require('./services/scheduler').start({
    digest: () => runDailyDigest(getBot()),
    expire: () => expire(getBot()),
    starsRecovery: () => require('./services/payments/starsRecovery').sweep(getBot()),
    fx: () => fx.refresh()
      .then(() => fx.adjustSubscriptions((id, amount) => require('./services/payments/mp').updatePreapprovalAmount(id, amount))),
    instant: () => require('./services/instantAlerts').run(getBot()),
    weeklyPulse: () => require('./services/weeklyPulse').run(getBot()),
  });
}

function start() {
  db.open();
  stars.assertStartupConfig();
  assertDeviceSecret();
  assertConfigured();
  plans.reload();
  const app = createApp();
  const booting = db.connect().catch((err) => {
    logger.error('mongo', err);
    if (process.env.NODE_ENV === 'production') process.exit(1);
  });
  app.set('booting', booting);
  booting.then(() => samplePrice.load()).catch(() => {});
  booting.then(() => require('./services/runtimeFlags').refresh()).catch(() => {});
  booting.then(() => plans.refreshFromDb()).catch(() => {});
  if (process.env.NODE_ENV !== 'test') {
    require('./services/runtimeFlags').startRefresh();
    plans.startRefresh();
  }
  if (process.env.TELEGRAM_BOT_TOKEN) startBot();
  schedule();
  logger.info('servicio público', summary());
  return app;
}

if (require.main === module) {
  try {
    const app = start();
    const port = Number(process.env.PORT || 4000);
    const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
    app.listen(port, host, () => logger.info('escuchando', { port, host }));
  } catch (err) {
    logger.error('arranque', err);
    process.exit(1);
  }
}

module.exports = { createApp, start, schedule };
