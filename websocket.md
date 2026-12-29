# WebSocket / Multidispositivo — Plan de evolución de HITBACK

> Propuesta para evolucionar HITBACK desde un modelo **GM en un solo dispositivo** (Expo + backend REST/sesión) hacia un modelo **multidispositivo en tiempo real**: GM en celular, pantalla principal en TV/PC, jugadores respondiendo desde sus celulares, con **buzz-in por rapidez** y **Reaction Cards digitales**.  
> Fecha: 2026-11-15. Basado en el estado actual del repositorio (`hitback/` + `server/`) y en `estadoactual.md`.

---

## 1. Resumen ejecutivo

- **Objetivo:** separar control (GM), visualización pública (pantalla/mapa) y participación (jugadores), sincronizados por **WebSocket** con estado canónico en servidor.
- **Cambios clave:** salas/roles/presencia en tiempo real, determinación server-side de “quién respondió primero”, mapa visual extensible (no tablero fijo), inventario digital de Reaction Cards y motor de efectos autoritativo.
- **Impacto:** es una **re-arquitectura de producto y sistema** (no un ajuste menor). Requiere nuevo protocolo realtime, modelo de identidad/roles, rediseño de flujos de ronda y migración progresiva desde el flujo REST actual.
- **Beneficio principal:** juego más ágil e inmersivo, respuesta competitiva justa, visualización rica y reglas/cartas auditables por la app.
- **Costo principal:** complejidad técnica/operativa, tiempo de desarrollo significativo, nuevas fuentes de latencia/reconexión y necesidad de definir reglas canónicas antes de implementar.

---

## 2. Estado actual vs. modelo objetivo

| Aspecto            | Hoy                                                         | Objetivo WebSocket                                                                           |
| ------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Dispositivos       | 1 (GM controla todo)                                        | GM (celular) + jugadores (celulares) + pantalla (TV/PC)                                      |
| Comunicación       | REST por sesión (`/api/v2/game/session/*`)                  | WebSocket para estado/eventos + REST para bootstrap/recuperación/assets                      |
| Autoridad de flujo | GM decide ganador manualmente; backend resuelve ronda/score | Backend ordena buzz-in y aplica reglas/efectos; GM controla fases y validaciones según regla |
| Respuesta          | No hay “quién pulsó primero” digital                        | Buzz-in con ranking por llegada al servidor (y validación de respuesta según regla)          |
| Tablero            | Ruta/posición lógica (World Tour) con UI acotada            | Mapa visual extensible (ciudades/nodos/grafo), posiciones en vivo                            |
| Reaction Cards     | Parcialmente físicas/mixtas; efectos en parte locales       | Digitales: asignación, propiedad, uso, expiración y efectos persistidos en servidor          |
| Identidad          | Jugadores locales en la sesión del GM                       | Participantes con rol (`gm`/`player`/`display`), tokens/capability y presencia               |
| Recuperación       | Snapshot de sesión (parcial para efectos)                   | Rehidratación realtime + snapshot versionado (estado, inventarios, efectos, ronda)           |

---

## 3. Arquitectura objetivo

### 3.1 Componentes

- **Servidor de juego (autoridad en tiempo real)**
  - Gateway WebSocket (p. ej. Socket.IO o `ws`) para eventos de sala, ronda, buzz, cartas y mapa.
  - REST complementario para creación/recuperación, configuración, assets y diagnóstico.
  - Motor de sala: roster, roles, presencia, fases de ronda, cola/ranking de buzz-in, scoring, posiciones de mapa, inventarios y efectos activos.
  - Persistencia: sesiones/snapshots versionados, inventarios, efectos y (recomendado) log/auditoría de eventos.

- **Cliente GM (celular)**
  - Crea/conduce la sala, controla fases (audio, abrir/cerrar respuesta, avanzar), modera y confirma según reglas.
  - Envía intenciones; el servidor valida, aplica y difunde el estado canónico.

