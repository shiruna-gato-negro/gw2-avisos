/**
 * Póster «Semana nueva» y «Se cierra la semana» — genera HTML 1200x1500.
 * Usa las plantillas aprobadas por Pablo en plantillas/ (copiadas de
 * PabloSnchz/shiruvana-identidad para-shiruna/avisos/). Solo reemplaza:
 *   - marcadores ICONO_* por URLs de datos/iconos.json
 *   - fechas, horarios por país y MvM donde la plantilla tiene valores de ejemplo
 *   - quita la tarjeta Wintersday si el festival no está activo
 * No cambia estilos, colores, el gato SVG, la figura .shiru ni el globo.
 * Si algún reemplazo no encuentra su texto de ejemplo, falla (mejor no
 * publicar que publicar el ejemplo de la plantilla).
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

export const ANCHO = 1200;
export const ALTO = 1500;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TZ_AR = 'America/Argentina/Buenos_Aires';
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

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

/** Reemplazo obligatorio: si el patrón no está, error. */
function reemplazar(html, patron, valor, nombre) {
  const encontrado = typeof patron === 'string' ? html.includes(patron) : patron.test(html);
  if (!encontrado) throw new Error(`Plantilla: no encontré «${nombre}»`);
  return html.replace(patron, valor);
}

/** Fecha/hora de una zona como Date «UTC» (para comparar días). */
function fechaEnZona(unixMs, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(unixMs));
  const get = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute')));
}

function hhmm(unixMs, timeZone) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(unixMs));
}

/** Hora en una zona; antepone el día si difiere del de Argentina. */
function chipHora(unixSeconds, timeZone) {
  const unixMs = Math.floor(unixSeconds) * 1000;
  const ar = fechaEnZona(unixMs, TZ_AR);
  const local = fechaEnZona(unixMs, timeZone);
  const mismoDia = local.getUTCFullYear() === ar.getUTCFullYear()
    && local.getUTCMonth() === ar.getUTCMonth()
    && local.getUTCDate() === ar.getUTCDate();
  const time = hhmm(unixMs, timeZone);
  return mismoDia ? time : `${DIAS[local.getUTCDay()]} ${time}`;
}

/** Día y hora en Argentina, siempre con el día: «vie 15:00». */
function diaHoraAR(unixSeconds) {
  const unixMs = Math.floor(unixSeconds) * 1000;
  return `${DIAS[fechaEnZona(unixMs, TZ_AR).getUTCDay()]} ${hhmm(unixMs, TZ_AR)}`;
}

/** «lunes 28 de diciembre al domingo 3 de enero · 2026» (año del lunes; si cambia, «2026/27»). */
function rangoSemana(resetUnix) {
  const lunes = new Date(Math.floor(resetUnix) * 1000);
  const domingo = new Date(lunes.getTime() + 6 * 86_400_000);
  const f = (d) => new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ_AR, weekday: 'long', day: 'numeric', month: 'long',
  }).format(d).replace(',', '');
  const y1 = new Intl.DateTimeFormat('es-AR', { timeZone: TZ_AR, year: 'numeric' }).format(lunes);
  const y2 = new Intl.DateTimeFormat('es-AR', { timeZone: TZ_AR, year: 'numeric' }).format(domingo);
  const anio = y1 === y2 ? y1 : `${y1}/${y2.slice(-2)}`;
  return `${f(lunes)} al ${f(domingo)} · ${anio}`;
}

/** Fecha larga en Argentina (para «Se cierra la semana»). */
function fechaHeaderAR(unixSeconds) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ_AR, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(Math.floor(unixSeconds) * 1000));
}

/** Próximo día de semana a una hora UTC. */
function nextWeekdayAt(from, weekDay, hour, minute) {
  const start = new Date(from.getTime());
  for (let i = 0; i < 8; i += 1) {
    const candidate = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i, hour, minute, 0));
    if (candidate.getUTCDay() === weekDay && candidate.getTime() >= start.getTime()) return candidate;
  }
  throw new Error('No se encontró el próximo día pedido');
}

/** ¿Está activo el festival en la fecha dada? */
function festivalActivo(data, at) {
  const day = Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  return data.festivales.festivales.some((festival) => day <= new Date(`${festival.fin}T23:59:59.999Z`).getTime());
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
    const url = iconos[clave]?.url;
    if (!url && resultado.includes(marcador)) throw new Error(`Falta el ícono «${clave}» en datos/iconos.json`);
    resultado = resultado.replace(new RegExp(marcador, 'g'), esc(url ?? ''));
  }
  return resultado;
}

