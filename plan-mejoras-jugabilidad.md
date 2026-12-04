# Plan de Mejoras de Jugabilidad — El Ídolo

Análisis del estado actual del juego y hoja de ruta priorizada para profundizar la jugabilidad, la rejugabilidad y la conexión entre sistemas.

---

## 1. Diagnóstico Actual

### Sistemas ya implementados y consolidados
- **Ciclo anual completo** (`src/game/career.js`, `src/game/season.js`): pretemporada con cartas, 2 semestres (`simulateFirstHalf` / `simulateSecondHalf`), tabla parcial, racha reciente de 5 partidos y mercado de invierno por préstamo.
- **Mundo vivo y rivales** (`src/game/world.js`, `src/game/rivals.js`): evolución de clubes por nivel, ascensos y descensos, generación de rivales con carrera propia, némesis y kiosco de prensa.
- **Economía, contratos y legado** (`src/data/store.js`, `src/game/agents.js`, `src/game/legacy.js`, `src/game/challenges.js`): representantes con directivas y cláusulas, precontratos, pedidos de transferencia, sponsors, negocios/impuestos, tienda roguelike de Legado y sistema de dinastía (*El Heredero*).
- **Competencias y minijuegos** (`src/game/competitions.js`, `src/game/tournamentGames.js`, `src/components/FinalSeries.jsx`): ligas, copas nacionales, copas continentales con grupos, Mundial/Copa América/Euro, supercopas + Intercontinental, 8 minijuegos de fútbol y 4 minijuegos clásicos (`Truco` con Envido, `Ta-Te-Ti`, `Memotest`, `Piedra, Papel o Tijera`).
- **Modo DT 2.0** (`src/game/manager.js`, `src/components/ManagerModeModal.jsx`): plantel de 11 titulares con stats, presupuesto de fichajes, mercado, monumento de exjugador retirado, historial y finales jugables (`ManagerFinalMinigame.jsx`).

### Principales brechas de jugabilidad
1. **Piloto automático en madurez (27–36 años)**: una vez consolidado en un gigante y comprados los ítems fijos de `store.js`, el dinero sobra y las temporadas se vuelven rutinarias.
2. **Vestuario abstracto**: `lockerRoomChemistry` es un porcentaje sin compañeros con nombre, socios dentro de la cancha ni competencia interna.
3. **Solo 3 puestos jugables**: faltan roles defensivos/banda y rasgos propios que diferencien dos carreras con el mismo puesto.
4. **Fases eliminatorias silenciosas**: fuera de 1–2 partidos clave y la final, octavos/cuartos/semifinales de copas y Mundial pasan como líneas de resumen.
5. **Modo DT 2.0 acotado en gestión**: no llegan ofertas por jugadores propios, no hay banco de suplentes/lesiones del plantel ni decisiones tácticas en rondas previas a la final.
6. **Sin modo corto directo**: falta un torneo rápido para partidas de ~10 minutos sin iniciar una carrera larga ni un Modo Ultra de 2 años.

---

## 2. Propuestas Detalladas por Eje

### 1. Noche de Concentración (uso diario de minijuegos clásicos)
- **Propuesta**: una vez por semestre, permitir activar una actividad opcional de concentración (*Noche de Truco*, *Ta-Te-Ti táctico*, *Memotest*, *PPT*) antes de afrontar el tramo decisivo.
- **Efecto**: ganar suma moral/vestuario (`+4` vestuario, `+1` forma o `+2` confianza DT); perder solo consume la oportunidad del semestre sin penalizar gravemente.
- **Archivos clave**: `src/App.jsx`, `src/game/tournamentGames.js`, `src/components/minigames/MinigameArena.jsx`.

### 2. Rasgos Desbloqueables ("Traits" / ADN del Jugador)
- **Propuesta**: desbloquear hasta **3 rasgos activos** por hitos reales de carrera (ej. *Francotirador* tras 5 goles de tiro libre/partido clave, *Rey del Clásico* tras 5 clásicos ganados, *Animal de Finales*, *Caudillo de Vestuario*, *Manos de Acero*).
- **Efecto**: bonificaciones concretas en minijuegos, resistencia a la presión o peso en votaciones de premios y finales.
- **Archivos clave**: `src/game/career.js`, `src/game/effects.js`, `src/components/PlayerCard.jsx`.

