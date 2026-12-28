# WebSocket MVP2 — Tasks (Server / Expo / Web)

> Paso a paso para empezar a codear sin perder contexto.
> Regla: **server canónico**, WS = eventos/estado, REST = bootstrap/recovery. No duplicar reglas en clientes.

## 0. Preparación (antes de codear)

- [x] Confirmar rama base: `develop` (target). Trabajo en `feature/websocket-mvp2` desde `develop`.
- [x] Leer `SPEC.md` completo.
- [x] Cerrar decisiones P0 (defaults para MVP2):
  - [x] Buzz = primero en pulsar (llegada al servidor). GM valida acierto/fallo.
  - [x] `Streaming` = realtime; `Vinilo` = modo actual (sin cambios).
  - [x] Identidad: `sessionId` + token de rol (`gm`/`player`/`display`) + `playerId`.
  - [x] GM en MVP2 = Expo actual. Jugador/display = web.
  - [x] Código de sala: `roomCode` corto (6 chars) mapeado a `sessionId` (memoria MVP).

## 1. Contratos (P0) — definir antes de implementar

- [ ] Definir payloads y nombres de eventos WS (documentar en SPEC/contrato):
  - [ ] `room:join`, `room:rejoin`, `room:sync`, `room:state`, `room:presence`, `room:error`
  - [ ] `round:phase`, `buzz:accepted`, `buzz:rejected`, `buzz:ranking`, `game:resolved`
  - [ ] `gm:*` (`gm:buzz_open`, `gm:buzz_close`, `gm:resolve`)
  - [ ] `player:buzz_press`
- [ ] Definir shape de `publicState` (lo que ve display/player) vs `gmState` vs `playerState`.
- [ ] Definir códigos de error (`ROOM_NOT_FOUND`, `NOT_AUTHORIZED`, `BUZZ_CLOSED`, `DUPLICATE_BUZZ`, `NOT_ELIGIBLE`).
- [ ] Definir `stateVersion` y regla de idempotencia (`eventId`).

## 2. Server (HITBACK `server/`) — escalable/DDD-lite

> No big-bang. Envolver lógica existente (`GameSessionService`) con puertos/casos de uso.

### 2.1 Estructura (crear carpetas/módulos)

- [ ] `src/domain/realtime/`
  - [ ] `Room.js` (agregado: sessionId, roomCode, status, players, gm, display, stateVersion)
  - [ ] `BuzzWindow.js` (roundId, openAt, closeAt, closed)
  - [ ] `BuzzRules.js` (elegibilidad, 1 press por jugador, orden por receivedAtServer)
- [ ] `src/application/ports/`
  - [ ] `SessionRepository.js` (puerto; adapta GameSessionService existente)
  - [ ] `RoomRepository.js` (estado sala/presencia)
  - [ ] `Clock.js` / `IdGenerator.js`
- [ ] `src/application/use-cases/`
  - [ ] `JoinRoom.js`
  - [ ] `RejoinRoom.js`
  - [ ] `SyncRoomState.js`
  - [ ] `OpenBuzzWindow.js`
  - [ ] `RegisterBuzzPress.js`
  - [ ] `CloseBuzzWindow.js`
  - [ ] `ResolveRound.js` (delega a servicio canónico existente)
- [ ] `src/infrastructure/realtime/`
  - [ ] `SocketIOServer.js` (bootstrap socket.io en HTTP server)
  - [ ] `SocketRoomGateway.js` (emit/broadcast por room)
  - [ ] `MemoryRoomRepository.js` (MVP presencia/buzz runtime)
- [ ] `src/interfaces/ws/handlers/`
  - [ ] `roomHandlers.js`
  - [ ] `buzzHandlers.js`
  - [ ] `gmHandlers.js`

### 2.2 Implementación incremental

- [x] **S1 - Bootstrap WS** (primer pass)
  - [x] Instalar/configurar `socket.io` en server.
  - [x] Montar Socket.IO en el mismo HTTP server Express.
  - [x] Log de conexión/desconexión + health diagnóstico (`/api/v2/game/realtime/health`).
  - [x] No cambiar REST existente.
- [x] **S2 - Auth y rooms** (primer pass)
  - [x] Validar `sessionId + role + token` en `room:join` (GM usa capabilityToken; player/display token emitido en join).
  - [x] `join` une socket al room (`sessionId/roomCode`).
  - [x] Mantener presencia en memoria (conectado/desconectado por rol/playerId).
  - [x] Emitir `room:presence` y `room:state`.
- [x] **S3 - Sync/rejoin** (primer pass)
  - [x] `room:sync` devuelve snapshot público/privado según rol.
  - [x] `room:rejoin` restaura por token+playerId (no por socket.id).
  - [x] Al reconectar, enviar estado actual + fase (estado actual; fase buzz S4).
- [x] **S4 - Buzz window (autoritativa)** (primer pass)
  - [x] `gm:buzz_open` crea ventana (roundId, windowMs, openAt/closeAt).
  - [x] `player:buzz_press` valida ventana/elegibilidad/duplicado.
  - [x] Registrar `receivedAtServer`; ordenar ranking; emitir `buzz:accepted/rejected/ranking`.
  - [x] `gm:buzz_close` cierra ventana.
- [x] **S5 - Resolve integration** (primer pass)
  - [x] `gm:resolve` delega a lógica canónica existente (`revealAnswer` vía `persistMutation`).
  - [x] Emitir `game:resolved` + `room:state` actualizado (fans/board/hype/estado público).
  - [x] Idempotencia delegada a `revealAnswer` (idempotencyKey soportado).

