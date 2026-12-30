/**
 * Genera un post de Instagram: HTML de cada imagen + caption + meta.json.
 *
 *   node src/ig-cli.js --tipo=historia|semanal|guia|clan|boveda [--now=ISO] [--salida=ig-out] [--repetir]
 *   (--tipo=diario sigue andando: es la historia diaria)
 *
 * Escribe en --salida: slide-1.html … slide-N.html, caption.txt y meta.json
 * (meta.ancho/meta.alto: medida para Chrome; meta.formato: historia | post).
 * Imprime «toca=si» o «toca=no» (si ya se publicó y no hay --repetir) para el workflow.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData } from './aviso.js';
import {
  ANCHO, ALTO, ALTO_HISTORIA, parseFractales,
  slideHistoria, captionHistoria, slidesSemanal, captionSemanal, slideGuia, captionGuia,
  slideClan, captionClan, slideBoveda, captionBoveda, clave, claveSemanal,
} from './ig.js';
import { elegirFigura } from './ig-figuras.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.guildwars2.com/v2';
export const TIPOS = ['historia', 'semanal', 'guia', 'clan', 'boveda'];

export function parseArgs(argv) {
  const args = { tipo: null, now: null, salida: 'ig-out', repetir: false };
  for (const arg of argv) {
    if (arg.startsWith('--tipo=')) args.tipo = arg.slice(7);
    else if (arg.startsWith('--now=')) args.now = arg.slice(6);
    else if (arg.startsWith('--salida=')) args.salida = arg.slice(9);
    else if (arg === '--repetir' || arg === '--repetir=true') args.repetir = true;
    else if (arg === '--repetir=false') args.repetir = false;
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  if (args.tipo === 'diario') args.tipo = 'historia';
  if (!TIPOS.includes(args.tipo)) throw new Error(`Usá --tipo=${TIPOS.join('|')}`);
  return args;
}

function leerJson(root, archivo) {
  return JSON.parse(fs.readFileSync(path.join(root, 'datos', archivo), 'utf8'));
}

export function leerConfig(root = ROOT) {
  return leerJson(root, 'ig.json');
}

export function leerEstado(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { version: 1, published: s.published ?? {} };
  } catch (error) {
    if (error.code === 'ENOENT') return { version: 1, published: {} };
    throw error;
  }
}

/** Lunes 07:35 UTC de la semana de `now` (mismo ancla que forcedDue de aviso.js). */
export function lunesDeLaSemana(now) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 7, 35));
  const diff = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - diff * 86_400_000);
}

/** Fractales del día desde la API pública (sin clave). Si falla, null: el post sale igual. */
export async function fractalesDelDia(fetcher = fetch) {
  try {
    const cat = await (await fetcher(`${API}/achievements/categories/88?v=latest`)).json();
    const ids = (cat.achievements ?? []).map((a) => (typeof a === 'object' ? a.id : a)).filter(Boolean);
    if (!ids.length) return null;
    const logros = await (await fetcher(`${API}/achievements?ids=${ids.join(',')}&lang=en`)).json();
    const fr = parseFractales(Array.isArray(logros) ? logros : []);
    return fr.t4.length || fr.recs.length ? fr : null;
  } catch (error) {
    console.error(`::warning::No pude leer los fractales del día (${error.message}); el post sale sin la lista.`);
    return null;
  }
}

export async function generar(args, { root = ROOT, fetcher = fetch, statePath = process.env.IG_STATE || 'ig-state.json' } = {}) {
  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error('Fecha --now inválida');
  const cfg = leerConfig(root);
  const data = loadData(root);
  const iconos = data.iconos.iconos;
  const estado = leerEstado(statePath);

  let id; let slides; let caption; let extra = {};
  let formato = 'post';
  let figura = elegirFigura(now, args.tipo);
  if (args.tipo === 'historia') {
    formato = 'historia';
    id = clave('historia', now);
    const fractales = await fractalesDelDia(fetcher);
    slides = [slideHistoria(now, cfg, iconos, fractales)];
    caption = captionHistoria(now, cfg, fractales);
    extra = { fractales };
  } else if (args.tipo === 'semanal') {
    const lunes = lunesDeLaSemana(now);
    id = claveSemanal(lunes);
    slides = slidesSemanal(lunes, data, cfg);
    caption = captionSemanal(lunes, data, cfg);
    figura = elegirFigura(lunes, 'semanal');
  } else if (args.tipo === 'guia') {
    id = clave('guia', now);
    slides = [slideGuia(now, cfg, iconos)];
    caption = captionGuia(now, cfg);
  } else if (args.tipo === 'clan') {
    id = clave('clan', now);
    const clan = leerJson(root, 'clan.json');
    slides = [slideClan(now, cfg, clan, iconos)];
    caption = captionClan(now, cfg, clan);
  } else {
    id = clave('boveda', now);
    slides = [slideBoveda(now, cfg)];
    caption = captionBoveda(now, cfg);
  }

  const toca = args.repetir || !estado.published[id];
  fs.mkdirSync(args.salida, { recursive: true });
  slides.forEach((html, i) => fs.writeFileSync(path.join(args.salida, `slide-${i + 1}.html`), html, 'utf8'));
  fs.writeFileSync(path.join(args.salida, 'caption.txt'), caption, 'utf8');
  const meta = {
    tipo: args.tipo,
    formato,
    clave: id,
    slides: slides.length,
    ancho: ANCHO,
    alto: formato === 'historia' ? ALTO_HISTORIA : ALTO,
    figura: `${figura.quien}/${figura.pose}`,
    generado: now.toISOString(),
    toca,
    ...extra,
  };
  fs.writeFileSync(path.join(args.salida, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
  return meta;
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  generar(parseArgs(process.argv.slice(2)))
    .then((meta) => {
      console.error(`IG ${meta.tipo} (${meta.formato} ${meta.ancho}x${meta.alto}): ${meta.slides} imagen(es), clave ${meta.clave}, figura ${meta.figura}${meta.toca ? '' : ' (ya publicado)'}`);
      console.log(`toca=${meta.toca ? 'si' : 'no'}`);
      console.log(`tam=${meta.ancho},${meta.alto}`);
    })
    .catch((error) => {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    });
}
