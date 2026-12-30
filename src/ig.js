/**
 * Instagram (@pablin.schez) — HTML de cada imagen. Plan IG-2 (Pablo, 2026-12-30):
 *
 *   historia (todos los días)  1080 x 1920 · tareas diarias (efímera: 24 h)
 *   semanal  (lunes)           1080 x 1350 · carrusel de 4 «Semana nueva»
 *   guia     (miércoles)       1080 x 1350 · un tema distinto por semana (datos/ig.json guias)
 *   clan     (viernes)         1080 x 1350 · agenda del clan (datos/clan.json) + MvM
 *   boveda   (sábado)          1080 x 1350 · una función de La Bóveda por semana
 *
 * Mismo estilo que el póster de Discord (paleta de La Guarida, cards con borde de color,
 * marca Gato Negro). La figura rota entre Shiruvana y la Shiruvana local (ig-figuras.js).
 * Instagram solo acepta JPEG; el workflow pasa cada HTML a PNG con Chrome y a JPEG.
 * Todo el texto configurable vive en datos/ig.json. Acá solo hay estructura.
 */

import { generarChips, generarTextoMvm, rangoSemana } from './poster.js';
import { elegirFigura } from './ig-figuras.js';

export const ANCHO = 1080;
export const ALTO = 1350;
export const ALTO_HISTORIA = 1920;
const TZ_AR = 'America/Argentina/Buenos_Aires';
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function esc(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function css(ancho, alto) {
  return `
  :root {
    --bg: #0D0C12; --panel: #18161F; --line: #343044;
    --txt: #ECE8F2; --dim: #968FA5; --sub: #CDC8D7;
    --amb: #E8B34B; --vio: #9B82FF; --tur: #2EC4B6;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${ancho}px; height: ${alto}px; overflow: hidden; }
  body {
    font-family: "DejaVu Sans", "Noto Sans", "Noto Color Emoji", sans-serif;
    color: var(--txt);
    background:
      radial-gradient(520px 380px at 900px 110px, rgba(88, 64, 190, .55), transparent 70%),
      radial-gradient(460px 320px at 60px 30px, rgba(120, 88, 24, .45), transparent 70%),
      var(--bg);
    padding: 48px 56px 40px;
    position: relative; isolation: isolate;
    display: flex; flex-direction: column;
  }
  /* Íconos del juego esparcidos de fondo: le sacan lo vacío a la imagen (detrás de todo). */
  .decor { position: absolute; z-index: -1; opacity: .11; filter: saturate(.9) blur(.4px); pointer-events: none; }
  body.historia { padding: 190px 56px 230px; }
  body.historia .shiru { top: 150px; height: 430px; }
  .serif { font-family: "DejaVu Serif", "Noto Serif", serif; }
  .head { display: flex; gap: 20px; align-items: center; position: relative; z-index: 2; }
  .gato { width: 92px; height: 92px; flex: none; }
  .marca { color: var(--amb); font-weight: 700; font-size: 21px; letter-spacing: .5px; }
  .titulo { font-size: 56px; font-weight: 700; line-height: 1.05; max-width: 620px; }
  .titulo.medio { font-size: 48px; }
  .titulo.largo { font-size: 40px; }
  .llena { flex: 1; display: flex; flex-direction: column; }
  .llena > .reparte { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 34px; }
  .destacada.llena > .reparte { justify-content: space-evenly; gap: 24px; }
  /* Insignia redonda con emoji: le da cara a cada ítem. */
  .badge { flex: none; width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center;
           font-size: 32px; line-height: 1; border: 2px solid var(--c, var(--amb));
           background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--c, var(--amb)) 40%, #2A2536), #1B1824 75%);
           box-shadow: 0 0 18px color-mix(in srgb, var(--c, var(--amb)) 30%, transparent); }
  .badge.chica { width: 52px; height: 52px; font-size: 26px; }
  .item .txt { flex: 1; min-width: 0; }
  .ev { display: flex; gap: 16px; align-items: center; }
  /* La Bóveda: función de la semana con el ícono real de la app y la barra de secciones. */
  .feat { padding: 22px 24px; background: linear-gradient(135deg, #2A2112, #1A1610 70%); border: 2px solid var(--amb); }
  .feat-top { display: flex; gap: 22px; align-items: center; }
  .halo { flex: none; width: 104px; height: 104px; border-radius: 50%; display: grid; place-items: center;
          background: radial-gradient(circle, rgba(232,179,75,.40), rgba(232,179,75,.06) 70%); border: 2px solid var(--amb);
          box-shadow: 0 0 30px rgba(232,179,75,.35); }
  .halo img { width: 64px; height: 64px; }
  .feat h3 { color: var(--amb); font-size: 46px; line-height: 1.05; margin-top: 4px; }
  .feat .baj { color: var(--sub); font-size: 21px; margin-top: 6px; }
  .sello { position: absolute; right: -16px; top: -18px; transform: rotate(8deg); background: var(--tur); color: #06221F;
           font-weight: 800; font-size: 19px; letter-spacing: .5px; padding: 9px 16px; border-radius: 12px;
           box-shadow: 0 8px 20px rgba(0,0,0,.45); }
  .destacada .puntos li { display: flex; align-items: center; gap: 18px; }
  .nav-iconos { display: grid; grid-template-columns: repeat(10, 1fr); gap: 6px; margin-top: 14px; }
  .nav-i { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 2px 10px;
           border-radius: 12px; border: 1px solid transparent; font-size: 13px; color: var(--dim); }
  .nav-i img { width: 40px; height: 40px; opacity: .8; }
  .nav-i.activa { background: rgba(232,179,75,.16); border-color: var(--amb); color: var(--amb); font-weight: 700;
                  box-shadow: 0 0 22px rgba(232,179,75,.25); }
  .nav-i.activa img { opacity: 1; width: 48px; height: 48px; }
  body.historia .pila { flex: 1; align-content: space-evenly; }
  /* Guía: cada ítem es un bloque que crece hasta 150 px (con 2-3 ítems no queda hueco; con 5 se achican). */
  .guia > .reparte { gap: 14px; }
  .guia .item { flex: 1 1 0; max-height: 150px; min-height: 0; border-top: 0; padding: 12px 22px; gap: 20px;
                background: #221F2C; border-left: 6px solid var(--c); border-radius: 14px; }
  .guia .item .nom { font-size: 32px; }
  .guia .item .det { font-size: 21px; }
  .guia .item .val { font-size: 32px; }
  .destacada.llena h3 { font-size: 64px; }
  .destacada.llena .baj { font-size: 28px; }
  .destacada .puntos { gap: 18px; margin-top: 0; }
  .destacada .puntos li { font-size: 26px; padding: 18px 24px; }
  .fechas { color: var(--dim); font-size: 21px; margin-top: 6px; }
  .shiru { position: absolute; right: 26px; top: 20px; height: 390px; z-index: 1;
           filter: drop-shadow(0 10px 30px rgba(0,0,0,.6)); }
  .globo { position: absolute; z-index: 2; background: #241E3A; border: 2px solid var(--vio);
           border-radius: 16px; padding: 14px 18px; width: 300px; }
  .globo::after { content: ""; position: absolute; right: -16px; top: 30px;
           border: 9px solid transparent; border-left: 16px solid var(--vio); }
  .globo b { display: block; font-size: 21px; }
  .globo span { color: #CDC6E1; font-size: 18px; }
  .etq { color: var(--amb); font-weight: 700; font-size: 16px; letter-spacing: .5px; }
  .panel { position: relative; z-index: 2; background: var(--panel); border: 1px solid var(--line);
           border-radius: 18px; padding: 18px 24px 20px; }
  .chips { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
  .chip { display: flex; align-items: center; gap: 10px; background: #2C283A; border-radius: 12px; padding: 9px 12px; }
  .chip .p { font-size: 21px; }
  .chip .h { font-size: 20px; font-weight: 700; }
  .chip.base { background: var(--amb); color: #1A1408; }
  .card { position: relative; background: linear-gradient(180deg, #1E1B28, #17151E); border: 1px solid var(--line); border-radius: 16px;
          padding: 24px 22px 20px; overflow: hidden; }
  .card::before { content: ""; position: absolute; inset: 0 0 auto 0; height: 6px; background: var(--c); }
  .card .top { display: flex; gap: 14px; align-items: center; }
  .icono { width: 52px; height: 52px; border-radius: 10px; border: 2px solid var(--c); background: #22202C; padding: 3px; flex: none; }
  .tag { color: var(--c); font-weight: 700; font-size: 13px; letter-spacing: .6px; }
  .card h3 { font-size: 25px; }
  .card p, .card li { color: var(--sub); font-size: 19px; line-height: 1.5; }
  .card p { margin-top: 14px; }
  .card p b, .card li b { color: var(--c); }
  .card ul { list-style: none; margin-top: 12px; }
  .card li::before { content: "▸ "; color: var(--c); }
  .vio { --c: var(--vio); } .tur { --c: var(--tur); } .amb { --c: var(--amb); }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  .pila { display: grid; gap: 18px; }
  .boveda { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: 20px;
            background: #1E1910; border: 2px solid var(--amb); border-radius: 18px; padding: 18px 24px; }
  .boveda h4 { color: var(--amb); font-size: 27px; }
  .boveda p { color: var(--sub); font-size: 17px; margin-top: 4px; }
  .boveda .url { font-family: "DejaVu Sans Mono", monospace; font-size: 15px; color: var(--tur); margin-top: 6px; }
  .boveda .cta { flex: none; background: var(--amb); color: #1A1408; font-weight: 700; font-size: 19px;
                 border-radius: 12px; padding: 12px 18px; }
  .pie { display: flex; justify-content: space-between; color: #6E687D; font-size: 13px; margin-top: 14px; }
  .legal { color: #6E687D; font-size: 10px; line-height: 1.3; margin-top: 6px; }
  .codigo { display: inline-block; margin-top: 12px; font-family: "DejaVu Sans Mono", monospace; font-weight: 700;
            font-size: 18px; color: var(--tur); background: #0E0C0A; border: 1px solid #5A4620; border-radius: 8px; padding: 6px 16px; }
  .fila { display: grid; grid-template-columns: 360px 1fr 48px; align-items: center; gap: 16px; height: 40px; font-size: 19px; }
  .barra { height: 18px; border-radius: 6px; background: #24212E; overflow: hidden; }
  .barra i { display: block; height: 100%; background: var(--amb); border-radius: 6px; }
  .fila .n, .mini .n { color: var(--amb); font-weight: 700; font-size: 21px; }
  .minis { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; }
  .mini { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 56px;
          background: var(--panel); border: 1px solid var(--line); border-left: 5px solid var(--amb);
          border-radius: 12px; padding: 0 16px; font-size: 18px; }
  .mini .n.txt { color: var(--dim); font-size: 13px; letter-spacing: .6px; }
  .desliza { color: var(--vio); font-weight: 700; font-size: 20px; }
  .item { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 16px 0;
          border-top: 1px solid var(--line); }
  .item:first-child { border-top: 0; }
  .item .nom { font-size: 24px; font-weight: 700; }
  .item .det { color: var(--sub); font-size: 18px; margin-top: 4px; }
  .item .val { flex: none; color: var(--c); font-weight: 700; font-size: 26px; }
  .item .codigo { margin-top: 8px; }
  .intro { color: var(--sub); font-size: 21px; line-height: 1.45; margin-bottom: 8px; }
  .consejo { display: flex; gap: 14px; align-items: center; background: #1C1A26; border: 1px dashed var(--c);
             border-radius: 14px; padding: 16px 20px; color: var(--sub); font-size: 19px; line-height: 1.45; }
  .evento { display: grid; grid-template-columns: 1fr; gap: 4px; }
  .evento .dias { color: var(--c); font-weight: 700; font-size: 16px; letter-spacing: .6px; }
  .evento h3 { font-size: 26px; }
  .evento p { margin-top: 4px; font-size: 18px; }
  .evento .chips { margin-top: 10px; }
  .evento .chip { padding: 7px 10px; }
  .evento .chip .h { font-size: 18px; }
  .destacada { text-align: center; padding: 34px 30px; border: 2px solid var(--amb); background: #1E1910; }
  .destacada h3 { color: var(--amb); font-size: 46px; margin-top: 10px; }
  .destacada .baj { font-size: 24px; color: var(--sub); margin-top: 10px; }
  .puntos { list-style: none; margin-top: 22px; display: grid; gap: 14px; text-align: left; }
  .puntos li { background: var(--panel); border: 1px solid var(--line); border-left: 5px solid var(--amb);
               border-radius: 12px; padding: 14px 18px; font-size: 21px; color: var(--txt); }
`;
}

const GATO = `<svg class="gato" viewBox="0 0 32 32" role="img" aria-label="Gato Negro">
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#232A3A" stroke="#7B5CFF"/>
      <path d="M8 25V12l3-5 3 4h4l3-4 3 5v13c0 1-1 2-2 2H10c-1 0-2-1-2-2z" fill="#0F1117"/>
      <ellipse cx="13" cy="17" rx="1.6" ry="2.2" fill="#F2B94B"/>
      <ellipse cx="19" cy="17" rx="1.6" ry="2.2" fill="#F2B94B"/>
    </svg>`;

const LEGAL = '© ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2 and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. Contenido de fans, no oficial.';

/** Posiciones fijas (x, y, tamaño, giro) de los íconos de fondo; se escalan al alto de la imagen. */
const DECOR = [
  [-34, 430, 190, -12], [892, 470, 160, 10], [24, 900, 150, 8], [905, 960, 180, -9],
  [470, 1185, 120, 14], [300, 660, 110, -6], [700, 760, 130, 12],
];
const DECOR_HISTORIA = [[60, 30, 130, -10], [860, 1720, 150, 9], [400, 1770, 110, -14]];

export function decoracion(urls, alto = ALTO) {
  const lista = (urls ?? []).filter(Boolean);
  if (!lista.length) return '';
  const k = alto / ALTO;
  const pos = DECOR.map(([x, y, t, g]) => [x, Math.round(y * k), t, g]).concat(alto > ALTO ? DECOR_HISTORIA : []);
  return pos.map(([x, y, t, g], i) => `  <img class="decor" src="${esc(lista[i % lista.length])}" alt="" style="left:${x}px; top:${y}px; width:${t}px; height:${t}px; transform:rotate(${g}deg)">`).join('\n') + '\n';
}

/** Íconos del juego para el fondo (de datos/iconos.json). */
function iconosFondo(iconos) {
  return ['wizards-vault', 'fractales', 'raids', 'mvm', 'convergences', 'moneda-mistica', 'trefebol-mistico']
    .map((k) => iconos?.[k]?.url).filter(Boolean);
}

/** Página completa. `figura`: URL de la figura (o null). `decor`: íconos de fondo. */
function pagina(cuerpo, { figura = null, alto = ALTO, clase = '', decor = [] } = {}) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>${css(ANCHO, alto)}</style>
</head>
<body${clase ? ` class="${clase}"` : ''}>
${decoracion(decor, alto)}${figura ? `  <img class="shiru" src="${esc(figura)}" alt="">\n` : ''}${cuerpo}
</body>
</html>
`;
}

/** Los títulos largos achican la letra para no meterse debajo de la figura. */
export function tamTitulo(titulo) {
  const n = [...String(titulo)].length;
  if (n > 19) return ' largo';
  if (n > 15) return ' medio';
  return '';
}

function cabecera(titulo, fechas) {
  return `  <header class="head">
    ${GATO}
    <div>
      <div class="marca">GATO NEGRO · GW2</div>
      <div class="titulo serif${tamTitulo(titulo)}">${esc(titulo)}</div>
      <div class="fechas">${esc(fechas)}</div>
    </div>
  </header>`;
}

function globo(titulo, texto, top = 150) {
  return `  <div class="globo" style="left:560px; top:${top}px"><b>${esc(titulo)}</b><span>${esc(texto)}</span></div>`;
}

function card(color, icono, tag, titulo, contenido) {
  return `<div class="card ${color}"><div class="top">${icono ? `<img class="icono" src="${esc(icono)}" alt="">` : ''}<div><div class="tag">${esc(tag)}</div><h3>${esc(titulo)}</h3></div></div>
      ${contenido}</div>`;
}

function bandaBoveda(cfg) {
  const b = cfg.boveda;
  return `  <section class="boveda">
    <div><h4 class="serif">${esc(b.nombre)}</h4><p>${esc(b.bajada)}</p><div class="url">${esc(b.url)}</div></div>
    <div class="cta">${esc(b.llamado)} ↗</div>
  </section>`;
}

function pie(cfg, numero, total) {
  const paginas = total > 1 ? `${numero}/${total}` : '';
  return `  <div class="pie"><span>${esc(cfg.cuenta)} · Avisos GW2 · Gato Negro</span><span>${paginas}</span></div>
  <div class="legal">${esc(LEGAL)}</div>`;
}

/** «miércoles 30 de diciembre» del día UTC que arranca con el reset diario. */
export function fechaDiaria(fecha) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long',
  }).format(fecha).replace(',', '');
}

/** Unix (s) del reset diario (00:00 UTC) del día de `fecha`. */
export function resetDiario(fecha) {
  return Math.floor(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()) / 1000);
}

/** Índice de la semana (desde 1970, lunes a lunes en UTC) para rotar guías y funciones. */
export function numeroDeSemana(fecha) {
  const dias = Math.floor(resetDiario(fecha) / 86_400);
  return Math.floor((dias + 3) / 7); // 1970-01-01 fue jueves: +3 alinea los cortes en lunes
}

/** Elemento que toca esta semana de una lista que rota. */
export function rotar(lista, fecha) {
  if (!lista?.length) throw new Error('Lista vacía: no hay nada para rotar');
  return lista[numeroDeSemana(fecha) % lista.length];
}

/**
 * De los logros diarios de fractales (API, en inglés) saca los T4 y los recomendados.
 * «Daily Tier 4 Aetherblade» → «Aetherblade»; «Daily Recommended Fractal—Scale 25» → 25.
 */
export function parseFractales(logros) {
  const t4 = [];
  const recs = [];
  for (const logro of logros ?? []) {
    const nombre = String(logro?.name ?? '');
    const tier4 = nombre.match(/Tier 4\s+(.+)$/i);
    if (tier4) t4.push(tier4[1].trim());
    const rec = nombre.match(/Recommended.*?Scale\s+(\d+)/i);
    if (rec) recs.push(Number(rec[1]));
  }
  return { t4: [...new Set(t4)], recs: [...new Set(recs)].sort((a, b) => a - b) };
}

function listaFractales(fractales) {
  return fractales && (fractales.t4.length || fractales.recs.length)
    ? `<ul>${fractales.t4.map((n) => `<li>T4 · <b>${esc(n)}</b></li>`).join('')}${fractales.recs.length ? `<li>Recomendados · <b>${fractales.recs.map((n) => `escala ${n}`).join(', ')}</b></li>` : ''}</ul>`
    : '<p>Mirá los del día en el panel de logros (pestaña Diarios).</p>';
}

/** HISTORIA diaria (1080x1920): tareas del día. `fractales` puede ser null si la API falló. */
export function slideHistoria(fecha, cfg, iconos, fractales) {
  const d = cfg.diario;
  const metas = `<ul>${d.metas.map((m) => `<li><b>${esc(m.nombre)}</b> · ${esc(m.detalle)}</li>`).join('')}</ul>`;
  const cuerpo = `${cabecera('Tareas diarias', fechaDiaria(fecha))}
${globo('¡Nuevo día en Tyria!', 'Esto es lo que se renovó.', 300)}

  <section class="panel" style="width:640px; margin-top:120px">
    <div class="etq">RESET DIARIO</div>
    ${generarChips(resetDiario(fecha))}
  </section>

  <section class="pila" style="margin-top:22px">
    ${card('tur', iconos['wizards-vault']?.url, 'CUENTA', "Wizard's Vault", `<p>${esc(d.wizards_vault)}</p>`)}
    ${card('vio', iconos.fractales?.url, 'PVE', 'Fractales del día', listaFractales(fractales))}
    ${card('vio', iconos.convergences?.url, 'PVE', 'Metas del día', metas)}
    ${card('amb', iconos.raids?.url, 'CLAN', d.infusion.titulo, `<p>${esc(d.infusion.texto)}</p>`)}
  </section>

  <div style="height:22px"></div>
${bandaBoveda(cfg)}
${pie(cfg, 1, 1)}`;
  return pagina(cuerpo, { figura: elegirFigura(fecha, 'historia').url, alto: ALTO_HISTORIA, clase: 'historia', decor: iconosFondo(iconos) });
}

/** Texto sugerido para la historia (Instagram no permite caption en historias). */
export function captionHistoria(fecha, cfg, fractales) {
  const lineas = [
    `🗓️ Tareas diarias · ${fechaDiaria(fecha)}`,
    '',
    'Sugerido para la historia:',
    `🔗 Sticker de enlace → https://${cfg.boveda.url}`,
    `🏷️ Mencioná ${cfg.cuenta} o sumá #GW2`,
  ];
  if (fractales?.t4?.length) lineas.push('', `🌀 Fractales T4 de hoy: ${fractales.t4.join(', ')}`);
  return lineas.join('\n');
}

