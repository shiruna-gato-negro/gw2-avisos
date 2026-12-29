import fs from 'node:fs';
import path from 'node:path';
import { decidePublish, forcedDue, markPublished, normalizeState, isPublished } from './aviso.js';
import { postMessage } from './discord.js';

function parseArgs(argv) {
  const args = { seco: false, now: null, forza: null, help: false };
  for (const arg of argv) {
    if (arg === '--seco') args.seco = true;
    else if (arg.startsWith('--now=')) args.now = arg.slice('--now='.length);
    else if (arg.startsWith('--forza=')) args.forza = arg.slice('--forza='.length);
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

async function publish(state, due, now, statePath, webhook) {
  if (isPublished(state, due.key)) {
    console.log(`Ya publicado: ${due.id} (${due.key})`);
    process.exit(0);
  }

  try {
    await postMessage(webhook, due.message);
  } catch {
    console.error('No se pudo publicar el aviso. Revisá el webhook y la red.');
    process.exit(1);
  }

  const next = markPublished(state, due, now);
  fs.writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Publicado: ${due.id} (${due.key})`);
  process.exit(0);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Uso: node src/cli.js [--seco] [--forza=<weekly-close|weekly-new>] [--now=ISO8601]');
    process.exit(0);
    return;
  }

  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error('Fecha --now inválida');

  const statePath = path.resolve(process.env.AVISOS_STATE || 'state.json');
  const state = readState(statePath);

  if (args.forza) {
    const due = forcedDue(args.forza, now);
    if (args.seco) {
      console.log(due.message);
      process.exit(0);
      return;
    }
    const webhook = process.env.DISCORD_WEBHOOK_AVISOS;
    if (!webhook) {
      console.error('Falta DISCORD_WEBHOOK_AVISOS en el entorno.');
      process.exit(1);
      return;
    }
    await publish(state, due, now, statePath, webhook);
    return;
  }

  const due = decidePublish(now, args.seco ? { published: {} } : state);
  if (!due) {
    console.log('Nada para publicar ahora.');
    process.exit(0);
    return;
  }
  if (args.seco) {
    console.log(due.message);
    process.exit(0);
    return;
  }

  const webhook = process.env.DISCORD_WEBHOOK_AVISOS;
  if (!webhook) {
    console.error('Falta DISCORD_WEBHOOK_AVISOS en el entorno.');
    process.exit(1);
    return;
  }
  await publish(state, due, now, statePath, webhook);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});