- **Pantalla principal (TV/PC, rol `display`)**
  - Vista broadcast (principalmente lectura): mapa, fichas/posiciones, ronda, temporizador, ranking de buzz, resultados y animaciones.
  - Suscrita al estado público de la sala.

- **Cliente Jugador (celular)**
  - Se une por código/QR, recibe rol `player`, pulsa “Responder” (buzz), ve su estado privado (Reaction Cards, cooldowns, feedback) y acciones permitidas.

### 3.2 Roles, identidad y acceso

| Rol                    | Responsabilidad                 | Notas                                                           |
| ---------------------- | ------------------------------- | --------------------------------------------------------------- |
| `gm`                   | Control de partida y moderación | Token/capability propio; transferible solo con acción explícita |
| `player`               | Buzz-in y uso de sus cartas     | Identidad persistible para reconexión (`playerId` + token)      |
| `display`              | Visualización pública           | Sin permisos de mutación de juego                               |
| `spectator` (opcional) | Solo lectura                    | Sin participación ni inventario                                 |

- **Asignación “random” (servidor):** reparto inicial/por evento de cartas, orden inicial, avatar/color o atributos, calculado y registrado en servidor (auditable), nunca decidido por el cliente.
- **Seguridad básica:** autorización por rol en cada evento/endpoint; el cliente nunca es fuente de verdad de tiempos, score, posición, rol ni inventario.

### 3.3 Sincronización y protocolo

- Estado canónico en servidor + difusión por eventos (deltas o snapshots) con `roomId`, `stateVersion/seq` y `timestamp`.
- Canales lógicos: `state:public`, `state:gm`, `state:player:{playerId}`.
- Reconexión con re-suscripción y `sync` (snapshot completo). Clientes idempotentes ante reenvíos.

### 3.4 Flujo de buzz-in (quién respondió primero)

- **Fases sugeridas:** `idle → playing_audio → buzz_open → buzz_locked/resolving → reveal → scoring/map_update → next`.
- El servidor abre ventana (`buzz:open`, `roundId`, `deadline`). Jugadores envían `buzz:press`.
- **Orden oficial:** `receivedAtServer` (llegada al servidor), filtrando fuera de ventana, duplicados y no elegibles; se emite ranking/candidato.
- **Criterio de justicia recomendado:** llegada al servidor (consistente). Compensación por RTT solo como mejora opcional y nunca como fuente de verdad oculta.
- **Regla de producto a definir (bloqueante):** gana el primero en pulsar vs. primero en pulsar **y** acertar (validación en orden).

---

## 4. Implicaciones

### 4.1 Técnicas

- **Cambio de paradigma:** de request/response por acción a estado/eventos en tiempo real; requiere diseño de protocolo, versionado y manejo de concurrencia.
- **Consistencia y concurrencia:** carreras de buzz, dobles taps, reintentos y eventos fuera de orden; necesidad de idempotencia y ventanas de aceptación.
- **Persistencia y recuperación:** snapshots deben incluir roles, presencia lógica, ronda/fase, ranking, mapa, inventarios y efectos activos.
- **Motor de efectos canónico:** imprescindible para Reaction Cards digitales y para evitar las divergencias ya identificadas en `estadoactual.md`.
- **Mapa extensible:** pasar de posiciones/rutas acotadas a un modelo de grafo/nodos de ciudades con metadatos y efectos por casilla.

### 4.2 Producto y UX

- **Onboarding más complejo:** crear sala, compartir código/QR, unir GM/pantalla/jugadores antes de jugar.
- **Dependencia de red local/Internet:** la experiencia depende de conectividad, estabilidad Wi-Fi y batería de múltiples dispositivos.
- **Nuevas pantallas/flujos:** lobby, emparejamiento de pantalla, consola GM, vista jugador (buzz + cartas), mapa público.
- **Reglas a formalizar:** tiempos de buzz, empates, reconexión, transferencia de GM, visibilidad de información privada/pública.

