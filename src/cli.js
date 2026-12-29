import fs from 'node:fs';
import path from 'node:path';
import {
  decidePublish,
  decideClanPublish,
  forcedDue,
  loadData,
  markPublished,
  normalizeState,
  isPublished,
  buildPayload,
} from './aviso.js';
import { postMessage } from './discord.js';
import { armarPoster as armarPosterSemanaNueva, armarPosterSemanaCerrada } from './poster.js';

const POSTER_HTML = path.resolve(process.env.AVISOS_POSTER_HTML || 'semana.html');
const POSTER_PNG = path.resolve(process.env.AVISOS_POSTER_PNG || 'semana.png');

function parseArgs(argv) {
  const args = { seco: false, now: null, forza: null, repetir: false, help: false };
  for (const arg of argv) {
    if (arg === '--seco') args.seco = true;
    else if (arg.startsWith('--now=')) args.now = arg.slice('--now='.length);
    else if (arg.startsWith('--forza=')) args.forza = arg.slice('--forza='.length);
    else if (arg === '--repetir' || arg === '--repetir=true') args.repetir = true;
    else if (arg === '--repetir=false') args.repetir = false;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  return args;
}

function readState(file) {
  try {
    return normalizeState(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT') return normalizeState({});
    throw new Error(`No se pudo leer ${file}: ${error.message}`);
  }
}

function embedConImagen(embed, pngFile) {
  return {
    ...embed,
    image: { url: `attachment://${pngFile}` },
    description: embed.description.split('\n')[0],
  };
}

async function publish(state, due, now, statePath, webhook, force) {
  if (!force && isPublished(state, due.key)) {
    console.log(`Ya publicado: ${due.id} (${due.key})`);
    process.exit(0);
  }

  try {
    await postMessage(webhook, buildPayload(due.embed));
  } catch (error) {
    console.error(`No se pudo publicar el aviso: ${error.message}`);
    process.exit(1);
  }

  const next = markPublished(state, due, now);
  fs.writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Publicado: ${due.id} (${due.key})`);
  process.exit(0);
}

async function publishPoster(state, due, now, statePath, webhook, pngFile, force) {
  if (!force && isPublished(state, due.key)) {
    console.log(`Ya publicado: ${due.id} (${due.key})`);
    process.exit(0);
  }

  const payload = { embeds: [embedConImagen(due.embed, path.basename(pngFile))], allowed_mentions: { parse: [] } };
  const formData = new FormData();
  formData.append('payload_json', JSON.stringify(payload));
  formData.append('files[0]', fs.createReadStream(pngFile));

  try {
    const response = await fetch(webhook, { method: 'POST', body: formData });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`Discord responded ${response.status}${body ? `: ${body.slice(0, 500)}` : ''}`);
    }
  } catch (error) {
    console.error(`No se pudo publicar el póster: ${error.message}`);
    process.exit(1);
  }

  const next = markPublished(state, due, now);
  fs.writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Publicado póster: ${due.id} (${due.key})`);
  process.exit(0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Uso: node src/cli.js [--seco] [--forza=<weekly-close|weekly-new>] [--repetir] [--now=ISO8601]');
    process.exit(0);
    return;
  }

  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error('Fecha --now inválida');

  const data = loadData();
  const statePath = path.resolve(process.env.AVISOS_STATE || 'state.json');
  const state = readState(statePath);

  if (args.forza) {
    const due = forcedDue(args.forza, now, data);

    // Generar el HTML del póster para ambos schedules
    const html = args.forza === 'weekly-new'
      ? armarPosterSemanaNueva(new Date(due.scheduledAt), data)
      : armarPosterSemanaCerrada(new Date(due.scheduledAt), data);
    fs.writeFileSync(POSTER_HTML, html, 'utf8');

    if (args.seco) {
      console.log(JSON.stringify(buildPayload(embedConImagen(due.embed, path.basename(POSTER_PNG))), null, 2));
      process.exit(0);
      return;
    }

    // El PNG lo genera el Action con Chrome; si ya existe, se publica directo.
    let pngExists = false;
    try {
      fs.accessSync(POSTER_PNG);
      pngExists = true;
    } catch (_) { pngExists = false; }

    if (!pngExists) {
      console.log(`HTML del póster generado: ${POSTER_HTML}. Generá el PNG con Chrome y volvé a correr con --repetir.`);
      process.exit(0);
      return;
    }

    const webhook = process.env.DISCORD_WEBHOOK_AVISOS;
    if (!webhook) {
      console.error('Falta DISCORD_WEBHOOK_AVISOS en el entorno.');
      process.exit(1);
      return;
    }
    await publishPoster(state, due, now, statePath, webhook, POSTER_PNG, args.repetir || force);
    return;
  }

  if (args.repetir) throw new Error('Usá --repetir con --forza');

  // Primero los recordatorios del clan (ventana 35-1 min antes de cada actividad)
  const clanDue = decideClanPublish(now, state, data);
  if (clanDue) {
    if (args.seco) {
      console.log(JSON.stringify(buildPayload(clanDue.embed), null, 2));
      process.exit(0);
      return;
    }
    const webhook = process.env.DISCORD_WEBHOOK_AVISOS;
    if (!webhook) {
      console.error('Falta DISCORD_WEBHOOK_AVISOS en el entorno.');
      process.exit(1);
      return;
    }
    await publish(state, clanDue, now, statePath, webhook, false);
    return;
  }

  const due = decidePublish(now, args.seco ? { published: {} } : state, data);
  if (!due) {
    console.log('Nada para publicar ahora.');
    process.exit(0);
    return;
  }
  if (args.seco) {
    console.log(JSON.stringify(buildPayload(due.embed), null, 2));
    process.exit(0);
    return;
  }

  const webhook = process.env.DISCORD_WEBHOOK_AVISOS;
  if (!webhook) {
    console.error('Falta DISCORD_WEBHOOK_AVISOS en el entorno.');
    process.exit(1);
    return;
  }
  await publish(state, due, now, statePath, webhook, false);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
