# AGENTS.md — HITBACK Expo App

> Fuente de instrucciones para agentes. Reconciliado con el flujo de sesión World Tour el 2026-11-07. Para el contrato de recuperación, consulta [`docs/specs/session-boardposition/SPEC.md`](docs/specs/session-boardposition/SPEC.md), [`docs/WORLD_TOUR.md`](docs/WORLD_TOUR.md) y [`../documentation/HITBACK_SYSTEM_DOCS.md`](../documentation/HITBACK_SYSTEM_DOCS.md).

## Proyecto y stack

- App móvil de Game Master para iOS y Android; 2–8 jugadores. Vinilo (todo en este dispositivo) está oculto hasta el MVP 2, ver `constants/playModes.ts`; en Streaming el GM controla desde aquí la tele y los móviles (`web/`).
- Expo SDK 54, React Native 0.81, React 19 y TypeScript. `newArchEnabled` está activo en `app.json`.
- Rutas con Expo Router bajo `app/`; estado global con Zustand y slices.
- Traducciones con i18next/react-i18next; idiomas disponibles en `i18n/locales/`.
- Backend Node/Express separado en `../server`. Las rondas y puntuación canónicas se procesan allí.
- El proyecto Expo no declara scripts de pruebas automáticas; lint está configurado.

## Comandos verificados

Desde `hitback/`:

```bash
npm install
npm start
npm run ios
npm run android
npm run web
npm run lint
npx tsc --noEmit
```

`npm start` ejecuta `expo start`. Usa un development build cuando una dependencia nativa o el dispositivo lo requieran; Expo Go no debe describirse como universalmente incompatible por tener New Architecture habilitada.

Desde `server/`:

```bash
npm install
npm run dev
npm start
npm test
npm run validate
```

El script `validate` todavía contiene comprobaciones heredadas de QR de canciones y puede fallar aunque la API usada por la app funcione. No lo tomes como verificación completa de la integración.

## Límites arquitectónicos importantes

- `app/(tabs)/game.tsx` compone la pantalla de Game Master; el flujo de ronda y sus fases están en `hooks/useGameFlow.ts`.
- `services/GameSessionService.ts` habla con `/api/v2/game/*`; las Power Cards usan `/api/cards/*`.
- `store/slices/gameSlice.ts` y `playerSlice.ts` hidratan y presentan estado local de UI/jugadores y rutas World Tour. El backend es canónico para rutas, `boardPosition`, fans/score, apuestas y resolución de rondas; PostgreSQL conserva snapshots de sesión.
- `services/GameSessionService.ts` guarda la capability en SecureStore y recupera la sesión autenticada. Nunca aceptes posición o score local como autoridad frente al servidor.
- IDs locales de jugador y backend son distintos. Usa `buildPlayerIdMap()` / `getBackendPlayerId()` de `utils/game/gameHelpers.ts` para las llamadas del backend.
- Los puntajes y efectos que sobreviven al reveal pertenecen al backend. Usa la liquidación canónica de `GameSessionService` y sincroniza los jugadores devueltos; no des por exitosa una sincronización que falle.
- El backend se configura en `constants/Api.ts`: primero lee `EXPO_PUBLIC_HITBACK_API_URL`; en desarrollo intenta usar el host de `Constants.expoConfig.hostUri`; fuera de desarrollo devuelve `https://api.hitback.game`. La conectividad y disponibilidad del host de producción no se han verificado aquí. No describas ninguna URL como servicio disponible sin probarla.
- El flujo normal obtiene una ronda desde el backend, no escanea un QR de canción. El escaneo QR está destinado a Power Cards (`HITBACK_PC_...`).

## Rutas y estado de partida

- Rutas Expo: `app/`, con pantallas principales en `app/(tabs)/` y setup en `app/setup-game.tsx`.
- Store combinado: `store/gameStore.ts`; definiciones en `store/slices/` y `store/types/`.
- Hooks de dominio: `useGameFlow`, `usePointsActions`, `useGameTurnActions`, `useComboFlow`, `useBettingActions` y `useFeaturingDuelActions`.
- Tipos de juego: `types/game.types.ts`, `types/worldTour.types.ts` y `store/types/gameStoreTypes.ts`.
- World Tour usa `constants/worldTour.ts`, `constants/worldTourCities.json`, `utils/worldtourUtils.ts` y `components/modal/TourLandingModal.tsx`.
- Las rutas se crean en Expo y se envían al crear la sesión; el backend las valida y avanza solo al ganador del reveal. No dupliques Alliance, Featuring o B-SIDE, ya liquidados en el reveal.
- Para sesiones persistentes, el servidor debe tener PostgreSQL configurado y la migración `002_game_session_snapshots.sql` aplicada (`cd ../server && npm run migrate:sessions`). Inventarios y rachas de Power Cards no forman parte del snapshot World Tour.

## Convenciones de código

- TypeScript estricto: modela datos con `interface` y uniones con `type`; evita `any` salvo en una frontera heredada documentada.
- Componentes en PascalCase, hooks `useX`, funciones/archivos utilitarios en camelCase; usa alias `@/` para imports del proyecto.
- Agrupa imports de React/Expo, terceros, módulos internos y tipos. Sigue el orden y formato del archivo vecino cuando difiera.
- En componentes, declara tipos de props, llama hooks al inicio y separa estado derivado de handlers/render. No añadas `useMemo`/`useCallback` por defecto; úsalos cuando el patrón local o la identidad de callback lo necesite.
- Sigue el patrón `StateCreator<GameStore, [], []>` de los slices existentes. Usa selectores Zustand específicos o `useGameScreenStore()` en la pantalla de juego.
- Maneja fallos asíncronos con feedback visible y logs; conserva guards contra dobles taps cuando una acción hace varias llamadas de red.
- En cambios de ronda, mantén la composición hook-based de `app/(tabs)/game.tsx`; no vuelvas a concentrar lógica de backend, combo y puntuación en la pantalla.