### 3. Cruces de Semifinales Interactivos
- **Propuesta**: cuando tu club alcanza semifinales de copa nacional/continental o cuartos/semis de Mundial, abrir una pantalla rápida de cruce donde elegís planteo táctico (*Arriesgar*, *Equilibrado*, *Contraataque*) y jugás 1 evento clave si la serie queda empatada.
- **Efecto**: agrega drama real al camino hacia la final en `competitions.js` y `FinalSeries.jsx`.
- **Archivos clave**: `src/game/competitions.js`, `src/components/KeyMatchModal.jsx`, `src/App.jsx`.

### 4. Compañeros de Vestuario ("Socios" y Competencia Interna)
- **Propuesta**: generar 2–3 compañeros notables por club (un socio creativo/goleador, un competidor directo por tu puesto y un capitán/referente) que evolucionan junto al club.
- **Efecto**: micro-eventos semestrales (competencia en entrenamientos, sociedad en cancha que potencia goles/asistencias, conflicto o respaldo de vestuario).
- **Archivos clave**: `src/game/rivals.js` (o nuevo `src/game/teammates.js`), `src/game/season.js`, `src/components/PlayerCard.jsx`.

### 5. Endgame de Veterano + Puente Directo a Modo DT
- **Propuesta**:
  - Desde los 29 años habilitar inversiones continuas de alto patrimonio: *Academia de Inferiores* en tu club actual, *Campus Privado* anual y compra de participación/club al acercarte al retiro.
  - Si compraste un club o cerraste dinastía, poder iniciar Modo DT como **Presidente-DT** con presupuesto ampliado y opción de dirigir a **El Heredero**.
- **Archivos clave**: `src/data/store.js`, `src/game/career.js`, `src/game/manager.js`, `src/components/ManagerModeModal.jsx`.

### 6. Modo DT 3.0 (Ventas, Suplentes, Lesiones y Táctica de Copa)
- **Propuesta**:
  - Recibir ofertas de clubes rivales para **vender figuras** de tu plantel en ventana de pases.
  - Sumar un banco de **3–4 suplentes** y desgaste/lesiones en el plantel que obliguen a rotar o fichar cobertura.
  - Permitir ajustar postura táctica también en semifinales continentales/domésticas.
- **Archivos clave**: `src/game/manager.js`, `src/components/ManagerModeModal.jsx`.

### 7. 4° Puesto Jugable: Defensor Central ("El 2 / Caudillo")
- **Propuesta**: nuevo puesto con stats (`marca`, `cruce`, `juego_aereo`, `salida`, `resistencia`, `liderazgo`), récords históricos propios (vallas/quites/partidos) y un minijuego exclusivo de **Barrida / Cruce 1v1** (timing para cortar al atacante sin cometer penal).
- **Archivos clave**: `src/game/career.js`, `src/game/records.js`, `src/components/minigames/`, `src/components/NewGameModal.jsx`.

### 8. Modo "Torneo Rápido" (Sesiones de 10 minutos)
- **Propuesta**: acceso desde la pantalla inicial para elegir un club o selección de `src/data/ligas_y_equipos_2026.json` y jugar directamente un Mundial, Libertadores o Champions completo (fase de grupos + llaves + final).
- **Archivos clave**: `src/App.jsx`, `src/game/competitions.js`, nuevo componente de torneo rápido.

---

## 3. Plan de Implementación Priorizado

| Fase | Ítem | Esfuerzo | Impacto | Estado |
|:-:|:--|:--:|:--:|:--:|
| **Fase 1** | ~~**1. Noche de Concentración** (minijuegos clásicos por moral/forma)~~ | 🟢 Bajo | Alto | ✅ Completado |
| **Fase 1** | ~~**2. Rasgos desbloqueables (Traits)** por hitos de carrera~~ | 🟢 Bajo-Medio | Alto | ✅ Completado |
| **Fase 1** | ~~**3. Cruces de Semifinales interactivos** en copas y Mundial~~ | 🟡 Medio | Alto | ✅ Completado |
| **Fase 2** | ~~**4. Compañeros de vestuario** (socios y competencia interna)~~ | 🟡 Medio | Muy Alto | ✅ Completado |
| **Fase 2** | ~~**5. Endgame de Veterano + Puente a DT** (Academia / Comprar club)~~ | 🟡 Medio | Alto | ✅ Completado |
| **Fase 3** | ~~**6. Modo DT 3.0** (vender jugadores, suplentes/lesiones, dirigir al Heredero)~~ | 🔴 Medio-Alto | Muy Alto | ✅ Completado |
| **Fase 3** | ~~**7. 4° Puesto: Defensor Central ("El 2") + minijuego Barrida**~~ | 🔴 Alto | Alto | ✅ Completado |
| **Fase 4** | ~~**8. Modo Torneo Rápido** (Copa / Mundial directo en 10 min)~~ | 🔴 Alto | Medio-Alto | ✅ Completado |

