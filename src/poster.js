/**
 * Póster «Semana nueva» y «Se cierra la semana» — genera HTML 1200x1500.
 * Diseño basado en la plantilla aprobada por Pablo (shiruvana-identidad).
 * Paleta: ámbar #E8B34B (economía), violeta #9B82FF (PvE), turquesa #2EC4B6 (cuenta/MvM/festival).
 * Los textos vienen de datos/*.json y los horarios se calculan con flagRow.
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ANCHO = 1200;
export const ALTO = 1500;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function leer(file) {
  const fs = require('node:fs');
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'datos', file), 'utf8'));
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

/** URL de imagen de Shiruna (raw de PabloSnchz/shiruvana). */
function shirunaImagen(cuerpo) {
  return `https://raw.githubusercontent.com/PabloSnchz/shiruvana/main/assets/shiruvana/${cuerpo}.webp`;
}

/** Arma el HTML del póster «Semana nueva». */
export function armarPosterSemanaNueva(scheduledAt, data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-new');
  const iconos = data.iconos.iconos;

  const scheduled = new Date(scheduledAt);
  const reset = new Date(
    Date.UTC(scheduled.getUTCFullYear(), scheduled.getUTCMonth(), scheduled.getUTCDate(), 7, 30, 0),
  );
  const resetUnix = Math.floor(reset.getTime() / 1000);

  const eu = nextWeekdayAtForPoster(scheduled, 5, 18, 0);
  const na = nextWeekdayAtForPoster(scheduled, 6, 2, 0);
  const euUnix = Math.floor(eu.getTime() / 1000);
  const naUnix = Math.floor(na.getTime() / 1000);

  const icono = (key) => {
    const i = iconos[key];
    return i ? `<img src="${esc(i.url)}" alt="${esc(key)}" width="32" height="32">` : '';
  };

  const secciones = semana.secciones
    .filter((seccion) => includeSectionForPoster(seccion, data, scheduled) && seccion.id !== 'tokens-suministrador')
    .map((seccion) => {
      let valor = seccion.texto;
      if (seccion.id === 'mvm') {
        valor = `Reset de enfrentamientos: EU ${flagRowForPoster(euUnix)} ${eu.getUTCHours().toString().padStart(2, '0')}:${eu.getUTCMinutes().toString().padStart(2, '0')} UTC · NA ${flagRowForPoster(naUnix)} ${na.getUTCHours().toString().padStart(2, '0')}:${na.getUTCMinutes().toString().padStart(2, '0')} UTC. Se reinician los logros semanales con Transcendent Chests.`;
      }
      return `
        <div class="seccion">
          <div class="icono">${icono(seccion.id)}</div>
          <div class="texto"><strong>${esc(seccion.titulo)}:</strong> ${esc(valor)}</div>
        </div>`;
    }).join('');

  const ciudadela = '[&BKgDAAA=]';
  const leon = '[&BAwEAAA=]';
  const menosRentables = 'Profundidades [&BMwHAAA=] · Áurico [&BNYHAAA=] · Verdeante [&BN4HAAA=] · Caledon [&BLsEAAA=] · Rata Sum [&BLYEAAA=] · Hoelbrak [&BIYDAAA=] · Linde [&BP4EAAA=]';

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Póster Semana nueva</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Noto Sans', sans-serif;
    background: #0b0e14;
    color: #e8e8e8;
    width: ${ANCHO}px;
    height: ${ALTO}px;
    overflow: hidden;
  }
  .canvas {
    width: 100%;
    height: 100%;
    padding: 40px;
    background: linear-gradient(180deg, #121826 0%, #0a0d14 100%);
    border: 8px solid #2a3547;
    position: relative;
  }
  .shiruna {
    position: absolute;
    top: 30px;
    right: 30px;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    overflow: hidden;
    border: 4px solid #E8B34B;
  }
  .shiruna img { width: 100%; height: 100%; object-fit: cover; }
  h1 {
    font-size: 56px;
    color: #E8B34B;
    margin-bottom: 24px;
    text-transform: uppercase;
    letter-spacing: 2px;
  }
  .reset {
    font-size: 22px;
    margin-bottom: 32px;
    color: #b9c2cf;
  }
  .secciones {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-bottom: 32px;
  }
  .seccion {
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 10px;
    padding: 16px;
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }
  .seccion .icono { flex-shrink: 0; }
  .seccion .texto strong {
    color: #E8B34B;
    display: block;
    margin-bottom: 4px;
    font-size: 17px;
  }
  .seccion .texto span { font-size: 15px; line-height: 1.4; }
  .seccion.pve { border-color: #9B82FF; }
  .seccion.pve .texto strong { color: #9B82FF; }
  .seccion.cuenta { border-color: #2EC4B6; }
  .seccion.cuenta .texto strong { color: #2EC4B6; }
  .tokens {
    margin-top: 32px;
    background: rgba(232,179,75,0.1);
    border: 1px solid #E8B34B;
    border-radius: 10px;
    padding: 20px;
  }
  .tokens h3 { color: #E8B34B; font-size: 19px; margin-bottom: 12px; }
  .tokens .fila { font-size: 15px; margin-bottom: 8px; line-height: 1.4; }
  .tokens .copiable {
    font-family: 'Courier New', monospace;
    color: #9fd3f7;
    background: rgba(0,0,0,0.4);
    padding: 2px 6px;
    border-radius: 4px;
  }
  .footer {
    margin-top: 32px;
    font-size: 11px;
    color: #6b7280;
    border-top: 1px solid rgba(255,255,255,0.1);
    padding-top: 16px;
    line-height: 1.4;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="shiruna"><img src="${esc(shirunaImagen('cuerpo-senala'))}" alt="Shiruna"></div>
    <h1>Semana nueva</h1>
    <div class="reset">
      Reset semanal: ${fechaAR(resetUnix)}
    </div>
    <div class="secciones">${secciones}</div>
    <div class="tokens">
      <h3>🪙 Tokens de suministrador (por semana)</h3>
      <div class="fila"><strong>Ciudadela Negra</strong> <span class="copiable">[&BKgDAAA=]</span> — 7 por Esquirla de Obsidiana</div>
      <div class="fila"><strong>Arco del León</strong> <span class="copiable">[&BAwEAAA=]</span> — 7 por Piedra de la Forja Mística</div>
      <div class="fila" style="margin-top:8px; font-size:13px; color:#aab2c2;">Menos rentables: ${menosRentables}</div>
    </div>
    <div class="footer">
      Avisos GW2 · Gato Negro — © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.
    </div>
  </div>
</body>
</html>`;
}

/** Arma el HTML del póster «Se cierra la semana». */
export function armarPosterSemanaCerrada(scheduledAt, data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-close');
  const iconos = data.iconos.iconos;

  const scheduled = new Date(scheduledAt);
  const reset = new Date(
    Date.UTC(scheduled.getUTCFullYear(), scheduled.getUTCMonth(), scheduled.getUTCDate(), 7, 30, 0),
  );
  const resetUnix = Math.floor(reset.getTime() / 1000);

  const icono = (key) => {
    const i = iconos[key];
    return i ? `<img src="${esc(i.url)}" alt="${esc(key)}" width="32" height="32">` : '';
  };

  const secciones = semana.secciones.map((seccion) => {
    return `
      <div class="seccion">
        <div class="icono">${icono(seccion.id)}</div>
        <div class="texto"><strong>${esc(seccion.titulo)}:</strong> ${esc(seccion.texto)}</div>
      </div>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Póster Se cierra la semana</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Noto Sans', sans-serif;
    background: #0b0e14;
    color: #e8e8e8;
    width: ${ANCHO}px;
    height: ${ALTO}px;
    overflow: hidden;
  }
  .canvas {
    width: 100%;
    height: 100%;
    padding: 40px;
    background: linear-gradient(180deg, #121826 0%, #0a0d14 100%);
    border: 8px solid #2a3547;
    position: relative;
  }
  .shiruna {
    position: absolute;
    top: 30px;
    right: 30px;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    overflow: hidden;
    border: 4px solid #9B82FF;
  }
  .shiruna img { width: 100%; height: 100%; object-fit: cover; }
  h1 {
    font-size: 56px;
    color: #9B82FF;
    margin-bottom: 24px;
    text-transform: uppercase;
    letter-spacing: 2px;
  }
  .reset {
    font-size: 22px;
    margin-bottom: 32px;
    color: #b9c2cf;
  }
  .secciones {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-bottom: 32px;
  }
  .seccion {
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 10px;
    padding: 16px;
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }
  .seccion .icono { flex-shrink: 0; }
  .seccion .texto strong {
    color: #9B82FF;
    display: block;
    margin-bottom: 4px;
    font-size: 17px;
  }
  .seccion .texto span { font-size: 15px; line-height: 1.4; }
  .footer {
    margin-top: 32px;
    font-size: 11px;
    color: #6b7280;
    border-top: 1px solid rgba(255,255,255,0.1);
    padding-top: 16px;
    line-height: 1.4;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="shiruna"><img src="${esc(shirunaImagen('cuerpo-pensando'))}" alt="Shiruna"></div>
    <h1>Se cierra la semana</h1>
    <div class="reset">
      Última noche de la semana · ${fechaAR(resetUnix)}
    </div>
    <div class="secciones">${secciones}</div>
    <div class="footer">
      Avisos GW2 · Gato Negro — © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.
    </div>
  </div>
</body>
</html>`;
}

/** Calcula el próximo día de semana a una hora UTC (sin depender de zoneinfo). */
function nextWeekdayAtForPoster(from, weekDay, hour, minute) {
  const start = new Date(from.getTime());
  for (let i = 0; i < 8; i += 1) {
    const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i));
    const candidate = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour, minute, 0));
    if (candidate.getUTCDay() === weekDay && candidate.getTime() >= start.getTime()) return candidate;
  }
  throw new Error('No se encontró el próximo día pedido');
}

function includeSectionForPoster(section, data, at) {
  if (section.id === 'festival') {
    const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
    return data.festivales.festivales.some((festival) => {
      const end = new Date(`${festival.fin}T23:59:59.999Z`).getTime();
      return day.getTime() <= end;
    });
  }
  return true;
}

function flagRowForPoster(unixSeconds) {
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
