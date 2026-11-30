#!/usr/bin/env node
// Prepara un vídeo (archivo local o URL) para que Claude lo "vea":
// fotogramas con marca de tiempo + transcripción del audio con tiempos.
// Uso: node ver-video.mjs <ruta|url> [--frames N] [--start mm:ss] [--end mm:ss]
//                          [--width 768] [--lang auto|es|en…] [--no-audio] [--out DIR]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log('Uso: node ver-video.mjs <ruta|url> [--frames N] [--start mm:ss] [--end mm:ss] [--width 768] [--lang auto] [--no-audio] [--out DIR]');
  process.exit(args.length ? 0 : 1);
}
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const flag = name => args.includes(name);
const source = args[0];
const isUrl = /^https?:\/\//i.test(source);

const toSec = t => t == null ? null : String(t).split(':').reduce((a, v) => a * 60 + Number(v), 0);
const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(x).padStart(2, '0')}`; };

// Busca un ejecutable en el PATH y en las carpetas donde lo deja winget (el PATH del proceso puede ser antiguo).
function findExe(name, extraDirs = []) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', ''] : [''];
  const dirs = [...(process.env.PATH || '').split(path.delimiter), ...extraDirs];
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    dirs.push(path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links'));
    const pk = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages');
    if (fs.existsSync(pk)) for (const d of fs.readdirSync(pk)) {
      const bin = path.join(pk, d);
      for (const sub of ['', ...safeReaddir(bin).map(s => path.join(s, 'bin'))]) dirs.push(path.join(bin, sub));
    }
  }
  for (const d of dirs) for (const e of exts) { const p = path.join(d, name + e); if (d && fs.existsSync(p)) return p; }
  return null;
}
function safeReaddir(d) { try { return fs.readdirSync(d); } catch { return []; } }

function run(exe, argv, { quiet = true } = {}) {
  const r = spawnSync(exe, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${path.basename(exe)} falló (código ${r.status}):\n${(r.stderr || '').split('\n').slice(-15).join('\n')}`);
  if (!quiet) process.stderr.write(r.stderr || '');
  return r.stdout;
}

const ffmpeg = findExe('ffmpeg'), ffprobe = findExe('ffprobe');
if (!ffmpeg || !ffprobe) { console.error('FALTA: ffmpeg/ffprobe. Instálalo (Windows: winget install Gyan.FFmpeg).'); process.exit(2); }

const id = crypto.createHash('sha1').update(source).digest('hex').slice(0, 8);
const outDir = path.resolve(opt('--out', path.join(os.tmpdir(), 'ver-video', id)));
fs.mkdirSync(path.join(outDir, 'frames'), { recursive: true });
for (const f of safeReaddir(path.join(outDir, 'frames'))) fs.rmSync(path.join(outDir, 'frames', f));

// 1. Obtener el vídeo (y subtítulos si es una URL)
let video = source, title = path.basename(source), subsFile = null;
if (isUrl) {
  const ytdlp = findExe('yt-dlp');
  if (!ytdlp) { console.error('FALTA: yt-dlp. Instálalo (Windows: winget install yt-dlp.yt-dlp).'); process.exit(2); }
  const common = ['--no-playlist', '--ffmpeg-location', path.dirname(ffmpeg), '--js-runtimes', `node:${process.execPath}`,
    '-o', path.join(outDir, 'video.%(ext)s')];
  run(ytdlp, [...common, '-f', 'bv*[height<=720]+ba/b[height<=720]/b', '--merge-output-format', 'mp4',
    '--print-to-file', '%(title)s', path.join(outDir, 'title.txt'), source]);
  // Subtítulos aparte: si fallan (429, no hay), se transcribe con whisper. Sin '.*' para no pedir traducciones automáticas.
  try { run(ytdlp, [...common, '--skip-download', '--write-subs', '--write-auto-subs', '--sub-langs', 'es,es-ES,en,en-US,en-GB',
    '--sub-format', 'vtt/best', '--convert-subs', 'vtt', source]); } catch {}
  video = safeReaddir(outDir).map(f => path.join(outDir, f)).find(f => /video\.(mp4|mkv|webm)$/.test(f));
  if (!video) { console.error('No se pudo descargar el vídeo.'); process.exit(3); }
  try { title = fs.readFileSync(path.join(outDir, 'title.txt'), 'utf8').trim(); } catch {}
  const subs = safeReaddir(outDir).filter(f => f.endsWith('.vtt'));
  subsFile = subs.find(f => /\.es/.test(f)) || subs[0] || null;
  if (subsFile) subsFile = path.join(outDir, subsFile);
} else if (!fs.existsSync(video)) { console.error(`No existe el archivo: ${video}`); process.exit(3); }

