# HITBACK — World Tour

> Estado actualizado el 2026-11-07. La rama combo que omite el landing se documenta en [`../../documentation/HITBACK_SYSTEM_DOCS.md`](../../documentation/HITBACK_SYSTEM_DOCS.md).

## Concepto

World Tour tiene una ruta aleatoria independiente de 22 posiciones por jugador: start (0), 20 ciudades (1–20) y finish (21). El GM elige quién acertó; el backend avanza a ese jugador una posición al liquidar el reveal. Ruta, posición, score/fans y estado de partida se persisten en PostgreSQL para recuperarse tras reiniciar Expo o el proceso servidor.

## Fuentes de implementación

| Archivo                                     | Responsabilidad                                                 |
| ------------------------------------------- | --------------------------------------------------------------- |
| `constants/worldTour.ts`                    | Orden de actos, mecánicas de tile, tamaño de ruta y rangos      |
| `constants/worldTourCities.json`            | Pools, IDs, emoji y tipos de tile por acto                      |
| `i18n/locales/tour-cities.*.json`           | Contenido localizado de las ciudades del tour en es/en/pl      |
| `types/worldTour.types.ts`                  | `TileType`, `MechanicTrigger`, `ActId`, `CityData`, `BoardTile` |
| `utils/worldtourUtils.ts`                   | Generación aleatoria y helpers de posición/progreso             |
| `store/slices/gameSlice.ts`                 | Genera las rutas antes de crear la sesión; restaura estado      |
| `store/slices/playerSlice.ts`               | Presenta posición sincronizada del jugador correcto             |
| `server/services/GameSessionService.js`     | Posee rutas, posiciones, score y resolución de ganador          |
| `server/services/GameSessionPersistence.js` | Guarda/restaura snapshots y hash de capability en PostgreSQL    |
| `hooks/usePointsActions.ts`                 | Revela la ronda y presenta el tile canónico de llegada          |
| `app/(tabs)/game.tsx`                       | Maneja el aterrizaje y dispara mecánicas existentes             |
| `components/modal/TourLandingModal.tsx`     | Presenta ciudad, historia y tipo de casilla                     |

## Tablero y generación

| Posición | Acto               | Pool de ciudades | Selección por ruta |
| -------- | ------------------ | ---------------: | -----------------: |
| 0        | Start              |                — |           1 salida |
| 1–5      | `act1_underground` |               18 |                  5 |
| 6–10     | `act2_theBuzz`     |               17 |                  5 |
| 11–15    | `act3_goingGlobal` |               18 |                  5 |
| 16–20    | `act4_headliner`   |               23 |                  5 |
| 21       | Finish             |                — |          1 llegada |

`generateRoute()` baraja cada pool y toma cinco ciudades; su orden también cambia. Con los pools actuales hay exactamente **3,169,613,931,076,624,711,680,000 secuencias ordenadas posibles por jugador**. El número depende del contenido de `worldTourCities.json`; no mantener cifras manuales antiguas. Dos jugadores generan rutas independientemente y pueden repetir ciudades.

La forma de la ciudad usada por la ruta es `id`, `emoji`, `tileType`, `country` y `yearFact`. Los pools también conservan campos editoriales históricos, pero la interfaz no los usa. El landing resuelve `city`, `country`, `venue`, `story` y `realFact` desde `i18n/locales/tour-cities.{es,en,pl}.json`, según el idioma activo (la UI de llegada muestra un solo **dato curioso** / `realFact` para mantener el flujo rápido). Todos los IDs de los pools deben existir en los tres recursos; la prueba `npm run test:tour-locales` verifica cobertura y paridad de claves.

Para agregar una ciudad, añádela al array del acto en `constants/worldTourCities.json` y usa uno de los `tileType` declarados en `types/worldTour.types.ts`. Mantén IDs únicos.

## Avance y ronda

1. `setup-game.tsx` genera rutas independientes y las envía con `player_1`…`player_N` al crear la sesión.
2. El backend valida y conserva las rutas; Expo mantiene una copia para presentar los tiles.
3. La ronda se obtiene del backend mediante `useGameFlow()` y `GameSessionService`.
4. `usePointsActions.handleAwardPoints()` revela al ganador. El backend liquida score/modificadores y avanza una casilla en una sola mutación persistida.
5. Expo sincroniza `score` y `boardPosition` devueltos; salvo combo o fin de partida, presenta el tile correspondiente.
6. Al continuar, `game.tsx` ejecuta la mecánica implementada o avanza a la ronda siguiente.
7. Si nadie acierta, nadie avanza; el backend conserva la ronda resuelta y prepara otra.

La posición no se acepta desde el cliente como una escritura autoritativa. Solo el ganador del reveal avanza. Las rutas/posiciones se recuperan desde el backend al reanudar; la copia Expo es de presentación.

