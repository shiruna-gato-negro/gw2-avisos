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
  buildEmbed,
  buildPayload,
  COLOR_SEMANA_CERRADA,
  COLOR_SEMANA_NUEVA,
  decidePublish,
  discordTimestamp,
  emojiCount,
  flagRow,
  forcedDue,
  FOOTER,
  LIMITS,
  loadData,
  markPublished,
  nextScheduleTimes,
  normalizeState,
  SECTION_EMOJIS,
  validateEmbed,
  validateMessage,
} from '../src/aviso.js';
import { postMessage } from '../src/discord.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = loadData();
const EMPTY = { published: {} };
const CLOSE = '2027-01-04T00:00:00.000Z';
const CLOSE_LATE = '2027-01-04T00:07:00.000Z';
const MON = '2026-12-28T07:35:00.000Z';
const FORCED_NOW = '2027-01-06T12:00:00.000Z';
const RESET_UNIX = 1799047800; // 2027-01-04T07:30:00Z
const RESET_MON_UNIX = Math.floor(Date.parse('2026-12-28T07:30:00.000Z') / 1000);
const execFileAsync = promisify(execFile);

function makeEmbed(overrides = {}) {
  return {
    title: '⚔️ Test',
    description: '',
    color: COLOR_SEMANA_NUEVA,
    fields: [],
    thumbnail: { url: 'https://render.guildwars2.com/file/test.png' },
    footer: FOOTER,
    ...overrides,
  };
}

function totalLength(embed) {
  const footer = typeof embed.footer === 'string' ? embed.footer : embed.footer?.text ?? '';
  return embed.title.length + embed.description.length + footer.length
    + embed.fields.reduce((sum, field) => sum + field.name.length + field.value.length, 0);
}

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
  assert.equal(decidePublish('2027-01-04T00:07:00.000Z', EMPTY, data).id, 'weekly-close');
  assert.equal(decidePublish('2027-01-03T00:07:00.000Z', EMPTY, data), null);
});

