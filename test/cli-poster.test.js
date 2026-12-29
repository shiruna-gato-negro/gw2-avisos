import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { armarFormularioPoster, imagenPublicada, textoDelPoster } from '../src/cli.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const execFileAsync = promisify(execFile);
const FORCED_NOW = '2027-01-06T12:00:00.000Z';

test('el póster viaja solo, como archivo PNG con nombre (sin embed: así Discord lo muestra grande)', async () => {
  const png = Buffer.alloc(20_000, 7);
  const form = armarFormularioPoster(png, 'semana.png');
  const cuerpo = await new Response(form).text();
  assert.match(cuerpo, /name="files\[0\]"; filename="semana\.png"/);
  assert.match(cuerpo, /Content-Type: image\/png/);
  assert.ok(!cuerpo.includes('[object Object]'));
  const payload = JSON.parse(form.get('payload_json'));
  assert.deepEqual(payload.attachments, [{ id: 0, filename: 'semana.png' }]);
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
  assert.equal(payload.embeds, undefined);
});

test('el texto de abajo es el embed del póster sin la imagen', () => {
  const texto = textoDelPoster({ title: '⚔️ Semana nueva', image: { url: 'attachment://semana.png' }, fields: [] });
  assert.equal(texto.image, undefined);
  assert.equal(texto.title, '⚔️ Semana nueva');
});

test('imagen dentro del embed (attachment://): Discord devuelve attachments:[] y cuenta como publicada (v16h)', () => {
  const real = { id: '1', attachments: [], embeds: [{ image: { url: 'https://cdn.discordapp.com/attachments/1/2/semana.png' } }] };
  assert.equal(imagenPublicada(real), 'https://cdn.discordapp.com/attachments/1/2/semana.png');
  assert.equal(imagenPublicada({ attachments: [], embeds: [{ image: { url: 'attachment://semana.png' } }] }), null);
  assert.equal(imagenPublicada({ attachments: [], embeds: [{}] }), null);
  assert.equal(imagenPublicada(null), null);
});

/** Servidor falso de Discord: guarda los pedidos y responde como ?wait=true. */
async function servidor(t, adjuntos = 1) {
  const pedidos = [];
  const server = http.createServer((req, res) => {
    const partes = [];
    req.on('data', (c) => partes.push(c));
    req.on('end', () => {
      pedidos.push({ url: req.url, tipo: req.headers['content-type'], cuerpo: Buffer.concat(partes).toString('latin1') });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: '1', attachments: Array.from({ length: adjuntos }, () => ({ filename: 'semana.png', size: 20000 })) }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { url: `http://127.0.0.1:${server.address().port}/webhook`, pedidos };
}

async function correr(args, env) {
  try {
    const r = await execFileAsync(process.execPath, [path.join(ROOT, 'src/cli.js'), ...args], { cwd: ROOT, env, encoding: 'utf8' });
    return { code: 0, ...r };
  } catch (e) {
    return { code: e.code, stdout: e.stdout, stderr: e.stderr };
  }
}

test('CLI --forza sin PNG: NO publica y sale con error (el run queda en rojo)', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gw2-sin-png-'));
  const { url, pedidos } = await servidor(t);
  const env = { ...process.env, DISCORD_WEBHOOK_AVISOS: url, AVISOS_STATE: path.join(dir, 'state.json'),
    AVISOS_POSTER_PNG: path.join(dir, 'semana.png'), AVISOS_POSTER_HTML: path.join(dir, 'semana.html') };
  const r = await correr(['--forza=weekly-new', `--now=${FORCED_NOW}`], env);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Chrome no generó el póster/);
  assert.equal(pedidos.length, 0);
});

test('CLI --forza con PNG: dos mensajes (imagen sola y debajo el texto) y marca el estado', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gw2-con-png-'));
  const pngFile = path.join(dir, 'semana.png');
  await writeFile(pngFile, Buffer.alloc(20_000, 7));
  const { url, pedidos } = await servidor(t);
  const env = { ...process.env, DISCORD_WEBHOOK_AVISOS: url, AVISOS_STATE: path.join(dir, 'state.json'),
    AVISOS_POSTER_PNG: pngFile, AVISOS_POSTER_HTML: path.join(dir, 'semana.html') };
  const r = await correr(['--forza=weekly-new', `--now=${FORCED_NOW}`], env);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /Publicado póster: weekly-new/);
  assert.match(r.stdout, /Publicado texto del póster: weekly-new/);
  assert.equal(pedidos.length, 2);
  assert.match(pedidos[0].url, /wait=true/);
  assert.match(pedidos[0].tipo, /multipart\/form-data/);
  assert.match(pedidos[0].cuerpo, /filename="semana\.png"/);
  assert.ok(!pedidos[0].cuerpo.includes('"embeds"'));
  assert.match(pedidos[1].tipo, /application\/json/);
  const texto = JSON.parse(Buffer.from(pedidos[1].cuerpo, 'latin1').toString('utf8'));
  assert.equal(texto.embeds.length, 1);
  assert.equal(texto.embeds[0].image, undefined);
  // No duplica sin --repetir
  const otra = await correr(['--forza=weekly-new', `--now=${FORCED_NOW}`], env);
  assert.match(otra.stdout, /Ya publicado/);
  assert.equal(pedidos.length, 2);
});

test('CLI: si Discord publica sin la imagen, el run falla, no marca el estado y no manda el texto', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'gw2-sin-adjunto-'));
  const pngFile = path.join(dir, 'semana.png');
  await writeFile(pngFile, Buffer.alloc(20_000, 7));
  const { url, pedidos } = await servidor(t, 0);
  const env = { ...process.env, DISCORD_WEBHOOK_AVISOS: url, AVISOS_STATE: path.join(dir, 'state.json'),
    AVISOS_POSTER_PNG: pngFile, AVISOS_POSTER_HTML: path.join(dir, 'semana.html') };
  const r = await correr(['--forza=weekly-new', `--now=${FORCED_NOW}`], env);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /0 imágenes adjuntas/);
  assert.equal(pedidos.length, 1);
});