// 2. Duración y tramo
const probe = JSON.parse(run(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', video]));
const duration = Number(probe.format?.duration || 0);
const hasAudio = (probe.streams || []).some(s => s.codec_type === 'audio');
const start = Math.min(toSec(opt('--start')) ?? 0, duration);
const end = Math.min(toSec(opt('--end')) ?? duration, duration);
const span = Math.max(end - start, 0.1);

// 3. Fotogramas repartidos por el tramo (centro de cada intervalo)
const auto = Math.round(Math.min(40, Math.max(8, span / 15)));   // ~1 cada 15 s, entre 8 y 40
const n = Math.max(1, Math.min(200, Number(opt('--frames', auto))));
const width = Number(opt('--width', 768));
const frames = [];
for (let i = 0; i < n; i++) {
  const t = start + span * (i + 0.5) / n;
  const file = path.join(outDir, 'frames', `${String(i + 1).padStart(3, '0')}_${fmt(t).replace(/:/g, '-')}.jpg`);
  run(ffmpeg, ['-v', 'error', '-ss', String(t), '-i', video, '-frames:v', '1', '-vf', `scale=${width}:-2`, '-q:v', '4', '-y', file]);
  if (fs.existsSync(file)) frames.push({ t: fmt(t), file });
}

// 4. Transcripción: subtítulos existentes o whisper.cpp local
// offset: segundos que se suman a cada tiempo (whisper cuenta desde el inicio del tramo recortado)
const vttToLines = (txt, offset = 0) => {
  const out = []; let last = '';
  for (const block of txt.replace(/\r/g, '').split('\n\n')) {
    const m = block.match(/(\d+:)?(\d+):(\d+)[.,]\d+\s+-->/); if (!m) continue;
    const sec = offset + (Number(m[1] ? m[1].slice(0, -1) : 0) * 3600) + Number(m[2]) * 60 + Number(m[3]);
    const text = block.split('\n').filter(l => l && !l.includes('-->') && !/^\d+$/.test(l))
      .join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (text && text !== last && sec >= start && sec <= end) { out.push(`[${fmt(sec)}] ${text}`); last = text; }
  }
  return out;
};
let transcriptNote = 'sin audio';
let lines = [];
if (!flag('--no-audio') && hasAudio) {
  if (subsFile) { lines = vttToLines(fs.readFileSync(subsFile, 'utf8')); transcriptNote = `subtítulos del vídeo (${path.basename(subsFile)})`; }
  if (!lines.length) {
    const wDir = process.env.WHISPER_CPP_DIR || path.join(process.env.LOCALAPPDATA || os.homedir(), 'whisper.cpp');
    const cli = findExe('whisper-cli', [wDir, path.join(wDir, 'Release'), path.join(wDir, 'bin')]);
    const model = process.env.WHISPER_MODEL || safeReaddir(wDir).filter(f => /^ggml-.*\.bin$/.test(f)).map(f => path.join(wDir, f))[0];
    if (!cli || !model) transcriptNote = 'NO DISPONIBLE: falta whisper.cpp (whisper-cli + modelo ggml-*.bin en %LOCALAPPDATA%\\whisper.cpp o WHISPER_CPP_DIR)';
    else {
      const wav = path.join(outDir, 'audio.wav');
      run(ffmpeg, ['-v', 'error', '-ss', String(start), '-t', String(span), '-i', video, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', '-y', wav]);
      const threads = String(Math.max(1, Math.min(8, os.cpus().length - 1)));
      run(cli, ['-m', model, '-f', wav, '-l', opt('--lang', 'auto'), '-t', threads, '-ovtt', '-of', path.join(outDir, 'audio'), '-np']);
      lines = vttToLines(fs.readFileSync(path.join(outDir, 'audio.vtt'), 'utf8'), start);
      transcriptNote = `whisper.cpp local (${path.basename(model)})`;
      fs.rmSync(wav, { force: true });
    }
  }
}
const transcript = path.join(outDir, 'transcripcion.txt');
fs.writeFileSync(transcript, lines.join('\n') + '\n', 'utf8');

// 5. Índice para Claude
const index = [
  `# ${title}`,
  `Duración total: ${fmt(duration)} · Tramo analizado: ${fmt(start)}–${fmt(end)} · Audio: ${hasAudio ? 'sí' : 'no'}`,
  `Transcripción: ${transcriptNote} (${lines.length} líneas) → ${transcript}`,
  '', `## Fotogramas (${frames.length})`, ...frames.map(f => `- [${f.t}] ${f.file}`),
].join('\n');
fs.writeFileSync(path.join(outDir, 'indice.md'), index + '\n', 'utf8');
console.log(index);
