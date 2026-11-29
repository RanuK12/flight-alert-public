'use strict';

const { col } = require('../database');
const clock = require('../utils/clock');
const flags = require('../config/flags');
const plans = require('../config/plans');
const entitlements = require('./entitlements');
const { sortFlights, seenLabel, isFresh } = require('./sortFlights');
const { bookingUrl } = require('../bot/deepLinks');
const notifier = require('../bot/notifier');
const reportData = require('./reportData');
const logger = require('../utils/logger').child('daily');

function pdfOn() {
  return flags.on('FEATURE_REPORT_PDF');
}

function reportLinks() {
  // Carga perezosa: miniapp importa config del bot.
  const { miniAppUrl, directLink } = require('../bot/miniapp');
  const direct = directLink();
  const web = miniAppUrl();
  return {
    edit: direct ? `${direct}?startapp=alerts` : web,
    manage: direct || web,
    webApp: web,
  };
}

let renderer = null;
function render(report) {
  if (!renderer) renderer = require('./reportPdf').renderReport;
  return renderer(report);
}
function setRenderer(fn) { renderer = fn; }

/** Informe nuevo (FEATURE_REPORT_PDF): PDF con caption y 2 botones; si falla el render, texto. */
async function pdfSummary(bot, userId, chatId, budget) {
  const now = clock.now();
  const own = !budget;
  const b = budget || reportData.createBudget(now);
  const { queryFor, matchesRoute } = require('./instantAlerts');
  const routes = (await col('Route').find({ telegramUserId: String(userId) }).lean()).filter((r) => !r.paused && !r.deletedAt);
  const user = (await col('User').findOne({ telegramUserId: String(userId) })) || {};
  const lang = user.lang || (routes.find((r) => r.lang) || {}).lang || 'es';
  const filled = await reportData.liveFill(routes, now, b, { queryFor, matchesRoute });
  const hist = await reportData.historyFor(filled, now, b);
  const links = reportLinks();
  const report = reportData.buildReport({ routes: filled, user, now, lang, histByKey: hist, links });
  await require('./ai/advice').attachToReport(userId, report, hist, lang);
  let pdf = null;
  try {
    pdf = await render(report);
  } catch (err) {
    logger.warn('render', { error: err.message });
  }
  if (pdf) {
    try {
      await notifier.sendDocument(bot, chatId, pdf, {
        caption: reportData.captionFor(report),
        reply_markup: reportData.keyboardFor(report, links),
      }, { filename: reportData.fileName(report), contentType: 'application/pdf' });
      return { chats: [chatId], count: report.counts.priced, pdf: true, stats: own ? b.stats : undefined };
    } catch (err) {
      logger.warn('sendDocument', { error: err.message });
    }
  }
  const txt = reportData.textFor(report);
  await notifier.send(bot, chatId, txt.header);
  for (const item of txt.items) await notifier.send(bot, chatId, item.text, item.extra);
  return { chats: [chatId], count: report.counts.priced, pdf: false, stats: own ? b.stats : undefined };
}

async function sendSummaryForUser(bot, userId, chatId, budget) {
  if (pdfOn()) return pdfSummary(bot, userId, chatId, budget);
  return legacySummary(bot, userId, chatId);
}

function rowsFromRoutes(routes, now) {
  return routes
    .filter((r) => r.lastPriceEur && r.foundAt && isFresh({ foundAt: r.foundAt }, now))
    .map((r) => ({
      origin: r.origin,
      destination: r.destination,
      price: r.lastPriceEur,
      currency: r.currency || 'EUR',
      stops: r.stops ?? 0,
      durationMin: r.durationMin,
      departureDate: r.outboundDate,
      returnDate: r.returnDate,
      foundAt: r.foundAt,
    }));
}

async function legacySummary(bot, userId, chatId) {
  const now = clock.now();
  const routes = await col('Route').find({ telegramUserId: String(userId) }).lean();
  const active = routes.filter((r) => !r.paused && !r.deletedAt);
  const ranked = sortFlights(rowsFromRoutes(active, now));
  const today = now.toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const header = [
    `Informe — ${today}`,
    `Alertas activas: ${active.length}`,
    ranked.length ? 'Orden: precio, escalas, duración y fecha.' : 'Todavía no tengo un precio fresco para esas alertas.',
  ].join('\n');
  await notifier.send(bot, chatId, header);
  for (const flight of ranked.slice(0, 8)) {
    const stops = flight.stops === 0 ? 'directo' : `${flight.stops} escala${flight.stops > 1 ? 's' : ''}`;
    const hours = flight.durationMin ? `${Math.round(flight.durationMin / 60)} h` : 's/d';
    const text = [
      `${flight.origin} → ${flight.destination}`,
      `€${flight.price} · ${stops} · ${hours} · ${flight.departureDate}`,
      seenLabel(flight.foundAt, now),
    ].join('\n');
    await notifier.send(bot, chatId, text, {
      reply_markup: {
        inline_keyboard: [[{ text: 'Ver en Aviasales', url: bookingUrl(flight) }]],
      },
    });
  }
  return { chats: [chatId], count: ranked.length };
}