test('a las 00:07 del lunes de 2027-01-04 toca el cierre con reset 07:30', () => {
  const due = decidePublish(CLOSE_LATE, EMPTY, data);
  assert.ok(due);
  assert.equal(due.id, 'weekly-close');
  assert.equal(due.key, 'weekly-close:2027-01-04');
  assert.deepEqual(due.embed, buildEmbed('weekly-close', CLOSE, data));
  assert.match(due.embed.description, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(due.embed.description, new RegExp(discordTimestamp(RESET_UNIX, 'R')));
  assert.ok(!due.embed.description.includes(discordTimestamp(RESET_UNIX + 300, 'F')));
  assert.match(JSON.stringify(due.embed), /no te olvides de:/);
  assert.match(JSON.stringify(due.embed), /Convergences/);
  assert.match(JSON.stringify(due.embed), /Rift Hunting/);
});

test('a las 07:35 del lunes toca «semana nueva» con los resets de WvW', () => {
  const due = decidePublish(MON, EMPTY, data);
  assert.ok(due);
  assert.equal(due.id, 'weekly-new');
  assert.equal(due.key, 'weekly-new:2026-12-28');
  const eu = Math.floor(Date.parse('2027-01-01T18:00:00.000Z') / 1000);
  const na = Math.floor(Date.parse('2027-01-02T02:00:00.000Z') / 1000);
  // Los resets de MvM están en el field, no en la descripción.
  assert.match(JSON.stringify(due.embed), /Reset de enfrentamientos/);
});

test('antes del horario no publica', () => {
  assert.equal(decidePublish('2026-12-26T23:59:59.000Z', EMPTY, data), null);
  assert.equal(decidePublish('2026-12-28T07:34:59.000Z', EMPTY, data), null);
  assert.equal(decidePublish('2027-01-03T00:07:00.000Z', EMPTY, data), null);
});

test('tolerancia: publica tarde hasta 60 minutos, no después', () => {
  assert.equal(decidePublish('2027-01-04T00:45:00.000Z', EMPTY, data).id, 'weekly-close');
  assert.equal(decidePublish('2027-01-04T01:01:00.000Z', EMPTY, data), null);
});

test('fuera de ventana no publica', () => {
  assert.equal(decidePublish('2027-01-04T02:00:00.000Z', EMPTY, data), null);
  assert.equal(decidePublish('2027-01-04T07:34:00.000Z', EMPTY, data), null);
});

test('no duplica: después de marcar publicado, no vuelve', () => {
  const first = decidePublish(CLOSE, EMPTY, data);
  const state = markPublished(EMPTY, first, CLOSE);
  assert.equal(decidePublish('2027-01-04T00:30:00.000Z', state, data), null);
  assert.equal(decidePublish('2027-01-04T00:59:00.000Z', state, data), null);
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

test('el embed de semana nueva tiene color dorado, thumbnail oficial y footer ArenaNet', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  assert.equal(embed.color, COLOR_SEMANA_NUEVA);
  assert.equal(embed.title, '⚔️ Semana nueva');
  assert.equal(embed.footer.text, FOOTER);
  assert.match(embed.thumbnail.url, /^https:\/\/render\.guildwars2\.com\//);
  assert.match(embed.description, new RegExp(discordTimestamp(RESET_MON_UNIX, 'R')));
  assert.deepEqual(
    embed.fields.map((field) => field.name),
    [
      '🔮 Wizard\'s Vault',
      '🐉 Raids',
      '🌀 Convergences',
      '🌀 Fractales',
      '🧭 Rift Hunting',
      '🏰 Misiones del Clan',
      '🐲 End of Dragons',
      '🛒 Tréboles místicos (por semana)',
      '🛒 Otros vendedores',
      '⚔️ MvM',
      '🎄 Wintersday',
    ],
  );
  const treboles = embed.fields.find((field) => field.name.includes('Tréboles'));
  assert.match(treboles.value, /BUY-4373/);
  assert.match(treboles.value, /10 en total/);
  assert.match(treboles.value, /Manfred Njallson/);
  assert.match(treboles.value, /15/);
  const otros = embed.fields.find((field) => field.name.includes('Otros'));
  assert.match(otros.value, /Gharr Leadclaw/);
  assert.match(otros.value, /42/);
});

test('el embed de cierre tiene color violeta y las 3 secciones', () => {
  const embed = buildEmbed('weekly-close', CLOSE, data);
  assert.equal(embed.color, COLOR_SEMANA_CERRADA);
  assert.equal(embed.title, '🔮 Se cierra la semana');
  assert.equal(embed.footer.text, FOOTER);
  assert.match(embed.description, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(embed.description, new RegExp(discordTimestamp(RESET_UNIX, 'R')));
  assert.deepEqual(
    embed.fields.map((field) => field.name),
    [
      '🔮 Reclamá',
      '🐉 Si te queda tiempo',
      '🛒 Gastá antes de que se renueve',
    ],
  );
});

test('fila de banderas del reset 2027-01-04 07:30 UTC', () => {
  assert.equal(flagRow(1799047800), '(🇺🇸 23:30) (🇲🇽 01:30) (🇨🇴 02:30) (🇦🇷🇨🇱 04:30) (🇪🇸 08:30)');
  const embed = buildEmbed('weekly-close', CLOSE, data);
  const escaped = flagRow(1799047800).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(embed.description, new RegExp(escaped));
  assert.match(embed.description, new RegExp(discordTimestamp(1799047800, 'F')));
  assert.match(embed.description, new RegExp(discordTimestamp(1799047800, 'R')));
});

test('Chile se separa de Argentina si la hora difiere', () => {
  const row = flagRow(Math.floor(Date.parse('2027-06-01T12:00:00.000Z') / 1000));
  assert.equal(row, '(🇺🇸 05:00) (🇲🇽 06:00) (🇨🇴 07:00) (🇦🇷 09:00) (🇨🇱 08:00) (🇪🇸 14:00)');
});

test('vocabulario clan/MvM/Fractales/Jefes Mundiales/Raids', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  const json = JSON.stringify(embed);
  assert.ok(json.includes('Misiones del Clan'));
  assert.ok(json.includes('Fractales'));
  assert.ok(json.includes('MvM'));
  assert.ok(json.includes('Reset de enfrentamientos'));
  assert.ok(json.includes('Raids'));
  assert.ok(!json.includes('gremio'));
  assert.ok(!json.includes('WvW'));
  assert.ok(!json.includes('Jefes Mundiales'));
});

test('el embed no contiene datos inventados ni Jefes Mundiales', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  const json = JSON.stringify(embed);
  assert.ok(!json.includes('3 alas'));
  assert.ok(!json.includes('nivel 25'));
  assert.ok(!json.includes('rutas'));
  assert.ok(!json.includes('Jefes Mundiales'));
});

test('sin ===== ni pings en los avisos', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  assert.ok(!JSON.stringify(embed).includes('====='));
  assert.ok(!embed.description.includes('@everyone'));
  assert.ok(!embed.description.includes('@here'));
  const close = buildEmbed('weekly-close', CLOSE, data);
  assert.ok(!JSON.stringify(close).includes('====='));
  assert.ok(!close.description.includes('@everyone'));
  assert.ok(!close.description.includes('@here'));
});

test('sin festival no aparece la sección de festival', () => {
  const noFestival = {
    ...data,
    festivales: { actualizado: data.festivales.actualizado, festivales: [] },
  };
  const embed = buildEmbed('weekly-new', MON, noFestival);
  assert.equal(embed.fields.length, 10);
  assert.ok(!embed.fields.some((field) => field.name.startsWith('🎄')));
});

test('la validación acepta el embed y el payload con allowed_mentions vacío', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  assert.equal(validateEmbed(embed), true);
  const payload = buildPayload(embed);
  assert.equal(payload.embeds.length, 1);
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(validateMessage(payload), true);
});

