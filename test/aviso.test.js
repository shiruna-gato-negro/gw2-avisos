import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildMessage,
  buildPayload,
  decidePublish,
  discordTimestamp,
  emojiCount,
  markPublished,
  nextScheduleTimes,
  normalizeState,
  validateMessage,
} from '../src/aviso.js';
import { postMessage } from '../src/discord.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EMPTY = { published: {} };
const SUN = '2026-12-27T00:00:00.000Z';
const MON = '2026-12-28T07:35:00.000Z';

test('próximos horarios: domingo 00:00 y lunes 07:35 UTC', () => {
  const times = nextScheduleTimes('2026-12-26T00:00:00.000Z', 4);
  assert.deepEqual(times.map((item) => item.id), ['weekly-close', 'weekly-new', 'weekly-close', 'weekly-new']);
  assert.deepEqual(times.map((item) => item.scheduledAt), [
    '2026-12-27T00:00:00.000Z',
    '2026-12-28T07:35:00.000Z',
    '2027-01-03T00:00:00.000Z',
    '2027-01-04T07:35:00.000Z',
  ]);
  assert.equal(times[0].key, 'weekly-close:2026-12-21');
  assert.equal(times[1].key, 'weekly-new:2026-12-28');
});

test('a las 00:00 del domingo toca «se cierra la semana»', () => {
  const due = decidePublish(SUN, EMPTY);
  assert.ok(due);
  assert.equal(due.id, 'weekly-close');
  assert.equal(due.key, 'weekly-close:2026-12-21');
  assert.equal(due.message, buildMessage('weekly-close', SUN));
  assert.match(due.message, /Se cierra la semana/);
  assert.match(due.message, /<t:\d+:F>/);
  assert.match(due.message, /<t:\d+:R>/);
});

test('a las 07:35 del lunes toca «semana nueva» con los resets de WvW', () => {
  const due = decidePublish(MON, EMPTY);
  assert.ok(due);
  assert.equal(due.id, 'weekly-new');
  assert.equal(due.key, 'weekly-new:2026-12-28');
  const eu = Math.floor(Date.parse('2027-01-01T18:00:00.000Z') / 1000);
  const na = Math.floor(Date.parse('2027-01-02T02:00:00.000Z') / 1000);
  assert.match(due.message, new RegExp(discordTimestamp(eu, 'F')));
  assert.match(due.message, new RegExp(discordTimestamp(na, 'F')));
});

test('antes del horario no publica', () => {
  assert.equal(decidePublish('2026-12-26T23:59:59.000Z', EMPTY), null);
  assert.equal(decidePublish('2026-12-28T07:34:59.000Z', EMPTY), null);
});

test('tolerancia: publica tarde hasta 60 minutos, no después', () => {
  assert.equal(decidePublish('2026-12-27T00:45:00.000Z', EMPTY).id, 'weekly-close');
  assert.equal(decidePublish('2026-12-27T01:01:00.000Z', EMPTY), null);
});

test('fuera de ventana no publica', () => {
  assert.equal(decidePublish('2026-12-27T02:00:00.000Z', EMPTY), null);
  assert.equal(decidePublish('2026-12-28T07:34:00.000Z', EMPTY), null);
});

test('no duplica: después de marcar publicado, no vuelve', () => {
  const first = decidePublish(SUN, EMPTY);
  const state = markPublished(EMPTY, first, SUN);
  assert.equal(decidePublish('2026-12-27T00:30:00.000Z', state), null);
  assert.equal(decidePublish('2026-12-27T00:59:00.000Z', state), null);
});

test('después del lunes, el próximo cierre es el domingo siguiente', () => {
  const times = nextScheduleTimes(MON, 3);
  assert.deepEqual(times.map((item) => item.scheduledAt), [
    '2027-01-03T00:00:00.000Z',
    '2027-01-04T07:35:00.000Z',
    '2027-01-10T00:00:00.000Z',
  ]);
});

test('marcas de tiempo de Discord', () => {
  assert.equal(discordTimestamp(1730000000, 'F'), '<t:1730000000:F>');
  assert.equal(discordTimestamp(1730000000.9, 'R'), '<t:1730000000:R>');
  assert.throws(() => discordTimestamp(0), /Unix inválido/);
  assert.throws(() => discordTimestamp(1730000000, 'T'), /Estilo/);
});

test('validación de mensajes: sin ping y emojis medidos', () => {
  const message = buildMessage('weekly-close', SUN);
  assert.equal(validateMessage(message), true);
  assert.ok(emojiCount(message) <= 2);
  assert.throws(() => validateMessage('hola @everyone'), /@everyone/);
  assert.throws(() => validateMessage('🌙⚔️✨'), /Emoji no permitido/);
  assert.throws(() => validateMessage('🌙🌙⚔️'), /Demasiados emojis/);
});

test('el payload no permite menciones', () => {
  const payload = buildPayload(buildMessage('weekly-new', MON));
  assert.equal(payload.allowed_mentions.parse.length, 0);
  assert.ok(payload.content.includes('Semana nueva'));
});

test('CLI --seco imprime el mensaje', () => {
  const stdout = execFileSync(process.execPath, [
    path.join(ROOT, 'src/cli.js'),
    '--seco',
    `--now=${SUN}`,
  ], { cwd: ROOT, encoding: 'utf8' });
  assert.match(stdout, /Se cierra la semana/);
  assert.match(stdout, /<t:\d+:F>/);
});

test('normalizeState tolera estado vacío o inválido', () => {
  assert.deepEqual(normalizeState(null), { version: 1, published: {} });
  assert.deepEqual(normalizeState({ published: [] }), { version: 1, published: {} });
});

test('mensaje desconocido falla claro', () => {
  assert.throws(() => buildMessage('nope', SUN), /Schedule desconocido/);
});

test('postMessage envía el payload y el estado evita duplicar', async () => {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      requests.push(JSON.parse(body));
      res.writeHead(204);
      res.end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/webhook`;
  const message = buildMessage('weekly-close', SUN);

  await postMessage(url, message);

  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].allowed_mentions, { parse: [] });
  const due = { id: 'weekly-close', key: 'weekly-close:2026-12-21', scheduledAt: SUN, message };
  const state = markPublished(EMPTY, due, SUN);
  assert.equal(decidePublish(SUN, state), null);
  server.closeAllConnections();
  server.close();
});