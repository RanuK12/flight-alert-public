---
title: Flight Alert
emoji: ✈️
colorFrom: blue
colorTo: green
sdk: docker
app_port: 7860
---

<div align="center">

# ✈️ Flight Alert (`@flightalertpro_bot`)

**Buscador y radar automático de vuelos baratos directo en Telegram y Web.**  
Monitorea precios cada 3 h, avisa al instante cuando una ruta cae por debajo de tu techo y envía un resumen diario en PDF a las 21:00 ART.

[![Probar en Telegram](https://img.shields.io/badge/Telegram-@flightalertpro__bot-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/flightalertpro_bot?start=gh_readme)
[![Web Oficial](https://img.shields.io/badge/Web-flightalert.ranuk.dev-0A192F?style=for-the-badge&logo=googlechrome&logoColor=64FFDA)](https://flightalert.ranuk.dev)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](#correr-local)
[![Tests](https://img.shields.io/badge/Jest-55%20suites%20%C2%B7%20520%20tests-64FFDA?style=for-the-badge&logo=jest&logoColor=0A192F)](#correr-local)

<br />

<img src="docs/media/demo-live-preview.gif" alt="Flight Alert — Demo en vivo: alertas reales, mapa de rutas y notificaciones push en Telegram" width="880" />

<sub>🎬 Vista previa animada · <a href="docs/media/flight-alert-demo-es.mp4"><b>Ver video demo completo con audio (MP4 · 40 s)</b></a></sub>

</div>

---

## 📸 Capturas y Multimedia

### Radar de ofertas reales, Mini App de Telegram y alertas instantáneas

<p align="center">
  <img src="docs/media/promo-showcase-banner.jpg" alt="Flight Alert Showcase: ofertas reales, notificación push de Telegram y radar Split-Ticket" width="100%" />
</p>

### Interfaz Web Pública (`flightalert.ranuk.dev`)

| Landing principal (`/`) | Explorador de destinos (`/#destinos`) |
| :---: | :---: |
| <img src="docs/media/web-landing-desktop.png" alt="Landing desktop de Flight Alert" width="100%" /> | <img src="docs/media/web-destinations-desktop.png" alt="Destinos populares y tarifas en caché" width="100%" /> |

| Página de planes y checkout (`/pro`) | Versión móvil (`/`) |
| :---: | :---: |
| <img src="docs/media/web-pricing-desktop.png" alt="Planes Pro con Stripe, Mercado Pago y Telegram Stars" width="100%" /> | <img src="docs/screenshots/mobile-hero.png" alt="Vista móvil de Flight Alert" width="240" /> |

---

## ✨ Funciones principales

- **Telegram Mini App (`/app`)**: buscador visual nativo dentro de Telegram sin salir del chat ni instalar apps externas.
- **Modos de alerta configurables**:
  - **⚡ Aviso al bajar del techo**: notificación push instantánea apenas el precio cae por debajo de tu objetivo (escaneo cada 3 h con cooldown anti-spam de 12 h).
  - **📄 Resumen diario PDF (21:00 ART)**: reporte visual con todas tus rutas activas y los mejores precios detectados del día.
- **Pulso semanal automático (`weekly-pulse`)**: todos los lunes a las 11:00 ART envía novedades y rutas destacadas a la base activa para mantener el engagement.
- **Comandos en Telegram**:
  - `/buscar` — precio más barato en caché para una ruta y fecha, con antigüedad (`visto hace X h`) y deep link directo a Aviasales.
  - `/nueva_alerta` y `/mis_alertas` — creación y gestión de alertas persistentes con techo de precio y modo de aviso.
  - `/informe` — último informe diario disponible.
  - `/pro` — gestión de plan Pro y medios de pago.
- **Cobertura**: orígenes de Argentina y LATAM (`EZE`, `BUE`, `COR`, `MDQ`, `ROS`, etc.) hacia **Europa (31 hubs), Brasil, Caribe, EE. UU. y Asia**, más rutas inversas desde Europa (`FCO`, `MAD`, `BCN`, etc.) hacia Sudamérica (`src/config/airports.js`).
- **Motor promocional integrado (`promo_videos/`)**: generador determinista 30 fps (Playwright + ElevenLabs + Deepgram + B-roll 4K + FFmpeg) para renderizar videos promocionales 9:16 con ofertas frescas del bot.

---

## 💳 Planes

| Plan | Qué incluye | Precio |
|---|---|---|
| **Free** | 10 búsquedas por mes (se renuevan el 1° del mes, hora ART); alertas con **7 días de prueba** sin tarjeta | **Gratis** |
| **Pro (30 días)** | Búsquedas ilimitadas (tope anti-abuso 10/min y 60/día), alerta instantánea al bajar del techo, informe PDF de las 21:00 ART y búsqueda con IA | €4,50 IVA incluido (UE, Stripe) · US$5 (resto, Stripe) · ARS al dólar oficial (Argentina, Mercado Pago) · 250 ⭐ Telegram Stars |

Los IDs de Telegram en `OWNER_TELEGRAM_IDS` no tienen tope.

---

## 🏗️ Arquitectura

> **Persistencia y durabilidad**: Las alertas configuradas (`/nueva_alerta`, `/watch`) y el historial de notificaciones se guardan en **MongoDB Atlas** (`Route` y `Notification`). Los reinicios o redeploys nunca pierden alertas activas ni disparan pings duplicados (cooldown de 12 h y deduplicación atómica). La capa en memoria se usa exclusivamente para la caché TTL de cotizaciones (<35 ms) para no agotar cuotas de API.

```mermaid
flowchart LR
  U[Usuario Telegram] <--> TG[Telegram Bot API + Mini App]
  TG <-->|polling / webapp| APP[Node 20 / Express + node-telegram-bot-api]
  W[Navegador] -->|/ /app /pro /pro/checkout| APP
  APP <--> DB[(MongoDB Atlas)]
  APP -->|precios| TP[Travelpayouts API]
  APP -->|checkout| ST[Stripe] -->|webhook| APP
  APP -->|preapproval| MP[Mercado Pago] -->|webhook| APP
  APP -->|invoice XTR| TG
  APP -->|cotización| FX[dolarapi.com]
  APP -->|país por IP| GEO[geoip-lite local]
  K[UptimeRobot] -->|GET /health c/5 min| APP
```

- `src/app.js`: Express (`trust proxy` 1, rate limiting por IP), webhooks, Mini App (`/app`), y scheduler interno con lock distribuido en MongoDB (informe diario 21:00 ART, alertas instantáneas cada 3 h, vencimientos cada hora, cotización FX 10:00, pulso semanal lunes 11:00 ART).
- `src/bot/`: comandos, flujos interactivos, tarjetas visuales y envío de PDFs.
- `src/providers/travelpayouts.js`: consulta y caché de tarifas.
- `src/services/payments/`: Stripe, Mercado Pago y Telegram Stars.
- `src/services/fx.js` & `src/services/country.js`: cotización vía `dolarapi.com` y moneda automática vía `geoip-lite`.
- Flags `FEATURE_*` (`on`/`1`/`true`/`yes`) y `PUBLIC_KILL_SWITCH=on`.

---

## 💻 Correr local

```bash
npm ci
# copiar .env.example a .env y completar variables (sin usar el token de producción en paralelo)
npm start              # sin variables de producto solo responde /health
npm test               # ejecuta la suite completa de Jest
```

> Sin `TELEGRAM_BOT_TOKEN` no hay polling. No usar el token de producción en local mientras el servidor esté corriendo: dos instancias con polling se pisan.

---

## 🚀 Deploy y Operación

- **Producción**: servicio Node.js + Docker (`flightalert.ranuk.dev`) con despliegue continuo desde `main` y health check en `/health`.
- **Documentación operativa**:
  - [docs/OPERATIONS.md](docs/OPERATIONS.md) — operación y monitoreo.
  - [docs/GO_LIVE.md](docs/GO_LIVE.md) — checklist de cobros reales.
  - [docs/BOTFATHER_MINIAPP.md](docs/BOTFATHER_MINIAPP.md) — configuración de la Mini App en BotFather.
  - [promo_videos/DISTRIBUCION_Y_PUBLICACION.md](promo_videos/DISTRIBUCION_Y_PUBLICACION.md) — motor de videos promocionales y distribución.

El chequeo de cobertura (`node scripts/coverageCheck.js`) se corre a mano.
