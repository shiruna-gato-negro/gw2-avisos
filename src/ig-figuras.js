/**
 * Figuras de los posts de Instagram — rotan para que no salga siempre la misma.
 *
 * Alternan por día entre Shiruvana (la de Copilot) y la Shiruvana local, y dentro de
 * cada una rota la pose. El «salto» separa los distintos posts del mismo día (la
 * historia y el post del feed no repiten figura). Todas viven en el repo público
 * PabloSnchz/shiruvana (WebP con fondo negro: tools/recortar_figura.py lo quita).
 */

export const BASE_FIGURAS = 'https://raw.githubusercontent.com/PabloSnchz/shiruvana/main/assets/shiruvana/';

export const FIGURAS = {
  shiruvana: [
    'cuerpo-senala', 'cuerpo-presenta', 'cuerpo-saluda', 'cuerpo-festeja',
    'cuerpo-pensando', 'cuerpo-camina', 'vestuario-tyria', 'vestuario-streamer',
  ],
  local: ['local-espera', 'local-festeja', 'local-trabaja', 'local-trabaja-sentada'],
};

/** Saltos por tipo de post: el mismo día, cada tipo arranca en otro lugar de la rotación. */
export const SALTO = { historia: 0, semanal: 3, guia: 1, clan: 1, boveda: 1 };

/** Número de día UTC (días desde 1970-01-01). */
export function numeroDeDia(fecha) {
  return Math.floor(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()) / 86_400_000);
}

/** { quien: 'shiruvana' | 'local', pose, url } para la fecha y el tipo de post. */
export function elegirFigura(fecha, tipo = 'historia') {
  const n = numeroDeDia(fecha) + (SALTO[tipo] ?? 0);
  const quien = n % 2 === 0 ? 'shiruvana' : 'local';
  const lista = FIGURAS[quien];
  const pose = lista[Math.floor(n / 2) % lista.length];
  return { quien, pose, url: `${BASE_FIGURAS}${pose}.webp` };
}
