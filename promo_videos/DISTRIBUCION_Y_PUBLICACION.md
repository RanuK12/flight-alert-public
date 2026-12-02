# Plan de Distribución y Publicación — Videos Promocionales `@flightalertpro_bot`

Guía operativa para publicar los 3 videos verticales 9:16 (1080×1920 @ 30fps) generados en `promo_videos/out/`, maximizar alcance orgánico e intención de uso, y medir exactamente qué video y qué plataforma convierte usuarios reales en Telegram.

---

## 1. Catálogo de Videos y Ángulos

| # | Archivo (`promo_videos/out/`) | Ángulo / Hook | Audiencia Principal | Dato Real Destacado |
|---|---|---|---|---|
| **V1** | `01_oferta_shock_brasil_miami.mp4` | **Oferta Shock (FOMO + Ahorro inmediato)** | Viajeros AR/LATAM buscando escapadas y vacaciones | `EZE → FLN €169` · `COR → MIA €532` (alertas reales detectadas) |
| **V2** | `02_hack_split_ticket_asia.mp4` | **Hack de Split-Ticket (Educativo + Viralidad)** | Viajeros largos, nómadas digitales, mochileros, `r/Viajes` | `EZE ↔ MAD ↔ PVG €1.197` vs `€1.545` directo · `FCO ↔ BKK €430` |
| **V3** | `03_error_buscar_vuelos_europa.mp4` | **Dolor + Solución (Error al buscar vuelos)** | Argentinos/latinos en Europa, diáspora IT/ES, viajeros frecuentes | `FCO → BUE €474` · Alerta instantánea al bajar del techo + PDF 21:00 |

---

## 2. Deep Links con Tracking (`?start=...`)

El bot `@flightalertpro_bot` registra el parámetro `start` para atribuir nuevos usuarios por video y plataforma. **Usá siempre el enlace específico del canal** (nunca el link genérico sin tag):

| Canal | Video 1 (Brasil/Miami) | Video 2 (Hack Asia) | Video 3 (Error Europa) |
|---|---|---|---|
| **TikTok** | `https://t.me/flightalertpro_bot?start=tt_v1_brasil` | `https://t.me/flightalertpro_bot?start=tt_v2_asia` | `https://t.me/flightalertpro_bot?start=tt_v3_europa` |
| **YouTube Shorts** | `https://t.me/flightalertpro_bot?start=yt_v1_brasil` | `https://t.me/flightalertpro_bot?start=yt_v2_asia` | `https://t.me/flightalertpro_bot?start=yt_v3_europa` |
| **X (Twitter)** | `https://t.me/flightalertpro_bot?start=x_v1_brasil` | `https://t.me/flightalertpro_bot?start=x_v2_asia` | `https://t.me/flightalertpro_bot?start=x_v3_europa` |
| **Reddit** | `https://t.me/flightalertpro_bot?start=rd_v1_brasil` | `https://t.me/flightalertpro_bot?start=rd_v2_asia` | `https://t.me/flightalertpro_bot?start=rd_v3_europa` |
| **Telegram (Canales/Directorios)** | `https://t.me/flightalertpro_bot?start=tg_v1_brasil` | `https://t.me/flightalertpro_bot?start=tg_v2_asia` | `https://t.me/flightalertpro_bot?start=tg_v3_europa` |

---

## 3. Dónde Publicar para Máximo Impacto (Ordenado por ROI)

### Prioridad 1 — Telegram (Conversión Directa en 1 Tap, Mayor % de Activación)
Es el único canal donde el usuario ya está dentro de la app y abre el bot en menos de 2 segundos sin fricción de login.
- **Directorios de bots (tráfico orgánico perpetuo, gratis):**
  - Registrar `@flightalertpro_bot` en **tlgrm.eu**, **TelegramChannels.me**, **TGStat**, **Combot** y **StoreBot** con categorías *Travel / Deals / Utilities* en español e inglés.
  - Usar `?start=tg_dir_01` para medir tráfico de directorios.
- **Cross-promo y menciones en canales de nicho (mayor impacto inmediato):**
  - Buscar en TGStat canales de 3.000 a 50.000 suscriptores en español de:
    - *Ofertas de vuelos y viajes desde Argentina / LATAM*
    - *Argentinos en España / Italia / Europa* (ideal para V3 `FCO → BUE €474`)
    - *Nómadas digitales y viajes low-cost* (ideal para V2 Split-Ticket Asia)
  - Proponer intercambio o mención patrocinada económica ($10–$35 USD por post fijado 24h) adjuntando el video nativo + botón inline directo al bot.
- **Loop viral interno:** Publicar el video también como actualización de novedades dentro del propio bot para que los 38 usuarios actuales lo reenvíen a amigos/familiares.

