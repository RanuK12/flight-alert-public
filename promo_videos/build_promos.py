#!/usr/bin/env python3
"""
Flight Alert Promo Video Engine (30fps Playwright Motion Graphics + Pexels 4K B-Roll +
ElevenLabs Natural Voice + Deepgram Word-Level Timestamps + FFmpeg Multi-Layer Audio Mix).

Usage:
  /Users/emilioranucoli/Apps/ranukita-bridge/.venv/bin/python promo_videos/build_promos.py
"""
import json
import math
import os
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
OUT_DIR = ROOT / "out"
CACHE_DIR = ROOT / "cache"
OUT_DIR.mkdir(parents=True, exist_ok=True)
CACHE_DIR.mkdir(parents=True, exist_ok=True)

FFMPEG = "/Users/emilioranucoli/.local/bin/ffmpeg"
FFPROBE = "/Users/emilioranucoli/.local/bin/ffprobe"
if not os.path.exists(FFMPEG):
    FFMPEG = "ffmpeg"
if not os.path.exists(FFPROBE):
    FFPROBE = "ffprobe"

SFX_DIR = Path("/Users/emilioranucoli/Apps/ranuk-3d-stories/sfx")
BG_MUSIC = SFX_DIR / "beds" / "clean_ambient.wav"
SFX_WHOOSH = SFX_DIR / "whoosh_fast.wav"
SFX_POP = SFX_DIR / "pop.wav"

FPS = 30
W, H = 1080, 1920


def load_env_inventory():
    env = {}
    p = Path.home() / "Desktop" / "APIS_RANUK_PROTECTED_5984" / "INVENTARIO_APIS_RANUK_2026.env"
    if p.exists():
        for line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if s and not s.startswith("#") and "=" in s:
                k, v = s.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


INV = load_env_inventory()