function festivalActivo(data, at) {
  const dia = Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate());
  return (data.festivales?.festivales ?? []).find((f) => dia <= new Date(`${f.fin}T23:59:59.999Z`).getTime()) ?? null;
}

function resetSemanal(scheduledAt) {
  const s = new Date(scheduledAt);
  return Math.floor(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate(), 7, 30, 0) / 1000);
}

/** HTML de las 4 slides del carrusel semanal (lunes, después del reset). */
export function slidesSemanal(scheduledAt, data, cfg) {
  const scheduled = new Date(scheduledAt);
  const reset = resetSemanal(scheduled);
  const ic = data.iconos.iconos;
  const total = 4;
  const festival = festivalActivo(data, scheduled);

  const portada = pagina(`${cabecera('Semana nueva', rangoSemana(reset))}
${globo('¡Arrancó la semana!', 'Deslizá y mirá todo lo que se renovó.')}

  <section class="panel" style="width:640px; margin-top:120px">
    <div class="etq">RESET SEMANAL</div>
    ${generarChips(reset)}
  </section>

  <section class="grid2" style="margin-top:24px">
    ${card('tur', ic['wizards-vault']?.url, 'CUENTA', "Wizard's Vault", '<p>Objetivos y recompensas <b>semanales nuevos</b>.</p>')}
    ${card('vio', ic.raids?.url, 'PVE', 'Raids y fractales', '<p>Encuentros, alas y <b>Fractal Fighter</b> otra vez disponibles.</p>')}
  </section>
  <p class="desliza" style="margin-top:22px">Deslizá → actividades, economía y MvM</p>

${bandaBoveda(cfg)}
${pie(cfg, 1, total)}`, { figura: elegirFigura(scheduled, 'semanal').url, decor: iconosFondo(ic) });

  const actividades = pagina(`${cabecera('Se renovó', 'Actividades semanales · PvE y cuenta')}
  <section class="grid2" style="margin-top:34px">
    ${card('tur', ic['wizards-vault']?.url, 'CUENTA', "Wizard's Vault", '<p>Objetivos y recompensas<br>semanales nuevos.</p>')}
    ${card('vio', ic.raids?.url, 'PVE', 'Raids', '<p>Alas y encuentros:<br><b>Magnetite Shards extra</b></p>')}
    ${card('vio', ic.fractales?.url, 'PVE', 'Fractales', '<p>Fractal Fighter:<br><b>Cache + 2 de oro</b></p>')}
    ${card('vio', ic.convergences?.url, 'PVE', 'Convergences', '<p>Outer Nayos · Mount Balrior<br>Nexus of Eternity (+ desafío)</p>')}
    ${card('vio', ic['rift-hunting']?.url, 'PVE', 'Rift Hunting', '<p>Incursions nuevas y<br><b>3 mapas con grietas</b></p>')}
    ${card('vio', ic['jade-treasure']?.url, 'PVE', 'End of Dragons', '<p>Jade Treasure Recovery<br>en las 4 metas de Cantha</p>')}
  </section>
  <div style="height:22px"></div>
${bandaBoveda(cfg)}
${pie(cfg, 2, total)}`);

  const filas = [
    ['BUY-4373 · fractales', 10], ['Manfred Njallson · raids', 15], ['Vendedor de liga PvP', 5],
    ['Dugan · MvM', 5], ['Miyani y asistentes de la Forja', 10],
  ];
  const minis = [
    ['Moneda mística', '10'], ['Antique Summoning Stones', '5'], ['Astral Fluctuating Mass', '42'],
    ['Ornate Rusted Keys', '10'], ['Shards de Janthir', null], ['Myung-Hee', null],
  ];
  const economia = pagina(`${cabecera('Economía', 'Tokens, tréboles y topes semanales')}
  <section class="panel" style="margin-top:30px; background:#1E1910; border:2px solid var(--amb)">
    <div class="etq">TOKENS DE SUMINISTRADOR · 7 POR SEMANA</div>
    <div class="grid2" style="margin-top:10px">
      <div><h3 class="serif" style="color:var(--amb); font-size:28px">Ciudadela Negra</h3><div style="font-size:18px">por Esquirla de Obsidiana</div><span class="codigo">[&amp;BKgDAAA=]</span></div>
      <div><h3 class="serif" style="color:var(--amb); font-size:28px">Arco del León</h3><div style="font-size:18px">por Piedra de la Forja Mística</div><span class="codigo">[&amp;BAwEAAA=]</span></div>
    </div>
  </section>
  <section class="panel" style="margin-top:18px">
    <div class="etq" style="margin-bottom:8px">TRÉBOLES MÍSTICOS · TOPE SEMANAL</div>
    ${filas.map(([n, v]) => `<div class="fila"><span>${esc(n)}</span><div class="barra"><i style="width:${((v / 15) * 100).toFixed(1)}%"></i></div><span class="n">${v}</span></div>`).join('\n    ')}
  </section>
  <section style="margin-top:18px">
    <div class="etq">TAMBIÉN SE RENUEVA · TOPE SEMANAL</div>
    <div class="minis">
      ${minis.map(([n, v]) => `<div class="mini"><span>${esc(n)}</span>${v ? `<span class="n">${v}</span>` : '<span class="n txt">RENUEVA</span>'}</div>`).join('\n      ')}
    </div>
  </section>
  <div style="height:18px"></div>
${pie(cfg, 3, total)}`);

  const cierre = pagina(`${cabecera('MvM y más', 'Enfrentamientos, festival y tu progreso')}
  <section class="grid2" style="margin-top:34px">
    ${card('tur', ic.mvm?.url, 'MVM', 'Nuevos enfrentamientos', `<p>${esc(generarTextoMvm(scheduled))}<br><b>Transcendent Chests reiniciados</b></p>`)}
    ${festival
    ? card('tur', ic.wintersday?.url, 'FESTIVAL', festival.nombre, `<p>Logro semanal «${esc(festival.logro)}»<br><b>Termina el ${esc(new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(`${festival.fin}T12:00:00Z`)))}</b></p>`)
    : card('amb', ic['moneda-mistica']?.url, 'CONSEJO', 'Antes del domingo', '<p>Cobrá los cofres del Wizard\'s Vault y <b>gastá la Aclamación Astral</b>.</p>')}
  </section>
  <section class="panel" style="margin-top:26px; text-align:center; padding:34px 30px; border:2px solid var(--amb); background:#1E1910">
    <div class="etq">¿CUÁNTO TENÉS PARA GASTAR ESTA SEMANA?</div>
    <h3 class="serif" style="color:var(--amb); font-size:52px; margin-top:12px">${esc(cfg.boveda.nombre)}</h3>
    <p style="font-size:22px; color:var(--sub); margin-top:10px">${esc(cfg.boveda.bajada)}</p>
    <p style="font-family:'DejaVu Sans Mono',monospace; font-size:20px; color:var(--tur); margin-top:14px">${esc(cfg.boveda.url)}</p>
    <div style="display:inline-block; margin-top:20px; background:var(--amb); color:#1A1408; font-weight:700; font-size:22px; border-radius:12px; padding:14px 24px">${esc(cfg.boveda.llamado)} ↗</div>
  </section>
  <div style="height:18px"></div>
${pie(cfg, 4, total)}`);

  return [portada, actividades, economia, cierre];
}

