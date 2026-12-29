/**
 * Avisos GW2 — núcleo puro.
 *
 * Horarios en UTC, sin dependencias y sin efectos secundarios. El CLI
 * (src/cli.js) decide cuándo publicar y hace el POST al webhook; acá solo
 * se calcula qué toca y cómo se arma el embed de Discord.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export const COLOR_SEMANA_NUEVA = 0xC8A24A;
export const COLOR_SEMANA_CERRADA = 0x5B4B8A;
export const COLOR_CLAN = 0xB23A48;

export const FOOTER = 'Avisos GW2 · Gato Negro — © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.';

export const SECTION_EMOJIS = new Set([
  '🔮',
  '🐉',
  '🌀',
  '🌌',
  '🧭',
  '🏰',
  '🐲',
  '🛒',
  '⚔️',
  '🎄',
  '🪙',
  '🌵',
  '🦗',
  '✨',
  '🧑🏻‍🏫',
]);

export const LIMITS = Object.freeze({
  title: 256,
  description: 4096,
  field: 1024,
  total: 6000,
  footer: 2048,
  fields: 25,
});

const EMOJI = /\p{Extended_Pictographic}/u;
const SEGMENTER = new Intl.Segmenter('es', { granularity: 'grapheme' });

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

/** Convierte hora de Argentina (America/Argentina/Buenos_Aires) a UTC. */
export function argentinaToUtc(year, month, day, hour, minute) {
  const assumed = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const parts = formatter.formatToParts(assumed);
  const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
  const arAsUTC = new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')));
  const offsetMs = arAsUTC.getTime() - assumed.getTime();
  return new Date(assumed.getTime() - offsetMs);
}

/** Construye la próxima fecha de inicio (UTC) para un recordatorio del clan. */
export function nextClanOccurrence(recordatorio, from) {
  const start = toDate(from);
  const dias = recordatorio.dias ?? [];
  const hora = recordatorio.hora ?? 0;
  const minuto = recordatorio.minuto ?? 0;
  for (let i = -1; i < 8; i += 1) {
    const day = addDays(startOfUtc(start), i);
    if (!dias.includes(day.getUTCDay())) continue;
    const utc = argentinaToUtc(
      day.getUTCFullYear(),
      day.getUTCMonth() + 1,
      day.getUTCDate(),
      hora,
      minuto,
    );
    if (utc.getTime() >= start.getTime()) return utc;
  }
  throw new Error(`No se encontró el próximo día para ${recordatorio.id}`);
}

/** Fila de banderas con la hora real en cada zona (respeta horario de verano). */
export function flagRow(unixSeconds) {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) throw new Error('Unix inválido');
  const unixMs = Math.floor(unixSeconds) * 1000;

  /** Obtiene la fecha/hora local de una zona como un Date en UTC (para comparar fechas). */
  const fechaEnZona = (timeZone) => {
    const d = new Date(unixMs);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    const parts = formatter.formatToParts(d);
    const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
    return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')));
  };

  const argentina = fechaEnZona('America/Argentina/Buenos_Aires');
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

  const format = (timeZone) => {
    const formatter = new Intl.DateTimeFormat('es-AR', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    const time = formatter.format(new Date(unixMs));
    const local = fechaEnZona(timeZone);
    const isDifferentDay =
      local.getUTCDate() !== argentina.getUTCDate() ||
      local.getUTCMonth() !== argentina.getUTCMonth() ||
      local.getUTCFullYear() !== argentina.getUTCFullYear();
    if (isDifferentDay) {
      const dayName = DIAS[local.getUTCDay()];
      return `${dayName} ${time}`;
    }
    return time;
  };

  const parts = [
    `(🇺🇸 ${format('America/Los_Angeles')})`,
    `(🇲🇽 ${format('America/Mexico_City')})`,
    `(🇨🇴 ${format('America/Bogota')})`,
  ];
  const argentinaTime = format('America/Argentina/Buenos_Aires');
  const chile = format('America/Santiago');
  if (argentinaTime === chile) parts.push(`(🇦🇷🇨🇱 ${argentinaTime})`);
  else parts.push(`(🇦🇷 ${argentinaTime})`, `(🇨🇱 ${chile})`);
  parts.push(`(🇪🇸 ${format('Europe/Madrid')})`);
  return parts.join(' ');
}