## Git workflow (obligatorio)

- **Nunca trabajar en `master`/`main`.** Toda task empieza creando una rama nueva antes de tocar cualquier archivo.
- Antes de empezar cualquier tarea: `git branch --show-current`; si estás en `master`/`main`, crear y cambiar a rama (`git checkout -b feature/<task-corta>`). Mostrar la rama actual antes de editar.
- Si hay cambios sin guardar en `master`/`main`, **detenerse** y avisar antes de moverlos.
- **Nunca** hacer commit ni push directo a `master` o `main`.
- Hacer commits y push solo en la rama de trabajo: `git push -u origin feature/<task-corta>`.
- Integrar a `master` solo vía PR/revisión (no push directo).
- Hook local recomendado: `.git/hooks/pre-push` bloqueando push a `master`/`main`.

## Flujo de trabajo con specs y agentes

- Antes de implementar una feature nueva, crea o localiza `specs/<feature>/SPEC.md` desde `specs/templates/FEATURE_SPEC.template.md`. Mantén `Draft` hasta que estén aprobadas las decisiones de producto, puntuación, persistencia y límites de sesión.
- Sigue [`../.github/skills/spec-driven-feature/SKILL.md`](../.github/skills/spec-driven-feature/SKILL.md) y las instrucciones de workspace en [`../.github/copilot-instructions.md`](../.github/copilot-instructions.md). El agente implementador solo debe recibir una spec aprobada.
- La spec debe incluir comportamiento actual verificado, propietario de datos, contratos HTTP si aplican, criterios observables, pruebas automáticas y verificaciones manuales/dispositivo. Para cambios HTTP, inspecciona también el propietario correspondiente en `server/`; no infieras el contrato desde el cliente solamente.
- Al terminar, registra en la spec los comandos realmente ejecutados, resultados, fallos preexistentes y verificaciones bloqueadas. No conviertas una revisión de código en una afirmación de prueba funcional o de producción.
- Usa [`../documentation/README.md`](../documentation/README.md) para elegir documentación vigente. Los informes históricos no son contratos ni prueba de estado actual.

## Reglas para cambios

- Sigue TypeScript, los alias `@/` y los patrones locales de Zustand/hook ya presentes.
- Mantén separadas las mutaciones locales de UI y las mutaciones que deben persistir en el backend.
- Al modificar contratos HTTP, verifica ambos extremos: `hitback/services/` y `server/routes/` más el servicio correspondiente.
- No afirmes que una mecánica está implementada solo porque exista en un tipo o constante. Verifica el manejador y el efecto observable. No hay dados en HITBACK.
- Evita actualizar esta guía con líneas de código, IPs de red o reportes temporales que cambian con frecuencia. Mantén los detalles de implementación en documentación versionada y enlazada.

## Mecánicas y estado conocido

- Partida normal: todos pueden responder. En Streaming gana la primera respuesta correcta que recibe el servidor; en Vinilo decide el GM. Solo el ganador avanza una casilla de su ruta.
- World Tour se sincroniza con el backend: este es canónico para rutas, `boardPosition`, fans y fin de partida; Expo conserva una copia de presentación y recupera la sesión autenticada desde SecureStore.
- El aterrizaje `festival` no dispara mecánica automática; las Reaction Cards llegan por backstage (Streaming/MVP digital-only). `rival_band` abre el duelo solo con al menos 3 jugadores (con 2 continúa sin aviso); `sold_out` activa Double Platinum para la próxima respuesta. No existe mecánica de dados.
- Las reglas vigentes de Reaction Cards están en [`../documentation/ReactionCardRules.md`](../documentation/ReactionCardRules.md): todas las preguntas valen 1 punto, ALLIANCE es pacto mutuo de +1, COPYRIGHTS roba todos los puntos de la última ronda y MUTE en Streaming se aplica al current player.
- ARTIST HOLD dura `ARTIST_HOLD_ROUND = 2`; `nextTurn()` reduce el contador de congelación una vez por ronda.
- La condición de victoria Expo está definida por `SCORE_TO_WIN = 30` y `setup-game.tsx` envía ese valor al crear la sesión. El backend conserva el `targetScore` recibido y usa 30 como default para sesiones nuevas; las sesiones antiguas sin `targetScore` guardado se normalizan a 22 (legado). Mantener ambos lados y sus tests alineados al cambiar la regla.

## Documentación

- Arquitectura Expo/backend, flujo y contratos: [`../documentation/HITBACK_SYSTEM_DOCS.md`](../documentation/HITBACK_SYSTEM_DOCS.md).
- Proceso de specs: [`../specs/README.md`](../specs/README.md) y [`../.github/skills/spec-driven-feature/SKILL.md`](../.github/skills/spec-driven-feature/SKILL.md).
- World Tour: [`docs/WORLD_TOUR.md`](docs/WORLD_TOUR.md).
- Índice y estado documental: [`../documentation/README.md`](../documentation/README.md).
- Los documentos de implementación y verificación fechados en `documentation/` son históricos salvo que el índice los marque como vigentes.