---

## 4. Ampliación de la Vida Personal del Jugador (Nuevo Eje)

### Diagnóstico específico
- En `src/game/career.js`, `family` se limita a `{ partner: null, hasChild: false, childBornAge: null, childMentored: false }`: no hay nombres, vínculos evolutivos ni seguimiento del crecimiento del hijo.
- En `src/components/PlayerCard.jsx`, la familia y el estado emocional fuera de la cancha no tienen visibilidad (a diferencia de la sección desplegable de *Vestuario*).
- En `src/data/dilemmas.js`, solo existen 4 dilemas familiares (`familia_romance_boda`, `familia_llegada_hijo`, `familia_inferiores_hijo`, `familia_raices_mudanza`), por lo que una carrera entera puede pasar sin arcos personales relevantes.
- En `src/data/store.js`, las compras son bonos pasivos sin nivel de vida configurable ni impacto en estabilidad, adaptación o epílogo del retiro.

### Propuestas por Fase

#### 9. Ficha de Vida Personal + Bienestar y Adaptación
- **Propuesta**:
  - Ampliar el modelo familiar/personal (`personalLife` / `family`) con pareja con nombre, compatibilidad, felicidad y duración; hijos con edad creciente y afinidad que alimente a *El Heredero*; y un círculo íntimo de 2–3 vínculos (amigo del barrio, referente familiar, asesor de imagen).
  - Sumar 2 métricas visibles (`0–100`): **Bienestar / Ánimo** (impacta forma, recuperación de energía y riesgo de burnout en `season.js`) y **Adaptación al país/idioma** (penalidad inicial al emigrar a ligas de otro idioma hasta adaptarse).
  - Mostrar todo en un bloque colapsable **"🏠 Vida Personal"** dentro de `src/components/PlayerCard.jsx`.
- **Archivos clave**: `src/game/career.js`, nuevo `src/game/personalLife.js`, `src/game/season.js`, `src/components/PlayerCard.jsx`.

#### 10. Acciones Semestrales de "Tiempo Libre"
- **Propuesta**: habilitar **1 acción de tiempo libre por semestre** (junto al flujo fuera de cancha) según edad, economía y situación familiar:
  - *Familia y hogar*: escapada familiar (+Bienestar y vínculo), acompañar a tu hijo en infantiles (+vínculo y stats iniciales de *El Heredero*).
  - *Formación*: clases de idioma (+Adaptación en ligas extranjeras), curso de DT / Gestión Deportiva (desbloquea ventaja al pasar a Modo DT / Presidente).
  - *Vida social y salud mental*: asado con amigos del barrio (+Bienestar con riesgo leve de foto filtrada), evento benéfico / noche VIP (+Fama / perfil `persona`), terapia o psicólogo deportivo (contiene caídas de forma), o descanso total.
- **Archivos clave**: `src/App.jsx`, `src/components/CampNightModal.jsx` (o nuevo modal de tiempo libre), `src/game/season.js`.

#### 11. Arcos Narrativos Personales e Impacto en Fichajes
- **Propuesta**:
  - Sumar 12–15 dilemas seriados (`followUp`) en `src/data/dilemmas.js` y `src/game/dilemmaEngine.js`: mudanzas que chocan con raíces familiares, entorno oportunista, escándalos/paparazzi, bodas o nacimientos en plena competencia y pruebas de inferiores de tu hijo.
  - Reflejar impacto cultural/familiar en las ofertas de `src/components/TransfersModal.jsx` (mismo idioma y estabilidad vs choque cultural) y noticias de vida privada en la prensa (`src/game/rivals.js`).
- **Archivos clave**: `src/data/dilemmas.js`, `src/game/dilemmaEngine.js`, `src/components/TransfersModal.jsx`, `src/game/rivals.js`.

