// The club's coach: has a name, age preference, formation scheme and tactical philosophy.
// Coaches change every now and then (more often after a bad season).
import { getLeague } from '../data/clubs';
import { seededRandom, seededName } from './rivals';

export const COACH_STYLES = {
  pibes: { id: 'pibes', label: 'Apuesta por los pibes', short: 'pibes', icon: '🌱', young: 1.15, old: 0.85 },
  veteranos: { id: 'veteranos', label: 'Confía en los veteranos', short: 'veteranos', icon: '🧓', young: 0.82, old: 1.1 },
  equilibrado: { id: 'equilibrado', label: 'Equilibrado', short: 'equilibrado', icon: '⚖️', young: 1, old: 1 },
  exigente: { id: 'exigente', label: 'Exigente: juega el que está bien', short: 'exigente', icon: '📋', young: 1, old: 1, form: true },
};
const STYLE_IDS = Object.keys(COACH_STYLES);

export const COACH_SCHEMES = ['4-3-3', '4-3-3 (Sin 9)', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2'];

export const SCHEME_ROLE_FIT = {
  '4-3-3': {
    delantero: {
      nueve_area: { fit: 1, reason: 'Usa 9 de área y extremos' },
      extremo: { fit: 1, reason: 'Extremos abiertos en el frente' },
      falso_nueve: { fit: 0, reason: 'Puede adaptarse como 9 móvil' },
    },
    enganche: {
      enganche_clasico: { fit: -1, reason: '4-3-3 con interiores, sin enganche clásico' },
      media_punta: { fit: 0, reason: 'Puede adaptarse como interior adelantado' },
      organizador: { fit: 1, reason: 'Ideal como eje/interior organizador' },
    },
    defensor: {
      central_clasico: { fit: 1, reason: 'Zaga central clásica en línea de 4' },
      lateral_ofensivo: { fit: 1, reason: 'Laterales con proyección constante' },
      libero_salida: { fit: 0, reason: 'Central con buena salida' },
    },
    arquero: {
      arquero_libero: { fit: 1, reason: 'Favorece arquero que sale jugando' },
      arquero_atajador: { fit: 0, reason: 'Cumple bajo los tres palos' },
    },
  },
  '4-3-3 (Sin 9)': {
    delantero: {
      nueve_area: { fit: -1, reason: 'Juega sin 9 de área fijo (usa falso 9)' },
      falso_nueve: { fit: 1, reason: 'Esquema pensado para falso 9 libre' },
      extremo: { fit: 1, reason: 'Los extremos rompen al espacio' },
    },
    enganche: {
      enganche_clasico: { fit: 1, reason: 'Llega libre al área sin 9 delante' },
      media_punta: { fit: 1, reason: 'Alterna como falso 9 o llegador' },
      organizador: { fit: 1, reason: 'Circulación constante en el medio' },
    },
    defensor: {
      central_clasico: { fit: 0, reason: 'Defensa adelantada que exige pase' },
      lateral_ofensivo: { fit: 1, reason: 'Amplitud por banda clave en el esquema' },
      libero_salida: { fit: 1, reason: 'Fundamental para iniciar desde el fondo' },
    },
    arquero: {
      arquero_libero: { fit: 1, reason: 'Indispensable como primer pase atrás' },
      arquero_atajador: { fit: -1, reason: 'Exige arquero líbero con juego de pies' },
    },
  },
  '4-4-2': {
    delantero: {
      nueve_area: { fit: 1, reason: 'Doble punta clásica de área' },
      extremo: { fit: 0, reason: 'Adaptable por banda como volante' },
      falso_nueve: { fit: -1, reason: 'Prefiere puntas de referencia, sin falso 9' },
    },
    enganche: {
      enganche_clasico: { fit: -1, reason: '4-4-2 rígido sin enganche detrás del 9' },
      media_punta: { fit: -1, reason: 'Sin puesto natural para mediapunta libre' },
      organizador: { fit: 1, reason: 'Doble 5 clásico para ordenar la mitad' },
    },
    defensor: {
      central_clasico: { fit: 1, reason: 'Pareja de centrales tradicional' },
      lateral_ofensivo: { fit: 0, reason: 'Lateral equilibrado sin desprotegerse' },
      libero_salida: { fit: -1, reason: 'Línea de 4 clásica sin líbero suelto' },
    },
    arquero: {
      arquero_atajador: { fit: 1, reason: 'Ideal para bloque compacto' },
      arquero_libero: { fit: 0, reason: 'Cumple sin necesidad de salir lejos' },
    },
  },
  '4-2-3-1': {
    delantero: {
      nueve_area: { fit: 1, reason: '9 único respaldado por el enganche' },
      extremo: { fit: 1, reason: 'Tridente ofensivo detrás del punta' },
      falso_nueve: { fit: 0, reason: 'Alterna bien con los mediapuntas' },
    },
    enganche: {
      enganche_clasico: { fit: 1, reason: 'El esquema ideal para el 10 clásico' },
      media_punta: { fit: 1, reason: 'Libertad detrás del delantero centro' },
      organizador: { fit: 1, reason: 'Doble pivote ideal para organizar' },
    },
    defensor: {
      central_clasico: { fit: 1, reason: 'Sostén sólido tras el doble pivote' },
      lateral_ofensivo: { fit: 1, reason: 'Sube por banda con cobertura atrás' },
      libero_salida: { fit: 0, reason: 'Buena salida limpia' },
    },
    arquero: {
      arquero_atajador: { fit: 1, reason: 'Seguridad bajo palos' },
      arquero_libero: { fit: 1, reason: 'Alternativa válida en salida corta' },
    },
  },
  '3-5-2': {
    delantero: {
      nueve_area: { fit: 1, reason: 'Doble punta abastecida por carrileros' },
      falso_nueve: { fit: 1, reason: 'Segunda punta móvil junto al 9' },
      extremo: { fit: -1, reason: 'Juega con carrileros, sin extremos puros' },
    },
    enganche: {
      enganche_clasico: { fit: 1, reason: 'Armador suelto detrás de los dos puntas' },
      media_punta: { fit: 0, reason: 'Acompaña desde atrás' },
      organizador: { fit: 1, reason: 'Eje de un mediocampo poblado' },
    },
    defensor: {
      central_clasico: { fit: 1, reason: 'Stopper en línea de 3 centrales' },
      libero_salida: { fit: 1, reason: 'Líbero natural en defensa de tres' },
      lateral_ofensivo: { fit: 1, reason: 'Carrilero con toda la banda' },
    },
    arquero: {
      arquero_atajador: { fit: 0, reason: 'Cubierto por 3 centrales' },
      arquero_libero: { fit: 1, reason: 'Cubre espaldas de línea de tres' },
    },
  },
  '5-3-2': {
    delantero: {
      nueve_area: { fit: 1, reason: 'Referencia directa para pelotazos y centros' },
      falso_nueve: { fit: -1, reason: 'Pide puntas de choque, no falso 9' },
      extremo: { fit: -1, reason: 'Línea de 5 con carrileros, sin extremos' },
    },
    enganche: {
      enganche_clasico: { fit: -1, reason: '5-3-2 defensivo sin lugar para el 10' },
      media_punta: { fit: -1, reason: 'Prioriza volantes de marca y recorrido' },
      organizador: { fit: 1, reason: 'Volante central clave para la contra' },
    },
    defensor: {
      central_clasico: { fit: 1, reason: 'Fortaleza aérea en línea de cinco' },
      libero_salida: { fit: 1, reason: 'Sobra detrás de los stoppers' },
      lateral_ofensivo: { fit: 1, reason: 'Carrilero largo en bloque bajo' },
    },
    arquero: {
      arquero_atajador: { fit: 1, reason: 'Prioriza reflejos bajo el arco' },
      arquero_libero: { fit: -1, reason: 'Bloque bajo que prefiere atajador clásico' },
    },
  },
};

export const TACTICAL_STYLES = {
  posesion: {
    id: 'posesion',
    label: 'Posesión y toque',
    icon: '🎯',
    desc: 'Valora gambeta, pegada y lectura de juego.',
    attrs: { delantero: ['gambeta', 'pegada'], enganche: ['pegada', 'gambeta', 'liderazgo'], defensor: ['cruce', 'liderazgo'], arquero: ['salida', 'mando'] },
    assistBias: 1.07,
    goalBias: 0.99,
  },
  presion: {
    id: 'presion',
    label: 'Presión alta',
    icon: '🔥',
    desc: 'Ritmo intenso; exige resistencia, potencia y cruce.',
    attrs: { delantero: ['resistencia', 'potencia'], enganche: ['resistencia', 'gambeta'], defensor: ['cruce', 'resistencia'], arquero: ['salida', 'agilidad'] },
    assistBias: 1.03,
    goalBias: 1.04,
  },
  contraataque: {
    id: 'contraataque',
    label: 'Contraataque vertical',
    icon: '⚡',
    desc: 'Transiciones rápidas: favorece gambeta, definición y reflejos.',
    attrs: { delantero: ['definicion', 'gambeta'], enganche: ['gambeta', 'definicion'], defensor: ['marca', 'cruce'], arquero: ['reflejos', 'agilidad'] },
    assistBias: 0.99,
    goalBias: 1.06,
  },
  directo: {
    id: 'directo',
    label: 'Juego directo',
    icon: '🛡️',
    desc: 'Balón largo, juego aéreo y firmeza física.',
    attrs: { delantero: ['potencia', 'definicion'], enganche: ['potencia', 'pegada'], defensor: ['marca', 'juego_aereo'], arquero: ['mando', 'salida'] },
    assistBias: 0.97,
    goalBias: 1.04,
  },
};
const TACTICAL_STYLE_IDS = Object.keys(TACTICAL_STYLES);

export const TACTICAL_ROLES = {
  delantero: [
    { id: 'nueve_area', label: '9 de Área', desc: 'Referencia goleadora en el área rival.', minAge: 15, goalsMult: 1.06, assistsMult: 0.94, powerBonus: 0, preferredStyles: ['directo', 'contraataque'] },
    { id: 'falso_nueve', label: 'Falso 9 / Libre', desc: 'Baja a asociarse y genera más asistencias (ideal desde los 27 o con alta gambeta).', minAge: 15, minStat: { key: 'gambeta', val: 72 }, altMinAge: 27, goalsMult: 0.92, assistsMult: 1.24, powerBonus: 0.6, preferredStyles: ['posesion'] },
    { id: 'extremo', label: 'Extremo / 2° Punta', desc: 'Desequilibrio por afuera: suma asistencias y desgaste.', minAge: 15, maxAge: 33, goalsMult: 0.96, assistsMult: 1.15, powerBonus: 0.4, preferredStyles: ['contraataque', 'presion'] },
  ],
  enganche: [
    { id: 'enganche_clasico', label: 'Enganche Clásico', desc: 'Pausa y último pase detrás del 9.', minAge: 15, goalsMult: 1.0, assistsMult: 1.06, powerBonus: 0, preferredStyles: ['posesion'] },
    { id: 'media_punta', label: 'Mediapunta Llegador', desc: 'Pisa el área con más frecuencia para convertir.', minAge: 15, goalsMult: 1.20, assistsMult: 0.92, powerBonus: 0.3, preferredStyles: ['presion', 'contraataque'] },
    { id: 'organizador', label: 'Organizador / Doble 5', desc: 'Reconversión madura: ordena al equipo y protege el físico (+control).', minAge: 26, altStat: { key: 'liderazgo', val: 78 }, goalsMult: 0.85, assistsMult: 1.08, powerBonus: 1.3, preferredStyles: ['posesion', 'directo'] },
  ],
  defensor: [
    { id: 'central_clasico', label: 'Marcador Central', desc: 'Firmeza en la cueva y juego aéreo.', minAge: 15, cleanMult: 1.05, goalsMult: 1.0, assistsMult: 0.95, powerBonus: 0.3, preferredStyles: ['directo', 'contraataque'] },
    { id: 'libero_salida', label: 'Líbero con Salida', desc: 'Primer pase limpio desde el fondo.', minAge: 15, minStat: { key: 'cruce', val: 72 }, altMinAge: 26, cleanMult: 1.02, goalsMult: 0.95, assistsMult: 1.2, powerBonus: 1.0, preferredStyles: ['posesion'] },
    { id: 'lateral_ofensivo', label: 'Carrilero / Lateral', desc: 'Proyección constante por la banda.', minAge: 15, maxAge: 33, cleanMult: 0.95, goalsMult: 1.1, assistsMult: 1.35, powerBonus: 0.4, preferredStyles: ['presion', 'contraataque'] },
  ],
  arquero: [
    { id: 'arquero_atajador', label: 'Atajador Clásico', desc: 'Seguridad pura bajo los tres palos.', minAge: 15, cleanMult: 1.04, powerBonus: 0.2, preferredStyles: ['directo', 'contraataque'] },
    { id: 'arquero_libero', label: 'Arquero Líbero', desc: 'Achica alto y participa de la salida del equipo.', minAge: 15, minStat: { key: 'salida', val: 72 }, altMinAge: 25, cleanMult: 1.02, powerBonus: 1.1, preferredStyles: ['posesion', 'presion'] },
  ],
};

function defaultRoleFor(position) {
  return (TACTICAL_ROLES[position] || TACTICAL_ROLES.delantero)[0];
}

export function getTacticalRole(player) {
  const pos = player?.position || 'delantero';
  const list = TACTICAL_ROLES[pos] || TACTICAL_ROLES.delantero;
  return list.find(r => r.id === player?.tacticalRole) || list[0];
}

export function getAvailableTacticalRoles(player) {
  const pos = player?.position || 'delantero';
  const age = player?.age ?? 20;
  const stats = player?.stats || {};
  return (TACTICAL_ROLES[pos] || TACTICAL_ROLES.delantero).map(role => {
    let lockedReason = null;
    const meetsAltAge = role.altMinAge && age >= role.altMinAge;
    const meetsAltStat = role.altStat && (stats[role.altStat.key] || 0) >= role.altStat.val;
    if (role.minAge && age < role.minAge && !meetsAltStat) {
      lockedReason = `Disponible desde los ${role.minAge} años${role.altStat ? ` o ${role.altStat.key} ${role.altStat.val}+` : ''}.`;
    } else if (role.maxAge && age > role.maxAge) {
      lockedReason = `Exige físico joven (hasta ${role.maxAge} años).`;
    } else if (role.minStat && (stats[role.minStat.key] || 0) < role.minStat.val && !meetsAltAge) {
      lockedReason = `Requiere ${role.minStat.key} ${role.minStat.val}+${role.altMinAge ? ` o ${role.altMinAge}+ años` : ''}.`;
    }
    return { ...role, available: !lockedReason, lockedReason };
  });
}

function deterministicCoachTactics(club, since = 0, key = `${club.id}:${since}`, rng = null) {
  const r = (salt) => (rng ? rng() : seededRandom(`${key}:${salt}`));
  const scheme = COACH_SCHEMES[Math.floor(r('scheme') * COACH_SCHEMES.length)];
  const tacticalStyle = TACTICAL_STYLE_IDS[Math.floor(r('tactic') * TACTICAL_STYLE_IDS.length)];
  return { scheme, tacticalStyle };
}

/** A new coach for a club. `key` makes it stable (same key, same coach). */
export function makeCoach(club, since = 0, key = `${club.id}:${since}`, rng = null) {
  const r = (salt) => (rng ? rng() : seededRandom(`${key}:${salt}`));
  const country = getLeague(club.league).country || 'ar';
  const tactics = deterministicCoachTactics(club, since, key, rng);
  return {
    clubId: club.id,
    name: seededName(country, `coach:${key}:${rng ? Math.floor(r('n') * 1e6) : ''}`),
    style: STYLE_IDS[Math.floor(r('s') * STYLE_IDS.length)],
    scheme: tactics.scheme,
    tacticalStyle: tactics.tacticalStyle,
    since,
  };
}

/** The coach of your current club (a stable one is made up if the save has none yet). */
export function getCoach(player) {
  const club = player.currentClub;
  if (!club) return null;
  if (player.coach?.clubId === club.id) {
    if (player.coach.scheme && player.coach.tacticalStyle) return player.coach;
    return { ...player.coach, ...deterministicCoachTactics(club, player.coach.since || 0) };
  }
  return makeCoach(club, player.seasonsPlayed || 0);
}

export const ageGroup = (age) => (age <= 23 ? 'young' : age >= 30 ? 'old' : 'prime');

/** How the coach's style changes your minutes (1 = no effect). */
export function coachMinutesFactor(coach, player) {
  const style = COACH_STYLES[coach?.style];
  if (!style) return 1;
  let f = 1;
  const group = ageGroup(player.age);
  if (group === 'young') f *= style.young;
  if (group === 'old') f *= style.old;
  if (style.form) f *= (player.form || 0) > 0 ? 1.1 : (player.form || 0) < 0 ? 0.85 : 1;
  return f;
}

/**
 * Evaluates whether the player's position + tactical role fits a target club's coach scheme.
 * Returns { fit (-1 | 0 | 1), scheme, tacticalStyle, role, coach, reason, tag }.
 */
export function getClubSchemeFit(player, club, coachOverride = null) {
  const coach = coachOverride
    || (club && player?.currentClub?.id === club.id && player?.coach
      ? getCoach(player)
      : club
        ? makeCoach(club, player?.seasonsPlayed || 0)
        : getCoach(player));
  const scheme = coach?.scheme || '4-3-3';
  const pos = player?.position || 'delantero';
  const role = getTacticalRole(player);
  const posMap = SCHEME_ROLE_FIT[scheme]?.[pos];
  const entry = posMap?.[role.id] || { fit: 0, reason: `Adaptable al ${scheme}` };
  const tag = entry.fit === 1 ? 'Encaja perfecto' : entry.fit === -1 ? 'Fuera de esquema' : 'Adaptable';
  return {
    fit: entry.fit,
    scheme,
    tacticalStyle: TACTICAL_STYLES[coach?.tacticalStyle] || TACTICAL_STYLES.posesion,
    role,
    coach,
    reason: entry.reason,
    tag,
  };
}

/** Does this coach's style suit you right now? 1 = yes, -1 = no, 0 = neutral. */
export function coachFit(coach, player) {
  const f = coachMinutesFactor(coach, player);
  return f > 1.02 ? 1 : f < 0.98 ? -1 : 0;
}

/**
 * Tactical compatibility between player's attributes/role and the coach's tactical philosophy.
 * Returns { score, fit (-1|0|1), prodMult, teamBonus, scheme, tacticalStyle, keyAttrs, role }.
 */
export function tacticalFit(coach, player) {
  const c = coach || (player?.currentClub ? getCoach(player) : null);
  const tactic = TACTICAL_STYLES[c?.tacticalStyle] || TACTICAL_STYLES.posesion;
  const pos = player?.position || 'delantero';
  const role = getTacticalRole(player);
  const stats = player?.stats || {};
  const keyAttrs = tactic.attrs[pos] || tactic.attrs.delantero;
  const attrAvg = keyAttrs.reduce((sum, key) => sum + (stats[key] ?? 68), 0) / keyAttrs.length;
  const roleMatches = role.preferredStyles?.includes(tactic.id);
  const freedomBonus = player?.seasonBoosts?.tacticalTalk === 'freedom' ? 5 : 0;
  const rawScore = Math.round(attrAvg + (roleMatches ? 7 : -2) + freedomBonus);
  const delta = (rawScore - 72) * 0.004;
  const prodMult = Math.max(0.90, Math.min(1.13, 1 + delta));
  const fit = prodMult >= 1.03 ? 1 : prodMult <= 0.96 ? -1 : 0;
  const teamBonus = Number(((prodMult - 1) * 14 + (role.powerBonus || 0)).toFixed(2));
  return {
    score: rawScore,
    fit,
    prodMult,
    teamBonus,
    scheme: c?.scheme || '4-3-3',
    tacticalStyle: tactic,
    keyAttrs,
    role,
  };
}

/** Change player's tactical role on the pitch if unlocked. */
export function changeTacticalRole(player, roleId) {
  const available = getAvailableTacticalRoles(player).find(r => r.id === roleId);
  if (!available || !available.available) return null;
  const curr = getTacticalRole(player);
  if (curr.id === roleId) return null;
  const coach = getCoach(player);
  const suitsCoach = coach && available.preferredStyles?.includes(coach.tacticalStyle);
  return {
    ...player,
    tacticalRole: roleId,
    managerRelationship: Math.min(100, (player.managerRelationship ?? 65) + (suitsCoach ? 2 : 0)),
  };
}

/** Annual tactical talk with the club coach (1 per active season). */
export function requestTacticalTalk(player, mode = 'adapt') {
  if (!player || player.isRetired || player.offseasonStep || player.seasonBoosts?.tacticalTalk) return null;
  const coach = getCoach(player);
  if (!coach) return null;
  if (mode === 'freedom') {
    const ok = (player.managerRelationship ?? 65) >= 55;
    const nextDt = Math.max(0, Math.min(100, (player.managerRelationship ?? 65) + (ok ? 2 : -3)));
    return {
      next: {
        ...player,
        managerRelationship: nextDt,
        seasonBoosts: { ...(player.seasonBoosts || {}), tacticalTalk: ok ? 'freedom' : 'rejected' },
      },
      ok,
      message: ok
        ? `${coach.name} aceptó darte más libertad en el ${coach.scheme}: mejora tu encaje táctico esta temporada.`
        : `${coach.name} rechazó el pedido y te exigió respetar el dibujo táctico (−3 DT).`,
    };
  }
  // mode === 'adapt': commit to coach's tactical style -> switches to compatible role if unlocked + +4 DT
  const fitRole = getAvailableTacticalRoles(player).find(r => r.available && r.preferredStyles?.includes(coach.tacticalStyle))
    || defaultRoleFor(player.position);
  return {
    next: {
      ...player,
      tacticalRole: fitRole.id,
      managerRelationship: Math.min(100, (player.managerRelationship ?? 65) + 4),
      seasonBoosts: { ...(player.seasonBoosts || {}), tacticalTalk: 'adapt' },
    },
    ok: true,
    message: `Alineaste tu juego al ${coach.scheme} de ${coach.name} como ${fitRole.label} (+4 relación con el DT).`,
  };
}

/**
 * End of season: the board may sack the coach.
 * Returns { coach, changed, previous }.
 */
export function rollCoachChange(player, { objectiveMet = true, relegated = false, rng = Math.random } = {}) {
  const coach = getCoach(player);
  if (!coach) return { coach, changed: false };
  const tenure = (player.seasonsPlayed || 0) - (coach.since || 0);
  let chance = 0.1 + (objectiveMet ? 0 : 0.18) + (relegated ? 0.35 : 0) + (tenure >= 4 ? 0.08 : 0);
  chance = Math.min(0.9, chance);
  if (rng() >= chance) return { coach, changed: false };
  const next = makeCoach(player.currentClub, (player.seasonsPlayed || 0) + 1, null, rng);
  // Never the same style twice in a row: a new coach brings new ideas
  if (next.style === coach.style) next.style = STYLE_IDS[(STYLE_IDS.indexOf(coach.style) + 1) % STYLE_IDS.length];
  if (next.tacticalStyle === coach.tacticalStyle) {
    next.tacticalStyle = TACTICAL_STYLE_IDS[(TACTICAL_STYLE_IDS.indexOf(coach.tacticalStyle) + 1) % TACTICAL_STYLE_IDS.length];
  }
  return { coach: next, changed: true, previous: coach };
}
