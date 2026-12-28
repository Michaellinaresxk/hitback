# WEBSOCKET MVP2 — Real-Time Multiplayer (Hitback)

- **Estado:** Draft (plan/spec para discusión)
- **Fecha:** 2026-12-27
- **Alcance:** Plan de prueba final MVP2 (realtime) sin romper el modo actual
- **Relacionado:** `websocket.md`, `estadoactual.md`, `documentation/HITBACK_SYSTEM_DOCS.md`, `hitback/docs/WORLD_TOUR.md`, BeatBattle (`BEATBATLE/Server-Node`, `BEATBATLE/Front-React/beatBattle`, `BEATBATLE/Front-Expo/beatBattle`)

## 1. Objetivo

Convertir HITBACK en una experiencia multijugador en tiempo real manteniendo el motor canónico actual.

- **Vinilo** = modo actual (GM en 1 dispositivo, presencial, sin dependencia de pantallas). Se conserva.
- **Streaming** = modo conectado (GM + jugadores en celular + pantalla web/display), sincronizado por WebSocket.

Meta MVP2: una partida jugable end-to-end con sala, join, presencia, ronda sincronizada, **buzz-in autoritativo en servidor**, resolución con la lógica existente y reconexión básica.

## 1.1 Dirección de producto (actualizada 2026-12-28)

- **Vinilo**: igual que hoy (un solo dispositivo, GM controla todo).
- **Streaming**: multiplayer realtime.
- **Flujo**: al elegir modo Streaming (después de seleccionar jugadores) se pide/conecta el **código de sala** y luego se entra a la sala.
- **Web principal**: la partida se muestra/juega en la web. La web es la pantalla de gameplay.
- **GM**: controla desde el celular (puede jugar tranquilo). No necesita token en MVP, solo código.
- **Jugadores**: responden desde su celular en la web.
- **Resultado de ronda**: lo decide el server por **quien presiona/responde correcto primero** desde su celular (autoritativo por llegada al server + validación de respuesta correcta).
- **Nota**: esto reemplaza el supuesto anterior de "GM valida manualmente" como regla principal del producto final.

## 2. Principios (no negociables)

1. **Server canonical**: el servidor decide estado, score, boardPosition, hype, elegibilidad y ranking de buzz.
2. **WS para eventos/estado en vivo; REST para bootstrap/recuperación** (alineado a `websocket.md`).
3. **No duplicar reglas**: los handlers WS no calculan reglas de negocio; delegan en dominio/servicios existentes.
4. **Modo Vinilo intacto**: el flujo actual no se rompe.
5. **Identidad segura por token**: nunca confiar en `socket.id` ni en datos del cliente para score/rol.
6. **Idempotencia + versionado de estado**: eventos con `roomId/sessionId`, `eventId`, `stateVersion`.

## 3. Roles y clientes

| Rol       | Dispositivo                  | Responsabilidad                                                                   | Permisos              |
| --------- | ---------------------------- | --------------------------------------------------------------------------------- | --------------------- |
| `gm`      | Expo (fase 1) / web (fase 2) | Crea sala, controla fases, abre/cierra buzz, confirma resolución                  | Mutación controlada   |
| `player`  | Web móvil (`/play`)          | Unirse por código, ver estado propio, pulsar BUZZ, (fase 2) decisiones personales | Solo acciones propias |
| `display` | Web TV/PC (`/display`)       | Mostrar tour, ronda, ranking, fans, ciudades, estado público                      | Solo lectura          |

> Decisión de producto: jugadores usan web en celular (sin instalar app). GM mantiene Expo en MVP2 para acelerar.

## 4. Mapeo de modos

- `playMode=vinyl` (o el valor actual equivalente local): flujo actual, sin sala realtime obligatoria.
- `playMode=streaming`: crea sesión + sala realtime, muestra código/link, habilita join de players/display.

Esto reutiliza el split ya existente en `SessionConfig.playMode` y UI de setup.

## 5. Arquitectura propuesta (Clean / DDD-lite)

La meta es separar transporte, orquestación y reglas para que WS/REST/UI sean adaptadores.

### 5.1 Backend (`server/`) — módulos