#### 12. Estilo de Vida en Tienda + Epílogo Personal al Retiro
- **Propuesta**:
  - Incorporar elección de **nivel de vida / residencia** (departamento, barrio privado, mansión familiar) con costo anual dinámico (incluyendo familia/colegios) y bienestar base, además de proyectos personales post-fútbol (marca propia, escuela de fútbol, campo/viñedo, productora).
  - Sumar un resumen biográfico de la vida fuera de la cancha en `src/components/RetirementScreen.jsx` y conectar cursos/academias realizados con ventajas iniciales reales en Modo DT.
- **Archivos clave**: `src/data/store.js`, `src/components/StoreModal.jsx`, `src/components/RetirementScreen.jsx`, `src/game/manager.js`.

### Hoja de Ruta — Vida Personal

| Fase | Ítem | Esfuerzo | Impacto | Estado |
|:-:|:--|:--:|:--:|:--:|
| **Fase 5** | **9. Modelo `personalLife` + Bienestar/Adaptación + bloque en `PlayerCard.jsx`** | 🟡 Medio | Muy Alto | ✅ Implementado |
| **Fase 5** | **10. Acción semestral de Tiempo Libre** (familia, idioma, terapia, curso DT) | 🟡 Medio | Alto | ✅ Implementado |
| **Fase 6** | **11. Arcos narrativos personales e impacto cultural en ofertas** | 🟢 Bajo-Medio | Alto | ✅ Implementado |
| **Fase 6** | **12. Nivel de vida en Tienda + epílogo personal al Retiro / puente a DT** | 🟢 Bajo-Medio | Medio-Alto | ✅ Implementado |

---

## 5. Crecimiento del Simulador: Táctica, Selección, Partido en Vivo, Modo DT 4.0 y Rejugabilidad

Con los ejes de jugabilidad base (Fases 1–4) y vida personal (Fases 5–6) cerrados, la siguiente etapa busca profundizar lo futbolístico dentro de la cancha, darle continuidad real al ciclo de Selección y ampliar la rejugabilidad a largo plazo.

### Diagnóstico de los sistemas actuales
- **Táctica de club y DT (`src/game/coach.js`)**: solo 69 líneas con 4 perfiles pasivos (`pibes`, `veteranos`, `equilibrado`, `exigente`) que ajustan minutos según edad/forma, sin esquema ni estilo táctico real.
- **Ciclo de Selección (`src/game/competitions.js`, `src/game/careerTournaments.js`)**: la Selección apenas tiene peso en años impares; faltan Eliminatorias reales, Fechas FIFA y jerarquía interna (recambio → referente → capitán).
- **Partidos clave (`src/game/matchEngine.js`, `src/components/KeyMatchModal.jsx`)**: los duelos decisivos se resuelven en un evento puntual sin desarrollo minuto a minuto ni decisiones tácticas en vivo.
- **Modo DT (`src/game/manager.js`, `src/components/ManagerModeModal.jsx`)**: ya cuenta con plantel, banco, lesiones, ventas y puente de legado, pero está limitado a un club sin camadas juveniles anuales, cesiones, finanzas contractuales finas ni selecciones nacionales.
- **Estadísticas históricas y escenarios (`src/game/records.js`, `src/components/CareerHighlights.jsx`)**: el simulador acumula historial rico que hoy se muestra resumido y carece de escenarios/retos de inicio alternativos.

### Propuestas Detalladas

#### 13. Profundidad Táctica: Esquemas de DT, Compatibilidad y Reconversión de Rol
- **Propuesta**:
  - Asignar a cada club/DT un **esquema táctico** (`4-3-3`, `4-4-2`, `3-5-2`, `5-4-1`, `4-2-3-1`) y **estilo de juego** (*posesión*, *presión alta*, *contraataque*, *juego directo*) que potencien o exijan distintos atributos (`gambeta`/`pegada` vs `potencia`/`definición`/`cruce`).
  - Incorporar **posición secundaria / reconversión con la edad** (ej. delantero veloz que en madurez pasa a *9 de área* o *enganche*; enganche veterano que baja a *mediocentro*) y charlas tácticas con el DT para pedir libertad ofensiva o cambio de rol.
