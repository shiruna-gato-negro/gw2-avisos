import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseFractales, slideHistoria, captionHistoria, slidesSemanal, captionSemanal, slideGuia, captionGuia,
  slideClan, captionClan, slideBoveda, captionBoveda, clave, claveSemanal, proximaVez, numeroDeSemana, rotar,
  ANCHO, ALTO, ALTO_HISTORIA, esc, tamTitulo, puntosDe, decoracion,
} from '../src/ig.js';
import { elegirFigura, FIGURAS } from '../src/ig-figuras.js';
import { generar, lunesDeLaSemana, parseArgs } from '../src/ig-cli.js';
import { publicar, textoDiscord } from '../src/ig-publicar.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (f) => JSON.parse(readFileSync(path.join(ROOT, 'datos', f), 'utf8'));
const cfg = leer('ig.json');
const clan = leer('clan.json');
const data = { iconos: leer('iconos.json'), festivales: leer('festivales.json') };
const iconos = data.iconos.iconos;
const balanceados = (html) => (html.match(/<div/g) || []).length === (html.match(/<\/div>/g) || []).length
  && (html.match(/<section/g) || []).length === (html.match(/<\/section>/g) || []).length;
const sinTags = (html) => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const figuraDe = (html) => html.match(/<img class="shiru" src="([^"]+)"/)?.[1];

const LOGROS = [
  { id: 1, name: 'Daily Tier 4 Aetherblade' }, { id: 2, name: 'Daily Tier 4 Chaos' }, { id: 3, name: 'Daily Tier 4 Silent Surf' },
  { id: 4, name: 'Daily Tier 1 Chaos' }, { id: 5, name: 'Daily Recommended Fractal—Scale 25' }, { id: 6, name: 'Daily Recommended Fractal—Scale 97' },
];
const MIE = new Date('2026-12-30T15:00:00Z');
const VIE = new Date('2027-01-01T15:00:00Z');
const SAB = new Date('2027-01-02T15:00:00Z');

test('fractales: saca los T4 y las escalas recomendadas de los nombres de la API', () => {
  assert.deepEqual(parseFractales(LOGROS), { t4: ['Aetherblade', 'Chaos', 'Silent Surf'], recs: [25, 97] });
  assert.deepEqual(parseFractales(null), { t4: [], recs: [] });
});

test('figuras: alternan Shiruvana y la local día a día, y rotan la pose', () => {
  const dias = Array.from({ length: 16 }, (_, i) => elegirFigura(new Date(Date.UTC(2027, 0, 1 + i)), 'historia'));
  for (let i = 1; i < dias.length; i += 1) assert.notEqual(dias[i].quien, dias[i - 1].quien, 'dos días seguidos con la misma');
  const poses = new Set(dias.map((d) => d.pose));
  assert.ok(poses.size >= 10, `solo ${poses.size} poses distintas en 16 días`);
  for (const d of dias) {
    assert.ok(FIGURAS[d.quien].includes(d.pose));
    assert.match(d.url, /^https:\/\/raw\.githubusercontent\.com\/PabloSnchz\/shiruvana\/main\/assets\/shiruvana\/.+\.webp$/);
  }
  // La historia y el post del mismo día no repiten figura.
  for (const f of [MIE, VIE, SAB]) assert.notEqual(elegirFigura(f, 'historia').url, elegirFigura(f, 'guia').url);
});

test('historia: 1080x1920 con fractales, metas, infusión, La Bóveda y figura', () => {
  const html = slideHistoria(new Date('2026-12-30T00:20:00Z'), cfg, iconos, parseFractales(LOGROS));
  assert.ok(html.includes(`width: ${ANCHO}px; height: ${ALTO_HISTORIA}px`));
  assert.ok(html.includes('<body class="historia">'));
  const texto = sinTags(html);
  for (const t of ['Tareas diarias', 'miércoles 30 de diciembre', 'Aetherblade', 'escala 25', cfg.diario.infusion.titulo, cfg.boveda.url, cfg.diario.metas[0].nombre]) {
    assert.ok(texto.includes(t), `falta «${t}»`);
  }
  assert.ok(figuraDe(html), 'figura para tools/recortar_figura.py');
  assert.ok(balanceados(html));
  assert.ok(sinTags(slideHistoria(new Date('2026-12-30T00:20:00Z'), cfg, iconos, null)).includes('panel de logros'));
});