### Prioridad 2 — TikTok (Mayor Alcance Orgánico y Descubrimiento Viral)
TikTok funciona como motor de búsqueda para vuelos baratos en Argentina, España e Italia.
- **Cuenta:** Perfil limpio enfocado en alertas de vuelos / hacks de viaje (bio con link directo a `https://t.me/flightalertpro_bot?start=tt_bio` o Linktree mínimo con un solo botón).
- **Horarios óptimos de publicación:**
  - **V1 (AR/LATAM):** 19:30–21:30 hora Argentina (ART).
  - **V2 (AR + ES/IT):** 14:30–16:00 ART (19:30–21:00 Europa — captura doble huso horario).
  - **V3 (Europa ↔ AR):** 19:00–21:00 hora Roma/Madrid (15:00–17:00 ART).
- **Truco de retención + conversión:**
  - En los primeros 5 minutos tras subir, fijar el **comentario anclado** con la ruta + mención clara a `@flightalertpro_bot` en Telegram (si la cuenta aún no tiene 1.000 seguidores para link clicable en bio, el handle exacto `@flightalertpro_bot` + captura en historias/perfil permite que te encuentren al instante en el buscador de Telegram).
  - Responder los primeros comentarios de gente preguntando *"¿desde Córdoba / Madrid / México funciona?"* con **Video Reply** corto mostrando la Mini App filtrando su ciudad.

### Prioridad 3 — YouTube Shorts (Tráfico Evergreen por Búsqueda)
A diferencia de TikTok, un YouTube Short bien titulado sigue trayendo usuarios meses después desde Google y la búsqueda de YouTube.
- **SEO de títulos (menos de 65 caracteres, palabra clave al inicio):**
  - **V1:** `Vuelos baratos desde Argentina: €169 Brasil y €532 Miami`
  - **V2:** `El truco para viajar a Asia €350 más barato (Split-Ticket)`
  - **V3:** `Dejá de buscar vuelos todos los días: bot gratis de alertas`
- **Descripción + Comentario fijado:** En YouTube Shorts los links en comentarios no son clicables directamente si no hay video largo vinculado; solución oficial:
  1. Poner `@flightalertpro_bot` (texto copiable) y `t.me/flightalertpro_bot?start=yt_v1_brasil` en la **descripción del canal / perfil**.
  2. Si publicás un video horizontal corto de 60s ("Cómo configurar tus alertas de vuelos gratis en 30 segundos"), vincular los 3 Shorts con la función **"Video relacionado"** de YouTube Studio, donde los links de descripción sí son 100% clicables.

### Prioridad 4 — X / Twitter (Hilos de Ofertas + Viralidad en Argentina y España)
La comunidad argentina y española en X tiene altísima interacción con "vuelos baratos" y herramientas indie.
- **Formato ganador:** Publicar el video nativo (nunca un link de YouTube) con 2 líneas de gancho fuerte + **reply inmediato** con el link trackeado (`?start=x_v1_brasil`) para no penalizar el alcance del tweet principal.
- **Ángulo Build-in-Public (para `@ranuk_dev`):** Contar en 3 tweets cómo armaste un motor que monitorea vuelos 24/7 y te avisa por Telegram solo cuando baja de tu techo, adjuntando V3 o V2.

### Prioridad 5 — Reddit (Tráfico de Altísima Intención — Cero Spam)
Reddit castiga la autopromoción directa pero premia los aportes con datos concretos y herramientas gratuitas útiles.
- **Subreddits objetivo:**
  - `r/Viajes` (español general — ideal para V2 Hack Split-Ticket)
  - `r/argentina` y `r/BuenosAires` (post en días de consultas / miércoles o fin de semana — ideal para V1 Brasil/Miami y V2 Asia desde Ezeiza)
  - `r/XPatriados` (argentinos en Italia/España — ideal para V3 `FCO → BUE €474`)
  - `r/digitalnomad` y `r/awardtravel` (versión en inglés futura / comentario útil cuando alguien pregunta cómo trackear bajadas de precios)
- **Cómo postear sin que te borren el post:**
  - No subas solo un aviso comercial. Compartí el **desglose real** (ej. *"Armé un comparador que calcula split-tickets EZE→MAD→Asia y baja €350 vs directo; les dejo cómo funciona y el bot gratis de Telegram por si les sirve"*).
  - Adjuntá el video o los datos concretos y dejá el link `?start=rd_v2_asia` al final como recurso opcional gratuito.

---

## 4. Copies y Hashtags Listos para Publicar

