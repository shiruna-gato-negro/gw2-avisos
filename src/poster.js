/**
 * Póster «Semana nueva» — genera HTML 1200x1500 listo para convertir a PNG.
 * Los textos vienen de datos/semana.json y los horarios se calculan con flagRow.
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

function normalizar(url) {
  return url;
}

/** Escapa HTML. */
function esc(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Fecha en Argentina con día de la semana abreviado. */
function fechaAR(unix) {
  const d = new Date(Math.floor(unix) * 1000);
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

/** Arma el HTML del póster «Semana nueva». */
function armarPosterSemanaNueva(scheduledAt, data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-new');
  const iconos = data.iconos.iconos;

  const fecha = fechaAR(scheduledAt);

  const icono = (key) => {
    const i = iconos[key];
    return i ? `src="${esc(i.url)}"` : '';
  };

  const secciones = semana.secciones.map((seccion) => {
    return `
      <div class="seccion">
        <div class="icono"><img ${icono(seccion.id)} alt="${esc(seccion.titulo)}"></div>
        <div class="texto"><strong>${esc(seccion.titulo)}:</strong> ${esc(seccion.texto)}</div>
      </div>`;
  }).join('');

  const ciudadela = '`[&BKgDAAA=]`'.replace(/`/g, '\\`');
  const leon = '`[&BAwEAAA=]`'.replace(/`/g, '\\`');
  const menosRentables = 'Profundidades `[&BMwHAAA=]` · Áurico `[&BNYHAAA=]` · Verdeante `[&BN4HAAA=]` · Caledon `[&BLsEAAA=]` · Rata Sum `[&BLYEAAA=]` · Hoelbrak `[&BIYDAAA=]` · Linde `[&BP4EAAA=]`'.replace(/`/g, '\\`');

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
  h1 {
    font-size: 56px;
    color: #C8A24A;
    margin-bottom: 24px;
    text-transform: uppercase;
    letter-spacing: 2px;
  }
  .reset {
    font-size: 22px;
    margin-bottom: 32px;
    color: #b9c2cf;
  }
  .reset .ts {
    font-family: 'Courier New', monospace;
    color: #9fd3f7;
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
  .seccion .icono img {
    width: 40px;
    height: 40px;
    object-fit: contain;
  }
  .seccion .texto strong {
    color: #C8A24A;
    display: block;
    margin-bottom: 4px;
    font-size: 17px;
  }
  .seccion .texto span {
    font-size: 15px;
    line-height: 1.4;
  }
  .tokens {
    margin-top: 32px;
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 10px;
    padding: 20px;
  }
  .tokens h3 {
    color: #C8A24A;
    font-size: 19px;
    margin-bottom: 12px;
  }
  .tokens .copiable {
    font-family: 'Courier New', monospace;
    color: #9fd3f7;
    background: rgba(0,0,0,0.4);
    padding: 2px 6px;
    border-radius: 4px;
  }
  .footer {
    margin-top: 32px;
    font-size: 12px;
    color: #6b7280;
    border-top: 1px solid rgba(255,255,255,0.1);
    padding-top: 16px;
  }
</style>
</head>
<body>
  <div class="canvas">
    <h1>Semana nueva</h1>
    <div class="reset">
      Reset semanal: ${fecha} · <span class="ts">&lt;t:${Math.floor(scheduledAt.getTime()/1000)}:F&gt;</span> (<span class="ts">&lt;t:${Math.floor(scheduledAt.getTime()/1000)}:R&gt;</span>)
    </div>
    <div class="secciones">${secciones}</div>
    <div class="tokens">
      <h3>🪙 Tokens de suministrador (por semana)</h3>
      <div><strong>Ciudadela Negra</strong> <span class="copiable">${ciudadela}</span> — 7 por Esquirla de Obsidiana</div>
      <div><strong>Arco del León</strong> <span class="copiable">${leon}</span> — 7 por Piedra de la Forja Mística</div>
      <div style="margin-top:10px; font-size:13px; color:#aab2c2;">Menos rentables: ${menosRentables}</div>
    </div>
    <div class="footer">
      Avisos GW2 · Gato Negro — © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.
    </div>
  </div>
</body>
</html>`;
}

/** Arma el HTML del póster «Se cierra la semana». */
function armarPosterSemanaCerrada(scheduledAt, data) {
  const semana = data.semana.semanas.find((s) => s.id === 'weekly-close');
  const iconos = data.iconos.iconos;

  const fecha = fechaAR(scheduledAt);

  const icono = (key) => {
    const i = iconos[key];
    return i ? `src="${esc(i.url)}"` : '';
  };

  const secciones = semana.secciones.map((seccion) => {
    return `
      <div class="seccion">
        <div class="icono"><img ${icono(seccion.id)} alt="${esc(seccion.titulo)}"></div>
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
  h1 {
    font-size: 56px;
    color: #5B4B8A;
    margin-bottom: 24px;
    text-transform: uppercase;
    letter-spacing: 2px;
  }
  .reset {
    font-size: 22px;
    margin-bottom: 32px;
    color: #b9c2cf;
  }
  .reset .ts {
    font-family: 'Courier New', monospace;
    color: #9fd3f7;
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
  .seccion .icono img {
    width: 40px;
    height: 40px;
    object-fit: contain;
  }
  .seccion .texto strong {
    color: #5B4B8A;
    display: block;
    margin-bottom: 4px;
    font-size: 17px;
  }
  .seccion .texto span {
    font-size: 15px;
    line-height: 1.4;
  }
  .footer {
    margin-top: 32px;
    font-size: 12px;
    color: #6b7280;
    border-top: 1px solid rgba(255,255,255,0.1);
    padding-top: 16px;
  }
</style>
</head>
<body>
  <div class="canvas">
    <h1>Se cierra la semana</h1>
    <div class="reset">
      Última noche de la semana · ${fecha} · <span class="ts">&lt;t:${Math.floor(scheduledAt.getTime()/1000)}:F&gt;</span> (<span class="ts">&lt;t:${Math.floor(scheduledAt.getTime()/1000)}:R&gt;</span>)
    </div>
    <div class="secciones">${secciones}</div>
    <div class="footer">
      Avisos GW2 · Gato Negro — © ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2, Heart of Thorns, Path of Fire, End of Dragons, Secrets of the Obscure, Janthir Wilds, Visions of Eternity, and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. All other trademarks are the property of their respective owners.
    </div>
  </div>
</body>
</html>`;
}

export { armarPosterSemanaNueva as armarPoster, armarPosterSemanaCerrada };
