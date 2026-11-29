'use strict';

const stars = require('../../services/payments/stars');
const webSession = require('../../web/webSession');
const site = require('../../config/site');

function register(bot) {
  bot.onText(/^\/pro(?:@\w+)?$/, async (msg) => {
    await stars.sendInvoice(bot, msg.chat.id, msg.from.id);
  });

  bot.onText(/^\/vip(?:@\w+)?$/, async (msg) => {
    const token = webSession.sign(msg.from.id, { origin: 'tg_vip' });
    const base = site.baseUrl();
    const vipUrl = `${base}/vip?s=${encodeURIComponent(token)}`;
    const proUrl = `${base}/pro?s=${encodeURIComponent(token)}`;
    await bot.sendMessage(
      msg.chat.id,
      '✈️ *Pase Cazador VIP (14 días por $1 USD / 1 €)*\n\n'
      + '• Alertas instantáneas apenas cae una tarifa (sin esperar a las 21h)\n'
      + '• Búsquedas ilimitadas y hasta 30 rutas activas\n'
      + '• Pago único de $1 con Apple Pay, Google Pay o Tarjeta (sin renovación automática)',
      {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [{ text: '⚡ Activar 14 días por $1 (Tarjeta / Apple Pay)', url: vipUrl }],
            [{ text: '💳 Ver Plan Mensual Completo', url: proUrl }],
          ],
        },
      },
    );
  });
}

module.exports = { register };
