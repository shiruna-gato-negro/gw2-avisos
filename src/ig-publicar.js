/**
 * Entrega de un post de Instagram ya renderizado (slide-N.jpg + caption.txt + meta.json).
 *
 *   node src/ig-publicar.js [--salida=ig-out]
 *
 * 1) Siempre: lo manda al canal privado de Discord (secreto DISCORD_WEBHOOK_IG) con las
 *    imágenes y el texto listo para copiar, marcado como HISTORIA o POST. Así Pablo lo
 *    publica desde la app aunque Meta no esté conectado (camino semiautomático).
 * 2) Si existen IG_TOKEN e IG_USER_ID: además lo publica solo en Instagram por la API
 *    (historia, imagen suelta o carrusel). Las imágenes tienen que estar en una URL pública:
 *    IG_URL_BASE (el workflow usa raw.githubusercontent.com con el SHA del commit).
 *    IG_API_HOST: graph.facebook.com (login con Facebook, por defecto) o graph.instagram.com.
 *
 * Al terminar marca la clave en ig-state.json (IG_STATE) para no repetir el post.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerEstado } from './ig-cli.js';

const MAX_DISCORD = 2000;

const TITULOS = {
  historia: '📱 **HISTORIA** de Instagram lista',
  semanal: '🖼️ **POST** · carrusel semanal listo',
  guia: '🖼️ **POST** · guía de la semana lista',
  clan: '🖼️ **POST** · agenda del clan lista',
  boveda: '🖼️ **POST** · La Bóveda lista',
};

export function archivosDelPost(salida, meta) {
  return Array.from({ length: meta.slides }, (_, i) => path.join(salida, `slide-${i + 1}.jpg`));
}

/** Mensaje para Discord: encabezado + caption en bloque de código (para copiar). */
export function textoDiscord(meta, caption) {
  const historia = meta.formato === 'historia' || meta.tipo === 'historia' || meta.tipo === 'diario';
  const titulo = TITULOS[meta.tipo] ?? (historia ? TITULOS.historia : '🖼️ **POST** de Instagram listo');
  const como = historia
    ? 'Subila como historia (Instagram no deja texto en historias; acá van los stickers sugeridos):'
    : (meta.slides > 1 ? 'Descargá las imágenes en orden y pegá este texto:' : 'Descargá la imagen y pegá este texto:');
  const cabeza = `${titulo} · \`${meta.clave}\`\n${como}\n`;
  const lugar = MAX_DISCORD - cabeza.length - 8;
  const cuerpo = caption.length > lugar ? `${caption.slice(0, lugar - 1)}…` : caption;
  return `${cabeza}\`\`\`\n${cuerpo}\n\`\`\``;
}

export function formularioDiscord(meta, caption, imagenes) {
  const payload = {
    content: textoDiscord(meta, caption),
    attachments: imagenes.map((img, id) => ({ id, filename: path.basename(img.nombre) })),
    allowed_mentions: { parse: [] },
  };
  const form = new FormData();
  form.append('payload_json', JSON.stringify(payload));
  imagenes.forEach((img, i) => form.append(`files[${i}]`, new Blob([img.datos], { type: 'image/jpeg' }), path.basename(img.nombre)));
  return form;
}