```txt
server/
  src/ (o estructura equivalente gradual)
    domain/
      game/                 # reglas puras existentes/nuevas (sin socket/http)
        GameSession.js      # (existente) fuente canónica de dominio
        RoundPhase.js
        BuzzRules.js        # ventana, elegibilidad, orden, dedupe
        ReactionRules.js    # (futuro)
      realtime/
        Room.js             # agregado de sala (estado de presencia + fase realtime)
        RoomParticipant.js  # rol, playerId, connection state
        BuzzWindow.js       # value object: openAt, closeAt, roundId, accepts
    application/
      use-cases/
        CreateRealtimeRoom.js
        JoinRoom.js
        RejoinRoom.js
        OpenBuzzWindow.js
        RegisterBuzzPress.js
        ResolveBuzzRound.js
        SyncRoomState.js
      ports/
        SessionRepository.js
        RoomRepository.js
        PresenceStore.js
        EventBus.js
        Clock.js
        IdGenerator.js
    infrastructure/
      persistence/
        PostgresSessionRepository.js   # adapta persistencia existente
        MemoryRoomRepository.js        # MVP (presence/runtime)
      realtime/
        SocketIOServer.js              # adapter transporte
        SocketRoomGateway.js           # subscribe/emit por room
      http/
        routes/                        # REST existente + endpoints room bootstrap
      config/
    interfaces/
      ws/
        handlers/                      # parse/validate/auth -> use case
        events/                        # nombres/payloads/versiones
      http/
        controllers/
```

> Nota: no hace falta una migración big-bang. Se puede aplicar DDD-lite incrementalmente: extraer primero puertos/use-cases alrededor del `GameSessionService` existente.

### 5.2 Frontend Web (`web/` o `hitback-web/`, basado en BeatBattle React)

```txt
web/
  src/
    domain/
      models/               # RoomState, Player, BuzzEntry, RoundPhase
      rules/                # selectors/reglas de UI (no de negocio)
    application/
      store/                # Zustand stores (source of truth en cliente)
        roomStore.ts
        playerStore.ts
        roundStore.ts
      use-cases/            # joinRoom, pressBuzz, syncState...
    infrastructure/
      realtime/
        socketClient.ts     # socket.io-client adapter
        roomSocketGateway.ts
      http/
        apiClient.ts
      storage/
        sessionStorage.ts   # token/roomCode/rejoin
    ui/
      pages/
        DisplayPage.tsx
        PlayerPage.tsx
        JoinPage.tsx
      components/
      hooks/
        useRoomSocket.ts
    config/
```

### 5.3 Frontend Expo (GM, fase MVP2)

```txt
hitback/
  services/
    realtime/
      SocketClient.ts        # adapter
      GameRoomGateway.ts     # port impl
  store/slices/
    realtimeSlice.ts         # presencia/ranking/connection state
  hooks/
    useRealtimeRoom.ts
  domain/ (opcional gradual)
    ports/                   # si se quiere formalizar
```

## 6. Source of truth / stores

| Capa                 | Source of truth                            | Qué guarda                                                       |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Dominio backend      | `GameSession` (y agregado `Room` realtime) | score, board, round, hype, efectos, fase buzz, ranking           |
| Persistencia backend | Snapshot/Postgres existente                | sesión durable + recovery                                        |
| Presencia runtime    | Memory store (MVP)                         | sockets conectados, rol, lastSeen, room membership               |
| Cliente web          | Zustand store                              | estado público/propio recibido por WS/REST (cache, no autoridad) |
| Cliente Expo GM      | Zustand store existente + `realtimeSlice`  | estado canónico recibido + UI local                              |

Regla: el cliente solo hace **optimistic UI** donde sea seguro (ej. botón pressed local); la confirmación viene del server.

## 7. Contrato realtime (MVP2)

### 7.1 Conexión

- Namespace: `/game` (o default, pero explícito).
- Auth en handshake: `{ sessionId, role, token, playerId? }`.
- Server valida token/capability/rol antes de unir a room.

### 7.2 Eventos cliente -> server

