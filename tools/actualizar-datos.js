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
  fuente: 'https://wiki.guildwars2.com/wiki/Server_reset y la pagina de Mystic Clover',
  semanas: [
    {
      id: 'weekly-new',
      resets: { eu: 'Viernes 18:00', na: 'Sábado 02:00' },
      secciones: [
        {
          id: 'wizards-vault',
          emoji: '🔮',
          titulo: "Wizard's Vault",
          texto: 'Objetivos y recompensas semanales nuevos.',
        },
        {
          id: 'raids',
          emoji: '🐉',
          titulo: 'Raids',
          texto: 'Se reinician los logros de alas y encuentros que dan Magnetite Shards extra.',
        },
        {
          id: 'convergences',
          emoji: '🌀',
          titulo: 'Convergences',
          texto: 'Logros semanales de Outer Nayos, Mount Balrior y Nexus of Eternity (normal y modo desafío).',
        },
        {
          id: 'fractales',
          emoji: '🌀',
          titulo: 'Fractales',
          texto: "Se reinician los logros Fractal Fighter (Fractal Fighter's Cache + 2 de oro).",
        },
        {
          id: 'rift-hunting',
          emoji: '🧭',
          titulo: 'Rift Hunting',
          texto: 'Logros de Incursions (Kryptis Rift Extractions) y rotan los 3 mapas con grietas activas.',
        },
        {
          id: 'misiones-clan',
          emoji: '🏰',
          titulo: 'Misiones del Clan',
          texto: 'Nuevas misiones aleatorias y recompensas para el Clan.',
        },
        {
          id: 'jade-treasure',
          emoji: '🐲',
          titulo: 'End of Dragons',
          texto: 'Jade Treasure Recovery: Seitung Province, New Kaineng City, The Echovald Wilds y Dragon\'s End.',
        },
        {
          id: 'treboles-misticos',
          emoji: '🛒',
          titulo: 'Tréboles místicos (por semana)',
          texto: 'BUY-4373 (fractales) 10 · Manfred Njallson (raids) 15 · Vendedor de liga PvP 5 · Dugan (MvM) 5 · Miyani y asistentes de la Forja 10 en total',
        },
        {
          id: 'otros-vendedores',
          emoji: '🛒',
          titulo: 'Otros vendedores',
          texto: 'Manfred Njallson: Moneda mística 10 · Leivas (Arborstone): 5 Antique Summoning Stones · Gharr Leadclaw: 42 Astral Fluctuating Mass · Dive Master Astora: 10 Ornate Rusted Keys · Corazones de Janthir: 7 Shard of Lowland Shores, 7 Shard of Janthir Syntris, 20 Shard of Mistburned Barrens · Myung-Hee: estatuillas de jade · Se renuevan Refiners del homestead y Faction Provisioners',
        },
        {
          id: 'mvm',
          emoji: '⚔️',
          titulo: 'MvM',
          texto: 'Reset de enfrentamientos: EU [banderas] <t:..:F> · NA [banderas] <t:..:F>. Se reinician los logros semanales con Transcendent Chests.',
        },
        {
          id: 'festival',
          emoji: '🎄',
          titulo: 'Wintersday',
          texto: 'Logro semanal «Wintersday Festivities». El festival termina el 5 de enero.',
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
          texto: 'Raids, Fractales, Convergences, Rift Hunting y Jade Treasure Recovery.',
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
      id: 'dugan-mvm',
      nombre: 'Dugan',
      texto: 'MvM',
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