// Aviso VIP para usuarios free: solo cuando una de SUS alertas ya está en o bajo su techo (el free
// no recibe alertas instantáneas, se entera en este resumen). Máximo uno cada 7 días por usuario.
const NUDGE_DAYS = 7;
const NUDGE = {
  es: {
    text: '🔔 {o} → {d} está en €{p}, por debajo de tu techo de €{t}.\nEn el plan gratis te enteras en este resumen; con el Pase VIP te aviso en el momento en que baja.\nPago único de $1 por 14 días, sin renovación automática.',
    btn: '⚡ Activar 14 días por $1',
  },
  en: {
    text: '🔔 {o} → {d} is at €{p}, below your €{t} ceiling.\nOn the free plan you only hear about it in this summary; with the VIP Pass I tell you the moment it drops.\nOne-time $1 for 14 days, no auto-renewal.',
    btn: '⚡ Get 14 days for $1',
  },
  pt: {
    text: '🔔 {o} → {d} está em €{p}, abaixo do seu teto de €{t}.\nNo plano grátis você só fica sabendo neste resumo; com o Passe VIP eu aviso na hora em que cai.\nPagamento único de $1 por 14 dias, sem renovação automática.',
    btn: '⚡ Ativar 14 dias por $1',
  },
};

async function vipNudge(bot, userId, chatId, lang) {
  if (!flags.stripe()) return false;
  const now = clock.now();
  const uid = String(userId);
  const deals = (await col('Route').find({ telegramUserId: uid, paused: false }).lean())
    // Solo alertas en modo "cuando baje": las de "solo resumen" tampoco avisarían al instante con VIP.
    .filter((r) => !r.deletedAt && r.notify !== 'daily' && Number(r.priceThreshold) > 0 && Number(r.lastPriceEur) > 0
      && Number(r.lastPriceEur) <= Number(r.priceThreshold) && r.foundAt && isFresh({ foundAt: r.foundAt }, now))
    .sort((a, b) => (a.lastPriceEur - a.priceThreshold) - (b.lastPriceEur - b.priceThreshold));
  if (!deals.length) return false;
  const since = new Date(now.getTime() - NUDGE_DAYS * 86400000).toISOString();
  if (await col('Notification').findOne({ telegramUserId: uid, kind: 'vip_nudge', sentAtIso: { $gte: since } })) return false;
  const r = deals[0];
  const T = NUDGE[lang] || NUDGE.es;
  const text = T.text.replace('{o}', r.origin).replace('{d}', r.destination)
    .replace('{p}', Math.round(r.lastPriceEur)).replace('{t}', Math.round(r.priceThreshold));
  const url = `${require('../config/site').baseUrl()}/vip?s=${encodeURIComponent(require('../web/webSession').signVipLink(uid))}`;
  await notifier.send(bot, chatId, text, { reply_markup: { inline_keyboard: [[{ text: T.btn, url }]] } });
  await col('Notification').create({
    telegramUserId: uid,
    alertId: r._id ? String(r._id) : null,
    origin: r.origin,
    destination: r.destination,
    departureDate: r.bestDepartureDate || r.outboundDate || '',
    returnDate: r.bestReturnDate || r.returnDate || null,
    price: Number(r.lastPriceEur),
    currency: 'EUR',
    sentAtIso: now.toISOString(),
    kind: 'vip_nudge',
    status: 'sent',
  });
  return true;
}

async function runDailyDigest(bot) {
  if (flags.kill()) return { skipped: true };
  const freeDigest = Boolean(plans.current().free.digestEnabled);
  const docs = await col('Entitlement').find({}).lean();
  // Un solo presupuesto por corrida (concurrencia, Duffel total, deadline) compartido entre usuarios.
  const budget = pdfOn() ? reportData.createBudget(clock.now()) : undefined;
  let sent = 0;
  let nudged = 0;
  for (const doc of docs) {
    const { plan } = await entitlements.planOf(doc.telegramUserId);
    const allowed = ['trial', 'pro', 'owner'].includes(plan) || (plan === 'free' && freeDigest);
    if (!allowed) continue;
    if (!(await entitlements.canUseAlerts(doc.telegramUserId))) continue;
    const user = await col('User').findOne({ telegramUserId: doc.telegramUserId });
    if (user && user.blocked) continue;
    const routes = (await col('Route').find({ telegramUserId: doc.telegramUserId, paused: false }).lean())
      .filter((r) => !r.deletedAt);
    if (!routes.length) continue;
    const chatId = doc.telegramChatId || doc.telegramUserId;
    if (budget) {
      try {
        await sendSummaryForUser(bot, doc.telegramUserId, chatId, budget);
      } catch (err) {
        logger.warn('user', { error: err.message });
        continue;
      }
    } else {
      await sendSummaryForUser(bot, doc.telegramUserId, chatId);
    }
    sent += 1;
    if (plan === 'free') {
      try {
        if (await vipNudge(bot, doc.telegramUserId, chatId, (user && user.lang) || (routes.find((r) => r.lang) || {}).lang || 'es')) nudged += 1;
      } catch (err) {
        logger.warn('vip_nudge', { error: err.message });
      }
    }
  }
  return budget ? { sent, nudged, stats: budget.stats } : { sent, nudged };
}

module.exports = { sendSummaryForUser, runDailyDigest, rowsFromRoutes, setRenderer, vipNudge, NUDGE };