/** Chips de horario del reset; 🇦🇷🇨🇱 juntos (y resaltados) si tienen la misma hora. */
function generarChips(resetUnix) {
  const ar = chipHora(resetUnix, TZ_AR);
  const cl = chipHora(resetUnix, 'America/Santiago');
  const chip = (bandera, hora, base = false) =>
    `<div class="chip${base ? ' base' : ''}"><span class="p">${bandera}</span><span class="h">${hora}</span></div>`;
  const chips = [
    chip('🇺🇸', chipHora(resetUnix, 'America/Los_Angeles')),
    chip('🇲🇽', chipHora(resetUnix, 'America/Mexico_City')),
    chip('🇨🇴', chipHora(resetUnix, 'America/Bogota')),
    ...(ar === cl ? [chip('🇦🇷🇨🇱', ar, true)] : [chip('🇦🇷', ar, true), chip('🇨🇱', cl)]),
    chip('🇪🇸', chipHora(resetUnix, 'Europe/Madrid')),
  ];
  return `<div class="chips">\n      ${chips.join('\n      ')}\n    </div>`;
}

/** «EU vie 15:00 · NA vie 23:00 (hora 🇦🇷)» con los horarios reales. */
function generarTextoMvm(scheduled) {
  const eu = Math.floor(nextWeekdayAt(scheduled, 5, 18, 0).getTime() / 1000);
  const na = Math.floor(nextWeekdayAt(scheduled, 6, 2, 0).getTime() / 1000);
  return `EU ${diaHoraAR(eu)} · NA ${diaHoraAR(na)} (hora 🇦🇷)`;
}

function resetDe(scheduledAt) {
  const s = new Date(scheduledAt);
  return Math.floor(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate(), 7, 30, 0) / 1000);
}

/** Arma el HTML del póster «Semana nueva» usando la plantilla aprobada. */
function armarPosterSemanaNueva(scheduledAt, data) {
  let html = leerPlantilla('semana-nueva.html');
  const scheduled = new Date(scheduledAt);
  const resetUnix = resetDe(scheduled);

  // 1) Festival: se quita ANTES de reemplazar íconos (usa su marcador para ubicarse).
  if (!festivalActivo(data, scheduled)) {
    html = reemplazar(
      html,
      /\s*<div class="card tur"><div class="top"><img class="icono" src="ICONO_FESTIVAL"[\s\S]*?<\/p><\/div>/,
      '',
      'tarjeta Wintersday',
    );
  }

  // 2) Íconos.
  html = reemplazarIconos(html, data.iconos.iconos);

  // 3) Fechas de la semana.
  html = reemplazar(html, 'lunes 4 al domingo 10 de enero · 2027', rangoSemana(resetUnix), 'fechas de ejemplo');

  // 4) Chips: el bloque entero (cada chip termina en </span></div>).
  html = reemplazar(
    html,
    /<div class="chips">(?:\s*<div class="chip[^"]*">[\s\S]*?<\/span><\/div>)+\s*<\/div>/,
    generarChips(resetUnix),
    'bloque de chips',
  );

  // 5) MvM.
  html = reemplazar(html, 'EU vie 15:00 · NA vie 23:00 (hora 🇦🇷)', generarTextoMvm(scheduled), 'texto MvM de ejemplo');

  return html;
}

/** Genera el HTML de las 3 tarjetas de weekly-close. */
function generarTarjetasCierra(data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-close');
  if (!semana) return '';
  const iconos = data.iconos.iconos;
  const iconoPorId = { reclamar: 'trefebol-mistico', tiempo: 'reconocimiento-astral', gastar: 'moneda-mistica' };
  return semana.secciones.map((seccion) => {
    const url = iconos[iconoPorId[seccion.id]]?.url ?? '';
    const colorClass = seccion.id === 'gastar' ? 'amb' : 'vio';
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

/** Arma el HTML del póster «Se cierra la semana» usando la plantilla. */
function armarPosterSemanaCerrada(scheduledAt, data) {
  let html = leerPlantilla('semana-cierra.html');
  const resetUnix = resetDe(scheduledAt);
  html = html.replace('RESET_Fecha_AR', fechaHeaderAR(resetUnix));
  html = html.replace('RESET_Hora_AR', chipHora(resetUnix, TZ_AR));
  html = html.replace('TARJETAS_WEEKLY_CLOSE', generarTarjetasCierra(data));
  return html;
}

export { armarPosterSemanaNueva, armarPosterSemanaCerrada, generarChips, generarTextoMvm, rangoSemana };