function resetAt(scheduledAt) {
  const scheduled = toDate(scheduledAt);
  return new Date(atUtc(
    scheduled.getUTCFullYear(),
    scheduled.getUTCMonth() + 1,
    scheduled.getUTCDate(),
    7,
    30,
  ));
}

function footerText(footer) {
  if (typeof footer === 'string') return footer;
  if (footer && typeof footer.text === 'string') return footer.text;
  return '';
}

function emojisOf(text) {
  return [...SEGMENTER.segment(String(text ?? ''))]
    .map((segmento) => segmento.segment)
    .filter((segmento) => EMOJI.test(segmento));
}

function formatVendor(vendor) {
  const nombre = vendor.nombre ?? '';
  const texto = vendor.texto ?? '';
  if (vendor.tope > 0) return `${nombre} — ${texto}: ${vendor.tope}/sem`;
  return `${nombre} — ${texto}`;
}

function activeFestivals(data, at) {
  const day = startOfUtc(toDate(at));
  return data.festivales.festivales.filter((festival) => {
    const end = new Date(`${festival.fin}T23:59:59.999Z`).getTime();
    return day.getTime() <= end;
  });
}

function sectionValue(section, data, at) {
  if (section.id === 'mvm') {
    const eu = nextWeekdayAt(at, 5, 18, 0);
    const na = nextWeekdayAt(at, 6, 2, 0);
    const euUnix = Math.floor(eu.getTime() / 1000);
    const naUnix = Math.floor(na.getTime() / 1000);
    return `Reset de enfrentamientos: EU ${flagRow(euUnix)} ${discordTimestamp(euUnix, 'F')} · NA ${flagRow(naUnix)} ${discordTimestamp(naUnix, 'F')}. Se reinician los logros semanales con Transcendent Chests.`;
  }
  if (section.id === 'vendedores') return data.semana.vendedores.map(formatVendor).join('\n');
  if (section.id === 'festival') {
    const festival = activeFestivals(data, at).find((item) => item.emoji === '🎄');
    return festival?.texto ?? section.texto;
  }
  return section.texto;
}

function includeSection(section, data, at) {
  if (section.id === 'festival') return activeFestivals(data, at).length > 0;
  return true;
}

/** Arma el embed de «Semana nueva» con todas las secciones y los resets de MvM. */
export function buildWeeklyNewEmbed(scheduledAt, data) {
  if (!data?.semana || !data?.iconos || !data?.festivales) {
    throw new Error('Faltan datos: semana, iconos y festivales');
  }
  const scheduled = toDate(scheduledAt);
  const reset = resetAt(scheduled);
  const eu = nextWeekdayAt(scheduled, 5, 18, 0);
  const na = nextWeekdayAt(scheduled, 6, 2, 0);
  const week = data.semana.semanas.find((item) => item.id === 'weekly-new');
  if (!week) throw new Error('Falta la semana «weekly-new» en datos/semana.json');

  const resetUnix = Math.floor(reset.getTime() / 1000);
  const euUnix = Math.floor(eu.getTime() / 1000);
  const naUnix = Math.floor(na.getTime() / 1000);
  const description = `Reset semanal: ${flagRow(resetUnix)} · ${discordTimestamp(resetUnix, 'F')} (${discordTimestamp(resetUnix, 'R')})`;

  const fields = week.secciones
    .filter((section) => includeSection(section, data, scheduled))
    .map((section) => ({
      name: `${section.emoji} ${section.titulo}`,
      value: sectionValue(section, data, scheduled),
    }));

  const icon = data.iconos.iconos['reconocimiento-astral']
    ?? data.iconos.iconos['moneda-mistica']
    ?? data.iconos.iconos['trefebol-mistico'];

  return {
    title: '⚔️ Semana nueva',
    description,
    color: COLOR_SEMANA_NUEVA,
    fields,
    thumbnail: { url: icon.url },
    footer: { text: FOOTER },
  };
}