### 4.3 Operativas

- **Soporte en vivo:** caídas de un jugador, del GM o de la pantalla; necesidad de reconexión y (posible) transferencia de rol GM.
- **Despliegue:** infraestructura que soporte WebSockets persistentes, escalado por salas y observabilidad.
- **Pruebas:** además de unitarias/integración, se requieren pruebas de concurrencia, latencia, reconexión y carga por sala.

### 4.4 Seguridad y juego limpio

- El servidor debe validar **rol, elegibilidad, ventana temporal, propiedad/uso de cartas y transiciones de fase**.
- Mitigar abuso: rate limit de `buzz:press`, ignorar duplicados/fuera de ventana, y no exponer información privada a canales públicos.

### 4.5 Costo y oportunidad

- **Tiempo de desarrollo alto** (ver §7): desplaza capacidad de features incrementales sobre el modo actual.
- **Migración:** mantener modo legado y nuevo en paralelo aumenta mantenimiento; un corte directo aumenta riesgo de regresión.
- Recomendación: abordar en incrementos verticales con entregables jugables y criterios de aceptación por fase.

---

## 5. Prioridades

| Prioridad           | Iniciativa                                  | Objetivo                                                                                             | Depende de             | Valor    | Complejidad |
| ------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------- | -------- | ----------- |
| **P0 (bloqueante)** | Definición de reglas y contratos            | Cerrar reglas de buzz, validación de respuesta, empates, reconexión, reparto random y modelo de mapa | —                      | Crítico  | Media       |
| **P1**              | Fundación realtime (salas/roles/presencia)  | Conectar GM, jugadores y pantalla al mismo estado canónico                                           | P0                     | Crítico  | Alta        |
| **P2**              | Buzz-in y rondas en tiempo real             | Determinar primero/rápido de forma fiable y resolver rondas                                          | P1                     | Muy alto | Alta        |
| **P3**              | Mapa visual extensible y posiciones         | Visualización pública en TV/PC y tablero no fijo                                                     | P1 (parcial P2)        | Alto     | Media/Alta  |
| **P4**              | Reaction Cards digitales + motor de efectos | Inventario/uso/auditoría server-side y reparto aleatorio                                             | P1, preferible tras P2 | Muy alto | Muy alta    |
| **P5**              | Hardening, migración y operación            | Reconexión robusta, transferencia GM, observabilidad, carga, compatibilidad/legado                   | P1–P4                  | Alto     | Media/Alta  |

> **Nota:** P4 se apoya en el motor de efectos ya identificado como brecha en `estadoactual.md` (P1 de ese documento). Conviene diseñarlo como capacidad canónica única.

---

## 6. Cambios por funcionalidad