/** POST del miércoles: la guía que toca esta semana (datos/ig.json guias). */
export function slideGuia(fecha, cfg, iconos) {
  const g = rotar(cfg.guias, fecha);
  const items = g.items.map((it) => `<div class="item">${it.emoji ? `<span class="badge">${esc(it.emoji)}</span>` : ''}<div class="txt"><div class="nom">${esc(it.nombre)}</div>${it.detalle ? `<div class="det">${esc(it.detalle)}</div>` : ''}${it.codigo ? `<span class="codigo">${esc(it.codigo)}</span>` : ''}</div>${it.valor ? `<div class="val">${esc(it.valor)}</div>` : ''}</div>`).join('\n      ');
  const cuerpo = `${cabecera(g.titulo, g.subtitulo)}
${globo('Guía de la semana', 'Guardala para tenerla a mano.')}

  <section class="card ${esc(g.color)}" style="margin-top:150px; width:640px">
    <div class="top">${iconos[g.icono]?.url ? `<img class="icono" src="${esc(iconos[g.icono].url)}" alt="">` : ''}<div><div class="tag">${esc(g.tag)}</div><p class="intro" style="margin:4px 0 0">${esc(g.intro)}</p></div></div>
  </section>
  <section class="card guia llena ${esc(g.color)}" style="margin-top:18px">
    <div class="reparte">
      ${items}
    </div>
  </section>
  <div class="consejo ${esc(g.color)}" style="margin-top:18px">💡 ${esc(g.consejo)}</div>

  <div style="height:18px"></div>
${bandaBoveda(cfg)}
${pie(cfg, 1, 1)}`;
  return pagina(cuerpo, { figura: elegirFigura(fecha, 'guia').url, decor: iconosFondo(iconos) });
}

