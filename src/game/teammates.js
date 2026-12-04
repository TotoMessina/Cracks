/**
 * Club teammates ("Compañeros de vestuario"):
 * Tracks a partner, a competitor, a veteran leader and an academy prospect per club.
 */

import { CLUBS, getLeague } from '../data/clubs';
import { computeClubBudget } from './clubFinances';
import { seededRandom } from './rivals';

const SQUAD_SLOTS = ['socio', 'competidor', 'capitan', 'canterano'];
const POSITION_LABELS = { arquero: 'Arquero', enganche: 'Enganche', defensor: 'Central', delantero: 'Delantero' };
const PARTNER_POSITIONS = { delantero: 'Enganche', enganche: 'Goleador', defensor: 'Arquero', arquero: 'Central' };

const FIRST_NAMES_LATAM = ['Lucas', 'Matías', 'Tomás', 'Julián', 'Lautaro', 'Enzo', 'Facundo', 'Franco', 'Nicolás', 'Agustín', 'Thiago', 'Bruno'];
const LAST_NAMES_LATAM = ['Fernández', 'González', 'Pereyra', 'Sosa', 'Benítez', 'Medina', 'Romero', 'Acosta', 'Álvarez', 'Quiroga', 'Cardozo', 'Vega'];

const FIRST_NAMES_INTL = ['Liam', 'Marco', 'Hugo', 'Noah', 'Theo', 'Leo', 'Kai', 'Jules', 'David', 'Soren', 'Rafael', 'Owen'];
const LAST_NAMES_INTL = ['Silva', 'Rossi', 'Moreau', 'Weber', 'Keller', 'Costa', 'Bianchi', 'Novak', 'Santos', 'Meyer', 'Walker', 'Reyes'];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function pickUniqueName(poolFirst, poolLast, used, rng) {
  for (let i = 0; i < 20; i++) {
    const f = poolFirst[Math.floor(rng() * poolFirst.length)];
    const l = poolLast[Math.floor(rng() * poolLast.length)];
    const full = `${f} ${l}`;
    if (!used.has(full)) {
      used.add(full);
      return full;
    }
  }
  const fallback = poolFirst.flatMap(first => poolLast.map(last => `${first} ${last}`)).find(name => !used.has(name));
  used.add(fallback);
  return fallback;
}

export function scoutPositionCompetitor(club, position) {
  const key = `${club.id}:${position}`;
  return {
    ovr: clamp((club.reputation ?? 74) + Math.round(seededRandom(`${key}:incumbent`) * 12 - 6), 52, 96),
    age: 22 + Math.floor(seededRandom(`${key}:age`) * 12),
  };
}

function createTeammate(club, position, overall, kind, season, used, rng) {
  const league = club?.league || 'arg_primera';
  const isLatam = league.startsWith('arg_') || league.startsWith('bra_') || league.startsWith('uru_') || league.startsWith('col_') || league.startsWith('chi_') || league.startsWith('mex_');
  const firstPool = isLatam ? FIRST_NAMES_LATAM : FIRST_NAMES_INTL;
  const lastPool = isLatam ? LAST_NAMES_LATAM : LAST_NAMES_INTL;
  const rep = club?.reputation || 74;
  const baseOvr = clamp(Math.round((rep + overall) / 2), rep - 10, rep + 5);
  const base = {
    id: `${club?.id ?? 0}:${kind}:${season}`,
    kind,
    name: pickUniqueName(firstPool, lastPool, used, rng),
    yearsLeft: 2 + Math.floor(rng() * 3),
  };
  const posLabel = POSITION_LABELS[position] || POSITION_LABELS.delantero;
  if (kind === 'canterano') {
    const incumbent = scoutPositionCompetitor(club || { id: 0, reputation: rep }, position).ovr;
    return {
      ...base, posLabel, age: 16 + Math.floor(rng() * 2),
      ovr: clamp(incumbent - 12 + Math.floor(rng() * 6), 48, 83),
      potential: clamp(incumbent + Math.floor(rng() * 9), 56, 95),
      affinity: 50 + Math.floor(rng() * 10), firstTeam: false,
    };
  }
  if (kind === 'competidor') {
    const incumbent = scoutPositionCompetitor(club || { id: 0, reputation: rep }, position);
    return { ...base, ...incumbent, posLabel, affinity: 45 + Math.floor(rng() * 15) };
  }
  if (kind === 'capitan') {
    return {
      ...base, posLabel: 'Referente', age: 30 + Math.floor(rng() * (season ? 4 : 6)),
      ovr: clamp(baseOvr - 1 + Math.floor(rng() * 5), 56, 92),
      affinity: (season ? 52 : 58) + Math.floor(rng() * 14),
    };
  }
  return {
    ...base, posLabel: PARTNER_POSITIONS[position] || PARTNER_POSITIONS.delantero,
    age: 22 + Math.floor(rng() * 6), ovr: clamp(baseOvr - 2 + Math.floor(rng() * 6), 54, 94),
    affinity: (season ? 52 : 62) + Math.floor(rng() * 14),
  };
}