### 2.3 Tests mínimos

- [ ] Unit: `BuzzRules` (duplicado, fuera de ventana, elegibilidad, orden).
- [ ] Unit: `OpenBuzzWindow` / `RegisterBuzzPress`.
- [ ] Integration: join + 2 buzz presses => ranking correcto.
- [ ] Integration: rejoin recibe snapshot.
- [ ] Regression: modo actual (REST/vinilo) sigue pasando tests existentes.

## 3. Expo (GM, HITBACK app) — incremental

> GM sigue en Expo para MVP2. Expo se vuelve cliente realtime del modo Streaming.

### 3.1 Estructura

- [ ] `services/realtime/SocketClient.ts` (adapter socket.io-client)
- [ ] `services/realtime/GameRoomGateway.ts` (join/openBuzz/closeBuzz/resolve/sync)
- [ ] `store/slices/realtimeSlice.ts` (connection, roomCode, presence, buzzRanking, phase)
- [ ] `hooks/useRealtimeRoom.ts` (conecta store + gateway)
- [ ] (opcional) `types/realtime.types.ts`

### 3.2 Implementación incremental

- [ ] **E1 - Cliente WS base**
  - [ ] Agregar `socket.io-client`.
  - [ ] Config URL desde `getApiBaseUrl()`/env (sin IP hardcodeada).
  - [ ] Conexión con auth (sessionId/token/role=gm).
- [ ] **E2 - Sala/presencia en UI GM**
  - [ ] Mostrar código/link de sala en modo Streaming.
  - [ ] Mostrar jugadores/display conectados.
  - [ ] Indicador de conexión/reconexión.
- [ ] **E3 - Control de buzz**
  - [ ] Botón abrir/cerrar buzz.
  - [ ] Ver ranking en vivo (quién pulsó primero).
  - [ ] Estado claro: `waiting/audio/buzz_open/locked/resolved`.
- [ ] **E4 - Resolver con flujo existente**
  - [ ] Al confirmar ganador, reutilizar flujo actual de award/reveal.
  - [ ] Sincronizar resultado desde evento canónico del server.
  - [ ] Mantener modo Vinilo sin cambios.
- [ ] **E5 - Rejoin**
  - [ ] Rehidratar estado realtime al volver a abrir sesión.

## 4. Web client (base BeatBattle React) — para `/play` y `/display`

> Nuevo cliente web (scaffold). No meter reglas de negocio.

### 4.1 Estructura

- [ ] Crear `web/` desde base Vite+React+TS+Tailwind+Zustand+socket.io-client.
- [ ] `src/infrastructure/realtime/socketClient.ts`
- [ ] `src/application/store/roomStore.ts`
- [ ] `src/ui/pages/JoinPage.tsx`
- [ ] `src/ui/pages/DisplayPage.tsx`
- [ ] `src/ui/pages/PlayerPage.tsx`
- [ ] `src/ui/hooks/useRoomSocket.ts`

### 4.2 Implementación incremental

- [ ] **W1 - Join + sync**
  - [ ] Join por `roomCode` y nombre.
  - [ ] Render estado público (lobby).
- [ ] **W2 - Display**
  - [ ] Vista TV: ronda, fase, ranking, fans/posiciones.
  - [ ] Solo lectura.
- [ ] **W3 - Player buzz**
  - [ ] Botón BUZZ (habilitado solo en `buzz_open`).
  - [ ] Feedback: aceptado/rechazado/posición.
- [ ] **W4 - Rejoin**
  - [ ] Persistir token/playerId localmente y re-sincronizar.

## 5. Orden recomendado de ejecución (mañana)

1. **P0 contratos** (1 documento corto en SPEC/TASKS, 30–60 min).
2. **Server S1-S3** (conectar/sala/sync).
3. **Web W1-W2** (display/lobby visible) o Expo E1-E2 en paralelo.
4. **Server S4 + Web W3 + Expo E3** (buzz MVP).
5. **S5 + E4** (resolver ronda con lógica existente).
6. Prueba final de checklist.

## 6. Definición de listo (MVP2)

- [ ] Streaming: código de sala funciona.
- [ ] 3 clientes conectados (GM + 2 players) + display opcional.
- [ ] Buzz ranking correcto por llegada al servidor.
- [ ] Ronda resuelta actualiza fans/posición en todos.
- [ ] Recarga/reconexión recupera estado.
- [ ] Vinilo sigue igual (sin regresión).

## 7. Ajuste de dirección (2026-12-28) — PRIORIDAD

Cambio de producto (prevalece):
- [ ] UX: setup -> jugadores -> **modo (Vinilo/Streaming)** -> si Streaming pedir **código** -> entrar a sala. (sin token en UI)
- [ ] Web = gameplay principal (ronda/pregunta/opciones/timer/score/board). GM controla desde celular.
- [ ] Server: agregar `player:answer` (o equivalente) y resolver automáticamente por **primera respuesta correcta** (server canónico).
- [ ] Server: eliminar dependencia de GM token en flujo UX (código-only; token técnico solo interno si hace falta).
- [ ] Expo: dejar de ser pantalla principal en Streaming; queda como controlador ligero (o web GM).

### Próximos pasos concretos
1. Definir contrato `player:answer` + `round:result` (payloads, errores, idempotencia).
2. Implementar en server validación de respuesta correcta contra ronda activa + first-correct-wins.
3. Web: pantalla de gameplay (pregunta/opciones, estado, ranking, resultado).
4. Expo: simplificar a "conectar por código" en paso Streaming.
5. Prueba real con 2 celulares + web.
