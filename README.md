# Avisos GW2

Avisos cortos de Guild Wars 2 para el Discord de Gato Negro. Todo corre en
GitHub Actions: un cron ejecuta un script de Node, sin dependencias, que decide
qué publica según la hora real, arma un embed de Discord y lo manda al webhook
guardado en el secreto `DISCORD_WEBHOOK_AVISOS`.

## Qué publica (AV-1)

| Cuándo (UTC) | Embed |
|---|---|
| Lunes 00:00 | «Se cierra la semana»: 3 fields — Reclamá (Wizard's Vault), Si te queda tiempo (Raids, Fractales, Convergences, Rift Hunting, Jade Treasure Recovery) y Gastá antes de que se renueve (monedas y tréboles con tope). Antes del reset de ese lunes 07:30. |
| Lunes 07:35 | «Semana nueva»: todas las secciones del reset (Wizard's Vault, Raids, Convergences, Fractales, Rift Hunting, Misiones del Clan, End of Dragons, Tréboles místicos (por semana), Otros vendedores, MvM, Wintersday, si hay uno en curso) más el reset semanal con la fila de banderas. |

Las horas del código están en UTC. Los embeds usan marcas de tiempo de Discord
`<t:UNIX:F>` y `<t:UNIX:R>`, así cada jugador ve la hora en su zona.

## Formato de los embeds (v14)

- Un embed por aviso, con color propio: **semana nueva** dorado `#C8A24A`;
  **se cierra la semana** violeta `#5B4B8A`.
- Título con 1 emoji. Las secciones son fields, cada uno con su emoji:
  `🔮` Wizard's Vault · `🐉` Raids · `🧭` Convergences · `🌀` Fractales ·
  `⚔️` Rift Hunting · `🏰` Misiones del Clan · `🐲` Jade Treasure Recovery ·
  `🛒` Vendedores · `🎄` Festival.
- Thumbnail: ícono oficial de la API (`render.guildwars2.com`).
- Footer obligatorio, con el texto completo de ArenaNet
  («Avisos GW2 · Gato Negro — © ArenaNet LLC. ... All other trademarks are the
  property of their respective owners.»).
- Fila de banderas en cada horario con la hora real en 🇺🇸 🇲🇽 🇨🇴 🇦🇷🇨🇱 🇪🇸
  (y separa 🇦🇷 y 🇨🇱 si difieren), calculada con `Intl.DateTimeFormat` y zonas
  reales, más `<t:UNIX:F>` y `<t:UNIX:R>`. Sin separadores «=====» ni
  `@everyone`/`@here`.
- Vocabulario para el público hispano: «clan», «MvM», Fractales, Jefes Mundiales,
  Raids (nunca «gremio» ni «WvW»).
- `validateMessage` valida el embed (no texto): sin pings, footer exacto, solo
  los emojis de la lista y los límites. Si algo falla, no se publica.

## Datos

Los datos viven en `datos/` y los genera `tools/actualizar-datos.js` (lo corre
yo, no el Action):

- `datos/iconos.json`: íconos y nombres en español de Trébol místico (19675),
  Moneda mística (19976) y Reconocimiento astral / Wizard's Vault (63), con la
  API `?lang=es`. Toda URL empieza con `https://render.guildwars2.com/`.
- `datos/semana.json`: el contenido de la sección «Weekly reset» (Wiki
  `Server_reset`) y los vendedores con topes. Fuente de los textos:
  https://wiki.guildwars2.com/wiki/Server_reset y la página de Mystic Clover.
- `datos/festivales.json`: el festival en curso y su fin. Hoy Wintersday hasta
  2027-01-05; si no hay festival, la sección no aparece.

## Cómo probarlo local

```bash
npm test
npm run seco -- --now=2026-12-27T00:00:00Z
```

`--seco` imprime el payload JSON del embed que tocaría y no publica ni cambia
`state.json`. `--now` es para pruebas y revisión; en producción el script usa
la hora real.

## Cómo publicar

1. Creá un webhook en el canal de prueba de Discord y copiá su URL.
2. En el repo: Settings → Secrets and variables → Actions → New repository
   secret → `DISCORD_WEBHOOK_AVISOS` → pegá la URL.
3. Primera semana: el webhook apunta al canal de prueba. Cuando Pablo valide,
   cambia ese secreto por el del canal real (una sola vez).
4. El cron corre cada 30 minutos a las :07 y :37 UTC. El script decide si toca
   publicar, con tolerancia de 60 minutos, y no duplica lo ya publicado
   (`state.json` se commitea por el propio workflow).

La primera prueba puede ser un *Run workflow* manual con `seco` marcado para
ver el embed sin publicar; después, sin la casilla, para publicar de verdad.

### Forzar o repetir un aviso

En *Run workflow* manual, seteá `forzar` en `weekly-close` o `weekly-new`
(`seco` en false). El CLI arma ese aviso para la semana en curso (lunes UTC),
lo publica y lo marca en `state.json`; si ya está publicado, no duplica.
Con `repetir` marcado en true, publica aunque ya esté en `state.json` (para
ajustar mirando el canal).

Local:
`node src/cli.js --forza=weekly-close --now=2027-01-06T12:00:00Z`
y, para repetir: `... --repetir`.

## Reglas del mensaje

- Español rioplatense, frases cortas.
- Sin `@everyone` ni `@here`; el payload también manda
  `allowed_mentions: { parse: [] }`.
- Solo los emojis de la lista de secciones, y el título con 1.
- Nada de datos personales ni objetivos del Wizard's Vault por cuenta (son
  privados; el aviso habla del contenido semanal, no de la lista de cada uno).

## Archivos

- `src/aviso.js` — horarios UTC, próximas ejecuciones, decisión con tolerancia,
  armado de embeds y validación. Todo puro y testeable.
- `src/cli.js` — `--seco`, `--now` (pruebas), `--repetir`, lectura de
  `state.json`, POST al webhook y marca de publicación.
- `src/discord.js` — POST al webhook; no registra la URL.
- `datos/*.json` — íconos, contenido semanal y festivales.
- `tools/actualizar-datos.js` — genera los datos desde la API y la wiki.
- `test/aviso.test.js` — horarios, embeds, límites, datos, anti-duplicación,
  `repetir` y validación.
- `state.json` — claves ya publicadas (lo gestiona el workflow).
- `.github/workflows/avisos.yml` — cron, publicación y inputs `forzar` /
  `repetir`.

## Siguientes fases

- AV-2: agenda diaria al reset de 00:00 UTC con metas y jefes grandes (reusa
  la tabla de `meta.js`).
- AV-3: aviso 15 minutos antes de una lista corta de metas (máximo 5 por día)
  y aviso de temporada del Wizard's Vault a 7 y 1 día del fin
  (`/v2/wizardsvault`, campo `end`). Los objetivos son por cuenta: no se
  listan.