VIDEOS = [
    {
        "id": "01_oferta_shock_brasil_miami",
        "topTag": "OFERTA REAL",
        "hookEyebrow": "CAZADO AUTOMÁTICAMENTE",
        "hookTitle": "¿Vuelo a Brasil por €169?",
        "fromLabel": "Buenos Aires (EZE)",
        "toLabel": "Florianópolis (FLN)",
        "priceOld": 390,
        "priceNew": 169,
        "saveBadge": "AHORRÁS €221 · TAMBIÉN MIAMI €532",
        "hookMeta": "Tarifa real detectada por @flightalertpro_bot",
        "radarTitle": "Radar LATAM → Brasil y EE. UU.",
        "radarPill": "REVISA CADA 3 H",
        "sparkLeft": "EZE → FLN · Últimos 14 días",
        "sparkRight": "Tu techo €220 ✓",
        "sparkVals": [390, 365, 380, 350, 310, 330, 285, 240, 215, 169],
        "sparkCeil": 220,
        "mapPoints": [
            {"x": 150, "y": 215, "code": "EZE", "city": "Buenos Aires"},
            {"x": 670, "y": 145, "code": "FLN", "city": "Florianópolis"},
        ],
        "legs": [
            {"label": "Playas de Brasil", "route": "EZE → FLN", "price": "€169"},
            {"label": "EE. UU. desde Córdoba", "route": "COR → MIA", "price": "€532"},
        ],
        "pushTitle": "🔥 Bajó el precio · Flight Alert",
        "pushBody": "EZE → FLN · €169 (Ahorrás €51 bajo tu techo)",
        "phoneRoute": "EZE ➔ FLN",
        "pills": ["🇧🇷 Brasil", "🏝️ Caribe", "🇺🇸 EE. UU.", "🇪🇺 Europa"],
        "activePill": 0,
        "calPrices": [310, 290, 235, 169, 175, 260, 340, 285, 220, 185, 169, 199, 270, 325],
        "calTypes": ["mid", "mid", "mid", "cheap", "cheap", "mid", "high", "mid", "mid", "cheap", "cheap", "mid", "high", "high"],
        "ctaSub": "Buscá vuelos y activá alertas gratis",
        "ctaBtn": 'LINK EN EL PERFIL · COMENTÁ "VUELO" ↗',
        "pexelsQueries": [
            "brazil beach aerial tropical",
            "airplane window clouds sunset",
            "miami beach ocean aerial",
            "person using smartphone happy",
        ],
        "script": (
            "¿Cómo conseguís un vuelo de Buenos Aires a Florianópolis por ciento sesenta y nueve euros? "
            "Mientras la mayoría paga casi cuatrocientos buscando a mano, las aerolíneas bajan los precios pocas horas y después vuelven a subir. "
            "Para no llegar tarde, armamos Flight Alert en Telegram: elegís tu destino en Brasil, Caribe, Estados Unidos o Europa, ponés tu precio techo, y el bot te avisa directo al celular apenas baja. "
            "Sin instalar apps ni poner tarjeta. Tenés búsquedas gratis y siete días de prueba Pro. Tocá el link del perfil o comentá VUELO y probalo hoy."
        ),
    },
    {
        "id": "02_hack_split_ticket_asia",
        "topTag": "HACK VIAJERO",
        "hookEyebrow": "TRUCO SPLIT-TICKET",
        "hookTitle": "No pagues €1.545 a Asia",
        "fromLabel": "Buenos Aires (EZE)",
        "toLabel": "Shanghái / Bangkok",
        "priceOld": 1545,
        "priceNew": 1197,
        "saveBadge": "AHORRÁS €348 COMBINANDO 2 TRAMOS",
        "hookMeta": "EZE ↔ Madrid (€761) + Madrid ↔ Shanghái (€436)",
        "radarTitle": "Split-Ticket: EZE ↔ MAD ↔ PVG",
        "radarPill": "2 TRAMOS = -€348",
        "sparkLeft": "Boleto único €1.545 vs Split €1.197",
        "sparkRight": "Techo €1.250 ✓",
        "sparkVals": [1680, 1590, 1545, 1490, 1420, 1380, 1310, 1270, 1230, 1197],
        "sparkCeil": 1250,
        "mapPoints": [
            {"x": 115, "y": 215, "code": "EZE", "city": "Buenos Aires"},
            {"x": 420, "y": 125, "code": "MAD", "city": "Madrid"},
            {"x": 725, "y": 160, "code": "PVG", "city": "Shanghái"},
        ],
        "legs": [
            {"label": "Tramo 1 (I/V)", "route": "EZE ↔ MAD", "price": "€761"},
            {"label": "Tramo 2 (I/V)", "route": "MAD ↔ PVG / BKK", "price": "€436"},
        ],
        "pushTitle": "🔥 Bajó el precio · Flight Alert",
        "pushBody": "MAD → PVG €436 · Roma → Bangkok €430",
        "phoneRoute": "EZE ➔ PVG",
        "pills": ["🇨🇳 Asia", "🇪🇺 Europa", "🇺🇸 EE. UU.", "🏝️ Caribe"],
        "activePill": 0,
        "calPrices": [1545, 1480, 1320, 1197, 1210, 1390, 1520, 1460, 1290, 1244, 1197, 1280, 1450, 1560],
        "calTypes": ["high", "high", "mid", "cheap", "cheap", "mid", "high", "high", "mid", "cheap", "cheap", "mid", "high", "high"],
        "ctaSub": "Cazá vuelos baratos a Asia y Europa",
        "ctaBtn": 'LINK EN EL PERFIL · COMENTÁ "ASIA" ↗',
        "pexelsQueries": [
            "shanghai skyline night aerial",
            "bangkok temple sunset thailand",
            "madrid city architecture sunset",
            "airplane flying above clouds",
        ],
        "script": (
            "La gente paga más de mil quinientos euros a China o Tailandia por no saber este truco. "
            "En vez de comprar un boleto único carísimo desde Argentina, combinás dos vuelos ida y vuelta vía Madrid o Roma y el viaje completo te baja a mil ciento noventa y siete euros. Te ahorrás más de trescientos cincuenta euros. "
            "Con nuestro bot gratis de Telegram elegís destino en Asia, Europa, Estados Unidos o Caribe, fijás tu techo y te llega el aviso directo al celular apenas aparece la ganga. "
            "Probalo gratis hoy sin bajar ninguna app: tocá el link del perfil o comentá ASIA."
        ),
    },
    {
        "id": "03_error_buscar_vuelos_europa",
        "topTag": "ERROR COMÚN",
        "hookEyebrow": "POR ESTO PAGÁS DE MÁS",
        "hookTitle": "Si buscás a mano llegás tarde",
        "fromLabel": "Roma / Madrid",
        "toLabel": "Buenos Aires (BUE)",
        "priceOld": 890,
        "priceNew": 474,
        "saveBadge": "AHORRÁS €416 CON ALERTA AUTOMÁTICA",
        "hookMeta": "También funciona para volar de Europa a Argentina",
        "radarTitle": "Picos y caídas de aerolíneas",
        "radarPill": "ALERTA + PDF 21:00",
        "sparkLeft": "FCO → BUE · Precio por día",
        "sparkRight": "Techo €520 ✓",
        "sparkVals": [890, 840, 860, 790, 820, 710, 640, 760, 540, 474],
        "sparkCeil": 520,
        "mapPoints": [
            {"x": 680, "y": 120, "code": "FCO", "city": "Roma"},
            {"x": 165, "y": 215, "code": "BUE", "city": "Buenos Aires"},
        ],
        "legs": [
            {"label": "Vuelta desde Europa", "route": "FCO → BUE", "price": "€474"},
            {"label": "Alerta + Reporte PDF", "route": "Cada 3 h + 21:00", "price": "GRATIS"},
        ],
        "pushTitle": "🔥 Bajó el precio · Flight Alert",
        "pushBody": "FCO → BUE · €474 · Ahorrás €416 bajo promedio",
        "phoneRoute": "FCO ➔ BUE",
        "pills": ["🇪🇺 Europa", "🇧🇷 Brasil", "🏝️ Caribe", "🇺🇸 EE. UU."],
        "activePill": 0,
        "calPrices": [840, 790, 680, 474, 495, 620, 810, 770, 590, 490, 474, 530, 740, 860],
        "calTypes": ["high", "high", "mid", "cheap", "cheap", "mid", "high", "high", "mid", "cheap", "cheap", "mid", "high", "high"],
        "ctaSub": "Dejá que el bot vigile los precios por vos",
        "ctaBtn": 'LINK EN EL PERFIL · COMENTÁ "EUROPA" ↗',
        "pexelsQueries": [
            "rome colosseum sunset aerial",
            "airport departure board travel",
            "airplane takeoff golden hour",
            "buenos aires city aerial",
        ],
        "script": (
            "Si buscás vuelos una vez por semana, casi siempre pagás el doble. "
            "Los precios de las aerolíneas se mueven todo el día y las tarifas baratas duran apenas unas horas. "
            "Por ejemplo, esta semana nuestro bot cazó Roma a Buenos Aires por cuatrocientos setenta y cuatro euros. "
            "En Flight Alert abrís la mini app dentro de Telegram, elegís tu ruta y tu techo, y elegís si querés un aviso apenas baja el precio o un reporte diario en PDF a las nueve de la noche. "
            "Es gratis para empezar, sin tarjeta. Tocá el link del perfil o comentá EUROPA."
        ),
    },
]