test('historia: el texto sugerido trae el link de La Bóveda (las historias no llevan caption)', () => {
  const t = captionHistoria(new Date('2026-12-30T00:20:00Z'), cfg, parseFractales(LOGROS));
  assert.ok(t.includes(`https://${cfg.boveda.url}`));
  assert.ok(t.includes('Aetherblade'));
});

test('semanal: carrusel de 4 slides 4:5, figura rotada en la portada y La Bóveda al cierre', () => {
  const lunes = lunesDeLaSemana(new Date('2026-12-30T12:00:00Z'));
  const slides = slidesSemanal(lunes, data, cfg);
  assert.equal(slides.length, 4);
  slides.forEach((html, i) => {
    assert.ok(html.includes(`width: ${ANCHO}px; height: ${ALTO}px`));
    assert.ok(balanceados(html), `slide ${i + 1} con etiquetas desbalanceadas`);
    assert.ok(sinTags(html).includes(`${i + 1}/4`));
  });
  assert.equal(figuraDe(slides[0]), elegirFigura(lunes, 'semanal').url);
  assert.equal(slides.slice(1).filter(figuraDe).length, 0, 'solo la portada lleva figura');
  assert.ok(sinTags(slides[0]).includes('lunes 28 de diciembre al domingo 3 de enero'));
  assert.ok(sinTags(slides[3]).includes('Wintersday'));
  assert.ok(sinTags(slides[3]).includes(cfg.boveda.nombre));
  const sinFestival = slidesSemanal(lunesDeLaSemana(new Date('2027-01-13T12:00:00Z')), data, cfg);
  assert.ok(sinTags(sinFestival[3]).includes('Antes del domingo'));
});

test('guía: rota un tema por semana y nunca repite dos semanas seguidas', () => {
  const temas = Array.from({ length: 8 }, (_, i) => rotar(cfg.guias, new Date(MIE.getTime() + i * 7 * 86_400_000)).id);
  for (let i = 1; i < temas.length; i += 1) assert.notEqual(temas[i], temas[i - 1]);
  assert.equal(new Set(temas).size, cfg.guias.length, 'en 8 semanas aparecen todas las guías');
  // La semana cambia el lunes: lunes y domingo de la misma semana dan lo mismo.
  assert.equal(numeroDeSemana(new Date('2027-01-04T00:00:00Z')), numeroDeSemana(new Date('2027-01-10T23:59:00Z')));
  assert.notEqual(numeroDeSemana(new Date('2027-01-03T23:59:00Z')), numeroDeSemana(new Date('2027-01-04T00:00:00Z')));
});