test('la validación rechaza footer incorrecto, emojis no permitidos y pings', () => {
  const embed = buildEmbed('weekly-new', MON, data);
  assert.throws(() => validateEmbed({ ...embed, footer: 'Otro' }), /Footer ArenaNet/);
  assert.throws(() => validateEmbed({ ...embed, title: 'Semana nueva' }), /1 emoji/);
  assert.throws(
    () => validateEmbed({
      ...embed,
      fields: [{ name: '🔮 🎉 Test', value: 'ok' }, ...embed.fields.slice(1)],
    }),
    /Emoji no permitido/,
  );
  assert.throws(
    () => validateEmbed({
      ...embed,
      fields: [{ name: '🔮 Test', value: '@everyone' }, ...embed.fields.slice(1)],
    }),
    /@everyone/,
  );
  assert.throws(() => validateMessage('hola @everyone'), /embed/);
});

test('los límites de Discord: título, descripción, field y total', () => {
  assert.equal(validateEmbed(makeEmbed({ title: '⚔️ ' + 'x'.repeat(253) })), true);
  assert.throws(
    () => validateEmbed(makeEmbed({ title: '⚔️ ' + 'x'.repeat(254) })),
    /Título demasiado largo/,
  );
  assert.equal(validateEmbed(makeEmbed({ description: 'x'.repeat(4096) })), true);
  assert.throws(
    () => validateEmbed(makeEmbed({ description: 'x'.repeat(4097) })),
    /Descripción demasiado larga/,
  );
  assert.equal(
    validateEmbed(makeEmbed({ fields: [{ name: '🔮 A', value: 'x'.repeat(1024) }] })),
    true,
  );
  assert.throws(
    () => validateEmbed(makeEmbed({ fields: [{ name: '🔮 A', value: 'x'.repeat(1025) }] })),
    /Field 0 demasiado largo/,
  );

  const fullFields = [
    { name: '🔮 A', value: 'x'.repeat(1024) },
    { name: '🐉 B', value: 'y'.repeat(1024) },
    { name: '🌀 C', value: 'z'.repeat(1024) },
    { name: '🧭 D', value: 'w'.repeat(1024) },
    { name: '🏰 E', value: 'v'.repeat(1024) },
  ];
  const fourthName = '🐲 F';
  const remaining = LIMITS.total - totalLength(makeEmbed({ fields: fullFields })) - fourthName.length;
  assert.ok(remaining > 0 && remaining <= LIMITS.field);
  assert.equal(
    validateEmbed(makeEmbed({
      fields: [...fullFields, { name: fourthName, value: 'u'.repeat(remaining) }],
    })),
    true,
  );
  assert.throws(
    () => validateEmbed(makeEmbed({
      fields: [...fullFields, { name: fourthName, value: 'u'.repeat(remaining + 1) }],
    })),
    /6000/,
  );
});