export function generateClubTeammates(club, position = 'delantero', overall = 72, rng = Math.random) {
  const used = new Set();
  return SQUAD_SLOTS.map(kind => createTeammate(club, position, overall, kind, 0, used, rng));
}

function seededTeammateRng(clubId, season, salt = '') {
  let draw = 0;
  return () => seededRandom(`${clubId}:${season}:${salt}:${draw++}`);
}

export function normalizeTeammates(teammates, club, position, overall, season = 0) {
  if (!Array.isArray(teammates) || !teammates.length) return generateClubTeammates(club, position, overall);
  if (teammates.length === SQUAD_SLOTS.length && SQUAD_SLOTS.every((kind, index) => {
    const teammate = teammates[index];
    return teammate?.kind === kind && teammate.id && teammate.yearsLeft != null;
  })) return teammates;
  const used = new Set(teammates.map(t => t.name));
  const rng = seededTeammateRng(club.id, season, 'academy');
  return SQUAD_SLOTS.map(kind => {
    const old = teammates.find(t => t.kind === kind);
    if (!old) return createTeammate(club, position, overall, kind, season, used, rng);
    const id = old.id || `${club.id}:${kind}:${season}`;
    const yearsLeft = old.yearsLeft ?? (1 + Math.floor(seededRandom(`${club.id}:${old.name}:contract`) * 4));
    return { ...old, id, yearsLeft };
  });
}

export function getPositionCompetitor(teammates = []) {
  const incumbent = teammates.find(teammate => teammate.kind === 'competidor');
  const academy = teammates.find(teammate => teammate.kind === 'canterano' && teammate.firstTeam);
  return academy && (!incumbent || academy.ovr >= incumbent.ovr) ? academy : incumbent;
}

export function teammateProductionBonus(player) {
  const list = player?.teammates || [];
  if (!list.length) return { goalsDelta: 0, assistsDelta: 0, cleanSheetsDelta: 0, powerDelta: 0 };

  const socio = list.find(t => t.kind === 'socio');
  const capitan = list.find(t => t.kind === 'capitan');
  const competidor = getPositionCompetitor(list);

  const socioBonus = (socio?.affinity ?? 65) >= 80 ? 2 : (socio?.affinity ?? 65) >= 70 ? 1 : 0;
  const capBonus = (capitan?.affinity ?? 60) >= 75 ? 1 : 0;
  const conflictPenalty = (competidor?.affinity ?? 50) <= 28 ? -1 : 0;

  return {
    goalsDelta: player.position === 'delantero' ? socioBonus : 0,
    assistsDelta: socioBonus,
    cleanSheetsDelta: (player.position === 'arquero' || player.position === 'defensor') ? socioBonus : 0,
    powerDelta: Math.max(-2, Math.min(4, socioBonus + capBonus + conflictPenalty)),
  };
}

export const TEAMMATE_ACTIONS = [
  {
    id: 'paredes',
    icon: '⚽',
    label: 'Entrenar sociedades con tu socio',
    costEnergy: 4,
    desc: '−4⚡ Energía · +8 afinidad con tu socio · +1 forma si venís bajo',
  },
  {
    id: 'asado',
    icon: '🥩',
    label: 'Asado de vestuario con el referente',
    costEnergy: 0,
    desc: '+4 Vestuario · +6 afinidad con el capitán y tu competidor',
  },
  {
    id: 'competir',
    icon: '🔥',
    label: 'Exigir al máximo en la práctica',
    costEnergy: 5,
    desc: '−5⚡ Energía · +4 confianza DT · −5 afinidad con tu competidor',
  },
];