| Funcionalidad actual                                      | Cambio en modelo WebSocket                                                                                  | Trabajo principal (backend / cliente)                                                                              | Impacto / riesgo                                                           | Prioridad            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | -------------------- |
| Creación/inicio de sesión (`/session`, `/start`)          | Sala con `roomId/joinCode`, unión por rol y lobby con presencia                                             | **BE:** room lifecycle, tokens por rol, presencia. **FE:** pantallas de crear/unirse/emparejar                     | Flujo de entrada más largo; depende de red                                 | P1                   |
| Identidad de jugadores (lista local en dispositivo GM)    | Participantes remotos con `playerId`, dispositivo y reconexión                                              | **BE:** registro, binding token-dispositivo, rejoin. **FE:** perfil/avatar, estado de conexión                     | Suplantación si no hay tokens; UX de reconexión                            | P1                   |
| Flujo de ronda (`/round`, fases en cliente)               | Máquina de estados de ronda dirigida por eventos (`playing_audio`, `buzz_open`, etc.)                       | **BE:** orquestación de fases/temporizadores. **FE:** GM console, vista jugador/pantalla sincronizadas             | Desincronización si no hay versionado/idempotencia                         | P2                   |
| Selección de ganador (GM elige manualmente)               | **Buzz-in:** ranking server-side por llegada; resolución automática o asistida según regla “pulsar/acertar” | **BE:** cola de buzz, ventana, dedupe, ranking, desempate. **FE:** botón responder, feedback de posición/resultado | Latencia/red define percepción de justicia                                 | P2                   |
| Apuestas/tokens (`/bet`, `placeBet`)                      | Mantener concepto si aplica, pero sincronizado en tiempo real y condicionado a fase                         | **BE:** validar fase/elegibilidad en eventos. **FE:** UI por jugador con estado en vivo                            | Complejidad extra en móvil; redefinir si el buzz sustituye parte del flujo | P2 (redefinir en P0) |
| Scoring y `reveal` (`/reveal`, settlements)               | Resolución canónica de ronda/evento con difusión de resultado                                               | **BE:** cálculo atómico score+efectos+mapa. **FE:** animaciones/resultados en pantalla y clientes                  | Reutilizable, pero debe volverse event-driven e idempotente                | P2                   |
| World Tour / posición en tablero (`boardPosition`, rutas) | Mapa extensible (grafo de ciudades/nodos) con posiciones visuales en tiempo real                            | **BE:** modelo de mapa, reglas por casilla, avance canónico. **FE:** render de mapa, fichas, animaciones           | Migración de datos/modelo; diseño visual y rendimiento                     | P3                   |
| Pantalla de juego (única, `game.tsx`)                     | Separación por rol: **GM / Jugador / Display (TV-PC)**                                                      | **FE:** nuevas rutas/modos, componentes de mapa y control, permisos UI. **BE:** estado público vs privado          | Aumento fuerte de superficie UI                                            | P1–P3                |
| Reaction Cards (mixtas/locales, `handleReactionCard`)     | **Digitales y canónicas:** inventario por jugador, uso validado, efectos persistidos                        | **BE:** motor de efectos, API/eventos `reaction:play`, auditoría. **FE:** mano/inventario, targeting, feedback     | Mayor complejidad; corrige divergencias actuales                           | P4                   |
| Asignación de cartas                                      | Reparto/otorgamiento **aleatorio en servidor** (y/o por reglas de mapa/combo)                               | **BE:** RNG server-seeded, registro. **FE:** revelación/animación de carta recibida                                | Debe ser auditable y no manipulable                                        | P4                   |
| `ARTIST_HOLD`, `MUTE`, freezes                            | Efectos temporales persistidos y difundidos (afectan elegibilidad de buzz/ronda)                            | **BE:** `activeEffects`, expiración por ronda, reglas de empate (todos los líderes). **FE:** indicadores de estado | Requiere corregir lógica de empates (ver `estadoactual.md`)                | P4                   |
| `FEATURING`, `ALLIANCE`, `B_SIDE`                         | Mantener semántica pero como efectos/eventos canónicos integrados al resolve                                | **BE:** unificar con motor de efectos/reveal. **FE:** selección/estado sincronizado                                | Ya parcialmente en backend; hay que consolidar                             | P4                   |
| `STOP_BLAST`, `DUEL`                                      | Restricciones de elegibilidad aplicadas por servidor en buzz/resolve                                        | **BE:** validación de quién puede ganar/responder. **FE:** estado visible claro                                    | Hoy confiado al cliente/flujo                                              | P4                   |
| Power Cards/combos (`/api/cards/*`)                       | Integrar con identidad real de jugador y canal realtime (notificaciones/inventario)                         | **BE:** asociar a `playerId` de sala, eventos. **FE:** feedback en dispositivo del jugador                         | Requiere coherencia con cartas digitales                                   | P4–P5                |
| Recuperación de sesión (capability + snapshot)            | Rehidratación realtime: snapshot versionado + replay de estado de ronda                                     | **BE:** `sync` completo, versionado. **FE:** rejoin transparente por rol                                           | Casos complejos (reconexión en medio de buzz)                              | P1, robustecer en P5 |
| Configuración backend en cliente (URL/fallback)           | Config por entorno + endpoint de realtime + manejo de reconexión/backoff                                    | **BE/Infra:** URL WSS, health, CORS/orígenes. **FE:** estado de conexión, reintentos                               | Hoy hay fallback dev hardcodeado (según `AGENTS.md`)                       | P1                   |