```ts
room:join            { sessionId, role, playerId?, displayName? }
room:rejoin          { sessionId, role, playerId?, token }
room:sync            { sessionId, lastStateVersion? }

gm:round_start       { sessionId }
gm:buzz_open         { sessionId, roundId, windowMs }
gm:buzz_close        { sessionId, roundId }
gm:resolve           { sessionId, roundId, outcome } // usa flujo existente

player:buzz_press    { sessionId, roundId, clientPressedAt }
player:leave         { sessionId }
```

### 7.3 Eventos server -> cliente

```ts
room:state           { stateVersion, publicState }
room:player_state    { stateVersion, playerState }   // canal privado
room:presence        { players:[{playerId, name, connected, role}] }
room:error           { code, message }

round:phase          { roundId, phase, openedAt?, closesAt? }
buzz:accepted        { roundId, playerId, rank, receivedAtServer }
buzz:rejected        { roundId, reason } // late/duplicate/not_open/not_eligible
buzz:ranking         { roundId, ranking:[{playerId, rank, receivedAtServer}] }

game:resolved        { roundId, result, publicState } // resultado canónico
```

### 7.4 Reglas buzz-in (MVP2)

- `buzz_open` crea ventana (`roundId`, `openAt`, `closeAt`).
- Solo 1 press válido por `playerId` por ronda.
- Elegibilidad: jugador conectado, pertenece a sesión, no bloqueado por regla activa.
- Orden: `receivedAtServer` (monotónico por room).
- Si GM valida respuesta correcta/incorrecta, se usa el flujo actual de reveal/award; buzz solo determina orden/candidato.
- Idempotencia por `eventId`.

## 8. Modelo de datos mínimo

### Runtime (memoria, MVP2)

```ts
Room {
  sessionId: string
  roomCode: string
  status: 'lobby'|'playing'|'finished'
  gm: { connected: boolean; socketId?: string }
  displaySockets: Set<string>
  players: Map<playerId, { name, connected, socketId?, role:'player' }>
  currentRoundId?: string
  buzzWindow?: { roundId, openAt, closeAt, closed: boolean }
  buzzRanking: Array<{ playerId, receivedAtServer, rank }>
  stateVersion: number
}
```

### Persistente (existente + extensión)

Reusar snapshot de sesión existente. Agregar solo lo mínimo si hace falta:

- `session.config.playMode` (ya existe)
- `session.roomCode` / `realtimeEnabled`
- tokens de rol/display (hash persistido, no plano)

## 9. Plan por fases (MVP2)

### Fase 0 — Contratos y diseño (bloqueante)

- Cerrar reglas: buzz = primero en pulsar, GM valida.
- Definir payloads/eventos/errores.
- Definir mapeo `session -> room`.
- Entregable: spec aprobada.

### Fase 1 — Foundation realtime

- Socket.io en server HITBACK.
- Room presence store + join/rejoin/sync.
- Código/link de sala en modo Streaming.
- Web React base (desde BeatBattle) con `/join`, `/display` lobby.
- Aceptación: GM+display+player conectados, presencia en vivo.

### Fase 2 — Buzz-in MVP

- GM abre/cierra buzz.
- Player pulsa buzz.
- Server rankea y emite resultado.
- Display muestra ranking; GM ve candidato.
- Aceptación: 2 celulares, orden correcto.

### Fase 3 — Integración con ronda HITBACK

- Conectar buzz winner/candidate con flujo `reveal/award` existente.
- Broadcast de score/board/hype actualizado.
- Aceptación: ronda completa realtime sin romper vinilo.

### Fase 4 — Hardening

- Rejoin por token, heartbeat, manejo de doble tap/offline.
- Logs/diagnóstico de room.
- Tests de concurrencia básicos.

## 10. Prueba final (checklist)

- [ ] GM crea sesión Streaming y obtiene código.
- [ ] Display abre `/display?room=CODE` y ve lobby.
- [ ] 2 jugadores abren `/play?room=CODE` y aparecen en presencia.
- [ ] GM inicia ronda y abre buzz.
- [ ] Ambos pulsan; ranking coincide con llegada al server.
- [ ] GM resuelve ronda; fans/posición se actualizan en todos.
- [ ] Un jugador recarga y recupera estado.
- [ ] Modo Vinilo sigue funcionando igual.

## 11. Riesgos y mitigaciones