export function resolveTeammateAction(player, actionId) {
  const list = (player?.teammates || []).map(t => ({ ...t }));
  const nextBoosts = { ...(player?.seasonBoosts || {}), teammateActionDone: true };
  if (!list.length) {
    return { next: { ...player, seasonBoosts: nextBoosts }, summary: 'El grupo sigue enfocado en el torneo.' };
  }

  const socio = list.find(t => t.kind === 'socio');
  const comp = getPositionCompetitor(list);
  const cap = list.find(t => t.kind === 'capitan');

  if (actionId === 'paredes') {
    if (socio) socio.affinity = clamp((socio.affinity ?? 65) + 8, 0, 100);
    const nextEnergy = clamp((player.energy ?? 100) - 4, 15, 100);
    const nextForm = (player.form || 0) < 1 ? (player.form || 0) + 1 : (player.form || 0);
    return {
      next: { ...player, teammates: list, energy: nextEnergy, form: nextForm, seasonBoosts: nextBoosts },
      summary: `Gran sintonía con ${socio?.name || 'tu socio'}: +8 afinidad${(player.form || 0) < 1 ? ' y +1 forma' : ''}.`,
    };
  }

  if (actionId === 'asado') {
    if (cap) cap.affinity = clamp((cap.affinity ?? 60) + 6, 0, 100);
    if (comp) comp.affinity = clamp((comp.affinity ?? 50) + 6, 0, 100);
    const nextChem = clamp((player.lockerRoomChemistry ?? 70) + 4, 0, 100);
    return {
      next: { ...player, teammates: list, lockerRoomChemistry: nextChem, seasonBoosts: nextBoosts },
      summary: `Buen clima en el vestuario junto a ${cap?.name || 'el referente'}: +4 vestuario y +6 afinidad.`,
    };
  }

  // competir
  if (comp) comp.affinity = clamp((comp.affinity ?? 50) - 5, 0, 100);
  const nextEnergy = clamp((player.energy ?? 100) - 5, 15, 100);
  const nextDt = clamp((player.managerRelationship ?? 65) + 4, 0, 100);
  return {
    next: { ...player, teammates: list, energy: nextEnergy, managerRelationship: nextDt, seasonBoosts: nextBoosts },
    summary: 'Mostraste hambre en el entrenamiento: +4 confianza del DT.',
  };
}

export function advanceTeammates(teammates = [], { wonFinal = false, goodSeason = false, rng = Math.random } = {}) {
  const affinityShift = (wonFinal ? 4 : 0) + (goodSeason ? 2 : 0);
  return teammates.map(teammate => {
    const age = (teammate.age || 25) + 1;
    const academy = teammate.kind === 'canterano';
    const growth = academy && age <= 22 ? 3 + Math.floor(rng() * 3)
      : age <= 23 ? 1 : age >= 34 ? -2 : 0;
    const ovr = growth > 0 ? Math.min(teammate.potential ?? 96, teammate.ovr + growth) : teammate.ovr + growth;
    return {
      ...teammate, age, ovr: clamp(ovr, 45, 96), yearsLeft: Math.max(0, (teammate.yearsLeft ?? 2) - 1),
      affinity: clamp((teammate.affinity ?? 60) + affinityShift, 0, 100),
    };
  });
}