export function captionGuia(fecha, cfg) {
  const g = rotar(cfg.guias, fecha);
  const lineas = [`📘 Guía GW2 · ${g.titulo}`, '', g.intro];
  for (const it of g.items) {
    lineas.push(`${it.emoji ?? '▸'} ${it.nombre}${it.detalle ? ` (${it.detalle})` : ''}${it.valor ? `: ${it.valor}` : ''}${it.codigo ? ` ${it.codigo}` : ''}`);
  }
  lineas.push('', `💡 ${g.consejo}`, '', '💾 Guardala para tenerla a mano.', '', `💰 ${cfg.boveda.nombre}: ${cfg.boveda.bajada} ${cfg.boveda.llamado}.`, '', cfg.hashtags.join(' '));
  return lineas.join('\n');
}

/** Unix (s) de la próxima vez (desde `desde`) que toca un evento del clan, en hora de Argentina (UTC-3). */
export function proximaVez(desde, dias, hora, minuto) {
  for (let i = 0; i < 8; i += 1) {
    // La hora de Argentina es UTC-3 todo el año: el día AR «d» a las hh:mm es d hh+3 en UTC.
    const base = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate() + i, hora + 3, minuto));
    const diaAR = new Date(base.getTime() - 3 * 3_600_000).getUTCDay();
    if (dias.includes(diaAR) && base.getTime() >= desde.getTime()) return Math.floor(base.getTime() / 1000);
  }
  throw new Error('No encontré la próxima fecha del evento del clan');
}

