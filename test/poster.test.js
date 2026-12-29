import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { armarPosterSemanaNueva } from '../src/poster.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (f) => JSON.parse(readFileSync(path.join(ROOT, 'datos', f), 'utf8'));
const data = { iconos: leer('iconos.json'), festivales: leer('festivales.json') };
const sinTags = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const balanceados = (html) => (html.match(/<div/g) || []).length === (html.match(/<\/div>/g) || []).length;

test('póster: el bloque de chips se reemplaza ENTERO (sin chips de ejemplo sueltos)', () => {
  const html = armarPosterSemanaNueva(new Date('2026-12-28T07:35:00Z'), data);
  const chips = html.match(/<div class="chips">[\s\S]*?<\/div>\s*<\/section>/)[0];
  assert.equal(sinTags(chips).trim(), '🇺🇸 dom 23:30 🇲🇽 01:30 🇨🇴 02:30 🇦🇷🇨🇱 04:30 🇪🇸 08:30');
  assert.equal((html.match(/class="chip[ "]/g) || []).length, 5);
  assert.ok(balanceados(html), 'divs balanceados');
});

test('póster: fechas reales de la semana, no las de ejemplo', () => {
  const html = armarPosterSemanaNueva(new Date('2026-12-28T07:35:00Z'), data);
  assert.ok(html.includes('lunes 28 de diciembre al domingo 3 de enero · 2026/27'));
  assert.ok(!html.includes('lunes 4 al domingo 10 de enero'));
});

test('póster: MvM con día y hora AR', () => {
  const html = armarPosterSemanaNueva(new Date('2026-12-28T07:35:00Z'), data);
  assert.ok(html.includes('EU vie 15:00 · NA vie 23:00 (hora 🇦🇷)'));
});

test('póster: sin festival activo se quita SOLO la tarjeta Wintersday', () => {
  const html = armarPosterSemanaNueva(new Date('2027-01-11T07:35:00Z'), data);
  assert.ok(!html.includes('Wintersday</h3>'));
  assert.ok(html.includes('Wizard'));
  assert.ok(html.includes('Nuevos enfrentamientos'));
  assert.ok(balanceados(html));
});

test('póster: con festival activo la tarjeta Wintersday sigue', () => {
  const html = armarPosterSemanaNueva(new Date('2027-01-04T07:35:00Z'), data);
  assert.ok(html.includes('Wintersday</h3>'));
});
