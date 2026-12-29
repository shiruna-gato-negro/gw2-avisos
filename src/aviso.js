/**
 * Avisos GW2 — núcleo puro.
 *
 * Horarios en UTC, sin dependencias y sin efectos secundarios. El CLI
 * (src/cli.js) decide cuándo publicar y hace el POST al webhook; acá solo
 * se calcula qué toca y cómo se escribe el mensaje.
 */

export const MS_MINUTE = 60_000;
export const MS_HOUR = 60 * MS_MINUTE;
export const MS_DAY = 24 * MS_HOUR;

export const SCHEDULES = Object.freeze([
  Object.freeze({
    id: 'weekly-close',
    title: 'Se cierra la semana',
    weekDay: 1, // lunes
    hour: 0,
    minute: 0,
    toleranceMinutes: 60,
  }),
  Object.freeze({
    id: 'weekly-new',
    title: 'Semana nueva',
    weekDay: 1, // lunes
    hour: 7,
    minute: 35,
    toleranceMinutes: 60,
  }),
]);

const EMOJI = /\p{Extended_Pictographic}\uFE0F?/gu;

function toDate(value) {
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Fecha inválida: ${value}`);
  return parsed;
}

function toMillis(value) {
  return toDate(value).getTime();
}

function atUtc(year, month, day, hour = 0, minute = 0) {
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0);
}

function startOfUtc(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function addDays(date, days) {
  return new Date(date.getTime() + days * MS_DAY);
}

function mondayOfWeek(date) {
  const start = startOfUtc(date);
  const diff = (start.getUTCDay() + 6) % 7; // lunes = 0
  return addDays(start, -diff);
}

function candidateFor(schedule, weekMonday) {
  const base = schedule.weekDay === 1 ? weekMonday : addDays(weekMonday, 6);
  return new Date(atUtc(
    base.getUTCFullYear(),
    base.getUTCMonth() + 1,
    base.getUTCDate(),
    schedule.hour,
    schedule.minute,
  ));
}

/** Próxima ejecución en o después de `from` (UTC). */
export function nextOccurrence(schedule, from) {
  const start = toDate(from);
  const candidate = candidateFor(schedule, mondayOfWeek(start));
  return candidate.getTime() >= start.getTime() ? candidate : addDays(candidate, 7);
}

/** Última ejecución en o antes de `from` (UTC). */
export function previousOccurrence(schedule, from) {
  const start = toDate(from);
  const candidate = candidateFor(schedule, mondayOfWeek(start));
  return candidate.getTime() <= start.getTime() ? candidate : addDays(candidate, -7);
}

/** Clave estable por semana: el lunes UTC que empieza el bloque. */
export function scheduleKey(schedule, scheduledAt) {
  const monday = mondayOfWeek(toDate(scheduledAt));
  return `${schedule.id}:${monday.toISOString().slice(0, 10)}`;
}

/** Próximas ejecuciones, ordenadas y sin repetirse. */
export function nextScheduleTimes(from, count = 5) {
  const start = toDate(from);
  const limit = Number.isFinite(count) && count > 0 ? Math.floor(count) : 5;
  const out = [];
  let cursor = new Date(start.getTime() + 1);

  while (out.length < limit) {
    const next = SCHEDULES
      .map((schedule) => ({ schedule, date: nextOccurrence(schedule, cursor) }))
      .sort((a, b) => a.date.getTime() - b.date.getTime())[0];
    if (!next) break;
    if (out.length > 0 && next.date.getTime() <= cursor.getTime()) break;
    out.push({
      id: next.schedule.id,
      scheduledAt: next.date.toISOString(),
      key: scheduleKey(next.schedule, next.date),
    });
    cursor = new Date(next.date.getTime() + 1);
  }

  return out;
}

export function discordTimestamp(unixSeconds, style = 'F') {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) throw new Error('Unix inválido');
  if (style !== 'F' && style !== 'R') throw new Error('Estilo de timestamp inválido');
  return `<t:${Math.floor(unixSeconds)}:${style}>`;
}

export function nextWeekdayAt(from, weekDay, hour, minute) {
  const start = toDate(from);
  for (let i = 0; i < 8; i += 1) {
    const day = addDays(startOfUtc(start), i);
    const candidate = new Date(atUtc(
      day.getUTCFullYear(),
      day.getUTCMonth() + 1,
      day.getUTCDate(),
      hour,
      minute,
    ));
    if (candidate.getUTCDay() === weekDay && candidate.getTime() >= start.getTime()) return candidate;
  }
  throw new Error('No se encontró el próximo día pedido');
}

function buildWeeklyCloseMessage(scheduledAt) {
  const scheduled = toDate(scheduledAt);
  const reset = new Date(atUtc(
    scheduled.getUTCFullYear(),
    scheduled.getUTCMonth() + 1,
    scheduled.getUTCDate(),
    7,
    30,
  ));
  const unix = Math.floor(reset.getTime() / 1000);

  return [
    '🌙 Se cierra la semana',
    '',
    `Antes del reset de ${discordTimestamp(unix, 'F')} (${discordTimestamp(unix, 'R')}), no te olvides de:`,
    '• Wizard\'s Vault semanal',
    '• Raids (alas y encuentros)',
    '• Fractal Fighter',
    '• Misiones de gremio',
    '• Vendedores semanales',
    '• Convergences',
    '• Rift Hunting',
    '',
    '¡Aprovechá la noche! ⚔️',
  ].join('\n');
}

function buildWeeklyNewMessage(scheduledAt) {
  const scheduled = toDate(scheduledAt);
  const eu = nextWeekdayAt(scheduled, 5, 18, 0); // viernes 18:00
  const na = nextWeekdayAt(scheduled, 6, 2, 0); // sábado 02:00
  const euUnix = Math.floor(eu.getTime() / 1000);
  const naUnix = Math.floor(na.getTime() / 1000);

  return [
    '⚔️ Semana nueva',
    '',
    'Se reiniciaron:',
    '• Wizard\'s Vault (objetivos y recompensas)',
    '• Raids, Fractal Fighter y misiones de gremio',
    '• Vendedores semanales',
    '',
    'Resets de WvW:',
    `• EU: viernes 18:00 UTC → ${discordTimestamp(euUnix, 'F')} (${discordTimestamp(euUnix, 'R')})`,
    `• NA: sábado 02:00 UTC → ${discordTimestamp(naUnix, 'F')} (${discordTimestamp(naUnix, 'R')})`,
  ].join('\n');
}

/** Arma el texto de un aviso a partir de su hora programada. */
export function buildMessage(scheduleId, scheduledAt) {
  if (scheduleId === 'weekly-close') return buildWeeklyCloseMessage(scheduledAt);
  if (scheduleId === 'weekly-new') return buildWeeklyNewMessage(scheduledAt);
  throw new Error(`Schedule desconocido: ${scheduleId}`);
}

export function normalizeState(value) {
  const input = value && typeof value === 'object' ? value : {};
  const published = input.published && typeof input.published === 'object' && !Array.isArray(input.published)
    ? input.published
    : {};
  return { version: 1, published };
}

export function isPublished(state, key) {
  return Boolean(normalizeState(state).published[key]);
}

/** Decide qué aviso toca ahora, sin duplicar lo ya publicado. */
export function decidePublish(now, state = { published: {} }) {
  const nowMs = toMillis(now);
  const published = normalizeState(state).published;

  const due = SCHEDULES
    .map((schedule) => {
      const scheduledAt = previousOccurrence(schedule, new Date(nowMs));
      const key = scheduleKey(schedule, scheduledAt);
      if (published[key]) return null;
      if (nowMs < scheduledAt.getTime()) return null;
      if (nowMs > scheduledAt.getTime() + schedule.toleranceMinutes * MS_MINUTE) return null;
      return {
        id: schedule.id,
        key,
        scheduledAt: scheduledAt.toISOString(),
        message: buildMessage(schedule.id, scheduledAt),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null;

  return due;
}

/** Aviso forzado para la semana en curso (lunes UTC actual), sin esperar el cron. */
export function forcedDue(scheduleId, now = new Date()) {
  const schedule = SCHEDULES.find((item) => item.id === scheduleId);
  if (!schedule) throw new Error(`Schedule desconocido: ${scheduleId}`);
  const monday = mondayOfWeek(toDate(now));
  const anchor = new Date(atUtc(
    monday.getUTCFullYear(),
    monday.getUTCMonth() + 1,
    monday.getUTCDate(),
    schedule.hour,
    schedule.minute,
  ));
  return {
    id: schedule.id,
    key: scheduleKey(schedule, anchor),
    scheduledAt: anchor.toISOString(),
    message: buildMessage(schedule.id, anchor),
  };
}

export function markPublished(state, due, now = new Date()) {
  const base = normalizeState(state);
  return {
    version: 1,
    published: {
      ...base.published,
      [due.key]: {
        id: due.id,
        scheduledAt: due.scheduledAt,
        publishedAt: new Date(now).toISOString(),
      },
    },
  };
}

export function emojiCount(message) {
  return [...String(message ?? '').matchAll(EMOJI)].length;
}

export function validateMessage(message) {
  const text = String(message ?? '');
  if (!text.trim()) throw new Error('Mensaje vacío');
  if (text.length > 1900) throw new Error('Mensaje demasiado largo para Discord');
  if (/@(everyone|here)\b/i.test(text)) throw new Error('El mensaje no puede incluir @everyone ni @here');
  const emojis = [...text.matchAll(EMOJI)].map((match) => match[0]);
  const allowed = new Set(['🌙', '⚔️']);
  const unexpected = emojis.filter((emoji) => !allowed.has(emoji));
  if (unexpected.length > 0) throw new Error(`Emoji no permitido: ${unexpected.join(' ')}`);
  if (emojis.length > 2) throw new Error(`Demasiados emojis (${emojis.length}); máximo 2`);
  return true;
}

export function buildPayload(message) {
  validateMessage(message);
  return { content: message, allowed_mentions: { parse: [] } };
}