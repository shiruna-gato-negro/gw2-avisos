#!/usr/bin/env node
/**
 * Actualiza datos/iconos.json, datos/semana.json y datos/festivales.json.
 *
 * Los íconos salen de la API de Guild Wars 2 con ?lang=es. El contenido semanal
 * y los topes de vendedores están curados acá (vienen de la sección
 * "Weekly reset" de la wiki y del enunciado de la orden). No se corre en Actions:
 * el workflow publica los avisos con estos archivos ya generados.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'datos');
const API = 'https://api.guildwars2.com/v2';
const hoy = new Date().toISOString().slice(0, 10);

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} al consultar ${url}`);
  return response.json();
}

const SEMANA = {
  actualizado: hoy,
  seccion: 'Weekly reset',
  semanas: [
    {
      id: 'weekly-new',
      resets: { eu: 'Viernes 18:00', na: 'Sábado 02:00' },
      secciones: [
        {
          id: 'wizards-vault',
          emoji: '🔮',
          titulo: "Wizard's Vault",
          texto: 'Objetivos y recompensas semanales. Reclamá tus recompensas antes del reset.',
        },
        {
          id: 'raids',
          emoji: '🐉',
          titulo: 'Raids',
          texto: 'Alas y encuentros: recompensas y logros semanales. Las 3 alas y los encuentros están disponibles.',
        },
        {
          id: 'convergences',
          emoji: '🧭',
          titulo: 'Convergences',
          texto: 'Outer Nayos, Mount Balrior y Nexus of Eternity: participá en las Convergencias semanales.',
        },
        {
          id: 'fractal-fighter',
          emoji: '🌀',
          titulo: 'Fractal Fighter',
          texto: 'Completá el nivel 25 para ganar caches y logros semanales.',
        },
        {
          id: 'rift-hunting',
          emoji: '⚔️',
          titulo: 'Rift Hunting',
          texto: 'Incursiones y 3 mapas que rotan: completá las incursiones y las rutas.',
        },
        {
          id: 'misiones-gremio',
          emoji: '🏰',
          titulo: 'Misiones de gremio',
          texto: 'Nuevas misiones aleatorias y recompensas para el gremio.',
        },
        {
          id: 'jade-treasure',
          emoji: '🐲',
          titulo: 'Jade Treasure Recovery',
          texto: "Meta events de End of Dragons: Seitung Province, New Kaineng, Echovald Wilds y Dragon's End.",
        },
        {
          id: 'vendedores',
          emoji: '🛒',
          titulo: 'Vendedores semanales',
          vendedores: true,
        },
        {
          id: 'festival',
          emoji: '🎄',
          titulo: 'Festival',
          texto: 'Wintersday: participá en las actividades y el logro semanal «Wintersday Festivities».',
        },
      ],
    },
    {
      id: 'weekly-close',
      secciones: [
        {
          id: 'reclamar',
          emoji: '🔮',
          titulo: 'Reclamá',
          texto: "Wizard's Vault semanal: objetivos y recompensas antes del reset.",
        },
        {
          id: 'tiempo',
          emoji: '🐉',
          titulo: 'Si te queda tiempo',
          texto: 'Raids, Fractal Fighter, Convergences, Rift Hunting y Jade Treasure Recovery.',
        },
        {
          id: 'gastar',
          emoji: '🛒',
          titulo: 'Gastá antes de que se renueve',
          texto: 'Monedas y tréboles con tope: usalos antes del reset.',
        },
      ],
    },
  ],
  vendedores: [
    {
      id: 'buy-4373',
      nombre: 'BUY-4373',
      texto: 'Trébol místico / fractales',
      tope: 10,
    },
    {
      id: 'manfred-raids',
      nombre: 'Manfred Njallson',
      texto: 'raids',
      tope: 15,
    },
    {
      id: 'liga-pvp',
      nombre: 'Vendedor de liga PvP',
      texto: 'compra',
      tope: 5,
    },
    {
      id: 'dugan-wvw',
      nombre: 'Dugan',
      texto: 'WvW',
      tope: 5,
    },
    {
      id: 'miyani-forja',
      nombre: 'Miyani y asistentes de la Forja',
      texto: 'combinados',
      tope: 10,
    },
    {
      id: 'manfred-moneda',
      nombre: 'Manfred Njallson',
      texto: 'Moneda mística',
      tope: 10,
    },
    {
      id: 'leivas',
      nombre: 'Leivas (Arborstone)',
      texto: 'Antique Summoning Stones',
      tope: 5,
    },
    {
      id: 'gharr',
      nombre: 'Gharr Leadclaw',
      texto: 'Astral Fluctuating Mass',
      tope: 42,
    },
    {
      id: 'dive-master',
      nombre: 'Dive Master Astora',
      texto: 'Ornate Rusted Keys',
      tope: 10,
    },
    {
      id: 'corazones-janthir',
      nombre: 'Corazones de Janthir',
      texto: '7 Shard of Lowland Shores, 7 Shard of Janthir Syntris y 20 Shard of Mistburned Barrens',
      tope: 0,
    },
    {
      id: 'myung-hee',
      nombre: 'Myung-Hee',
      texto: 'estatuillas de jade',
      tope: 0,
    },
    {
      id: 'refiners',
      nombre: 'Refiners del homestead',
      texto: 'renuevan su oferta',
      tope: 0,
    },
    {
      id: 'faction-provisioners',
      nombre: 'Faction Provisioners',
      texto: 'renuevan su oferta',
      tope: 0,
    },
    {
      id: 'dugan',
      nombre: 'Dugan',
      texto: 'renueva sus reabastecimientos',
      tope: 0,
    },
  ],
};

const FESTIVALES = {
  actualizado: hoy,
  festivales: [
    {
      nombre: 'Wintersday',
      fin: '2027-01-05',
      emoji: '🎄',
      logro: 'Wintersday Festivities',
      texto: 'Wintersday: participá en las actividades y el logro semanal «Wintersday Festivities».',
    },
  ],
};

async function main() {
  mkdirSync(DATA, { recursive: true });
  const [clover, coin, astral] = await Promise.all([
    getJson(`${API}/items/19675?lang=es`),
    getJson(`${API}/items/19976?lang=es`),
    getJson(`${API}/currencies/63?lang=es`),
  ]);

  const iconos = {
    actualizado: new Date().toISOString().slice(0, 10),
    iconos: {
      'trefebol-mistico': { id: clover.id, nombre: clover.name, url: clover.icon },
      'moneda-mistica': { id: coin.id, nombre: coin.name, url: coin.icon },
      'reconocimiento-astral': { id: astral.id, nombre: astral.name, url: astral.icon },
    },
  };

  for (const [key, icon] of Object.entries(iconos.iconos)) {
    if (!icon.url.startsWith('https://render.guildwars2.com/')) {
      throw new Error(`Ícono inválido para ${key}: ${icon.url}`);
    }
  }

  // Si Wintersday terminó, no hay festival para mostrar.
  if (new Date() > new Date('2027-01-05T23:59:59.999Z')) {
    FESTIVALES.festivales = [];
  }

  writeFileSync(path.join(DATA, 'iconos.json'), `${JSON.stringify(iconos, null, 2)}\n`, 'utf8');
  writeFileSync(path.join(DATA, 'semana.json'), `${JSON.stringify(SEMANA, null, 2)}\n`, 'utf8');
  writeFileSync(path.join(DATA, 'festivales.json'), `${JSON.stringify(FESTIVALES, null, 2)}\n`, 'utf8');
  console.log('Datos actualizados: datos/iconos.json, datos/semana.json, datos/festivales.json');
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});