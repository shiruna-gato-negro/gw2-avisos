import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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
const CLOSE = '2027-01-04T00:00:00.000Z';
const CLOSE_LATE = '2027-01-04T00:07:00.000Z';
const MON = '2026-12-28T07:35:00.000Z';
const FORCED_NOW = '2027-01-06T12:00:00.000Z';
const RESET_UNIX = 1799047800; // 2027-01-04T07:30:00Z
const execFileAsync = promisify(execFile);

test('próximos horarios: lunes 00:00 y lunes 07:35 UTC', () => {
  const times = nextScheduleTimes('2026-12-26T00:00:00.000Z', 4);
  assert.deepEqual(times.map((item) => item.id), ['weekly-close', 'weekly-new', 'weekly-close', 'weekly-new']);
  assert.deepEqual(times.map((item) => item.scheduledAt), [
    '2026-12-28T00:00:00.000Z',
    '2026-12-28T07:35:00.000Z',
    '2027-01-04T00:00:00.000Z',
    '2027-01-04T07:35:00.000Z',
  ]);
  assert.equal(times[0].key, 'weekly-close:2026-12-28');
  assert.equal(times[1].key, 'weekly-new:2026-12-28');
  assert.equal(times[2].key, 'weekly-close:2027-01-04');
  assert.equal(times[3].key, 'weekly-new:2027-01-04');
});

test('el cierre es el lunes 00:00, no el domingo', () => {
  assert.equal(decidePublish('2027-01-04T00:07:00.000Z', EMPTY).id, 'weekly-close');
  assert.equal(decidePublish('2027-01-03T00:07:00.000Z', EMPTY), null);
});

test('a las 00:07 del lunes de 2027-01-04 toca el cierre con reset 07:30', () => {
  const due = decidePublish(CLOSE_LATE, EMPTY);
  assert.ok(due);
  assert.equal(due.id, 'weekly-close');
  assert.equal(due.key, 'weekly-close:2027-01-04');
  assert.equal(due.message, buildMessage('weekly-close', CLOSE));
  assert.match(due.message, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(due.message, new RegExp(discordTimestamp(RESET_UNIX, 'R')));
  assert.ok(!due.message.includes(discordTimestamp(RESET_UNIX + 300, 'F')));
  assert.match(due.message, /no te olvides de:/);
  assert.match(due.message, /Convergences/);
  assert.match(due.message, /Rift Hunting/);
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
  assert.equal(decidePublish('2027-01-03T00:07:00.000Z', EMPTY), null);
});

test('tolerancia: publica tarde hasta 60 minutos, no después', () => {
  assert.equal(decidePublish('2027-01-04T00:45:00.000Z', EMPTY).id, 'weekly-close');
  assert.equal(decidePublish('2027-01-04T01:01:00.000Z', EMPTY), null);
});

test('fuera de ventana no publica', () => {
  assert.equal(decidePublish('2027-01-04T02:00:00.000Z', EMPTY), null);
  assert.equal(decidePublish('2027-01-04T07:34:00.000Z', EMPTY), null);
});

test('no duplica: después de marcar publicado, no vuelve', () => {
  const first = decidePublish(CLOSE, EMPTY);
  const state = markPublished(EMPTY, first, CLOSE);
  assert.equal(decidePublish('2027-01-04T00:30:00.000Z', state), null);
  assert.equal(decidePublish('2027-01-04T00:59:00.000Z', state), null);
});

test('después del lunes, el próximo cierre es el lunes siguiente', () => {
  const times = nextScheduleTimes(MON, 3);
  assert.deepEqual(times.map((item) => item.scheduledAt), [
    '2027-01-04T00:00:00.000Z',
    '2027-01-04T07:35:00.000Z',
    '2027-01-11T00:00:00.000Z',
  ]);
});

test('marcas de tiempo de Discord', () => {
  assert.equal(discordTimestamp(1730000000, 'F'), '<t:1730000000:F>');
  assert.equal(discordTimestamp(1730000000.9, 'R'), '<t:1730000000:R>');
  assert.throws(() => discordTimestamp(0), /Unix inválido/);
  assert.throws(() => discordTimestamp(1730000000, 'T'), /Estilo/);
});

test('validación de mensajes: sin ping y emojis medidos', () => {
  const message = buildMessage('weekly-close', CLOSE);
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
    `--now=${CLOSE}`,
  ], { cwd: ROOT, encoding: 'utf8' });
  assert.match(stdout, /Se cierra la semana/);
  assert.match(stdout, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(stdout, /no te olvides de:/);
});