function textoDias(dias) {
  if (dias.length === 7) return 'TODOS LOS DÍAS';
  const orden = [1, 2, 3, 4, 5, 6, 0];
  return orden.filter((d) => dias.includes(d)).map((d) => DIAS_CORTOS[d]).join(' · ').toUpperCase();
}

/** POST del viernes: agenda del clan (datos/clan.json) con horarios por país + MvM. */
export function slideClan(fecha, cfg, clan, iconos) {
  const eventos = clan.recordatorios.map((r, i) => {
    const color = ['tur', 'amb', 'vio', 'tur'][i % 4];
    // La primera card es angosta para no quedar debajo de la figura.
    const ancho = i === 0 ? ' style="width:640px"' : '';
    const emoji = cfg.clan_emojis?.[r.id];
    return `<div class="card evento ${color}"${ancho}><div class="ev">${emoji ? `<span class="badge chica">${esc(emoji)}</span>` : ''}<div><div class="dias">${esc(textoDias(r.dias))}</div><h3>${esc(r.titulo)}</h3></div></div>${generarChips(proximaVez(fecha, r.dias, r.hora, r.minuto))}</div>`;
  }).join('\n    ');
  const cuerpo = `${cabecera('Agenda del clan', 'Gato Negro · esta semana')}
${globo('¡Sumate con el clan!', 'Horarios en tu país.')}

  <section class="pila" style="margin-top:150px">
    ${eventos}
  </section>
  <section class="panel" style="margin-top:18px">
    <div class="etq">MVM · RESET DE ENFRENTAMIENTOS</div>
    <p style="font-size:20px; color:var(--sub); margin-top:8px">${esc(generarTextoMvm(fecha))}</p>
  </section>
  <div style="height:16px"></div>
${pie(cfg, 1, 1)}`;
  return pagina(cuerpo, { figura: elegirFigura(fecha, 'clan').url, decor: iconosFondo(iconos) });
}

