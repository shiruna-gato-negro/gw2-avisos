/**
 * Póster «Semana nueva» y «Se cierra la semana» — genera HTML 1200x1500.
 * Usa las plantillas aprobadas por Pablo en plantillas/ (copiadas de
 * PabloSnchz/shiruvana-identidad para-shiruna/avisos/). Solo reemplaza:
 *   - marcadores ICONO_* por URLs de datos/iconos.json
 *   - fechas, horarios por país (flagRow) y reset (fechaAR) donde la plantilla
 *     tiene valores de ejemplo
 *   - quita la tarjeta Wintersday si el festival no está activo
 * No cambia estilos, colores, el gato SVG, la figura .shiru ni el globo.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

export const ANCHO = 1200;
export const ALTO = 1500;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function leerJSON(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'datos', file), 'utf8'));
}

function leerPlantilla(file) {
  return fs.readFileSync(path.join(ROOT, 'plantillas', file), 'utf8');
}

function esc(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Fecha en Argentina a partir de segundos unix del reset (07:30 UTC). */
function fechaAR(unixSeconds) {
  const d = new Date(Math.floor(unixSeconds) * 1000);
  const formatter = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return formatter.format(d);
}

/** Fecha abreviada en Argentina para el header del póster. */
function fechaHeaderAR(unixSeconds) {
  const d = new Date(Math.floor(unixSeconds) * 1000);
  const formatter = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return formatter.format(d);
}

/** Hora en una zona para un chip del póster (día antepuesto si difiere de AR). */
function chipHora(unixSeconds, timeZone) {
  const unixMs = Math.floor(unixSeconds) * 1000;
  const fechaEnZona = (tz) => {
    const d = new Date(unixMs);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    const parts = formatter.formatToParts(d);
    const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
    return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')));
  };
  const argentina = fechaEnZona('America/Argentina/Buenos_Aires');
  const local = fechaEnZona(timeZone);
  const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const isDifferentDay =
    local.getUTCDate() !== argentina.getUTCDate() ||
    local.getUTCMonth() !== argentina.getUTCMonth() ||
    local.getUTCFullYear() !== argentina.getUTCFullYear();
  const formatter = new Intl.DateTimeFormat('es-AR', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const time = formatter.format(new Date(unixMs));
  if (isDifferentDay) {
    return `${DIAS[local.getUTCDay()]} ${time}`;
  }
  return time;
}

/** Fila de banderas para el reset (usa la lógica de aviso.js). */
function flagRow(unixSeconds) {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) throw new Error('Unix inválido');
  const unixMs = Math.floor(unixSeconds) * 1000;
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

/** Próximo día de semana a una hora UTC. */
function nextWeekdayAt(from, weekDay, hour, minute) {
  const start = new Date(from.getTime());
  for (let i = 0; i < 8; i += 1) {
    const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i));
    const candidate = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute, 0));
    if (candidate.getUTCDay() === weekDay && candidate.getTime() >= start.getTime()) return candidate;
  }
  throw new Error('No se encontró el próximo día pedido');
}

/** ¿Está activo el festival en la fecha dada? */
function festivalActivo(data, at) {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return data.festivales.festivales.some((festival) => {
    const end = new Date(`${festival.fin}T23:59:59.999Z`).getTime();
    return day.getTime() <= end;
  });
}

/** Reemplaza los marcadores ICONO_* por las URLs de datos/iconos.json. */
function reemplazarIconos(html, iconos) {
  const mapeo = {
    ICONO_WIZARDS_VAULT: 'wizards-vault',
    ICONO_RAIDS: 'raids',
    ICONO_FRACTALES: 'fractales',
    ICONO_CONVERGENCES: 'convergences',
    ICONO_RIFTS: 'rift-hunting',
    ICONO_JADE: 'jade-treasure',
    ICONO_MVM: 'mvm',
    ICONO_FESTIVAL: 'wintersday',
  };
  let resultado = html;
  for (const [marcador, clave] of Object.entries(mapeo)) {
    const url = iconos[clave]?.url ?? '';
    resultado = resultado.replace(new RegExp(marcador, 'g'), esc(url));
  }
  return resultado;
}

/** Genera los chips de horario para el reset (reemplaza todo el bloque .chips). */
function generarChips(resetUnix) {
  const zonas = [
    { bandera: '🇺🇸', zona: 'America/Los_Angeles', base: false },
    { bandera: '🇲🇽', zona: 'America/Mexico_City', base: false },
    { bandera: '🇨🇴', zona: 'America/Bogota', base: false },
    { bandera: '🇦🇷', zona: 'America/Argentina/Buenos_Aires', base: false },
    { bandera: '🇨🇱', zona: 'America/Santiago', base: false },
    { bandera: '🇪🇸', zona: 'Europe/Madrid', base: false },
  ];

  const arHora = chipHora(resetUnix, 'America/Argentina/Buenos_Aires');
  const clHora = chipHora(resetUnix, 'America/Santiago');
  const mismoDiaARyCL = arHora === clHora;

  const chips = [];
  for (const z of zonas) {
    if (z.bandera === '🇦🇷' && mismoDiaARyCL) {
      chips.push(`<div class="chip base"><span class="p">🇦🇷🇨🇱</span><span class="h">${arHora}</span></div>`);
    } else if (z.bandera === '🇨🇱' && mismoDiaARyCL) {
      continue; // ya se mostró como 🇦🇷🇨🇱
    } else {
      const clase = (z.bandera === '🇦🇷' || z.bandera === '🇨🇱') && arHora === clHora ? 'chip base' : 'chip';
      chips.push(`<div class="${clase}"><span class="p">${z.bandera}</span><span class="h">${chipHora(resetUnix, z.zona)}</span></div>`);
    }
  }
  return chips.join('');
}