- **Doble fuente de verdad**: prohibir mutación de score en cliente; solo server.
- **Desync**: `stateVersion` + `room:sync` snapshot.
- **Reconexión**: token de rol + playerId persistido localmente.
- **Complejidad**: MVP2 solo buzz + sync; Reaction Cards realtime queda fase posterior.
- **Reglas de empate/latencia**: llegada al servidor como criterio oficial.

## 12. Decisiones abiertas

- ¿GM en Expo solamente en MVP2 o también web?
- ¿El jugador web solo hace buzz o también ve su board privado completo?
- ¿El código de sala es el `sessionId` corto o un `joinCode` separado?
- ¿Buzz abre automáticamente al sonar audio o manual por GM?
- ¿Validación de respuesta: GM manual (recomendado MVP2) o automática?

## 12.1 P0 Defaults cerrados (para empezar MVP2)

Estos defaults quedan cerrados para implementación inicial (se pueden ajustar con evidencia de prueba):

- **Buzz**: primero en pulsar por `receivedAtServer` (server canónico). GM valida acierto/fallo en MVP2.
- **Modos**: `Streaming` = realtime; `Vinilo` = flujo actual intacto.
- **GM**: Expo actual en MVP2. **Player/Display**: web.
- **Identidad/auth**:
  - `gm`: `sessionId` + `capabilityToken` existente (Bearer/session capability).
  - `player`: `sessionId|roomCode` + `playerId` + `playerToken` emitido por server en primer join.
  - `display`: `sessionId|roomCode` + `displayToken` emitido por server en primer join (solo lectura).
- **Room code**: `roomCode` corto (6 chars) generado en runtime y mapeado a `sessionId` (MVP en memoria). `sessionId` sigue siendo identificador canónico interno.
- **Sync**: `room:sync`/`room:rejoin` devuelven snapshot según rol; `stateVersion` incremental por room.
- **Idempotencia MVP**: `eventId` opcional (aceptado en contrato); dedupe completo se endurece en F4. Buzz tendrá dedupe por `roundId+playerId`.
- **Errores WS**: `ROOM_NOT_FOUND`, `NOT_AUTHORIZED`, `INVALID_PAYLOAD`, `BUZZ_CLOSED`, `DUPLICATE_BUZZ`, `NOT_ELIGIBLE`.

## 13. Recomendación de implementación

Empezar por **P0 + Fase 1 + Fase 2** con el backend HITBACK como autoridad y la web React de BeatBattle como scaffold visual/cliente. No migrar reglas a web ni a sockets: solo orquestarlas. Esto da la prueba final más rápido y deja base escalable para Hype/Reaction Cards realtime (fase siguiente).

## 14. Actualización de producto (2026-12-28) — fuente vigente

Esta actualización prevalece sobre secciones anteriores donde haya conflicto:

- **Vinilo**: igual que hoy.
- **Streaming**: multiplayer realtime.
- **Flujo UX**: en setup, después de jugadores, se elige modo **Vinilo/Streaming**. Si es Streaming, se ingresa el **código de sala** y se entra a la sala.
- **Sin GM token en UX**: solo código.
- **Gameplay en web**: al entrar a la sala, el juego se muestra/juega en la web. La web es la pantalla principal.
- **GM**: controla desde celular y puede jugar tranquilo.
- **Jugadores**: responden desde su celular.
- **Regla de resultado**: el server determina ganador por **primera respuesta correcta** (orden de llegada al server). No depende de validación manual del GM.
- **Implicación técnica**: además de buzz, se necesita evento de respuesta (`player:answer`) con validación canónica en server y emisión de `round:result`.

### Estado implementado (hasta ahora)
- Server S1-S5 primer pass: Socket.IO, rooms/presence/sync/rejoin, buzz window + ranking, resolve por `gm:resolve` (reveal canónico).
- Web `/web` (React/Vite): lobby/join/display/play (MVP visual) + página HTML de prueba.
- Expo: selector Vinilo/Streaming en setup; tarjeta realtime en game con conexión por código.
- Pendiente principal para alinear al producto real: mover gameplay completo a web, quitar GM token de UX, e implementar “primera respuesta correcta” como resolución canónica automática.