### Video 1 (`01_oferta_shock_brasil_miami.mp4`)
- **Caption:**
  > ¿€169 a Florianópolis o €532 a Miami desde Córdoba? 🤯 Esas ofertas duran horas y cuando las ves en una web normal ya volaron.
  >
  > Con **@flightalertpro_bot** en Telegram elegís tu ruta y tu precio máximo: el bot escanea 24/7 y te manda alerta instantánea apenas baja + resumen diario en PDF. Gratis, sin instalar apps.
- **Comentario fijado:**
  > Buscalo directo en Telegram como **@flightalertpro_bot** (o link en el perfil). ¿Qué ruta querés que vigile? 👇
- **Hashtags:** `#vuelosbaratos #pasajesbaratos #viajarbarato #argentina #ofertasdevuelos #telegrambot #miami #brasil`

### Video 2 (`02_hack_split_ticket_asia.mp4`)
- **Caption:**
  > El truco que las aerolíneas no te muestran para volar a Asia desde Sudamérica ✈️🌏
  >
  > En vez de pagar €1.545 directo, combinar 2 tramos (Ezeiza ↔ Madrid + Madrid ↔ Shanghái o Roma ↔ Bangkok) te ahorra hasta €350 por pasaje.
  >
  > Configurá tus alertas gratis en Telegram con **@flightalertpro_bot** y dejá que te avise cuando se alinean los dos tramos.
- **Comentario fijado:**
  > Gratis en Telegram: **@flightalertpro_bot**. Si querés que armemos alertas para otro destino (Japón, Tailandia, Europa), dejalo en comentarios 👇
- **Hashtags:** `#hackdeviaje #vuelosbaratos #asia #tailandia #china #viajes #pasajesbaratos #tipdeviaje`

### Video 3 (`03_error_buscar_vuelos_europa.mp4`)
- **Caption:**
  > Si buscás vuelos todos los días a mano, casi siempre llegás tarde 😅
  >
  > Esta semana cayó **Roma → Buenos Aires a €474** y el bot avisó al instante porque bajó del techo configurado.
  >
  > En **@flightalertpro_bot** (Telegram) elegís si querés alerta inmediata cuando cae el precio, reporte diario en PDF a las 21:00, o ambos.
- **Comentario fijado:**
  > Probalo gratis en Telegram: **@flightalertpro_bot** ✈️ Funciona desde Europa y Latinoamérica.
- **Hashtags:** `#vuelosbaratos #argentinosenitalia #argentinosenespana #viajaraeuropa #pasajesbaratos #xpatriados #telegram`

---

## 5. Calendario de Lanzamiento de 7 Días

| Día | Acción | Videos |
|---|---|---|
| **Día 1 (Hoy)** | Subir **V1** en TikTok + YouTube Shorts + X (con reply trackeado). Registrar bot en `tlgrm.eu` y `TelegramChannels.me`. | `01_oferta_shock_brasil_miami.mp4` |
| **Día 2** | Publicar post de valor en `r/Viajes` y `r/argentina` con desglose Split-Ticket + **V2**. | `02_hack_split_ticket_asia.mp4` |
| **Día 3** | Subir **V2** en TikTok + YouTube Shorts + X. Responder comentarios de V1 con *Video Reply*. | `02_hack_split_ticket_asia.mp4` |
| **Día 4** | Contactar 5 canales medianos de Telegram (viajes AR + argentinos en Europa) para cross-promo o mención con **V1/V3**. | `01` / `03` |
| **Día 5** | Subir **V3** en TikTok + YouTube Shorts + X. Post de valor en `r/XPatriados` con el caso `FCO → BUE €474`. | `03_error_buscar_vuelos_europa.mp4` |
| **Día 6** | Revisar métricas en `flight-alert-public` (nuevos usuarios por `start` tag, alertas creadas, apertura de checkout Pro). | — |
| **Día 7** | **Iteración ganadora:** tomar el ángulo que generó más usuarios nuevos y regenerar 2 variantes nuevas con `promo_videos/build_promos.py` usando ofertas reales frescas de la semana. | Nuevas variantes |

---

## 6. Regenerar o Agregar Nuevos Videos

El generador en `promo_videos/build_promos.py` es reutilizable: para sacar una nueva tanda con ofertas reales de la semana, agregá un diccionario en `VIDEOS` y ejecutá:

```bash
/Users/emilioranucoli/Apps/ranukita-bridge/.venv/bin/python promo_videos/build_promos.py --only <id_del_video>
```

> **Nota técnica:** Todos los videos respetan zona segura 9:16 (`y: 200–1400`, nada debajo de `y=1400` para evitar superposición con la interfaz de TikTok y YouTube Shorts) y se validan automáticamente con hoja de contacto QA (`qa_montage_*.jpg`) y verificación `ffprobe` de pistas de video + audio.
