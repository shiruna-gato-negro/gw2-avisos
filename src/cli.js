import fs from 'node:fs';
import path from 'node:path';
import { decidePublish, markPublished, normalizeState } from './aviso.js';
import { postMessage } from './discord.js';

function parseArgs(argv) {
  const args = { seco: false, now: null, help: false };
  for (const arg of argv) {
    if (arg === '--seco') args.seco = true;
    else if (arg.startsWith('--now=')) args.now = arg.slice('--now='.length);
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Uso: node src/cli.js [--seco] [--now=ISO8601]');
    process.exit(0);
    return;
  }

  const now = args.now ? new Date(args.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error('Fecha --now inválida');

  const statePath = path.resolve(process.env.AVISOS_STATE || 'state.json');
  const state = readState(statePath);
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
    process.exitCode = 1;
    return;
  }

  try {
    await postMessage(webhook, due.message);
  } catch {
    console.error('No se pudo publicar el aviso. Revisá el webhook y la red.');
    process.exit(1);
    return;
  }

  const next = markPublished(state, due, now);
  fs.writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
  console.log(`Publicado: ${due.id} (${due.key})`);
  process.exit(0);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});