---

## 7. Tiempo que haría perder este nuevo modelo

> Estimaciones orientativas (no compromisos). Dependen de: tamaño del equipo, experiencia en realtime, definición de reglas (P0), alcance del mapa/cartas y decisión de mantener o no el modo legado. Supuesto base: **1–2 desarrolladores full-stack** + apoyo puntual de diseño/QA.

### 7.1 Tiempo de desarrollo (inversión y costo de oportunidad)

| Fase                                      | Alcance                                                                      |         Estimación | Costo de oportunidad                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------- | -----------------: | -------------------------------------------------------------------- |
| **P0** Definición de reglas y contratos   | Reglas de buzz/empates, modelo de mapa, cartas digitales, protocolo          |        1–2 semanas | Bloquea desarrollo útil si no se cierra; evita retrabajo mayor       |
| **P1** Fundación realtime                 | WS, salas, roles, presencia, join/reconexión básica, snapshot                |        2–4 semanas | Retrasa mejoras del modo actual; introduce infraestructura nueva     |
| **P2** Buzz-in y rondas                   | Fases, ventana, ranking server-side, resolución integrada                    |        2–4 semanas | Reescribe el núcleo del loop de juego                                |
| **P3** Mapa visual extensible             | Modelo de datos de mapa, UI display TV/PC, animaciones, sync posiciones      |        2–4 semanas | Esfuerzo alto de UI/UX y modelado de contenido                       |
| **P4** Reaction Cards digitales + efectos | Inventario, reparto random, motor canónico, migración de cartas/efectos      |        3–6 semanas | La más costosa; toca reglas, persistencia y múltiples clientes       |
| **P5** Hardening y migración              | Reconexión avanzada, transferencia GM, observabilidad, carga, compatibilidad |        2–4 semanas | Necesaria para uso real; fácil de subestimar                         |
| **Total (MVP realtime sólido)**           | P0–P4 con hardening básico                                                   | **~10–20 semanas** | Equivale a varios ciclos sin evolución significativa del modo legado |
| **Total (robusto + migración completa)**  | P0–P5                                                                        | **~12–24 semanas** | Mayor si se mantiene doble modo o se amplía el mapa/cartas           |

**Lectura:** el proyecto “pierde” (invierte) ese tiempo frente a iterar el flujo actual; a cambio obtiene la base para el modo competitivo multijugador y cartas digitales fiables.

### 7.2 Tiempo/latencia en partida (runtime) — lo que puede “perderse” o ganarse por ronda

| Etapa                                |                               Hoy (aprox.) |                                                              Con WebSocket (estimado) | Efecto                                                        |
| ------------------------------------ | -----------------------------------------: | ------------------------------------------------------------------------------------: | ------------------------------------------------------------- |
| Inicio de partida / lobby            |         Bajo (todo local en 1 dispositivo) |    **+30–120 s** una vez por partida (crear sala, unir GM/pantalla/jugadores, checks) | Más preparación inicial                                       |
| Transición de fase / sync            |                           Local, inmediata |                                **+50–300 ms** por evento (ida/vuelta red + broadcast) | Casi imperceptible si la red es buena                         |
| Registro de respuesta                | GM decide manualmente (variable, segundos) | **~50–250 ms** técnicos de captura/orden + tiempo humano de pulsar; ranking inmediato | **Suele ganar tiempo** y objetividad frente a decisión manual |
| Animaciones/mapa en pantalla         |                                  Limitadas |                                  **+0.5–2 s** si se añaden animaciones (configurable) | Costo deliberado de claridad/experiencia                      |
| Incidencias (desconexión/reconexión) |             Poco frecuente (1 dispositivo) |                                              **+5–30 s** por incidencia cuando ocurre | Tiempo perdido no presente hoy; mitigable con buen rejoin     |

