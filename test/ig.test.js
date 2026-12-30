import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parseFractales, slideDiario, slidesSemanal, captionDiario, captionSemanal, claveDiario, claveSemanal, ANCHO, ALTO,
} from '../src/ig.js';
import { generar, lunesDeLaSemana } from '../src/ig-cli.js';
import { publicar, textoDiscord } from '../src/ig-publicar.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (f) => JSON.parse(readFileSync(path.join(ROOT, 'datos', f), 'utf8'));
const cfg = leer('ig.json');
const data = { iconos: leer('iconos.json'), festivales: leer('festivales.json') };
const balanceados = (html) => (html.match(/<div/g) || []).length === (html.match(/<\/div>/g) || []).length
  && (html.match(/<section/g) || []).length === (html.match(/<\/section>/g) || []).length;
const sinTags = (html) => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const LOGROS = [
  { id: 1, name: 'Daily Tier 4 Aetherblade' }, { id: 2, name: 'Daily Tier 4 Chaos' }, { id: 3, name: 'Daily Tier 4 Silent Surf' },
  { id: 4, name: 'Daily Tier 1 Chaos' }, { id: 5, name: 'Daily Recommended Fractal—Scale 25' }, { id: 6, name: 'Daily Recommended Fractal—Scale 97' },
];

test('fractales: saca los T4 y las escalas recomendadas de los nombres de la API', () => {
  assert.deepEqual(parseFractales(LOGROS), { t4: ['Aetherblade', 'Chaos', 'Silent Surf'], recs: [25, 97] });
  assert.deepEqual(parseFractales(null), { t4: [], recs: [] });
});

test('diario: una slide 1080x1350 con fractales, metas, infusión y La Bóveda', () => {
  const html = slideDiario(new Date('2026-12-30T00:20:00Z'), cfg, data.iconos.iconos, parseFractales(LOGROS));
  assert.ok(html.includes(`width: ${ANCHO}px; height: ${ALTO}px`));
  const texto = sinTags(html);
  for (const t of ['Tareas diarias', 'miércoles 30 de diciembre', 'Aetherblade', 'escala 25', cfg.diario.infusion.titulo, cfg.boveda.url, cfg.diario.metas[0].nombre]) {
    assert.ok(texto.includes(t), `falta «${t}»`);
  }
  assert.ok(html.includes('<img class="shiru"'), 'figura para tools/recortar_figura.py');
  assert.ok(balanceados(html));
});

test('diario: si la API de fractales falla, el post sale igual con un texto de ayuda', () => {
  const html = slideDiario(new Date('2026-12-30T00:20:00Z'), cfg, data.iconos.iconos, null);
  assert.ok(sinTags(html).includes('panel de logros'));
  assert.ok(balanceados(html));
});

test('semanal: carrusel de 4 slides, todas 4:5, sin plantillas de ejemplo y con La Bóveda al cierre', () => {
  const slides = slidesSemanal(lunesDeLaSemana(new Date('2026-12-30T12:00:00Z')), data, cfg);
  assert.equal(slides.length, 4);
  slides.forEach((html, i) => {
    assert.ok(html.includes(`width: ${ANCHO}px; height: ${ALTO}px`));
    assert.ok(balanceados(html), `slide ${i + 1} con etiquetas desbalanceadas`);
    assert.ok(sinTags(html).includes(`${i + 1}/4`));
  });
  assert.ok(sinTags(slides[0]).includes('lunes 28 de diciembre al domingo 3 de enero'));
  assert.ok(sinTags(slides[3]).includes('Wintersday'));
  assert.ok(sinTags(slides[3]).includes(cfg.boveda.nombre));
});

test('semanal: sin festival activo la última slide muestra el consejo en su lugar', () => {
  const slides = slidesSemanal(lunesDeLaSemana(new Date('2027-01-13T12:00:00Z')), data, cfg);
  assert.ok(!sinTags(slides[3]).includes('Wintersday'));
  assert.ok(sinTags(slides[3]).includes('Antes del domingo'));
});

test('captions: dentro de los límites de Instagram (2200 caracteres, 30 hashtags)', () => {
  const lunes = lunesDeLaSemana(new Date('2026-12-30T12:00:00Z'));
  for (const c of [captionDiario(new Date('2026-12-30T00:20:00Z'), cfg, parseFractales(LOGROS)), captionSemanal(lunes, data, cfg)]) {
    assert.ok(c.length <= 2200);
    assert.ok((c.match(/#/g) || []).length <= 30);
    assert.ok(c.includes(cfg.boveda.nombre));
  }
});

test('claves: una por día y una por semana', () => {
  assert.equal(claveDiario(new Date('2026-12-30T00:20:00Z')), 'ig-diario:2026-12-30');
  assert.equal(claveSemanal(lunesDeLaSemana(new Date('2026-12-31T12:00:00Z'))), 'ig-semanal:2026-12-28');
});

test('CLI generar: escribe slides, caption y meta; no repite lo ya publicado', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ig-gen-'));
  const statePath = path.join(dir, 'ig-state.json');
  const fetcher = async (url) => new Response(JSON.stringify(url.includes('categories/88') ? { achievements: [{ id: 1 }, { id: 5 }] } : LOGROS));
  const meta = await generar({ tipo: 'diario', now: '2026-12-30T00:20:00Z', salida: dir, repetir: false }, { root: ROOT, fetcher, statePath });
  assert.equal(meta.toca, true);
  assert.equal(meta.slides, 1);
  assert.ok((await readFile(path.join(dir, 'slide-1.html'), 'utf8')).includes('Aetherblade'));
  await writeFile(statePath, JSON.stringify({ published: { 'ig-diario:2026-12-30': {} } }));
  const otra = await generar({ tipo: 'diario', now: '2026-12-30T00:20:00Z', salida: dir, repetir: false }, { root: ROOT, fetcher, statePath });
  assert.equal(otra.toca, false);
});

async function postListo(slides) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ig-pub-'));
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify({ tipo: slides > 1 ? 'semanal' : 'diario', clave: 'ig-x:2026-12-30', slides }));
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

test('Discord: el texto entra en 2000 caracteres aunque la caption sea larga', () => {
  const t = textoDiscord({ tipo: 'diario', clave: 'k' }, 'x'.repeat(5000));
  assert.ok(t.length <= 2000);
});