test('guía: cada tema arma una imagen 4:5 con sus ítems y su caption', () => {
  cfg.guias.forEach((g, i) => {
    const fecha = new Date(MIE.getTime() + i * 7 * 86_400_000);
    const tema = rotar(cfg.guias, fecha);
    const html = slideGuia(fecha, cfg, iconos);
    assert.ok(html.includes(`height: ${ALTO}px`));
    assert.ok(balanceados(html), `guía ${tema.id}`);
    const texto = sinTags(html);
    assert.ok(texto.includes(esc(tema.titulo)) && texto.includes(esc(tema.consejo)), `guía ${tema.id}: título o consejo`);
    for (const it of tema.items) assert.ok(texto.includes(esc(it.nombre)), `falta ${it.nombre}`);
    const cap = captionGuia(fecha, cfg);
    assert.ok(cap.length <= 2200 && (cap.match(/#/g) || []).length <= 30);
    assert.ok(cap.includes(tema.titulo));
  });
});

test('clan: próxima vez en hora argentina (run MvM 23:00 AR = 02:00 UTC del día siguiente)', () => {
  const mvm = clan.recordatorios.find((r) => r.id === 'run-mvm');
  // Viernes 1/1 12:00 AR → el próximo run es ese mismo viernes 23:00 AR = sáb 02:00 UTC.
  assert.equal(new Date(proximaVez(VIE, mvm.dias, mvm.hora, mvm.minuto) * 1000).toISOString(), '2027-01-02T02:00:00.000Z');
  const misiones = clan.recordatorios.find((r) => r.id === 'misiones-clan');
  assert.equal(new Date(proximaVez(VIE, misiones.dias, misiones.hora, misiones.minuto) * 1000).toISOString(), '2027-01-02T18:00:00.000Z');
  const training = clan.recordatorios.find((r) => r.id === 'training-fractales');
  assert.equal(new Date(proximaVez(VIE, training.dias, training.hora, training.minuto) * 1000).toISOString(), '2027-01-02T00:00:00.000Z');
});

test('clan: agenda con los 4 eventos, chips por país y caption con horarios', () => {
  const html = slideClan(VIE, cfg, clan, iconos);
  assert.ok(balanceados(html));
  const texto = sinTags(html);
  for (const r of clan.recordatorios) assert.ok(texto.includes(r.titulo), `falta ${r.titulo}`);
  assert.ok(texto.includes('TODOS LOS DÍAS'));
  assert.ok(texto.includes('MAR · MIÉ · VIE · SÁB · DOM'));
  assert.equal((html.match(/class="chips"/g) || []).length, clan.recordatorios.length);
  const cap = captionClan(VIE, cfg, clan);
  assert.ok(cap.includes('Run de MvM: mar · mié · vie · sáb · dom · 23:00'));
  assert.ok(cap.includes('Infusiones: todos los días · 19:00'));
});

test('La Bóveda: una función por semana con sus 3 puntos', () => {
  const html = slideBoveda(SAB, cfg);
  const f = rotar(cfg.boveda.funciones, SAB);
  assert.ok(balanceados(html));
  const texto = sinTags(html);
  assert.ok(texto.includes(f.nombre));
  for (const p of puntosDe(f)) assert.ok(texto.includes(esc(p.texto)), `falta ${p.texto}`);
  assert.ok(captionBoveda(SAB, cfg).includes(cfg.boveda.url));
  assert.notEqual(rotar(cfg.boveda.funciones, SAB).nombre, rotar(cfg.boveda.funciones, new Date(SAB.getTime() + 7 * 86_400_000)).nombre);
});

test('claves: una por tipo y por día; la semanal por lunes', () => {
  assert.equal(clave('historia', new Date('2026-12-30T00:20:00Z')), 'ig-historia:2026-12-30');
  assert.equal(clave('guia', MIE), 'ig-guia:2026-12-30');
  assert.equal(claveSemanal(lunesDeLaSemana(new Date('2026-12-31T12:00:00Z'))), 'ig-semanal:2026-12-28');
  assert.equal(parseArgs(['--tipo=diario']).tipo, 'historia');
  assert.throws(() => parseArgs(['--tipo=otro']), /historia\|semanal\|guia\|clan\|boveda/);
});

test('CLI generar: escribe slides, caption y meta con la medida; no repite lo ya publicado', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ig-gen-'));
  const statePath = path.join(dir, 'ig-state.json');
  const fetcher = async (url) => new Response(JSON.stringify(url.includes('categories/88') ? { achievements: [{ id: 1 }, { id: 5 }] } : LOGROS));
  const meta = await generar({ tipo: 'historia', now: '2026-12-30T00:20:00Z', salida: dir, repetir: false }, { root: ROOT, fetcher, statePath });
  assert.equal(meta.toca, true);
  assert.equal(meta.formato, 'historia');
  assert.deepEqual([meta.ancho, meta.alto], [1080, 1920]);
  assert.ok((await readFile(path.join(dir, 'slide-1.html'), 'utf8')).includes('Aetherblade'));
  await writeFile(statePath, JSON.stringify({ published: { 'ig-historia:2026-12-30': {} } }));
  const otra = await generar({ tipo: 'historia', now: '2026-12-30T00:20:00Z', salida: dir, repetir: false }, { root: ROOT, fetcher, statePath });
  assert.equal(otra.toca, false);
  for (const [tipo, now, slides] of [['semanal', '2026-12-28T07:50:00Z', 4], ['guia', MIE.toISOString(), 1], ['clan', VIE.toISOString(), 1], ['boveda', SAB.toISOString(), 1]]) {
    const d = await mkdtemp(path.join(tmpdir(), `ig-${tipo}-`));
    const m = await generar({ tipo, now, salida: d, repetir: false }, { root: ROOT, fetcher, statePath: path.join(d, 's.json') });
    assert.equal(m.formato, 'post');
    assert.deepEqual([m.ancho, m.alto, m.slides], [1080, 1350, slides]);
    assert.match(m.figura, /^(shiruvana|local)\//);
  }
});

async function postListo(slides, extra = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ig-pub-'));
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify({ tipo: slides > 1 ? 'semanal' : 'guia', formato: 'post', clave: 'ig-x:2026-12-30', slides, ...extra }));
  await writeFile(path.join(dir, 'caption.txt'), 'Hola #GW2');
  for (let i = 1; i <= slides; i += 1) await writeFile(path.join(dir, `slide-${i}.jpg`), Buffer.alloc(20_000, i));
  return dir;
}

test('publicar sin Instagram conectado: manda las imágenes y el texto a Discord y marca el estado', async () => {
  const dir = await postListo(4);
  const pedidos = [];
  const fetcher = async (url, opt) => {
    pedidos.push({ url, form: opt.body });
    return new Response(JSON.stringify({ id: '9', attachments: [1, 2, 3, 4].map((n) => ({ filename: `slide-${n}.jpg` })) }));
  };
  const env = { DISCORD_WEBHOOK_IG: 'https://discord.test/hook', IG_STATE: path.join(dir, 'st.json') };
  const r = await publicar({ salida: dir, env, fetcher });
  assert.equal(r.discord, '9');
  assert.equal(r.instagram, null);
  assert.equal(pedidos.length, 1);
  assert.match(pedidos[0].url, /wait=true/);
  assert.equal(pedidos[0].form.get('files[3]').name, 'slide-4.jpg');
  assert.match(JSON.parse(pedidos[0].form.get('payload_json')).content, /\*\*POST\*\*/);
  const estado = JSON.parse(await readFile(env.IG_STATE, 'utf8'));
  assert.ok(estado.published['ig-x:2026-12-30']);
});

test('publicar con Instagram conectado: arma el carrusel (hijos → CAROUSEL → media_publish)', async () => {
  const dir = await postListo(2);
  const llamadas = [];
  let n = 0;
  const fetcher = async (url, opt) => {
    const params = opt?.body instanceof URLSearchParams ? Object.fromEntries(opt.body) : {};
    llamadas.push({ url, params });
    if (url.includes('fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }));
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'PUBLICADO' }));
    n += 1;
    return new Response(JSON.stringify({ id: `C${n}` }));
  };
  const env = { IG_TOKEN: 't', IG_USER_ID: '123', IG_URL_BASE: 'https://raw.test/ig', IG_STATE: path.join(dir, 'st.json') };
  const r = await publicar({ salida: dir, env, fetcher, pausa: async () => {} });
  assert.equal(r.instagram, 'PUBLICADO');
  const posts = llamadas.filter((l) => l.params.access_token);
  assert.equal(posts[0].params.image_url, 'https://raw.test/ig/slide-1.jpg');
  assert.equal(posts[0].params.is_carousel_item, 'true');
  const carrusel = posts.find((l) => l.params.media_type === 'CAROUSEL');
  assert.equal(carrusel.params.children, 'C1,C2');
  assert.equal(carrusel.params.caption, 'Hola #GW2');
});

test('publicar una historia por la API: media_type STORIES y sin caption', async () => {
  const dir = await postListo(1, { tipo: 'historia', formato: 'historia' });
  const llamadas = [];
  const fetcher = async (url, opt) => {
    const params = opt?.body instanceof URLSearchParams ? Object.fromEntries(opt.body) : {};
    llamadas.push({ url, params });
    if (url.includes('fields=status_code')) return new Response(JSON.stringify({ status_code: 'FINISHED' }));
    if (url.endsWith('/media_publish')) return new Response(JSON.stringify({ id: 'H1' }));
    return new Response(JSON.stringify({ id: 'C1' }));
  };
  const env = { IG_TOKEN: 't', IG_USER_ID: '123', IG_URL_BASE: 'https://raw.test/ig', IG_STATE: path.join(dir, 'st.json') };
  const r = await publicar({ salida: dir, env, fetcher, pausa: async () => {} });
  assert.equal(r.instagram, 'H1');
  const crear = llamadas.find((l) => l.params.image_url);
  assert.equal(crear.params.media_type, 'STORIES');
  assert.equal(crear.params.caption, undefined);
});

test('publicar: sin la imagen renderizada no manda nada', async () => {
  const dir = await postListo(1);
  const { unlink } = await import('node:fs/promises');
  await unlink(path.join(dir, 'slide-1.jpg'));
  let llamadas = 0;
  await assert.rejects(
    publicar({ salida: dir, env: { DISCORD_WEBHOOK_IG: 'https://x' }, fetcher: async () => { llamadas += 1; } }),
    /Falta .*slide-1\.jpg/,
  );
  assert.equal(llamadas, 0);
});

test('títulos largos achican la letra (no se meten debajo de la figura); guía y Bóveda llenan el alto', () => {
  assert.equal(tamTitulo('Agenda del clan'), '');
  assert.equal(tamTitulo('Raid de Infusiones'), ' medio');
  assert.equal(tamTitulo('Tokens de suministrador'), ' largo');
  const tokens = cfg.guias.findIndex((g) => g.id === 'tokens');
  const fecha = cfg.guias.map((_, i) => new Date(MIE.getTime() + i * 7 * 86_400_000)).find((f) => rotar(cfg.guias, f).id === cfg.guias[tokens].id);
  const guia = slideGuia(fecha, cfg, iconos);
  assert.ok(guia.includes('titulo serif largo'));
  assert.ok(guia.includes('class="card guia llena'));
  assert.equal((sinTags(guia).match(/Tokens de suministrador/g) || []).length, 1, 'el título no se repite en la tarjeta');
  assert.ok(slideBoveda(SAB, cfg).includes('destacada llena'));
});

test('rediseño: La Bóveda con su ícono, la barra de secciones y el sello; fondo con íconos; emojis en guía y clan', () => {
  const html = slideBoveda(SAB, cfg);
  const f = rotar(cfg.boveda.funciones, SAB);
  const sec = cfg.boveda.secciones.find((s) => s.id === f.seccion);
  assert.ok(sec, `la función ${f.nombre} apunta a una sección que existe`);
  assert.ok(html.includes(`<span class="halo"><img src="${cfg.boveda.iconos_base}${sec.icono}"`));
  assert.equal((html.match(/class="nav-i[ "]/g) || []).length, cfg.boveda.secciones.length);
  assert.equal((html.match(/class="nav-i activa"/g) || []).length, 1);
  assert.ok(html.includes('¡GRATIS!'));
  assert.ok((html.match(/class="decor"/g) || []).length >= 7, 'íconos de fondo');
  for (const fn of cfg.boveda.funciones) {
    assert.ok(cfg.boveda.secciones.some((s) => s.id === fn.seccion), `${fn.nombre} sin sección`);
    for (const p of puntosDe(fn)) assert.ok(p.emoji && p.texto, `${fn.nombre}: punto sin emoji o texto`);
  }
  assert.ok(captionBoveda(SAB, cfg).includes(puntosDe(f)[0].emoji));
  // Guía: cada ítem con su insignia.
  for (const g of cfg.guias) for (const it of g.items) assert.ok(it.emoji, `${g.id}: ${it.nombre} sin emoji`);
  const guia = slideGuia(MIE, cfg, iconos);
  assert.equal((guia.match(/class="badge"/g) || []).length, rotar(cfg.guias, MIE).items.length);
  assert.ok((guia.match(/class="decor"/g) || []).length >= 7);
  // Clan: insignia por evento.
  const agenda = slideClan(VIE, cfg, clan, iconos);
  assert.equal((agenda.match(/class="badge chica"/g) || []).length, clan.recordatorios.length);
  // Historia: también íconos abajo y arriba (zonas libres de la historia).
  assert.equal((decoracion(['a'], ALTO_HISTORIA).match(/class="decor"/g) || []).length, 10);
  assert.equal(decoracion([], ALTO), '');
});

test('Discord: marca HISTORIA o POST y el texto entra en 2000 caracteres', () => {
  assert.match(textoDiscord({ tipo: 'historia', formato: 'historia', clave: 'k', slides: 1 }, 'x'), /\*\*HISTORIA\*\*/);
  assert.match(textoDiscord({ tipo: 'clan', formato: 'post', clave: 'k', slides: 1 }, 'x'), /\*\*POST\*\* · agenda del clan/);
  assert.ok(textoDiscord({ tipo: 'guia', formato: 'post', clave: 'k', slides: 1 }, 'x'.repeat(5000)).length <= 2000);
});