export async function enviarDiscord(webhook, meta, caption, imagenes, fetcher = fetch) {
  const url = `${webhook}${webhook.includes('?') ? '&' : '?'}wait=true`;
  const res = await fetcher(url, { method: 'POST', body: formularioDiscord(meta, caption, imagenes) });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Discord respondió ${res.status}${body ? `: ${body.slice(0, 300)}` : ''}`);
  }
  const msg = await res.json().catch(() => null);
  const adjuntos = msg?.attachments?.length ?? 0;
  if (adjuntos !== imagenes.length) throw new Error(`Discord recibió ${adjuntos} de ${imagenes.length} imágenes`);
  return msg.id;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Cliente mínimo de la API de publicación de Instagram (contenedor → estado → publicar). */
export function clienteInstagram({ token, userId, host = 'graph.facebook.com', version = 'v23.0', fetcher = fetch, pausa = esperar }) {
  const base = `https://${host}/${version}`;
  async function llamar(metodo, ruta, params) {
    const qs = new URLSearchParams({ ...params, access_token: token });
    const res = metodo === 'GET'
      ? await fetcher(`${base}/${ruta}?${qs}`)
      : await fetcher(`${base}/${ruta}`, { method: 'POST', body: qs });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(`Instagram ${ruta}: ${json.error?.message ?? res.status}`);
    return json;
  }
  async function listo(id) {
    for (let i = 0; i < 20; i += 1) {
      const { status_code: estado } = await llamar('GET', id, { fields: 'status_code' });
      if (estado === 'FINISHED') return;
      if (estado === 'ERROR' || estado === 'EXPIRED') throw new Error(`Instagram: el contenedor ${id} quedó en ${estado}`);
      await pausa(3000);
    }
    throw new Error(`Instagram: el contenedor ${id} no terminó de procesarse`);
  }
  return {
    async publicar(urls, caption, { historia = false } = {}) {
      let creacion;
      if (historia) {
        // Las historias no llevan caption por la API.
        ({ id: creacion } = await llamar('POST', `${userId}/media`, { image_url: urls[0], media_type: 'STORIES' }));
      } else if (urls.length === 1) {
        ({ id: creacion } = await llamar('POST', `${userId}/media`, { image_url: urls[0], caption }));
      } else {
        const hijos = [];
        for (const url of urls) {
          const { id } = await llamar('POST', `${userId}/media`, { image_url: url, is_carousel_item: 'true' });
          hijos.push(id);
        }
        for (const id of hijos) await listo(id);
        ({ id: creacion } = await llamar('POST', `${userId}/media`, { media_type: 'CAROUSEL', children: hijos.join(','), caption }));
      }
      await listo(creacion);
      const { id } = await llamar('POST', `${userId}/media_publish`, { creation_id: creacion });
      return id;
    },
  };
}

export async function publicar({ salida = 'ig-out', env = process.env, fetcher = fetch, pausa = esperar } = {}) {
  const meta = JSON.parse(fs.readFileSync(path.join(salida, 'meta.json'), 'utf8'));
  const caption = fs.readFileSync(path.join(salida, 'caption.txt'), 'utf8');
  const archivos = archivosDelPost(salida, meta);
  const imagenes = archivos.map((nombre) => {
    if (!fs.existsSync(nombre)) throw new Error(`Falta ${nombre}: el render no generó la imagen. No publico.`);
    const datos = fs.readFileSync(nombre);
    if (datos.length < 10_000) throw new Error(`${nombre} pesa ${datos.length} bytes: render roto. No publico.`);
    return { nombre, datos };
  });

  const resultado = { discord: null, instagram: null };
  const hayIg = Boolean(env.IG_TOKEN && env.IG_USER_ID);
  if (!env.DISCORD_WEBHOOK_IG && !hayIg) throw new Error('Falta DISCORD_WEBHOOK_IG (y no hay IG_TOKEN/IG_USER_ID): no tengo a dónde mandar el post.');

  if (env.DISCORD_WEBHOOK_IG) {
    resultado.discord = await enviarDiscord(env.DISCORD_WEBHOOK_IG, meta, caption, imagenes, fetcher);
    console.log(`Discord: ${meta.formato ?? 'post'} ${meta.clave} enviado (mensaje ${resultado.discord})`);
  }

  // El estado se marca apenas hay una entrega: un fallo de Instagram no repite el envío a Discord.
  const statePath = env.IG_STATE || 'ig-state.json';
  const marcar = () => {
    const estado = leerEstado(statePath);
    estado.published[meta.clave] = { tipo: meta.tipo, entregado: new Date().toISOString(), ...resultado };
    fs.writeFileSync(statePath, `${JSON.stringify(estado, null, 2)}\n`);
  };
  if (resultado.discord) marcar();

  if (hayIg) {
    if (!env.IG_URL_BASE) throw new Error('Falta IG_URL_BASE (URL pública de las imágenes) para publicar en Instagram.');
    const base = env.IG_URL_BASE.replace(/\/?$/, '/');
    const urls = archivos.map((a) => `${base}${path.basename(a)}`);
    const ig = clienteInstagram({
      token: env.IG_TOKEN, userId: env.IG_USER_ID, host: env.IG_API_HOST || undefined, version: env.IG_API_VERSION || undefined, fetcher, pausa,
    });
    resultado.instagram = await ig.publicar(urls, caption, { historia: meta.formato === 'historia' });
    console.log(`Instagram: publicado ${meta.clave} (media ${resultado.instagram})`);
    marcar();
  } else {
    console.log('Instagram: sin IG_TOKEN/IG_USER_ID todavía → solo Discord (publicación manual).');
  }
  return resultado;
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const arg = process.argv.slice(2).find((a) => a.startsWith('--salida='));
  publicar({ salida: arg ? arg.slice(9) : 'ig-out' }).catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  });
}