export function captionClan(fecha, cfg, clan) {
  const lineas = ['🐈‍⬛ Agenda del clan Gato Negro (hora 🇦🇷🇨🇱)', ''];
  for (const r of clan.recordatorios) {
    lineas.push(`${cfg.clan_emojis?.[r.id] ?? '▸'} ${r.titulo}: ${textoDias(r.dias).toLowerCase()} · ${String(r.hora).padStart(2, '0')}:${String(r.minuto).padStart(2, '0')}`);
    if (r.texto) lineas.push(`   ${r.texto}`);
  }
  lineas.push('', `⚔️ MvM: ${generarTextoMvm(fecha)}`, '', '¿Querés sumarte? Escribinos por mensaje.', '', cfg.hashtags.join(' '));
  return lineas.join('\n');
}

/** Puntos de una función: acepta texto suelto o { emoji, texto }. */
export function puntosDe(f) {
  return (f.puntos ?? []).map((p) => (typeof p === 'string' ? { emoji: '', texto: p } : p));
}

/** URL de un ícono de La Bóveda (sale de la app publicada; se ve igual que en la app). */
function iconoBoveda(b, archivo) {
  return archivo ? `${b.iconos_base ?? ''}${archivo}` : '';
}

/** POST del sábado: una función de La Bóveda por semana, con su ícono y la barra de secciones de la app. */
export function slideBoveda(fecha, cfg) {
  const b = cfg.boveda;
  const f = rotar(b.funciones, fecha);
  const secciones = b.secciones ?? [];
  const sec = secciones.find((s) => s.id === f.seccion);
  const icono = iconoBoveda(b, sec?.icono);
  const puntos = puntosDe(f).map((p) => `<li>${p.emoji ? `<span class="badge chica">${esc(p.emoji)}</span>` : ''}<span>${esc(p.texto)}</span></li>`).join('\n        ');
  const nav = secciones.map((s) => `<div class="nav-i${s.id === f.seccion ? ' activa' : ''}"><img src="${esc(iconoBoveda(b, s.icono))}" alt=""><span>${esc(s.nombre)}</span></div>`).join('\n          ');
  const cuerpo = `${cabecera(b.nombre, 'Tu cuenta de GW2 en un vistazo')}
${globo('¿Ya la probaste?', 'Esta semana te muestro…')}

  <section class="panel feat" style="margin-top:150px; width:640px">
    <div class="feat-top">
      ${icono ? `<span class="halo"><img src="${esc(icono)}" alt=""></span>` : ''}
      <div>
        <div class="etq">FUNCIÓN DE LA SEMANA</div>
        <h3 class="serif">${esc(f.nombre)}</h3>
        <p class="baj">${esc(f.bajada)}</p>
      </div>
    </div>
    <span class="sello">¡GRATIS!</span>
  </section>
  <section class="panel destacada llena" style="margin-top:18px">
    <div class="reparte">
      <ul class="puntos">
        ${puntos}
      </ul>
      ${nav ? `<div>
        <div class="etq">TODO ESTO EN ${esc(b.nombre.toUpperCase())}</div>
        <div class="nav-iconos">
          ${nav}
        </div>
      </div>` : ''}
    </div>
  </section>

  <div style="height:18px"></div>
${bandaBoveda(cfg)}
${pie(cfg, 1, 1)}`;
  const decor = secciones.filter((s) => s.id !== f.seccion).map((s) => iconoBoveda(b, s.icono));
  return pagina(cuerpo, { figura: elegirFigura(fecha, 'boveda').url, decor });
}