## Hype en las ciudades (digital/vinilo)

> Apagado en el servidor hasta el MVP 2 (`HYPE_ENABLED` en `server/constants/hype.js`). Lo que sigue describe cómo funciona al encenderlo.

- Al aterrizar en una ciudad normal (1–20) sin Backstage, el jugador decide en la pantalla de ciudad: **Sacar un teaser** (+1 Hype, máx. 3) o **Lanzar el disco** (convierte Hype en fans: 1→+1, 2→+3, 3→+6).
- El backend es canónico: guarda `pendingCityDecision` en la sesión y aplica la decisión vía `POST /api/v2/game/session/:id/city-decision`.
- El Hype se enfría si pasan tantas rondas resueltas como jugadores hay sin que el jugador acierte. Acertar reinicia la cuenta. Backstage conserva el Hype y reinicia la cuenta.
- En Backstage no hay decisión de Hype (se muestra la carta). Con Hype desactivado o en sesiones legacy, el flujo sigue con "Continuar".
- UI: transición de viaje (avión) → pantalla de ciudad con foto/venue y un dato curioso; la decisión de Hype aparece ahí mismo cuando `pendingCityDecision` existe.

## Final del tour y recuperación

- En Streaming la partida termina solo cuando un jugador llega a la posición 21 (la casilla 22 contando la salida). En Vinilo, también al alcanzar el `targetScore` (30 por defecto; sesiones antiguas sin `targetScore` guardado conservan 22).
- `_checkWinner()` da la victoria a quien tenga más puntos; si empatan, a quien esté en la posición más alta. En Streaming, si también coinciden en la posición, hay una canción de desempate.
- El botón **Continuar Tour** del inicio recupera sesión ID/capability desde SecureStore, consulta el estado autenticado y reconstruye jugadores, rutas, posiciones y fans.
- PostgreSQL almacena snapshots JSONB en `game_session_snapshots`; se conserva el hash de la capability, no el token en claro.
- Antes de iniciar el backend con esta versión, ejecutar una vez `cd server && npm run migrate:sessions`.
- La API de juego devuelve `503` si PostgreSQL no está disponible para inicializar o guardar una mutación; no confirma una sesión no persistida.
- Las mutaciones se serializan dentro de un único proceso backend; usar una sola instancia hasta añadir bloqueo/transacciones en PostgreSQL para despliegues con réplicas.
- Si Expo se reinicia con una pregunta aún abierta, el backend vuelve a entregar esa misma ronda en lugar de consumir otra.
- Los snapshots mantienen sesiones sin expiración definida por ahora; acordar política de retención antes de lanzar a escala.

## Mecánicas: estado real

| Tile          | Trigger         | Comportamiento al continuar                                                      | Estado                                                   |
| ------------- | --------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `concert`     | ninguno         | Avanza a la próxima ronda                                                        | Implementado                                             |
| `festival`    | ninguno         | Avanza a la próxima ronda; no dispara Reaction Card automática                   | Implementado (sin mecánica automática)                   |
| `rival_band`  | `duel`          | Con 3+ jugadores abre el modal de duelo; con 2 avanza sin aviso                  | Implementado; con 2 no se ofrece ni se avisa             |
| `sold_out`    | `double_points` | Activa Double Platinum para la siguiente respuesta y avanza                      | Implementado                                             |

La existencia de `MechanicTrigger` o de `TILE_MECHANICS` por sí sola no significa que haya una mecánica completa. No hay dados en HITBACK.

## Modal de aterrizaje

`TourLandingModal` recibe `visible`, `event` y `onContinue` (más props de decisión Hype). Flujo en 2 pasos: **viaje** (`TravelTransitionScene`, avión/ruta animada) y **ciudad** (foto, venue, dato curioso y decisión 🎧/💿 cuando aplica). El evento incluye el tile, jugador, transición de acto y nuevo acto opcional. El modal deriva el trigger a partir de `TILE_MECHANICS` y lo entrega al callback. Las animaciones usan Reanimated; `useReducedMotion` desactiva transiciones cuando el sistema lo solicita.

## Límites y trabajo pendiente

- No hay vista de tablero de ruta por jugador en el flujo descrito aquí.
- No se muestra aún el resumen de paradas o países únicos; debe derivarse de las rutas individuales, sin enumerar un camino fijo.
- El trigger `reaction_card` no abre automáticamente un selector; la gestión actual continúa en el scoreboard.
- **Historial de ciudades visitadas**: ya implementado en el frontend (ver `useVisitedCities` hook y `CityHistoryModal`). Los datos fluyen desde el backend a través de las rutas World Tour.

Al cambiar cualquiera de estos comportamientos, actualiza primero esta guía y el documento canónico [`../../documentation/HITBACK_SYSTEM_DOCS.md`](../../documentation/HITBACK_SYSTEM_DOCS.md).