**Resumen runtime:** se **pierde** tiempo en _setup_ y se introduce **latencia de red/gestión de incidencias**; se **gana** velocidad y precisión en la _resolución de quién respondió primero_ frente al proceso manual. La experiencia neta depende de la calidad de la red local y del diseño de UX (lobby rápido, reconexión automática).

### 7.3 Cómo minimizar la pérdida

- Cerrar **P0** antes de codificar para evitar retrabajo (mayor fuente de tiempo perdido).
- Entregar en verticales jugables (P1→P2) antes de invertir en mapa/cartas completas.
- Medir latencia y tasas de reconexión desde el inicio; optimizar lobby (QR/código corto, auto-rejoin).
- Decidir explícitamente si se mantiene el **modo actual** como fallback durante la transición.

---

## 8. Riesgos y mitigaciones

| Riesgo                                        | Impacto                                 | Mitigación                                                                                                       |
| --------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Latencia/injusticia percibida en buzz         | Disputas de jugadores, mala experiencia | Criterio oficial = llegada al servidor; feedback claro; pruebas en red real; ventanas y desempates deterministas |
| Desconexiones (GM/jugador/pantalla)           | Interrupción de partida                 | Rejoin con snapshot, heartbeats, timeouts, (P5) transferencia de GM                                              |
| Complejidad de sincronización/estados         | Bugs, estados divergentes               | Máquina de estados server-side, `stateVersion`, idempotencia, log de eventos                                     |
| Suplantación o manipulación de cliente        | Trampas, corrupción de partida          | Tokens por rol, validación server-side de toda mutación, rate limiting                                           |
| Alcance excesivo (mapa+cartas+modos a la vez) | Retraso y tiempo perdido                | Fases P0–P5, MVP de buzz-in antes de mapa/cartas completas                                                       |
| Migración desde modelo actual                 | Regresiones, doble mantenimiento        | Estrategia de compatibilidad/corte definida en P0/P5, pruebas de regresión                                       |

## 9. Decisiones abiertas (resolver en P0)

- ¿Gana el **primero en pulsar** o el **primero en pulsar y acertar**? (y quién valida la respuesta).
- Regla de **empates** y de elegibilidad (jugadores congelados, fuera de ronda, etc.).
- Modelo de **mapa extensible** (grafo, tipos de casilla, efectos) y condición de victoria.
- Momento y reglas del **reparto aleatorio** de Reaction Cards y visibilidad pública/privada.
- Implementación de **pantalla TV/PC** (ruta display en app/web vs. cliente web dedicado).
- Política de **reconexión y transferencia de GM**.
- Estrategia de **convivencia con el modo actual** (legado temporal vs. reemplazo).

## 10. Recomendación práctica

1. **Cerrar P0** (reglas + contratos + modelo de datos) antes de implementar: es el principal factor para no perder tiempo en retrabajo.
2. Construir sobre el principio ya correcto del proyecto: **servidor canónico**; añadir **realtime + buzz server-side + motor de efectos** como capacidades centrales.
3. Ejecutar en incrementos verticales: **salas/presencia → buzz-in fiable → mapa visual → cartas digitales/efectos → hardening**, con criterios de aceptación y pruebas de concurrencia/reconexión en cada fase.
4. Tratar “el más rápido” como **ordenamiento autoritativo en servidor** y diseñar la UX asumiendo latencia de red variable.

---

## Actualización 2026-12-28 (dirección de producto vigente)