function teammateBuyer(player, club, { relegated, goodSeason, rng }) {
  if (player.kind === 'canterano' && !player.firstTeam && player.age < 22) return null;
  const isFree = player.yearsLeft === 0;
  const breakout = player.ovr >= club.reputation + 3;
  const chance = 0.04 + (isFree ? 0.22 : 0) + (breakout ? 0.13 : 0)
    + (relegated ? 0.12 : 0) + (goodSeason && player.kind === 'socio' ? 0.05 : 0);
  if (rng() >= chance) return null;
  if (!isFree && !breakout && !relegated && player.kind !== 'socio') return null;
  const home = getLeague(club.league);
  const fee = isFree ? 0 : 250000 * 1.16 ** Math.max(0, player.ovr - 59) * (player.age >= 31 ? 0.65 : 1);
  const buyers = CLUBS.filter(team => team.id !== club.id && !club.rivals?.includes(team.id)
    && getLeague(team.league).continent === home.continent && team.reputation <= player.ovr + 3
    && team.reputation >= player.ovr - 8 && computeClubBudget(team) >= fee
    && (isFree || relegated || team.reputation >= club.reputation + 1));
  const ranked = buyers.sort((a, b) => Math.abs(a.reputation - player.ovr) - Math.abs(b.reputation - player.ovr)).slice(0, 6);
  return ranked[Math.floor(rng() * ranked.length)] || null;
}

export function evolveLockerRoom({ teammates, club, position, overall, season, wonFinal = false, goodSeason = false, relegated = false, rng }) {
  const roster = normalizeTeammates(teammates, club, position, overall, Math.max(0, season - 1));
  const random = rng || seededTeammateRng(club.id, season, roster.map(teammate => teammate.name).join('|'));
  const grown = advanceTeammates(roster, { wonFinal, goodSeason, rng: random });
  const used = new Set(grown.map(teammate => teammate.name));
  const changes = [];
  let chemistryLoss = 0;
  const next = grown.map(teammate => {
    const retireAge = teammate.posLabel === 'Arquero' ? 39 : 37;
    const retiring = teammate.age >= retireAge + 1
      || (teammate.age >= retireAge - 2 && random() < (teammate.age - retireAge + 3) * 0.17);
    const buyer = retiring ? null : teammateBuyer(teammate, club, { relegated, goodSeason, rng: random });
    if (!retiring && !buyer) {
      return teammate.yearsLeft > 0 ? teammate : { ...teammate, yearsLeft: 2 + Math.floor(random() * 3) };
    }
    const incoming = createTeammate(club, position, overall, teammate.kind, season, used, random);
    const type = retiring ? 'retired' : teammate.yearsLeft === 0 ? 'free' : 'sold';
    changes.push({
      id: teammate.id, type, kind: teammate.kind, name: teammate.name,
      destination: buyer?.name, incoming: incoming.name,
    });
    if (teammate.kind === 'socio' && teammate.affinity >= 72) chemistryLoss += 4;
    if (teammate.kind === 'capitan' && teammate.affinity >= 68) chemistryLoss += 3;
    return incoming;
  });
  const youth = next.find(teammate => teammate.kind === 'canterano');
  const competitor = next.find(teammate => teammate.kind === 'competidor');
  const challengesForPosition = youth.ovr >= competitor.ovr;
  if (!youth.firstTeam && youth.age >= 18 && (challengesForPosition || youth.age >= 22)) {
    youth.firstTeam = true;
    changes.push({ id: youth.id, type: 'promoted', name: youth.name, challengesForPosition });
  } else if (youth.firstTeam && challengesForPosition && getPositionCompetitor(roster)?.id !== youth.id) {
    changes.push({ id: youth.id, type: 'competition', name: youth.name });
  }
  return { teammates: next, changes, chemistryLoss };
}

export function getClubLockerRoom(player, club, overall) {
  if (club.id === player.currentClub.id) return player.teammates || [];
  const saved = player.lockerRooms?.[club.id];
  if (!saved) return null;
  let teammates = saved.teammates;
  for (let season = saved.season + 1; season <= player.seasonsPlayed; season += 1) {
    teammates = evolveLockerRoom({ teammates, club, position: player.position, overall, season }).teammates;
  }
  return teammates;
}

export function changeClubLockerRoom(player, club, overall) {
  const previous = player.currentClub.id;
  const lockerRooms = { ...player.lockerRooms, [previous]: { teammates: player.teammates || [], season: player.seasonsPlayed } };
  const teammates = getClubLockerRoom(player, club, overall) || generateClubTeammates(club, player.position, overall);
  delete lockerRooms[club.id];
  return { teammates, lockerRooms };
}