/** Genera el texto de MvM con horarios reales de EU y NA. */
function generarTextoMvm(scheduled) {
  const eu = nextWeekdayAt(scheduled, 5, 18, 0);
  const na = nextWeekdayAt(scheduled, 6, 2, 0);
  const euUnix = Math.floor(eu.getTime() / 1000);
  const naUnix = Math.floor(na.getTime() / 1000);
  const euHora = chipHora(euUnix, 'America/Argentina/Buenos_Aires');
  const naHora = chipHora(naUnix, 'America/Argentina/Buenos_Aires');
  const euDia = euHora.split(' ')[0];
  const naDia = naHora.split(' ')[0];
  return `EU ${euDia} ${euHora.split(' ').slice(1).join(' ')} · NA ${naDia} ${naHora.split(' ').slice(1).join(' ')} (hora 🇦🇷)`;
}

/** Arma el HTML del póster «Semana nueva» usando la plantilla de Pablo. */
function armarPosterSemanaNueva(scheduledAt, data) {
  let html = leerPlantilla('semana-nueva.html');
  const iconos = data.iconos.iconos;

  // Reemplazar marcadores ICONO_*
  html = reemplazarIconos(html, iconos);

  const scheduled = new Date(scheduledAt);
  const reset = new Date(
    Date.UTC(scheduled.getUTCFullYear(), scheduled.getUTCMonth(), scheduled.getUTCDate(), 7, 30, 0),
  );
  const resetUnix = Math.floor(reset.getTime() / 1000);

  // Reemplazar fecha de ejemplo en el header
  html = html.replace(
    'lunes 4 al domingo 10 de enero · 2027',
    fechaHeaderAR(resetUnix),
  );

  // Reemplazar bloque de chips de horario
  html = html.replace(
    /<div class="chips">[\s\S]*?<\/div>/,
    `<div class="chips">${generarChips(resetUnix)}</div>`,
  );

  // Reemplazar texto de MvM con horarios reales
  const textoMvm = generarTextoMvm(scheduled);
  html = html.replace(
    'EU vie 15:00 · NA vie 23:00 (hora 🇦🇷)',
    textoMvm,
  );

  // Quitar tarjeta Wintersday si el festival no está activo
  if (!festivalActivo(data, scheduled)) {
    html = html.replace(
      /<div class="card tur">[\s\S]*?ICONO_FESTIVAL[\s\S]*?<\/div>\s*/,
      '',
    );
  }

  return html;
}

/** Genera el HTML de las 3 tarjetas de weekly-close. */
function generarTarjetasCierra(data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-close');
  if (!semana) return '';

  const iconos = data.iconos.iconos;
  const iconoPorId = {
    reclamar: 'trefebol-mistico',
    tiempo: 'reconocimiento-astral',
    gastar: 'moneda-mistica',
  };

  return semana.secciones.map((seccion) => {
    const iconoKey = iconoPorId[seccion.id];
    const url = iconos[iconoKey]?.url ?? '';
    const emoji = seccion.emoji ?? '';
    const colorClass = seccion.id === 'gastar' ? 'amb' : (seccion.id === 'reclamar' ? 'vio' : 'vio');
    return `
      <div class="card ${colorClass}">
        <div class="top">
          <img class="icono" src="${esc(url)}" alt="${esc(seccion.titulo)}">
          <div>
            <div class="tag">${esc(seccion.emoji ?? '')}</div>
            <h3>${esc(seccion.titulo)}</h3>
          </div>
        </div>
        <p>${esc(seccion.texto)}</p>
      </div>`;
  }).join('');
}

/** Arma el HTML del póster «Se cierra la semana» usando la plantilla de Pablo. */
function armarPosterSemanaCerrada(scheduledAt, data) {
  let html = leerPlantilla('semana-cierra.html');

  const scheduled = new Date(scheduledAt);
  const reset = new Date(
    Date.UTC(scheduled.getUTCFullYear(), scheduled.getUTCMonth(), scheduled.getUTCDate(), 7, 30, 0),
  );
  const resetUnix = Math.floor(reset.getTime() / 1000);

  // Reemplazar fecha y hora del reset
  html = html.replace('RESET_Fecha_AR', fechaHeaderAR(resetUnix));
  html = html.replace('RESET_Hora_AR', chipHora(resetUnix, 'America/Argentina/Buenos_Aires'));

  // Reemplazar las tarjetas de weekly-close
  html = html.replace('TARJETAS_WEEKLY_CLOSE', generarTarjetasCierra(data));

  return html;
}

export { armarPosterSemanaNueva, armarPosterSemanaCerrada };