test('los datos de iconos, semana y festivales están completos', () => {
  const iconos = JSON.parse(readFileSync(path.join(ROOT, 'datos/iconos.json'), 'utf8'));
  for (const icon of Object.values(iconos.iconos)) {
    assert.match(icon.url, /^https:\/\/render\.guildwars2\.com\//);
  }
  assert.equal(iconos.iconos['trefebol-mistico'].nombre, 'Trébol místico');
  assert.equal(iconos.iconos['moneda-mistica'].nombre, 'Moneda mística');
  assert.equal(iconos.iconos['reconocimiento-astral'].nombre, 'Reconocimiento astral');

  const semana = JSON.parse(readFileSync(path.join(ROOT, 'datos/semana.json'), 'utf8'));
  const newIds = semana.semanas.find((item) => item.id === 'weekly-new').secciones.map((section) => section.id);
  assert.deepEqual(newIds, [
    'wizards-vault',
    'raids',
    'convergences',
    'fractales',
    'rift-hunting',
    'misiones-clan',
    'jade-treasure',
    'treboles-misticos',
    'otros-vendedores',
    'mvm',
    'festival',
  ]);
  const closeIds = semana.semanas.find((item) => item.id === 'weekly-close').secciones.map((section) => section.id);
  assert.deepEqual(closeIds, ['reclamar', 'tiempo', 'gastar']);
  const caps = new Map(semana.vendedores.map((vendor) => [vendor.id, vendor.tope]));
  assert.equal(caps.get('buy-4373'), 10);
  assert.equal(caps.get('manfred-raids'), 15);
  assert.equal(caps.get('dugan-mvm'), 5);
  assert.equal(caps.get('gharr'), 42);

  const festivales = JSON.parse(readFileSync(path.join(ROOT, 'datos/festivales.json'), 'utf8'));
  assert.equal(festivales.festivales.length, 1);
  assert.equal(festivales.festivales[0].nombre, 'Wintersday');
  assert.equal(festivales.festivales[0].fin, '2027-01-05');
});

test('CLI --seco imprime el payload JSON del embed', () => {
  const stdout = execFileSync(process.execPath, [
    path.join(ROOT, 'src/cli.js'),
    '--seco',
    `--now=${CLOSE}`,
  ], { cwd: ROOT, encoding: 'utf8' });
  const payload = JSON.parse(stdout);
  assert.equal(payload.embeds.length, 1);
  assert.equal(payload.embeds[0].title, '🔮 Se cierra la semana');
  assert.match(payload.embeds[0].description, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(JSON.stringify(payload), /no te olvides de:/);
});

test('normalizeState tolera estado vacío o inválido', () => {
  assert.deepEqual(normalizeState(null), { version: 1, published: {} });
  assert.deepEqual(normalizeState({ published: [] }), { version: 1, published: {} });
});

test('schedule desconocido falla claro', () => {
  assert.throws(() => buildEmbed('nope', CLOSE, data), /Schedule desconocido/);
});

test('postMessage envía el payload de embeds y el estado evita duplicar', async (t) => {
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
  const embed = buildEmbed('weekly-close', CLOSE, data);

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  await postMessage(url, buildPayload(embed));

  assert.equal(requests.length, 1);
  assert.equal(requests[0].allowed_mentions.parse.length, 0);
  assert.equal(requests[0].embeds.length, 1);
  assert.equal(requests[0].embeds[0].title, '🔮 Se cierra la semana');
  const due = {
    id: 'weekly-close',
    key: 'weekly-close:2027-01-04',
    scheduledAt: CLOSE,
    embed,
  };
  const state = markPublished(EMPTY, due, CLOSE);
  assert.equal(decidePublish(CLOSE, state, data), null);
  server.closeAllConnections();
  server.close();
});

test('forcedDue arma el embed de la semana en curso', () => {
  const close = forcedDue('weekly-close', FORCED_NOW, data);
  assert.equal(close.id, 'weekly-close');
  assert.equal(close.key, 'weekly-close:2027-01-04');
  assert.match(close.embed.description, new RegExp(discordTimestamp(RESET_UNIX, 'F')));
  assert.match(JSON.stringify(close.embed), /Convergences/);
  const next = forcedDue('weekly-new', FORCED_NOW, data);
  assert.equal(next.id, 'weekly-new');
  assert.equal(next.key, 'weekly-new:2027-01-04');
  assert.match(JSON.stringify(next.embed), /Reset de enfrentamientos/);
});

test('CLI --forza publica, no duplica y --repetir publica otra vez', async (t) => {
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
  assert.match(requests[0].embeds[0].title, /Se cierra la semana/);
  assert.match(JSON.stringify(requests[0]), /Convergences/);
  const state = JSON.parse(await readFile(stateFile, 'utf8'));
  assert.ok(state.published['weekly-close:2027-01-04']);

  requests.length = 0;
  await run(['--forza=weekly-close', `--now=${FORCED_NOW}`]);
  assert.equal(requests.length, 0);

  await run(['--forza=weekly-close', `--now=${FORCED_NOW}`, '--repetir']);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].embeds[0].title, '🔮 Se cierra la semana');
});