test('normalizeState tolera estado vacío o inválido', () => {
  assert.deepEqual(normalizeState(null), { version: 1, published: {} });
  assert.deepEqual(normalizeState({ published: [] }), { version: 1, published: {} });
});

test('mensaje desconocido falla claro', () => {
  assert.throws(() => buildMessage('nope', CLOSE), /Schedule desconocido/);
});

test('postMessage envía el payload y el estado evita duplicar', async (t) => {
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
  const message = buildMessage('weekly-close', CLOSE);

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  await postMessage(url, message);

  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].allowed_mentions, { parse: [] });
  const due = { id: 'weekly-close', key: 'weekly-close:2027-01-04', scheduledAt: CLOSE, message };
  const state = markPublished(EMPTY, due, CLOSE);
  assert.equal(decidePublish(CLOSE, state), null);
  server.closeAllConnections();
  server.close();
});

test('forcedDue arma el aviso de la semana en curso', async () => {
  const mod = await import('../src/aviso.js');
  assert.equal(typeof mod.forcedDue, 'function');
  const close = mod.forcedDue('weekly-close', FORCED_NOW);
  assert.equal(close.id, 'weekly-close');
  assert.equal(close.key, 'weekly-close:2027-01-04');
  assert.match(close.message, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(close.message, /Convergences/);
  const next = mod.forcedDue('weekly-new', FORCED_NOW);
  assert.equal(next.id, 'weekly-new');
  assert.equal(next.key, 'weekly-new:2027-01-04');
  assert.match(next.message, /Resets de WvW/);
});

test('CLI --forza publica y marca el aviso de la semana en curso', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gw2-avisos-forzar-'));
  const stateFile = path.join(dir, 'state.json');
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
  const env = { ...process.env, DISCORD_WEBHOOK_AVISOS: url, AVISOS_STATE: stateFile };
  const run = (args) => execFileAsync(
    process.execPath,
    [path.join(ROOT, 'src/cli.js'), ...args],
    { cwd: ROOT, env, encoding: 'utf8' },
  );

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  await run(['--forza=weekly-close', `--now=${FORCED_NOW}`]);
  assert.equal(requests.length, 1);
  assert.match(requests[0].content, /Se cierra la semana/);
  assert.match(requests[0].content, /Convergences/);
  const state = JSON.parse(await readFile(stateFile, 'utf8'));
  assert.ok(state.published['weekly-close:2027-01-04']);

  requests.length = 0;
  await run(['--forza=weekly-close', `--now=${FORCED_NOW}`]);
  assert.equal(requests.length, 0);

  server.closeAllConnections();
  server.close();
});

test('workflow tiene el input forzar con las opciones', () => {
  const workflow = readFileSync(path.join(ROOT, '.github/workflows/avisos.yml'), 'utf8');
  assert.match(workflow, /forzar:/);
  assert.match(workflow, /weekly-close/);
  assert.match(workflow, /weekly-new/);
  assert.match(workflow, /--forza=/);
  assert.ok(!workflow.includes('!= "none"'));
  assert.match(workflow, /= "weekly-close"/);
  assert.match(workflow, /= "weekly-new"/);
});

test('no queda formatUtcLabel ni el typo getUTDay', () => {
  const source = readFileSync(path.join(ROOT, 'src/aviso.js'), 'utf8');
  assert.ok(!source.includes('formatUtcLabel'));
  assert.ok(!source.includes('getUTDay'));
});