def generate_voice(video_id: str, text: str) -> Path:
    out_mp3 = CACHE_DIR / f"{video_id}_voice.mp3"
    if out_mp3.exists() and out_mp3.stat().st_size > 10000:
        print(f"  [TTS] cached {out_mp3.name}")
        return out_mp3

    api_key = INV.get("ELEVENLABS_API_KEY_3") or INV.get("ELEVENLABS_API_KEY")
    voice_id = INV.get("ELEVENLABS_VOICE_ID") or "pNInz6obpgDQGcFmaJgB"
    if api_key:
        try:
            url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
            payload = json.dumps({
                "text": text,
                "model_id": "eleven_multilingual_v2",
                "voice_settings": {
                    "stability": 0.42,
                    "similarity_boost": 0.78,
                    "style": 0.35,
                    "use_speaker_boost": True,
                },
            }).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=payload,
                headers={
                    "xi-api-key": api_key,
                    "Content-Type": "application/json",
                    "Accept": "audio/mpeg",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                out_mp3.write_bytes(resp.read())
            print(f"  [TTS] ElevenLabs OK -> {out_mp3.name} ({out_mp3.stat().st_size} bytes)")
            return out_mp3
        except Exception as e:
            print(f"  [TTS] ElevenLabs failed ({e}), falling back to edge-tts...")

    subprocess.run(
        [
            "/Users/emilioranucoli/Apps/ranukita-bridge/.venv/bin/edge-tts",
            "--voice", "es-AR-TomasNeural",
            "--rate", "+6%",
            "--text", text,
            "--write-media", str(out_mp3),
        ],
        check=True,
    )
    print(f"  [TTS] edge-tts OK -> {out_mp3.name}")
    return out_mp3


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def transcribe_words(video_id: str, mp3_path: Path):
    cache_json = CACHE_DIR / f"{video_id}_words.json"
    if cache_json.exists():
        return json.loads(cache_json.read_text(encoding="utf-8"))

    dg_key = INV.get("DEEPGRAM_API_KEY")
    if dg_key:
        try:
            url = "https://api.deepgram.com/v1/listen?model=nova-2&language=es&punctuate=true&smart_format=true"
            req = urllib.request.Request(
                url,
                data=mp3_path.read_bytes(),
                headers={"Authorization": f"Token {dg_key}", "Content-Type": "audio/mpeg"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.load(resp)
            words = data["results"]["channels"][0]["alternatives"][0]["words"]
            cleaned = [
                {"text": w.get("punctuated_word") or w.get("word"), "start": float(w["start"]), "end": float(w["end"])}
                for w in words
            ]
            cache_json.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  [DG] Deepgram OK -> {len(cleaned)} words")
            return cleaned
        except Exception as e:
            print(f"  [DG] Deepgram failed ({e}), using proportional timing")
    return []


def group_subtitles(words, max_words=4):
    chunks = []
    buf = []
    for w in words:
        buf.append(w)
        ends_sentence = any(w["text"].endswith(p) for p in (".", "?", "!", ":", ","))
        if len(buf) >= max_words or (ends_sentence and len(buf) >= 2):
            chunks.append({"start": buf[0]["start"], "end": buf[-1]["end"], "words": buf})
            buf = []
    if buf:
        chunks.append({"start": buf[0]["start"], "end": buf[-1]["end"], "words": buf})
    return chunks


def fetch_pexels_clip(query: str, out_path: Path) -> Path:
    if out_path.exists() and out_path.stat().st_size > 100000:
        return out_path
    key = INV.get("PEXELS_API_KEY")
    q = urllib.parse.quote(query)
    url = f"https://api.pexels.com/videos/search?query={q}&orientation=portrait&per_page=5"
    req = urllib.request.Request(url, headers={"Authorization": key, "User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = json.load(r)
    videos = data.get("videos") or []
    if not videos:
        # fallback landscape if portrait empty
        url2 = f"https://api.pexels.com/videos/search?query={q}&per_page=3"
        req2 = urllib.request.Request(url2, headers={"Authorization": key, "User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req2, timeout=20) as r2:
            videos = json.load(r2).get("videos") or []
    best_url = None
    for v in videos:
        files = sorted(v.get("video_files") or [], key=lambda f: abs((f.get("height") or 0) - 1920))
        for f in files:
            if f.get("file_type") == "video/mp4" and (f.get("width") or 0) >= 720:
                best_url = f["link"]
                break
        if best_url:
            break
    if not best_url:
        raise RuntimeError(f"No Pexels video found for {query}")
    req_dl = urllib.request.Request(best_url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req_dl, timeout=60) as r_dl:
        out_path.write_bytes(r_dl.read())
    print(f"  [Pexels] downloaded '{query}' -> {out_path.name}")
    return out_path


def build_broll(video_id: str, queries: list, total_dur: float) -> Path:
    broll_out = CACHE_DIR / f"{video_id}_broll.mp4"
    if broll_out.exists() and broll_out.stat().st_size > 200000:
        if abs(probe_duration(broll_out) - total_dur) < 0.6:
            return broll_out

    # Download unique clips and cut into dynamic 2.4s segments
    raw_clips = []
    for i, q in enumerate(queries):
        slug = "".join(c if c.isalnum() else "_" for c in q.lower())[:36]
        clip_path = CACHE_DIR / f"pexels_{slug}.mp4"
        fetch_pexels_clip(q, clip_path)
        raw_clips.append(clip_path)

    seg_dur = 2.4
    num_segs = math.ceil(total_dur / seg_dur)
    seg_files = []
    for i in range(num_segs):
        src = raw_clips[i % len(raw_clips)]
        src_dur = max(2.5, probe_duration(src))
        # Vary start offset on repeat so never identical shot
        start_s = ((i // len(raw_clips)) * 2.2) % max(0.5, src_dur - seg_dur)
        dur_this = min(seg_dur, total_dur - i * seg_dur)
        if dur_this <= 0.1:
            break
        seg_p = CACHE_DIR / f"{video_id}_seg_{i:02d}.mp4"
        # Smooth subtle zoom + dark cinematic color grade
        vf = (
            f"scale={W}:{H}:force_original_aspect_ratio=increase,"
            f"crop={W}:{H},fps={FPS},"
            f"eq=brightness=-0.12:contrast=1.08:saturation=1.12,"
            f"format=yuv420p"
        )
        subprocess.run(
            [
                FFMPEG, "-y", "-v", "error",
                "-ss", f"{start_s:.2f}", "-t", f"{dur_this:.2f}",
                "-i", str(src),
                "-vf", vf,
                "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
                str(seg_p),
            ],
            check=True,
        )
        seg_files.append(seg_p)

    concat_txt = CACHE_DIR / f"{video_id}_concat.txt"
    concat_txt.write_text("\n".join(f"file '{p.resolve()}'" for p in seg_files), encoding="utf-8")
    subprocess.run(
        [
            FFMPEG, "-y", "-v", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-t", f"{total_dur:.2f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-pix_fmt", "yuv420p",
            str(broll_out),
        ],
        check=True,
    )
    print(f"  [B-Roll] built {broll_out.name} ({len(seg_files)} cuts, {total_dur:.2f}s)")
    return broll_out


def mix_audio(video_id: str, voice_mp3: Path, total_dur: float, sfx_events: list) -> Path:
    out_wav = CACHE_DIR / f"{video_id}_mix.m4a"
    inputs = ["-i", str(voice_mp3)]
    has_bg = BG_MUSIC.exists()
    if has_bg:
        inputs += ["-stream_loop", "-1", "-i", str(BG_MUSIC)]

    sfx_idx_start = 2 if has_bg else 1
    valid_sfx = []
    for kind, t_sec in sfx_events:
        p = SFX_POP if kind == "pop" else SFX_WHOOSH
        if p.exists() and 0 <= t_sec < total_dur:
            inputs += ["-i", str(p)]
            valid_sfx.append((kind, t_sec, sfx_idx_start + len(valid_sfx)))

    fc = []
    fc.append(f"[0:a]aresample=48000,apad=whole_dur={total_dur:.2f},loudnorm=I=-15:TP=-1.5:LRA=9[v_norm]")
    mix_labels = ["[v_norm]"]

    if has_bg:
        fade_out = max(0.5, total_dur - 1.2)
        fc.append(
            f"[1:a]aresample=48000,atrim=0:{total_dur:.2f},asetpts=PTS-STARTPTS,"
            f"volume=0.14,afade=t=in:st=0:d=0.6,afade=t=out:st={fade_out:.2f}:d=1.2[bg]"
        )
        mix_labels.append("[bg]")

    for kind, t_sec, idx in valid_sfx:
        ms = int(t_sec * 1000)
        vol = "0.42" if kind == "pop" else "0.26"
        lbl = f"[s{idx}]"
        fc.append(f"[{idx}:a]aresample=48000,volume={vol},adelay={ms}|{ms}[s{idx}]")
        mix_labels.append(lbl)

    fc.append(f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]")

    subprocess.run(
        [
            FFMPEG, "-y", "-v", "error",
            *inputs,
            "-filter_complex", ";".join(fc),
            "-map", "[aout]",
            "-t", f"{total_dur:.2f}",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            str(out_wav),
        ],
        check=True,
    )
    print(f"  [Audio] mixed {out_wav.name} (voice + bg + {len(valid_sfx)} SFX)")
    return out_wav


def render_video(spec: dict, page):
    vid = spec["id"]
    print(f"\n=== RENDERING {vid} ===")
    voice_mp3 = generate_voice(vid, spec["script"])
    voice_dur = probe_duration(voice_mp3)
    total_dur = round(voice_dur + 1.0, 2)
    words = transcribe_words(vid, voice_mp3)
    sub_chunks = group_subtitles(words, max_words=4)

    # 4 crisp acts proportional to total_dur
    t1 = round(min(4.2, total_dur * 0.14), 2)
    t2 = round(total_dur * 0.44, 2)
    t3 = round(total_dur * 0.78, 2)
    acts = [[0.0, t1], [t1, t2], [t2, t3], [t3, total_dur]]
    push_at = round(t2 + 1.0, 2)

    broll_mp4 = build_broll(vid, spec["pexelsQueries"], total_dur)
    sfx_events = [
        ("whoosh", t1),
        ("whoosh", t2),
        ("pop", push_at),
        ("whoosh", t3),
    ]
    audio_m4a = mix_audio(vid, voice_mp3, total_dur, sfx_events)

    cfg = {
        **spec,
        "duration": total_dur,
        "acts": acts,
        "pushAt": push_at,
        "subChunks": sub_chunks,
    }
    page.evaluate("(cfg) => window.initPromo(cfg)", cfg)

    out_mp4 = OUT_DIR / f"{vid}.mp4"
    total_frames = int(math.ceil(total_dur * FPS))

    # Pipe transparent PNG frames straight into FFmpeg composited over 4K B-Roll + mixed audio
    cmd = [
        FFMPEG, "-y", "-v", "error",
        "-i", str(broll_mp4),
        "-f", "image2pipe", "-vcodec", "png", "-r", str(FPS), "-i", "-",
        "-i", str(audio_m4a),
        "-filter_complex", "[0:v][1:v]overlay=0:0:shortest=1[v]",
        "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-c:a", "copy",
        "-t", f"{total_dur:.2f}",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(total_frames):
        t = f / FPS
        page.evaluate("(t) => window.renderAt(t)", t)
        png = page.screenshot(type="png", omit_background=True)
        proc.stdin.write(png)
        if f % 150 == 0:
            print(f"  [Frames] {f}/{total_frames} ({t:.1f}s)")
    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg failed with rc={rc} for {vid}")

    # Verify video stream + audio stream + generate QA contact sheet (4x3 grid = 12 frames)
    probe_json = json.loads(subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_streams", "-show_format", "-of", "json", str(out_mp4)],
        text=True,
    ))
    streams = {s["codec_type"]: s for s in probe_json.get("streams", [])}
    assert "video" in streams and "audio" in streams, f"Missing stream in {out_mp4}"

    qa_jpg = OUT_DIR / f"qa_montage_{vid}.jpg"
    step_s = max(1.0, total_dur / 12.0)
    subprocess.run(
        [
            FFMPEG, "-y", "-v", "error",
            "-i", str(out_mp4),
            "-vf", f"fps=1/{step_s:.2f},scale=270:480,tile=4x3:padding=6:color=#0a192f",
            "-frames:v", "1", "-q:v", "3",
            str(qa_jpg),
        ],
        check=True,
    )
    print(f"  [DONE] {out_mp4.name} | dur={total_dur:.2f}s | size={out_mp4.stat().st_size//1024}KB | QA={qa_jpg.name}")
    return {
        "id": vid,
        "path": str(out_mp4),
        "qa": str(qa_jpg),
        "duration": total_dur,
        "size_kb": out_mp4.stat().st_size // 1024,
        "video": f"{streams['video'].get('width')}x{streams['video'].get('height')}@{streams['video'].get('r_frame_rate')}",
        "audio": streams["audio"].get("codec_name"),
    }


def launch_headless_chromium(p):
    import glob
    candidates = sorted(
        glob.glob(os.path.expanduser("~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell")),
        reverse=True,
    )
    for exe in candidates:
        if os.path.isfile(exe) and os.access(exe, os.X_OK):
            return p.chromium.launch(headless=True, executable_path=exe)
    chrome_app = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if os.path.isfile(chrome_app):
        return p.chromium.launch(headless=True, executable_path=chrome_app)
    return p.chromium.launch(headless=True)


def main():
    args = [a for a in sys.argv[1:] if a != "--only"]
    only = set(args)
    targets = [v for v in VIDEOS if not only or v["id"] in only]
    results = []
    with sync_playwright() as p:
        browser = launch_headless_chromium(p)
        page = browser.new_page(viewport={"width": W, "height": H})
        page.goto(f"file://{(ROOT / 'template.html').resolve()}")
        for spec in targets:
            results.append(render_video(spec, page))
        browser.close()
    print("\n=== SUMMARY ===")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