test('workflow tiene el input forzar y repetir', () => {
  const workflow = readFileSync(path.join(ROOT, '.github/workflows/avisos.yml'), 'utf8');
  assert.match(workflow, /forzar:/);
  assert.match(workflow, /weekly-close/);
  assert.match(workflow, /weekly-new/);
  assert.match(workflow, /--forza=/);
  assert.match(workflow, /repetir:/);
  assert.match(workflow, /--repetir/);
  assert.ok(!workflow.includes('!= "none"'));
  assert.match(workflow, /= "weekly-close"/);
  assert.match(workflow, /= "weekly-new"/);
});

test('no queda formatUtcLabel ni el typo getUTDay', () => {
  const source = readFileSync(path.join(ROOT, 'src/aviso.js'), 'utf8');
  assert.ok(!source.includes('formatUtcLabel'));
  assert.ok(!source.includes('getUTDay'));
});

test('SECTION_EMOJIS acepta los emojis de los recordatorios del clan', () => {
  for (const emoji of ['🌵', '🦗', '✨']) {
    assert.ok(SECTION_EMOJIS.has(emoji), `Falta el emoji de clan ${emoji}`);
  }
});

test('emojiCount cuenta emojis por grafema con Intl.Segmenter', () => {
  assert.equal(emojiCount('🌵 Choya Piñata · 🦗 Regente Chak · ✨ Tarir (opcional)'), 3);
  assert.equal(emojiCount('👨‍👩‍👧‍👦'), 1); // una familia es un solo grafema, no siete emojis
  assert.equal(emojiCount('sin emojis aquí'), 0);
  assert.equal(emojiCount(''), 0);
});

test('loadData carga datos/clan.json con los recordatorios del clan', () => {
  assert.equal(data.clan.actualizado, '2026-12-29');
  assert.equal(data.clan.zona, 'America/Argentina/Buenos_Aires');
  assert.deepEqual(data.clan.recordatorios.map((recordatorio) => recordatorio.id), [
    'misiones-clan',
    'infusiones',
    'training-fractales',
    'run-mvm',
  ]);
});

test('horarios del clan en hora AR, verificados para las fechas de referencia', () => {
  const zona = 'America/Argentina/Buenos_Aires';
  const casos = [
    ['misiones-clan', [6], 15, 0, '2027-01-02T18:00:00.000Z'], // sábado 2 de enero de 2027, 15:00 AR
    ['infusiones', [0, 1, 2, 3, 4, 5, 6], 19, 0, '2026-12-30T22:00:00.000Z'], // diario, 19:00 AR
    ['training-fractales', [5], 21, 0, '2027-01-02T00:00:00.000Z'], // viernes 1 de enero de 2027, 21:00 AR
    ['run-mvm', [2, 3, 5, 6, 0], 23, 0, '2027-01-06T02:00:00.000Z'], // martes 5 de enero de 2027, 23:00 AR
  ];
  for (const [id, diasEsperados, hora, minuto, utcEsperado] of casos) {
    const recordatorio = data.clan.recordatorios.find((r) => r.id === id);
    assert.ok(recordatorio, `Falta el recordatorio ${id}`);
    assert.deepEqual(recordatorio.dias, diasEsperados);
    assert.equal(recordatorio.hora, hora);
    assert.equal(recordatorio.minuto, minuto);
    const instante = new Date(utcEsperado);
    const partes = new Intl.DateTimeFormat('es-AR', {
      timeZone: zona,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instante);
    const obtener = (tipo) => partes.find((parte) => parte.type === tipo)?.value;
    assert.equal(obtener('hour'), String(hora).padStart(2, '0'));
    assert.equal(obtener('minute'), String(minuto).padStart(2, '0'));
  }
});