- **Archivos clave**: `src/game/coach.js`, `src/game/career.js`, `src/game/season.js`, `src/components/PlayerCard.jsx`.

#### 14. Selección Nacional: Eliminatorias Reales, Fechas FIFA y Capitanía
- **Propuesta**:
  - Activar **Fechas FIFA y Eliminatorias** en los años impares: tabla clasificatoria real de tu confederación, riesgo real de quedar afuera del Mundial o ir a repechaje, y desgaste de viaje al volver a tu club.
  - Agregar **jerarquía dentro de la Selección** (juvenil citado → titular fijo → referente → **Capitán de la Selección**), con peso en vestuario nacional, prensa e idolatría nacional.
- **Archivos clave**: `src/game/competitions.js`, `src/game/careerTournaments.js`, `src/components/CareerTournamentModal.jsx`, `src/components/NationalCallModal.jsx`.

#### 15. Crónica en Vivo de Partidos Clave (Minuto a Minuto Táctico)
- **Propuesta**:
  - Transformar clásicos, semifinales, finales y eliminatorias decisivas en una **crónica minuto a minuto de 3–4 momentos** (*min 22 amarilla temprana o lesión rival*, *min 61 ajuste de esquema*, *min 86 pelota parada / contra letal*).
  - Cada momento ofrece **decisiones tácticas rápidas** (arriesgar con amarilla, pedir la pelota pese al cansancio, cambiar de banda, ordenar línea de fondo) que alteran probabilidades en vivo o disparan el minijuego decisivo.
- **Archivos clave**: `src/game/matchEngine.js`, `src/components/KeyMatchModal.jsx`, `src/components/FinalSeries.jsx`.

#### 16. Modo DT 4.0: Camada de Inferiores, Selecciones Nacionales y Finanzas
- **Propuesta**:
  - **Cantera activa**: camada anual de juveniles con potencial variable para subir al primer equipo o enviar a préstamo a clubes chicos para que ganen OVR.
  - **Selecciones Nacionales dirigibles**: al alcanzar alto prestigio como DT, recibir ofertas para dirigir tu selección (o una potencia) en Copa América, Euro y Mundial armando la lista de convocados.
  - **Cláusulas y presupuesto salarial**: masa salarial del plantel, % de futura venta al negociar promesas y metas renovables con la dirigencia.
- **Archivos clave**: `src/game/manager.js`, `src/game/clubFinances.js`, `src/components/ManagerModeModal.jsx`.

#### 17. Museo Histórico del Ídolo, Estadísticas Pro y Escenarios de Reto
- **Propuesta**:
  - **Museo y Atlas de Carrera**: historial club por club, balance exacto en clásicos, goles en finales, tabla de máximos goleadores/asistentes/vallas de copas continentales y **retiro simbólico de camiseta** en tu club ídolo.
  - **Modos Reto / Semilla Compartida**: escenarios iniciales con objetivo fijo (*"Ascender y sacar campeón a un gigante caído"*, *"Ganar Balón de Oro jugando fuera de las 5 grandes ligas"*, *"Semilla semanal compartida"*).
- **Archivos clave**: `src/game/records.js`, `src/data/achievements.js`, `src/components/CareerHighlights.jsx`, `src/components/NewGameModal.jsx`, `src/components/TrophyCabinet.jsx`.

### Plan de Implementación Priorizado (Fases 7 a 10)

| Fase | Ítem | Esfuerzo | Impacto | Estado |
|:-:|:--|:--:|:--:|:--:|
| **Fase 7** | **13. Profundidad Táctica** (esquemas de DT, compatibilidad y reconversión de rol) | 🟡 Medio | Muy Alto | ✅ Implementado |
| **Fase 7** | **14. Eliminatorias reales, Fechas FIFA y Capitanía de Selección** | 🟡 Medio | Alto | ✅ Implementado |
| **Fase 8** | **15. Crónica en vivo minuto a minuto en partidos clave** | 🟡 Medio-Alto | Muy Alto | ✅ Implementado |
| **Fase 9** | **16. Modo DT 4.0** (cantera/préstamos, selecciones nacionales y finanzas) | 🔴 Alto | Muy Alto | ✅ Implementado |
| **Fase 10** | **17. Museo Histórico, Estadísticas Pro y Escenarios de Reto** | 🟢 Bajo-Medio | Medio-Alto | ✅ Implementado |