/** Arma el embed de «Se cierra la semana» con las 3 secciones del enunciado. */
export function buildWeeklyCloseEmbed(scheduledAt, data) {
  if (!data?.semana || !data?.iconos || !data?.festivales) {
    throw new Error('Faltan datos: semana, iconos y festivales');
  }
  const scheduled = toDate(scheduledAt);
  const reset = resetAt(scheduled);
  const week = data.semana.semanas.find((item) => item.id === 'weekly-close');
  if (!week) throw new Error('Falta la semana «weekly-close» en datos/semana.json');

  const resetUnix = Math.floor(reset.getTime() / 1000);
  const description = [
    `Reset: ${flagRow(resetUnix)} · ${discordTimestamp(resetUnix, 'F')} (${discordTimestamp(resetUnix, 'R')})`,
    'Antes del reset, no te olvides de:',
  ].join('\n');

  return {
    title: '🔮 Se cierra la semana',
    description,
    color: COLOR_SEMANA_CERRADA,
    fields: week.secciones.map((section) => ({
      name: `${section.emoji} ${section.titulo}`,
      value: section.texto,
    })),
    thumbnail: { url: data.iconos.iconos['trefebol-mistico']?.url ?? data.iconos.iconos['moneda-mistica']?.url },
    footer: { text: FOOTER },
  };
}

/** Arma el embed de un recordatorio del clan (30 min antes). */
export function buildClanReminderEmbed(recordatorio, scheduledAt, data) {
  const scheduled = toDate(scheduledAt);
  const unix = Math.floor(scheduled.getTime() / 1000);
  const emoji = recordatorio.emoji ?? '🛡️';
  const titulo = `${emoji} ${recordatorio.titulo} en 30 min`;
  const description = `${flagRow(unix)} · ${discordTimestamp(unix, 'F')} (${discordTimestamp(unix, 'R')})`;
  return {
    title: titulo,
    description,
    color: COLOR_CLAN,
    fields: [{ name: `${emoji} ${recordatorio.titulo}`, value: recordatorio.texto }],
    thumbnail: { url: 'https://raw.githubusercontent.com/PabloSnchz/shiruvana/main/assets/shiruvana/shiruna-saluda.webp' },
    footer: { text: FOOTER },
  };
}

