/**
 * Posts de Instagram (@pablin.schez) — HTML de cada slide en 1080 x 1350 (4:5).
 *
 * Mismo estilo que el póster de Discord (plantillas/semana-nueva.html): paleta de
 * La Guarida, cards con borde de color, figura de Shiruvana y marca Gato Negro.
 * Instagram solo acepta JPEG entre 4:5 y 1.91:1: por eso 1080x1350 y no el
 * 1200x1620 del póster. El workflow instagram.yml pasa cada HTML a PNG con
 * Chrome y después a JPEG (tools/a_jpeg.py).
 *
 * Todo el texto configurable vive en datos/ig.json. Acá solo hay estructura.
 */

import { generarChips, generarTextoMvm, rangoSemana } from './poster.js';

export const ANCHO = 1080;
export const ALTO = 1350;
const FIGURA = 'https://raw.githubusercontent.com/PabloSnchz/shiruvana/main/assets/shiruvana/cuerpo-senala.webp';
const TZ_AR = 'America/Argentina/Buenos_Aires';

export function esc(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const CSS = `
  :root {
    --bg: #0D0C12; --panel: #18161F; --line: #343044;
    --txt: #ECE8F2; --dim: #968FA5; --sub: #CDC8D7;
    --amb: #E8B34B; --vio: #9B82FF; --tur: #2EC4B6;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${ANCHO}px; height: ${ALTO}px; overflow: hidden; }
  body {
    font-family: "DejaVu Sans", "Noto Sans", "Noto Color Emoji", sans-serif;
    color: var(--txt);
    background:
      radial-gradient(520px 380px at 900px 110px, rgba(88, 64, 190, .55), transparent 70%),
      radial-gradient(460px 320px at 60px 30px, rgba(120, 88, 24, .45), transparent 70%),
      var(--bg);
    padding: 48px 56px 40px;
    position: relative;
    display: flex; flex-direction: column;
  }
  .serif { font-family: "DejaVu Serif", "Noto Serif", serif; }
  .head { display: flex; gap: 20px; align-items: center; position: relative; z-index: 2; }
  .gato { width: 92px; height: 92px; flex: none; }
  .marca { color: var(--amb); font-weight: 700; font-size: 21px; letter-spacing: .5px; }
  .titulo { font-size: 56px; font-weight: 700; line-height: 1.05; }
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
  .card { position: relative; background: var(--panel); border: 1px solid var(--line); border-radius: 16px;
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
`;

const GATO = `<svg class="gato" viewBox="0 0 32 32" role="img" aria-label="Gato Negro">
      <rect x="1" y="1" width="30" height="30" rx="8" fill="#232A3A" stroke="#7B5CFF"/>
      <path d="M8 25V12l3-5 3 4h4l3-4 3 5v13c0 1-1 2-2 2H10c-1 0-2-1-2-2z" fill="#0F1117"/>
      <ellipse cx="13" cy="17" rx="1.6" ry="2.2" fill="#F2B94B"/>
      <ellipse cx="19" cy="17" rx="1.6" ry="2.2" fill="#F2B94B"/>
    </svg>`;

const LEGAL = '© ArenaNet LLC. All rights reserved. NCSOFT, ArenaNet, Guild Wars, Guild Wars 2, GW2 and all associated logos, designs, and composite marks are trademarks or registered trademarks of NCSOFT Corporation. Contenido de fans, no oficial.';

function pagina(cuerpo, { figura = true } = {}) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<style>${CSS}</style>
</head>
<body>
${figura ? `  <img class="shiru" src="${FIGURA}" alt="">\n` : ''}${cuerpo}
</body>
</html>
`;
}

function cabecera(titulo, fechas) {
  return `  <header class="head">
    ${GATO}
    <div>
      <div class="marca">GATO NEGRO · GW2</div>
      <div class="titulo serif">${esc(titulo)}</div>
      <div class="fechas">${esc(fechas)}</div>
    </div>
  </header>`;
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

/** HTML del post diario (1 slide). `fractales` puede ser null si la API falló. */
export function slideDiario(fecha, cfg, iconos, fractales) {
  const d = cfg.diario;
  const reset = resetDiario(fecha);
  const fr = fractales && (fractales.t4.length || fractales.recs.length)
    ? `<ul>${fractales.t4.map((n) => `<li>T4 · <b>${esc(n)}</b></li>`).join('')}${fractales.recs.length ? `<li>Recomendados · <b>${fractales.recs.map((n) => `escala ${n}`).join(', ')}</b></li>` : ''}</ul>`
    : '<p>Mirá los del día en el panel de logros (pestaña Diarios).</p>';
  const metas = `<ul>${d.metas.map((m) => `<li><b>${esc(m.nombre)}</b> · ${esc(m.detalle)}</li>`).join('')}</ul>`;

  const cuerpo = `${cabecera('Tareas diarias', fechaDiaria(fecha))}
  <div class="globo" style="left:560px; top:150px"><b>¡Nuevo día en Tyria!</b><span>Esto es lo que se renovó.</span></div>

  <section class="panel" style="width:640px; margin-top:120px">
    <div class="etq">RESET DIARIO</div>
    ${generarChips(reset)}
  </section>

  <section class="grid2" style="margin-top:20px">
    ${card('tur', iconos['wizards-vault']?.url, 'CUENTA', "Wizard's Vault", `<p>${esc(d.wizards_vault)}</p>`)}
    ${card('vio', iconos.fractales?.url, 'PVE', 'Fractales del día', fr)}
  </section>
  <section class="grid2" style="margin-top:18px">
    ${card('vio', iconos.convergences?.url, 'PVE', 'Metas del día', metas)}
    ${card('amb', iconos.raids?.url, 'RECORDATORIO', d.infusion.titulo, `<p>${esc(d.infusion.texto)}</p>`)}
  </section>

  <div style="height:18px"></div>
${bandaBoveda(cfg)}
${pie(cfg, 1, 1)}`;
  return pagina(cuerpo);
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
  <div class="globo" style="left:560px; top:150px"><b>¡Arrancó la semana!</b><span>Deslizá y mirá todo lo que se renovó.</span></div>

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
${pie(cfg, 1, total)}`);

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
${pie(cfg, 2, total)}`, { figura: false });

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
${pie(cfg, 3, total)}`, { figura: false });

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
${pie(cfg, 4, total)}`, { figura: false });

  return [portada, actividades, economia, cierre];
}

function hashtags(cfg) {
  return cfg.hashtags.join(' ');
}

/** Texto (caption) del post diario. Instagram: máx. 2200 caracteres y 30 hashtags. */
export function captionDiario(fecha, cfg, fractales) {
  const d = cfg.diario;
  const lineas = [
    `🗓️ Tareas diarias · ${fechaDiaria(fecha)}`,
    '',
    `✨ Wizard's Vault: ${d.wizards_vault}`,
  ];
  if (fractales?.t4?.length) lineas.push(`🌀 Fractales T4: ${fractales.t4.join(', ')}${fractales.recs.length ? ` · Recomendados: ${fractales.recs.join(', ')}` : ''}`);
  lineas.push(`🐉 Metas: ${d.metas.map((m) => m.nombre).join(' · ')}`);
  lineas.push(`⚔️ ${d.infusion.titulo}: ${d.infusion.texto}`);
  lineas.push('', `💰 ${cfg.boveda.nombre}: ${cfg.boveda.bajada} ${cfg.boveda.llamado}.`, '', hashtags(cfg));
  return lineas.join('\n');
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
    hashtags(cfg),
  ].join('\n');
}

/** Clave para no publicar dos veces el mismo post. */
export function claveDiario(fecha) {
  return `ig-diario:${new Date(resetDiario(fecha) * 1000).toISOString().slice(0, 10)}`;
}

export function claveSemanal(scheduledAt) {
  return `ig-semanal:${new Date(resetSemanal(new Date(scheduledAt)) * 1000).toISOString().slice(0, 10)}`;
}