export function captionBoveda(fecha, cfg) {
  const b = cfg.boveda;
  const f = rotar(b.funciones, fecha);
  return [
    `💰 ${b.nombre} · ${f.nombre}`,
    '',
    f.bajada,
    ...puntosDe(f).map((p) => `${p.emoji || '▸'} ${p.texto}`),
    '',
    `Gratis, desde el navegador: ${b.url}`,
    `🔗 ${b.llamado}.`,
    '',
    cfg.hashtags.join(' '),
  ].join('\n');
}

/** Texto (caption) del carrusel semanal. */
export function captionSemanal(scheduledAt, data, cfg) {
  const reset = resetSemanal(new Date(scheduledAt));
  return [
    `⚔️ Semana nueva en Guild Wars 2 · ${rangoSemana(reset)}`,
    '',
    'Deslizá 👉 Wizard\'s Vault, raids, fractales, convergences, tokens de suministrador, tréboles místicos y MvM.',
    `🕒 Reset semanal: ${new Intl.DateTimeFormat('es-AR', { timeZone: TZ_AR, weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(reset * 1000))} (hora 🇦🇷)`,
    '',
    `💰 ${cfg.boveda.nombre}: ${cfg.boveda.bajada} ${cfg.boveda.llamado}.`,
    '',
    cfg.hashtags.join(' '),
  ].join('\n');
}

/** Clave para no publicar dos veces el mismo post: «ig-<tipo>:AAAA-MM-DD». */
export function clave(tipo, fecha) {
  return `ig-${tipo}:${new Date(resetDiario(fecha) * 1000).toISOString().slice(0, 10)}`;
}

export function claveSemanal(scheduledAt) {
  return `ig-semanal:${new Date(resetSemanal(new Date(scheduledAt)) * 1000).toISOString().slice(0, 10)}`;
}