/** Decide si toca publicar un recordatorio del clan ahora (ventana 35-1 min antes). */
export function decideClanPublish(now, state = { published: {} }, data) {
  if (!data?.clan?.recordatorios) return null;
  const nowMs = toMillis(now);
  const published = normalizeState(state).published;
  const candidates = [];
  for (const rec of data.clan.recordatorios) {
    let inicio;
    try {
      inicio = nextClanOccurrence(rec, new Date(nowMs));
    } catch (e) {
      continue;
    }
    const key = `clan:${rec.id}:${inicio.toISOString().slice(0, 10)}`;
    if (published[key]) continue;
    const inicioMs = inicio.getTime();
    if (nowMs < inicioMs - 35 * MS_MINUTE) continue;
    if (nowMs > inicioMs - 1 * MS_MINUTE) continue;
    candidates.push({
      id: `clan-${rec.id}`,
      key,
      scheduledAt: inicio.toISOString(),
      embed: buildClanReminderEmbed(rec, inicio, data),
    });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  return candidates[0];
}

/** Arma el embed corto que acompaña al póster (imagen lleva el resto del contenido). */
export function buildPosterEmbed(scheduleId, scheduledAt, data) {
  const scheduled = new Date(scheduledAt);
  const reset = new Date(
    Date.UTC(scheduled.getUTCFullYear(), scheduled.getUTCMonth(), scheduled.getUTCDate(), 7, 30, 0),
  );
  const resetUnix = Math.floor(reset.getTime() / 1000);
  const esNueva = scheduleId === 'weekly-new';
  const title = esNueva ? '⚔️ Semana nueva' : '🔮 Se cierra la semana';
  const color = esNueva ? COLOR_SEMANA_NUEVA : COLOR_SEMANA_CERRADA;
  const icon = data.iconos.iconos['reconocimiento-astral']
    ?? data.iconos.iconos['moneda-mistica']
    ?? data.iconos.iconos['trefebol-mistico'];

  const ciudadela = '`[&BKgDAAA=]`';
  const leon = '`[&BAwEAAA=]`';
  const menosRentables = 'Profundidades `[&BMwHAAA=]` · Áurico `[&BNYHAAA=]` · Verdeante `[&BN4HAAA=]` · Caledon `[&BLsEAAA=]` · Rata Sum `[&BLYEAAA=]` · Hoelbrak `[&BIYDAAA=]` · Linde `[&BP4EAAA=]`';

  return {
    title,
    description: `Reset semanal: ${discordTimestamp(resetUnix, 'F')} (${discordTimestamp(resetUnix, 'R')})`,
    color,
    fields: [{
      name: '🪙 Tokens de suministrador (por semana)',
      value: `Ciudadela Negra ${ciudadela} — 7 por Esquirla de Obsidiana\nArco del León ${leon} — 7 por Piedra de la Forja Mística\nMenos rentables: ${menosRentables}`,
    }],
    image: { url: 'attachment://semana.png' },
    thumbnail: { url: icon.url },
    footer: { text: FOOTER },
  };
}

/** Arma el embed de un aviso a partir de su hora programada y los datos. */
export function buildEmbed(scheduleId, scheduledAt, data) {
  if (scheduleId === 'weekly-close') return buildWeeklyCloseEmbed(scheduledAt, data);
  if (scheduleId === 'weekly-new') return buildWeeklyNewEmbed(scheduledAt, data);
  throw new Error(`Schedule desconocido: ${scheduleId}`);
}

export function validateEmbed(embed) {
  if (!embed || typeof embed !== 'object') throw new Error('Embed inválido');

  const title = embed.title ?? '';
  const description = embed.description ?? '';
  const fields = embed.fields ?? [];
  const footer = footerText(embed.footer);
  const thumbnail = embed.thumbnail ?? null;

  if (typeof title !== 'string' || !title.trim()) throw new Error('Título vacío');
  if (typeof description !== 'string') throw new Error('Descripción inválida');
  if (!Array.isArray(fields)) throw new Error('Fields inválidos');

  if (title.length > LIMITS.title) throw new Error('Título demasiado largo (máx. 256)');
  if (description.length > LIMITS.description) throw new Error('Descripción demasiado larga (máx. 4096)');
  if (fields.length > LIMITS.fields) throw new Error('Demasiados fields (máx. 25)');
  if (footer.length > LIMITS.footer) throw new Error('Footer demasiado largo (máx. 2048)');
  if (footer !== FOOTER) throw new Error('Footer ArenaNet obligatorio ausente o incorrecto');

  if (!thumbnail?.url) throw new Error('Thumbnail oficial ausente');
  const url = thumbnail.url;
  const isRender = url.startsWith('https://render.guildwars2.com/');
  const isShiruna = url.startsWith('https://raw.githubusercontent.com/PabloSnchz/shiruvana/');
  if (!isRender && !isShiruna) throw new Error('Thumbnail no oficial');

  if (/@(everyone|here)\b/i.test(title)) throw new Error('El título no puede incluir @everyone ni @here');
  if (/@(everyone|here)\b/i.test(description)) throw new Error('La descripción no puede incluir @everyone ni @here');

  const titleEmojis = emojisOf(title);
  if (titleEmojis.length !== 1 || !SECTION_EMOJIS.has(titleEmojis[0])) {
    throw new Error('El título debe tener exactamente 1 emoji de la lista de secciones');
  }

  for (const emoji of emojisOf(description)) {
    if (!SECTION_EMOJIS.has(emoji)) throw new Error(`Emoji no permitido en la descripción: ${emoji}`);
  }

  for (const [index, field] of fields.entries()) {
    if (!field || typeof field !== 'object') throw new Error(`Field ${index} inválido`);
    const name = field.name ?? '';
    const value = field.value ?? '';
    if (typeof name !== 'string' || !name.trim()) throw new Error(`Field ${index} sin nombre`);
    if (typeof value !== 'string' || !value.trim()) throw new Error(`Field ${index} sin contenido`);
    if (name.length > LIMITS.field) throw new Error(`Field ${index} demasiado largo (máx. 1024)`);
    if (value.length > LIMITS.field) throw new Error(`Field ${index} demasiado largo (máx. 1024)`);
    if (/@(everyone|here)\b/i.test(name)) throw new Error(`Field ${index} no puede incluir @everyone ni @here`);
    if (/@(everyone|here)\b/i.test(value)) throw new Error(`Field ${index} no puede incluir @everyone ni @here`);

    const nameEmojis = emojisOf(name);
    if (nameEmojis.length === 0 || !SECTION_EMOJIS.has(nameEmojis[0])) {
      throw new Error(`Field ${index} sin emoji de sección`);
    }
    for (const emoji of nameEmojis) {
      if (!SECTION_EMOJIS.has(emoji)) throw new Error(`Emoji no permitido en field ${index}: ${emoji}`);
    }
    for (const emoji of emojisOf(value)) {
      if (!SECTION_EMOJIS.has(emoji)) throw new Error(`Emoji no permitido en field ${index}: ${emoji}`);
    }
  }

  const total = title.length + description.length + footer.length
    + fields.reduce((sum, field) => sum + (field.name ?? '').length + (field.value ?? '').length, 0);
  if (total > LIMITS.total) throw new Error('Embed demasiado largo (máx. 6000)');

  if (!Number.isInteger(embed.color) || embed.color < 0 || embed.color > 0xFFFFFF) {
    throw new Error('Color inválido');
  }

  return true;
}

/** Valida un embed o un payload de un solo embed. */
export function validateMessage(payloadOrEmbed) {
  if (payloadOrEmbed && Array.isArray(payloadOrEmbed.embeds)) {
    if (payloadOrEmbed.embeds.length !== 1) throw new Error('Se esperaba un solo embed');
    return validateEmbed(payloadOrEmbed.embeds[0]);
  }
  if (payloadOrEmbed && typeof payloadOrEmbed === 'object' && payloadOrEmbed.title) {
    return validateEmbed(payloadOrEmbed);
  }
  throw new Error('Se esperaba un embed o un payload de embeds');
}

/** Normaliza a `{ embeds: [embed], allowed_mentions: { parse: [] } }`. */
export function buildPayload(payloadOrEmbed) {
  if (payloadOrEmbed && Array.isArray(payloadOrEmbed.embeds)) {
    if (payloadOrEmbed.embeds.length !== 1) throw new Error('Se esperaba un solo embed');
    validateEmbed(payloadOrEmbed.embeds[0]);
    return { embeds: [payloadOrEmbed.embeds[0]], allowed_mentions: { parse: [] } };
  }
  if (payloadOrEmbed && typeof payloadOrEmbed === 'object' && payloadOrEmbed.title) {
    validateEmbed(payloadOrEmbed);
    return { embeds: [payloadOrEmbed], allowed_mentions: { parse: [] } };
  }
  throw new Error('Se esperaba un embed o un payload de embeds');
}

export function loadData(root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')) {
  const read = (file) => JSON.parse(readFileSync(path.join(root, 'datos', file), 'utf8'));
  return {
    semana: read('semana.json'),
    iconos: read('iconos.json'),
    festivales: read('festivales.json'),
    clan: read('clan.json'),
  };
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
export function decidePublish(now, state = { published: {} }, data) {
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
        embed: buildEmbed(schedule.id, scheduledAt, data),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null;

  return due;
}

/** Aviso forzado para la semana en curso (lunes UTC actual), sin esperar el cron. */
export function forcedDue(scheduleId, now = new Date(), data) {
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
    embed: buildEmbed(schedule.id, anchor, data),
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
  return emojisOf(String(message ?? '')).length;
}