- **Vinilo**: igual que hoy.
- **Streaming**: multiplayer realtime.
- Setup: después de jugadores elegir **Vinilo/Streaming**; si Streaming, ingresar **código de sala** y entrar.
- **Sin GM token en UX**: solo código.
- **Gameplay en web**: la partida se muestra/juega en la web; GM controla desde celular y puede jugar tranquilo.
- **Resultado**: gana quien responde correcto primero desde su celular (server canónico por llegada + validación de respuesta).
- Implementado (primer pass): S1-S5 server (rooms/presence/sync/buzz/resolve), web React `/web` (join/display/play), Expo con modo Streaming + conexión por código. Falta: gameplay completo en web y resolución automática por primera respuesta correcta.

## Actualización 2026-12-29 (conexión de jugadores - decisión e implementación MVP)

**Opción elegida (eficiente y escalable): "claim seat" (el jugador reclama su nombre).**
- El GM registra los nombres (roster canónico) al crear la sesión en Expo (Streaming). Los IDs siguen siendo `player_1..n`.
- Los jugadores **no** inventan nombres ni IDs: entran por **QR/link + código de sala** y seleccionan su nombre de la lista.
- El server valida que el `playerId` pertenece a la sesión y emite un `playerToken` por asiento; el cliente lo guarda en `localStorage` para reconexión.
- Esto evita duplicados, suplantación básica de asiento y mantiene consistencia con score/rutas/tablero ya creados por la sesión.

**Flujo implementado (MVP)**
1. GM/pantalla crea sala (`POST /api/v2/game/realtime/room`) y comparte QR/link ` /join?code=ABC123` + código.
2. GM en Expo (modo Streaming) usa el mismo código, agrega nombres y crea sesión; al conectarse por WS (rol `gm`, `sessionId+roomCode`) la sala queda ligada a la sesión.
3. Jugador abre QR/link, web consulta roster público `GET /api/v2/game/realtime/room/:code` y muestra nombres/estado (disponible/conectado/reclamado).
4. Jugador toca su nombre -> `room:join {roomCode, role:'player', playerId}` -> recibe `issuedToken` -> web lo persiste y navega a `/play`.
5. Rejoin automático con token guardado (`room:rejoin`/join con token); si el token no coincide, se rechaza.

**Implementado en código**
- Server: `GET /api/v2/game/realtime/room/:code` (roster público sin tokens), `gm:release_player` para liberar asiento, emisión de `playerToken` ya existente en `JoinRoom`.
- Web: `JoinPage` con `?code=`, QR/link, lista de jugadores para reclamar, persistencia de token en `localStorage`, auto-rejoin; `GameDisplay` muestra QR/link; `PlayerPage` auto-reconecta.
- Expo: mantiene creación de sesión con nombres y conexión GM por código (rol `gm`).

**Actualización 2026-12-29 (gameplay web + persistencia de salas)**
- **Gameplay web (jugador):** `PlayerPage` muestra ronda/pregunta/opciones y envía respuesta por WS (`player:answer`). El server ya resuelve por **primera respuesta correcta** (`submitPlayerAnswer` -> `revealAnswer`), emite `round:answer_result` y broadcast de estado.
- **Persistencia de salas:** mapping `roomCode <-> sessionId` + token hashes de jugadores se persisten en Postgres (`realtime_rooms`, migración `server/migrations/003_realtime_rooms.sql`, `RoomPersistence` + hydrate en `MemoryRoomRepository`). Sobrevive reinicio del server (conexiones socket se reestablecen por rejoin).
- Para aplicar migración: `node scripts/run-migration.js 003_realtime_rooms.sql` (en `server/`).

**Pendiente / siguiente escalado**
- Endpoint canónico para **agregar jugador en lobby/entre rondas** (`POST /session/:id/players`) con inicialización de ruta/score/hype y broadcast.
- UI GM para “liberar asiento” (evento backend ya existe: `gm:release_player`).
- Auto-registro de nombre solo en lobby (opcional); por ahora se prefirió roster controlado por GM.
