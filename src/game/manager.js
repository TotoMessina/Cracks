// Manager (DT) career engine — pure functions, no React.
import { CLUBS, COUNTRIES, LEAGUES, getClubById, getCountryById, getLeague, refreshClub, withWorld } from '../data/clubs';
import {
  estimatedQualification, simulateContinental, simulateDomesticCup, leagueOutcome, computeQualification,
  simulateNationalTournament, getNationalTeamOvr,
} from './competitions';
import { updateWorld, evolveClubs, relevantNews } from './world';
import { START_YEAR } from './career';
import { seededName, seededRandom } from './rivals';
import { simulateScore } from './matchEngine';
import { computeClubBudget, evaluateClubFinances, playerWage } from './clubFinances';

export { computeClubBudget, evaluateClubFinances };

export const DT_STYLES = [
  { id: 'lirico', title: 'Lírico', desc: 'Posesión, toque corto y búsqueda constante del arco rival.', badge: '⚽ Ataque total', att: 5, def: -4 },
  { id: 'resultadista', title: 'Resultadista', desc: 'Orden táctico, pelota parada y no regalar ni un metro.', badge: '🛡️ Cerrojo', att: -3, def: 5 },
  { id: 'intenso', title: 'Intenso', desc: 'Presión asfixiante y transiciones a mil por hora.', badge: '⚡ Vértigo', att: 3, def: 0 },
  { id: 'copero', title: 'Copero', desc: 'Lectura de partido y temple en las noches decisivas (+copas).', badge: '🏆 Mística', att: 1, def: 0, cup: 0.08 },
];

export const FORMATIONS = {
  '4-3-3': { label: '4-3-3 · ofensivo con extremos', att: 3, def: -3 },
  '4-4-2': { label: '4-4-2 · clásico equilibrado', att: 1, def: 0 },
  '3-5-2': { label: '3-5-2 · carrileros y presión', att: 2, def: -1 },
  '4-2-3-1': { label: '4-2-3-1 · enganche libre', att: 2, def: 1 },
  '5-4-1': { label: '5-4-1 · línea de 5', att: -4, def: 4 },
};

export const APPROACHES = {
  Ofensivo: { label: 'Presión alta y ataque', att: 4, def: -4 },
  Equilibrado: { label: 'Equilibrio y posesión', att: 0, def: 0 },
  Contraataque: { label: 'Líneas cortas y contra (mejor contra grandes)', att: -3, def: 3, giantKiller: 4 },
};

export const CABALAS = [
  { id: 'traje_negro', name: 'Traje negro de gala', desc: '+2 de solidez defensiva.' },
  { id: 'rosario', name: 'Rosario en el bolsillo', desc: '10% de chances de dar vuelta un empate en el descuento.' },
  { id: 'pie_derecho', name: 'Entrar con el pie derecho', desc: '+2 de ataque.' },
  { id: 'caramelos', name: 'Caramelos en el banco', desc: '+4% en cada partido de copa.' },
];

export function getLeagueLabel(league) {
  return getLeague(league).short;
}

export function getDtLeagues() {
  return LEAGUES;
}

export function getDtClubs(leagueId = null) {
  return leagueId ? CLUBS.filter(c => c.league === leagueId) : CLUBS;
}

/** International cup for a club with no previous table (estimated from its standing in the league). */
const estimatedEntry = (club) => {
  const q = estimatedQualification(club);
  return { clubId: club.id, tier: q?.tier || null, name: q?.name || null };
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);



const ROLES_XI = ['ARQ', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL', 'DEL'];

function playerPrice(ovr, age) {
  const ageMult = age <= 23 ? 1.25 : age <= 28 ? 1.05 : age >= 32 ? 0.6 : 0.85;
  const raw = 220000 * Math.pow(1.16, Math.max(1, ovr - 56)) * ageMult;
  return Math.max(100000, Math.round(raw / 50000) * 50000);
}

/** Generate a realistic starting XI for a club based on its reputation and country. */
export function generateSquadForClub(club) {
  const rep = club?.reputation || 70;
  const country = club?.country || 'ar';
  const seedBase = `${club?.id || 1}:${rep}`;
  return ROLES_XI.map((role, idx) => {
    const offset = Math.round((seededRandom(`${seedBase}:ovr:${idx}`) - 0.45) * 8);
    const ovr = clamp(rep + offset, 55, 93);
    const age = clamp(Math.round(19 + seededRandom(`${seedBase}:age:${idx}`) * 14), 18, 34);
    const att = role === 'DEL' ? clamp(ovr + 4, 52, 96) : role === 'MED' ? ovr : role === 'DEF' ? clamp(ovr - 8, 45, 88) : clamp(ovr - 20, 35, 75);
    const def = role === 'ARQ' || role === 'DEF' ? clamp(ovr + 3, 52, 96) : role === 'MED' ? clamp(ovr - 2, 48, 90) : clamp(ovr - 10, 42, 85);
    return {
      id: `sq_${club?.id || 0}_${idx}_${Math.round(seededRandom(`${seedBase}:id:${idx}`) * 9999)}`,
      name: seededName(country, `${seedBase}:p:${idx}`),
      role,
      age,
      ovr,
      att,
      def,
      price: playerPrice(ovr, age),
    };
  });
}



export function squadSummary(squad = []) {
  if (!squad.length) return { avgOvr: 70, avgAtt: 70, avgDef: 70 };
  const sum = (k) => squad.reduce((s, p) => s + (p[k] || 70), 0);
  return {
    avgOvr: Math.round(sum('ovr') / squad.length),
    avgAtt: Math.round(sum('att') / squad.length),
    avgDef: Math.round(sum('def') / squad.length),
  };
}

/** Generate 4 realistic transfer market targets tailored to the club level. */
export function generateManagerMarket(m) {
  const rep = m?.club?.reputation || 72;
  const country = m?.club?.country || 'ar';
  const roles = ['ARQ', 'DEF', 'MED', 'DEL'];
  const poolClubs = CLUBS.filter(c => c.id !== m?.club?.id && c.reputation >= rep - 6 && c.reputation <= rep + 10);
  const srcClubs = poolClubs.length ? poolClubs : CLUBS.filter(c => c.id !== m?.club?.id);
  return roles.map((role, idx) => {
    const ovr = clamp(Math.round(rep + rnd(1, 7)), 58, 94);
    const age = clamp(Math.round(19 + Math.random() * 11), 19, 31);
    const from = srcClubs[Math.floor(Math.random() * srcClubs.length)];
    const nat = from?.country || country;
    const att = role === 'DEL' ? clamp(ovr + 4, 55, 96) : role === 'MED' ? ovr : clamp(ovr - 8, 45, 88);
    const def = role === 'ARQ' || role === 'DEF' ? clamp(ovr + 3, 55, 96) : role === 'MED' ? clamp(ovr - 2, 50, 90) : clamp(ovr - 10, 42, 85);
    return {
      id: `mkt_${Date.now().toString(36)}_${idx}_${Math.floor(Math.random() * 999)}`,
      name: seededName(nat, `${Date.now()}:${idx}:${Math.random()}`),
      role,
      age,
      ovr,
      att,
      def,
      fromClub: from?.shortName || 'Agente libre',
      price: Math.round((playerPrice(ovr, age) * (0.9 + Math.random() * 0.2)) / 50000) * 50000,
    };
  });
}

/** Sign a market target and swap out the weakest starter at that position. */
export function signManagerTransfer(m, targetId) {
  const target = (m?.marketTargets || []).find(t => t.id === targetId);
  if (!m || !target || (m.budget || 0) < target.price || !Array.isArray(m.squad)) return { ok: false, manager: m };
  const sameRole = m.squad.filter(p => p.role === target.role).sort((a, b) => a.ovr - b.ovr);
  const out = sameRole[0] || [...m.squad].sort((a, b) => a.ovr - b.ovr)[0];
  if (!out) return { ok: false, manager: m };
  const tradeValue = Math.round((out.price || 0) * 0.35 / 50000) * 50000;
  const nextSquad = m.squad.map(p => (p.id === out.id ? { ...target } : p));
  return {
    ok: true,
    replaced: out,
    signed: target,
    manager: {
      ...m,
      budget: Math.max(0, (m.budget || 0) - target.price + tradeValue),
      squad: nextSquad,
      marketTargets: m.marketTargets.filter(t => t.id !== targetId),
    },
  };
}

/** Generate 3 substitute bench players covering GK, Defense/Midfield, and Attack. */
export function generateBenchForClub(club) {
  const rep = club?.reputation || 70;
  const country = club?.country || 'ar';
  return [
    { role: 'ARQ', name: seededName(country, `bench:${club?.id}:0`), age: 21, ovr: clamp(rep - 6, 54, 86) },
    { role: 'DEF', name: seededName(country, `bench:${club?.id}:1`), age: 22, ovr: clamp(rep - 5, 55, 87) },
    { role: 'DEL', name: seededName(country, `bench:${club?.id}:2`), age: 19, ovr: clamp(rep - 5, 55, 88) },
  ].map((b, i) => {
    const att = b.role === 'DEL' ? clamp(b.ovr + 4, 50, 92) : clamp(b.ovr - 7, 42, 85);
    const def = b.role === 'ARQ' || b.role === 'DEF' ? clamp(b.ovr + 4, 50, 92) : clamp(b.ovr - 7, 42, 85);
    return {
      id: `bench_${club?.id || 'c'}_${i}_${b.name.slice(0, 3)}`,
      role: b.role,
      name: b.name,
      age: b.age,
      ovr: b.ovr,
      att,
      def,
      price: playerPrice(b.ovr, b.age),
    };
  });
}

/** Swap a bench substitute into the starting XI. */
export function swapBenchPlayer(m, starterId, benchId) {
  if (!m || !Array.isArray(m.squad) || !Array.isArray(m.bench)) return { ok: false, manager: m };
  const sIdx = m.squad.findIndex(p => p.id === starterId);
  const bIdx = m.bench.findIndex(p => p.id === benchId);
  if (sIdx < 0 || bIdx < 0) return { ok: false, manager: m };
  const nextSquad = [...m.squad];
  const nextBench = [...m.bench];
  const starter = nextSquad[sIdx];
  const sub = nextBench[bIdx];
  nextSquad[sIdx] = { ...sub, role: starter.role };
  nextBench[bIdx] = { ...starter, role: sub.role };
  return { ok: true, manager: { ...m, squad: nextSquad, bench: nextBench } };
}

/** Generate 1-2 incoming purchase bids from wealthier clubs for your top XI players. */
export function generateSaleOffers(m, count = 2) {
  if (!m?.squad?.length) return [];
  const rep = m.club?.reputation || 70;
  const candidates = [...m.squad]
    .filter(p => p.role !== 'ARQ')
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, count);
  const buyers = CLUBS
    .filter(c => c.id !== m.club?.id && c.reputation >= rep - 2)
    .sort(() => Math.random() - 0.5);
  return candidates.map((p, idx) => {
    const buyer = buyers[idx] || buyers[0] || { shortName: 'Club Europeo' };
    const mult = 1.15 + Math.random() * 0.30;
    const amount = Math.round(((p.price || playerPrice(p.ovr, p.age)) * mult) / 50000) * 50000;
    return {
      id: `sale_${p.id}_${idx}`,
      playerId: p.id,
      playerName: p.name,
      role: p.role,
      ovr: p.ovr,
      age: p.age,
      buyerName: buyer.shortName || buyer.name,
      amount: Math.max(250000, amount),
    };
  });
}

/** Accept an incoming bid (100% cash now, or 85% + 20% future resale clause). */
export function sellManagerPlayer(m, offerId, { withResaleClause = false } = {}) {
  const offer = (m?.saleOffers || []).find(o => o.id === offerId);
  if (!m || !offer || !Array.isArray(m.squad)) return { ok: false, manager: m };
  const sIdx = m.squad.findIndex(p => p.id === offer.playerId);
  if (sIdx < 0) return { ok: false, manager: m };
  const sold = m.squad[sIdx];
  const bench = Array.isArray(m.bench) && m.bench.length ? [...m.bench] : generateBenchForClub(m.club);
  const bIdx = bench.findIndex(b => b.role === sold.role);
  const promoIdx = bIdx >= 0 ? bIdx : 0;
  const promoted = { ...bench[promoIdx], role: sold.role };

  const rep = m.club?.reputation || 70;
  const yOvr = clamp(rep - 7, 52, 82);
  const youthSub = {
    id: `youth_sub_${Date.now().toString(36)}_${Math.floor(Math.random() * 99)}`,
    role: bench[promoIdx].role,
    name: seededName(m.club?.country || 'ar', `ys:${m.club?.id}:${Date.now()}:${sold.id}`),
    age: 18,
    ovr: yOvr,
    att: bench[promoIdx].role === 'DEL' ? yOvr + 3 : yOvr - 6,
    def: bench[promoIdx].role === 'ARQ' || bench[promoIdx].role === 'DEF' ? yOvr + 3 : yOvr - 6,
    price: playerPrice(yOvr, 18),
  };

  const nextSquad = m.squad.map((p, i) => (i === sIdx ? promoted : p));
  const nextBench = bench.map((b, i) => (i === promoIdx ? youthSub : b));
  const cashNow = withResaleClause
    ? Math.max(150000, Math.round((offer.amount * 0.85) / 50000) * 50000)
    : offer.amount;
  const newClause = withResaleClause ? [{
    id: `clause_${sold.id}_${Date.now().toString(36)}`,
    playerName: sold.name,
    buyerName: offer.buyerName,
    sharePct: 0.20,
    estValue: Math.max(100000, Math.round((offer.amount * 0.25) / 50000) * 50000),
    seasonsLeft: 1,
  }] : [];

  return {
    ok: true,
    sold,
    promoted,
    amount: cashNow,
    withResaleClause,
    manager: {
      ...m,
      budget: (m.budget || 0) + cashNow,
      squad: nextSquad,
      bench: nextBench,
      resaleClauses: [...(m.resaleClauses || []), ...newClause],
      saleOffers: m.saleOffers.filter(o => o.id !== offerId),
    },
  };
}

/** Generate annual academy intake of 3 youth prospects (boosted when legacy includes Academia Juvenil). */
export function generateAcademyIntake(club, { youthAcademy = false, seed = 0 } = {}) {
  const rep = club?.reputation || 70;
  const country = club?.country || 'ar';
  const roles = ['DEF', 'MED', 'DEL'];
  return roles.map((role, idx) => {
    const key = `acad:${club?.id || 0}:${seed}:${idx}`;
    const r = seededRandom(key);
    const ovr = clamp(Math.round(rep - 12 + r * 7 + (youthAcademy ? 3 : 0)), 52, 82);
    const potential = clamp(Math.round(ovr + 8 + seededRandom(`${key}:pot`) * 9 + (youthAcademy ? 2 : 0)), ovr + 4, 93);
    const age = 17 + (idx % 2);
    const att = role === 'DEL' ? ovr + 3 : role === 'MED' ? ovr : Math.max(40, ovr - 7);
    const def = role === 'DEF' ? ovr + 3 : Math.max(40, ovr - 6);
    return {
      id: `acad_${club?.id || 0}_${seed}_${idx}_${Math.floor(r * 999)}`,
      name: seededName(country, key),
      role,
      age,
      ovr,
      potential,
      att,
      def,
      price: playerPrice(ovr, age),
      wage: playerWage({ ovr, age }),
    };
  });
}

/** Promote a youth academy prospect directly to the first-team bench (free homegrown talent). */
export function promoteAcademyProspect(m, prospectId) {
  const prospect = (m?.academyProspects || []).find(p => p.id === prospectId);
  if (!m || !prospect) return { ok: false, manager: m };
  const bench = Array.isArray(m.bench) ? [...m.bench] : [];
  let replaced = null;
  if (bench.length < 5) {
    bench.push({ ...prospect });
  } else {
    const weakIdx = bench.reduce((w, p, i) => (p.ovr < bench[w].ovr ? i : w), 0);
    replaced = bench[weakIdx];
    bench[weakIdx] = { ...prospect };
  }
  return {
    ok: true,
    prospect,
    replaced,
    manager: {
      ...m,
      bench,
      academyProspects: m.academyProspects.filter(p => p.id !== prospectId),
    },
  };
}

/** Loan a youth prospect out for 1 season to grow +3 to +5 OVR at a partner club. */
export function loanOutProspect(m, prospectId) {
  const prospect = (m?.academyProspects || []).find(p => p.id === prospectId);
  if (!m || !prospect) return { ok: false, manager: m };
  const destPool = CLUBS.filter(c => c.id !== m.club?.id && c.reputation <= (m.club?.reputation || 75) - 2);
  const dest = destPool.length ? destPool[Math.floor(Math.random() * destPool.length)] : { shortName: 'Club de Ascenso' };
  const loaned = {
    ...prospect,
    loanClub: dest.shortName || dest.name,
  };
  return {
    ok: true,
    loaned,
    manager: {
      ...m,
      academyProspects: m.academyProspects.filter(p => p.id !== prospectId),
      loanedOut: [...(m.loanedOut || []), loaned],
    },
  };
}

/** Available National Team managerial jobs once prestige is high enough (74+). */
export function generateNationalOffers(m, prestige = getPrestige(m)) {
  if (!m || prestige < 74) return [];
  const currId = m.nationalTeam?.countryId;
  const pool = COUNTRIES.filter(c => c.id !== currId && getNationalTeamOvr(c.id) <= prestige + 5);
  const sorted = [...pool].sort((a, b) => Math.abs(getNationalTeamOvr(a.id) - prestige) - Math.abs(getNationalTeamOvr(b.id) - prestige));
  return sorted.slice(0, 2).map(c => ({
    countryId: c.id,
    name: c.nationalTeam,
    countryName: c.name,
    flag: c.flag,
    teamOvr: getNationalTeamOvr(c.id),
  }));
}

export function signNationalTeam(m, countryId) {
  const country = getCountryById(countryId);
  if (!m || !country) return m;
  return {
    ...m,
    nationalTeam: {
      countryId: country.id,
      name: country.nationalTeam,
      countryName: country.name,
      flag: country.flag,
      teamOvr: getNationalTeamOvr(country.id),
      titles: m.nationalTeam?.titles || 0,
    },
    nationalOffers: [],
  };
}

export function leaveNationalTeam(m) {
  if (!m?.nationalTeam) return m;
  return { ...m, nationalTeam: null };
}

function advanceSquad(squad = [], club) {
  const rep = club?.reputation || 70;
  const country = club?.country || 'ar';
  return squad.map((p, idx) => {
    const nextAge = p.age + 1;
    if (nextAge >= 36) {
      const ovr = clamp(rep - 4, 55, 86);
      const att = p.role === 'DEL' ? clamp(ovr + 3, 52, 92) : p.role === 'MED' ? ovr : clamp(ovr - 8, 45, 85);
      const def = p.role === 'ARQ' || p.role === 'DEF' ? clamp(ovr + 3, 52, 92) : clamp(ovr - 6, 45, 85);
      return {
        id: `youth_${Date.now().toString(36)}_${idx}`,
        name: seededName(country, `youth:${club?.id}:${nextAge}:${idx}:${Math.random()}`),
        role: p.role,
        age: 18,
        ovr,
        att,
        def,
        price: playerPrice(ovr, 18),
      };
    }
    const delta = nextAge <= 23 ? (Math.random() < 0.7 ? 2 : 1) : nextAge >= 33 ? -1 : (Math.random() < 0.35 ? 1 : 0);
    const nextOvr = clamp(p.ovr + delta, 55, 95);
    return {
      ...p,
      age: nextAge,
      ovr: nextOvr,
      att: clamp(p.att + delta, 40, 97),
      def: clamp(p.def + delta, 40, 97),
      price: playerPrice(nextOvr, nextAge),
    };
  });
}

export function createManager({ name, clubId, style = 'lirico', cabala = 'traje_negro', legacy = null }) {
  const club = getClubById(clubId);
  const squad = generateSquadForClub(club);
  if (legacy?.heirInfo?.name && squad.length >= 11) {
    const heirOvr = clamp(legacy.heirInfo.ovr || 78, 68, 88);
    squad[10] = {
      ...squad[10],
      id: `heir_${club.id}`,
      name: legacy.heirInfo.name,
      age: 19,
      ovr: heirOvr,
      att: heirOvr + 2,
      def: Math.max(45, heirOvr - 16),
      price: playerPrice(heirOvr, 19),
      isHeir: true,
    };
  }
  const ownerMult = legacy?.isClubOwner ? 1.45 : 1;
  const fortuneBoost = legacy?.personalFortuneBonus || 0;
  const projectBudget = legacy?.projectBudget || 0;
  if (legacy?.youthAcademy && squad.length >= 2) {
    // Boost a young squad prospect thanks to the player's youth academy project
    const youngIdx = squad.reduce((best, p, i) => (p.age < squad[best].age && !p.isHeir ? i : best), 0);
    const prospect = squad[youngIdx];
    const nextOvr = clamp(prospect.ovr + 2, 55, 95);
    squad[youngIdx] = { ...prospect, ovr: nextOvr, att: clamp(prospect.att + 2, 45, 97), def: clamp(prospect.def + 2, 45, 97) };
  }
  const base = {
    version: 2,
    name: name || 'El Míster',
    style,
    cabala,
    formation: '4-4-2',
    approach: 'Equilibrado',
    club: { ...club },
    legacy,
    squad,
    bench: generateBenchForClub(club),
    budget: Math.round(computeClubBudget(club) * ownerMult + fortuneBoost + projectBudget),
    marketTargets: [],
    saleOffers: [],
    academyProspects: generateAcademyIntake(club, { youthAcademy: Boolean(legacy?.youthAcademy), seed: 0 }),
    loanedOut: [],
    resaleClauses: [],
    nationalTeam: null,
    nationalOffers: [],
    seasons: 0,
    matches: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    titles: 0,
    trophyNames: [],
    history: [],
    strikes: 0,
    inCup: Boolean(estimatedEntry(club).tier),
    qualifiedFor: estimatedEntry(club),
    world: {}, // the manager career has its own promotions/relegations
    pendingOffers: null,
    fired: false,
  };
  base.marketTargets = generateManagerMarket(base);
  base.saleOffers = generateSaleOffers(base);
  return base;
}

/** Migrate the old manager save format (team: { id: 'boca', rep, ... }). */
export function normalizeManager(raw) {
  if (!raw) return null;
  if (raw.version === 2 && raw.club) {
    const world = raw.world || {};
    return withWorld(world, () => {
      const club = refreshClub(raw.club);
      const squad = Array.isArray(raw.squad) && raw.squad.length === 11 ? raw.squad : generateSquadForClub(club);
      const bench = Array.isArray(raw.bench) && raw.bench.length >= 3 ? raw.bench : generateBenchForClub(club);
      const budget = Number.isFinite(raw.budget) ? raw.budget : computeClubBudget(club);
      const withDefaults = {
        ...raw,
        world,
        club,
        squad,
        bench,
        budget,
        qualifiedFor: raw.qualifiedFor || estimatedEntry(club),
        pendingOffers: raw.pendingOffers?.map(c => refreshClub(c)) || null,
      };
      return {
        ...withDefaults,
        marketTargets: Array.isArray(raw.marketTargets) && raw.marketTargets.length ? raw.marketTargets : generateManagerMarket(withDefaults),
        saleOffers: Array.isArray(raw.saleOffers) ? raw.saleOffers : generateSaleOffers(withDefaults),
        academyProspects: Array.isArray(raw.academyProspects)
          ? raw.academyProspects
          : generateAcademyIntake(club, { youthAcademy: Boolean(raw.legacy?.youthAcademy), seed: raw.seasons || 0 }),
        loanedOut: Array.isArray(raw.loanedOut) ? raw.loanedOut : [],
        resaleClauses: Array.isArray(raw.resaleClauses) ? raw.resaleClauses : [],
        nationalTeam: raw.nationalTeam || null,
        nationalOffers: Array.isArray(raw.nationalOffers) ? raw.nationalOffers : [],
      };
    });
  }
  const byName = raw.team?.name ? CLUBS.find(c => raw.team.name.startsWith(c.name) || c.name.startsWith(raw.team.name)) : null;
  const club = byName || getClubById(451);
  const styleMap = { menotti: 'lirico', bilardo: 'resultadista', bielsa: 'intenso', gallardo: 'copero' };
  return {
    ...createManager({ name: raw.name, clubId: club.id, style: styleMap[raw.style] || 'lirico', cabala: raw.cabala || 'traje_negro' }),
    formation: FORMATIONS[raw.formation] ? raw.formation : '4-4-2',
    approach: APPROACHES[raw.approach] ? raw.approach : 'Equilibrado',
    seasons: raw.seasons || 0,
    matches: raw.matches || 0,
    wins: raw.wins || 0,
    draws: raw.draws || 0,
    losses: raw.losses || 0,
    titles: raw.titles || 0,
    trophyNames: raw.trophyNames || [],
    history: (raw.history || []).map(h => ({ ...h, club: h.club || h.team })),
  };
}

export function getPrestige(m) {
  const winPct = m.matches ? m.wins / m.matches : 0.4;
  const legacyBoost = m.legacy ? Math.round((m.legacy.fame || 0) / 6) : 0;
  const courseBoost = m.legacy?.coachingCourse && m.seasons < 2 ? 3 : 0;
  const projectPrestige = m.legacy?.projectPrestige || 0;
  return Math.round(clamp(66 + m.titles * 4 + Math.min(10, m.seasons) + (winPct - 0.4) * 40 + legacyBoost + courseBoost + projectPrestige, 55, 99));
}

export function getTactics(m) {
  const s = DT_STYLES.find(x => x.id === m.style) || DT_STYLES[0];
  const f = FORMATIONS[m.formation] || FORMATIONS['4-4-2'];
  const a = APPROACHES[m.approach] || APPROACHES.Equilibrado;
  let att = s.att + f.att + a.att;
  let def = s.def + f.def + a.def;
  if (m.cabala === 'traje_negro') def += 2;
  if (m.cabala === 'pie_derecho') att += 2;
  const legacyHome = m.legacy && m.legacy.clubId === m.club.id ? 3 : 0;
  let squadBonus = 0;
  if (Array.isArray(m.squad) && m.squad.length) {
    const { avgOvr } = squadSummary(m.squad);
    squadBonus = clamp(Math.round((avgOvr - m.club.reputation) * 0.6), -3, 6);
  }
  return {
    att: att + squadBonus,
    def: def + squadBonus,
    squadBonus,
    giantKiller: a.giantKiller || 0,
    cupBonus: (s.cup || 0) + (m.cabala === 'caramelos' ? 0.04 : 0),
    legacyHome,
  };
}

function playMatch(power, tactics, oppPower, home, cabala, incidents, label) {
  const giant = oppPower > power ? tactics.giantKiller : 0;
  const { gf: goals, ga } = simulateScore(power, oppPower, { home, attack: tactics.att + giant, defense: tactics.def });
  let gf = goals;
  if (gf === ga && cabala === 'rosario' && Math.random() < 0.1) {
    gf += 1;
    if (incidents.length < 4) incidents.push(`${label}: ¡el rosario hizo efecto! Gol en el minuto 94.`);
  }
  return { gf, ga };
}

function simulateManagerSeasonInWorld(m, { deferFinals = false } = {}) {
  const tactics = getTactics(m);
  let squadDepthBonus = 0;
  const incidents = [];
  if (Array.isArray(m.squad) && m.squad.length && Math.random() < (m.style === 'intenso' ? 0.55 : 0.35)) {
    const hurt = m.squad[Math.floor(Math.random() * m.squad.length)];
    const sub = (m.bench || []).find(b => b.role === hurt.role) || (m.bench || [])[0];
    if (sub) {
      const drop = sub.ovr >= hurt.ovr - 4;
      squadDepthBonus = drop ? 0 : -2;
      incidents.push(`🩹 Lesión de ${hurt.name} (${hurt.ovr}): cubrió el suplente ${sub.name} (${sub.ovr})${drop ? ' sin bajar el nivel.' : '.'}`);
    }
  }
  const power = m.club.reputation + tactics.legacyHome + squadDepthBonus;
  const leagueClubs = CLUBS.filter(c => c.league === m.club.league && c.id !== m.club.id);
  const rounds = Math.max(1, Math.ceil(30 / Math.max(1, leagueClubs.length)));
  if (m.legacy?.hasStatue && m.legacy?.clubId) {
    const legName = m.legacy.playerName || 'tu leyenda';
    if (m.club.id === m.legacy.clubId) {
      incidents.push(`🗽 El estadio ovacionó frente al monumento de ${legName} antes del debut.`);
    } else if (leagueClubs.some(c => c.id === m.legacy.clubId)) {
      incidents.push(`🗽 Visita especial a ${m.legacy.clubName}, donde todavía brilla la estatua de ${legName}.`);
    }
  }

  let w = 0; let d = 0; let l = 0; let gf = 0; let ga = 0;
  let fecha = 0;
  for (let r = 0; r < rounds; r++) {
    leagueClubs.forEach(opp => {
      fecha += 1;
      const res = playMatch(power, tactics, opp.reputation + rnd(-4, 4), (r + fecha) % 2 === 0, m.cabala, incidents, `Fecha ${fecha} vs ${opp.shortName}`);
      gf += res.gf; ga += res.ga;
      if (res.gf > res.ga) {
        w += 1;
        if (res.gf - res.ga >= 3 && incidents.length < 4) incidents.push(`Fecha ${fecha}: goleada ${res.gf}-${res.ga} a ${opp.shortName}.`);
      } else if (res.gf === res.ga) d += 1;
      else {
        l += 1;
        if (opp.rivals?.includes(m.club.id) && incidents.length < 4) incidents.push(`Fecha ${fecha}: derrota dolorosa en el clásico ante ${opp.shortName}.`);
      }
    });
  }
  const games = w + d + l;
  const points = w * 3 + d;

  // Rest of the league plays under the same match model (neutral tactics)
  const neutral = { att: 0, def: 0, giantKiller: 0 };
  const allClubs = [...leagueClubs, { ...m.club, reputation: power }];
  const table = leagueClubs.map(c => {
    let pts = 0;
    let k = 0;
    for (let i = 0; i < games; i++) {
      const pool = allClubs.filter(o => o.id !== c.id);
      const opp = pool[k++ % pool.length];
      const res = playMatch(c.reputation + rnd(-3, 3), neutral, opp.reputation + rnd(-4, 4), i % 2 === 0, null, [], '');
      pts += res.gf > res.ga ? 3 : res.gf === res.ga ? 1 : 0;
    }
    return { clubId: c.id, name: c.shortName, points: pts, isUs: false };
  });
  table.push({ clubId: m.club.id, name: m.club.shortName, points, isUs: true });
  table.sort((a, b) => b.points - a.points || (a.isUs ? -1 : 1));
  const position = table.findIndex(t => t.isUs) + 1;

  // Expected finishing position by reputation
  const expected = [...leagueClubs, m.club].sort((a, b) => b.reputation - a.reputation).findIndex(c => c.id === m.club.id) + 1;
  const league = getLeague(m.club.league);
  const cupPower = power + (tactics.att + tactics.def) / 2;
  const finalWin = (oppRep) => Math.random() < clamp(0.5 + (cupPower - oppRep) / 50 + tactics.cupBonus, 0.15, 0.85);

  // League: title, promotion (direct or play-off) and relegation
  const lg = leagueOutcome(m.club, table, position);
  const isChampion = !league.secondTier && position === 1;
  let promoted = lg.directPromotion;
  let playoffWon = null;
  if (lg.playoff) {
    playoffWon = Math.random() < clamp(0.3 + (power - 70) / 40, 0.15, 0.7);
    promoted = playoffWon;
  }
  const relegated = lg.relegated;

  // National cup (lower divisions included) and international cup (if qualified)
  const domestic = simulateDomesticCup(m.club, cupPower, tactics.cupBonus);
  const entry = m.qualifiedFor?.clubId === m.club.id
    ? (m.qualifiedFor.tier ? { tier: m.qualifiedFor.tier, name: m.qualifiedFor.name } : null)
    : (estimatedEntry(m.club).tier ? { tier: estimatedEntry(m.club).tier, name: estimatedEntry(m.club).name } : null);
  const continental = simulateContinental(entry, m.club, cupPower, tactics.cupBonus);

  const pendingFinals = [];
  if (deferFinals && domestic?.final) {
    pendingFinals.push({
      kind: 'domestic',
      name: domestic.name,
      opponent: domestic.final.opponent,
      opponentClubId: domestic.final.opponentClubId || null,
      opponentRep: domestic.final.opponentRep,
    });
  }
  if (deferFinals && continental?.final) {
    pendingFinals.push({
      kind: 'continental',
      name: continental.name,
      opponent: continental.final.opponent,
      opponentClubId: continental.final.opponentClubId || null,
      opponentRep: continental.final.opponentRep,
    });
  }

  const domesticWon = deferFinals ? false : Boolean(domestic?.final && finalWin(domestic.final.opponentRep));
  const continentalWon = deferFinals ? false : Boolean(continental?.final && finalWin(continental.final.opponentRep));
  const cup = continental ? {
    name: continental.name,
    reached: continental.final ? 'Final' : continental.reached,
    won: continentalWon,
    eliminatedBy: continental.final && !continentalWon ? continental.final.opponent : continental.eliminatedBy,
  } : null;

  const titles = [];
  const year = START_YEAR + m.seasons;
  if (isChampion) titles.push(`${league.short} (${m.club.shortName}, ${year})`);
  if (promoted && league.promotesTo) titles.push(`Ascenso a ${getLeague(league.promotesTo).short} (${m.club.shortName}, ${year})`);
  if (domesticWon) titles.push(`${domestic.name} (${m.club.shortName}, ${year})`);
  if (continentalWon) titles.push(`${continental.name} (${m.club.shortName}, ${year})`);

  // Optional dual-role National Team tournament or qualifying campaign
  let national = null;
  if (m.nationalTeam) {
    const ntCountry = getCountryById(m.nationalTeam.countryId);
    const isWorldCup = m.seasons % 4 === 0;
    const isContinental = m.seasons % 4 === 2;
    const ntPower = clamp(Math.round((m.nationalTeam.teamOvr || getNationalTeamOvr(ntCountry.id)) + (tactics.att + tactics.def) / 4), 65, 95);
    if (isWorldCup || isContinental) {
      const ntName = isWorldCup
        ? `Copa del Mundo ${year}`
        : ntCountry.continent === 'eu' ? `Eurocopa ${year}` : ntCountry.continent === 'na' ? `Copa Oro ${year}` : `Copa América ${year}`;
      const ntRes = simulateNationalTournament({
        countryId: ntCountry.id,
        overall: ntPower,
        isCaptain: true,
        isWorldCup,
        adj: tactics.cupBonus || 0,
      });
      const ntOppRep = ntRes.finalOpponent ? getNationalTeamOvr(ntRes.finalOpponent.id) : 82;
      const ntWon = Boolean(ntRes.reachedFinal && Math.random() < clamp(0.5 + (ntPower - ntOppRep) / 45 + (tactics.cupBonus || 0), 0.18, 0.85));
      if (ntWon) titles.push(`${ntName} (${ntCountry.nationalTeam})`);
      national = {
        countryId: ntCountry.id,
        name: ntCountry.nationalTeam,
        flag: ntCountry.flag,
        tournamentName: ntName,
        reached: ntRes.reachedFinal ? 'Final' : ntRes.reached,
        won: ntWon,
        eliminatedBy: ntRes.reachedFinal && !ntWon ? ntRes.finalOpponent?.name : ntRes.eliminatedBy,
      };
      incidents.unshift(`${ntCountry.flag} ${ntName}: ${ntWon ? '¡CAMPEÓN con la Selección!' : `llegaron hasta ${national.reached.toLowerCase()}`}.`);
    } else {
      national = {
        countryId: ntCountry.id,
        name: ntCountry.nationalTeam,
        flag: ntCountry.flag,
        tournamentName: `Eliminatorias ${year}`,
        reached: 'Ventana FIFA disputada',
        won: false,
        eliminatedBy: null,
      };
    }
  }

  // Next season and the world
  const qualifiedFor = computeQualification(m.club, league.secondTier ? null : position, domesticWon);
  const moved = updateWorld(m.world || {}, {
    playerLeague: m.club.league,
    playerTable: table.map(t => ({ clubId: t.clubId, points: t.points })),
    playerClubId: m.club.id,
    playerPromotion: playoffWon,
  });
  const moves = moved.moves;
  // Clubs grow and shrink in the manager's world too
  const { world, news: worldNews } = evolveClubs(moved.world, {
    playerTable: table.map(t => ({ clubId: t.clubId, points: t.points })),
    playerClubId: m.club.id,
    playerTitles: titles.map(() => ({ weight: 15 })),
    moves,
  });

  // Board verdict: relegation = sacked; two bad seasons in a row (or finishing last) too
  let verdict = 'ok';
  const bad = position > expected + 4;
  if (relegated) verdict = 'fired';
  else if (isChampion || continentalWon || promoted || domesticWon) verdict = 'praised';
  else if (position === table.length && table.length >= 6) verdict = 'fired';
  else if (bad) verdict = m.strikes >= 1 ? 'fired' : 'warning';

  return {
    year, games, w, d, l, gf, ga, points, position, expected,
    table, isChampion, cup, domestic: domestic ? { name: domestic.name, reached: domestic.final ? 'Final' : domestic.reached, won: domesticWon, eliminatedBy: domestic.eliminatedBy } : null,
    national,
    titles, incidents, verdict, promoted, relegated, playoff: lg.playoff, qualifiedFor, world, moves,
    pendingFinals,
    worldNews: relevantNews(worldNews, { clubId: m.club.id, leagueId: m.club.league, limit: 4 }),
  };
}

export function simulateManagerSeason(m, opts = {}) {
  return withWorld(m.world || {}, () => simulateManagerSeasonInWorld(m, opts));
}

/** Play one tactical cup final from the dugout: halftime talk, key substitution, and penalty takers. */
export function resolveManagerFinal(m, finalItem, { talk = 'motivar', sub = 'delantero', takers = [] } = {}, rng = Math.random) {
  const tactics = getTactics(m);
  const oppRep = finalItem?.opponentRep || 75;
  const teamPower = (m?.club?.reputation || 70) + tactics.legacyHome + (tactics.att + tactics.def) / 2;
  const underDog = oppRep > teamPower;

  const talkBonus = talk === 'motivar' ? 0.07 : talk === 'tactica' ? (underDog ? 0.09 : 0.04) : 0.04;
  const subBonus = sub === 'delantero' ? 0.05 : sub === 'extremo' ? 0.05 : 0.04;
  const regWinP = clamp(0.32 + (teamPower - oppRep) * 0.012 + talkBonus + subBonus + (tactics.cupBonus || 0), 0.14, 0.72);
  const drawP = 0.30;

  const roll = rng();
  if (roll < regWinP) {
    const scoreLine = roll < regWinP * 0.45 ? '2-0' : '2-1';
    return {
      kind: finalItem.kind,
      name: finalItem.name,
      opponent: finalItem.opponent,
      won: true,
      viaPenalties: false,
      scoreLine,
      shootout: null,
      summary: `¡Victoria táctica ${scoreLine} en los 90'! El cambio clave dio resultado.`,
    };
  }
  if (roll < regWinP + drawP) {
    const squad = m?.squad || [];
    const gk = squad.find(p => p.role === 'ARQ') || { ovr: teamPower };
    const picked = takers.length ? takers : [...squad].filter(p => p.role !== 'ARQ').sort((a, b) => b.att - a.att).slice(0, 3);
    const calmer = talk === 'calma' ? 0.06 : 0;
    let us = 0;
    let them = 0;
    const kicks = [];
    for (let i = 0; i < 3; i++) {
      const kicker = picked[i % Math.max(1, picked.length)] || { name: `Pateador ${i + 1}`, ovr: 72, att: 72 };
      const ourP = clamp(0.58 + (((kicker.att || kicker.ovr) - 72) * 0.01) + calmer, 0.45, 0.90);
      const theirP = clamp(0.65 + ((oppRep - (gk.ovr || 72)) * 0.008), 0.45, 0.85);
      const scored = rng() < ourP;
      const oppScored = rng() < theirP;
      if (scored) us += 1;
      if (oppScored) them += 1;
      kicks.push({ kicker: kicker.name, scored, oppScored });
    }
    let won = us > them;
    if (us === them) {
      const sdP = clamp(0.5 + (teamPower - oppRep) * 0.01 + calmer, 0.35, 0.75);
      won = rng() < sdP;
      if (won) us += 1; else them += 1;
    }
    return {
      kind: finalItem.kind,
      name: finalItem.name,
      opponent: finalItem.opponent,
      won,
      viaPenalties: true,
      scoreLine: '1-1',
      shootout: { us, them, kicks },
      summary: won
        ? `¡CAMPEONES POR PENALES (${us}-${them}) tras el 1-1! Tus elegidos no fallaron.`
        : `Empate 1-1 y derrota dramática por penales (${us}-${them}).`,
    };
  }
  const loseScore = roll < regWinP + drawP + 0.14 ? '1-2' : '0-1';
  return {
    kind: finalItem.kind,
    name: finalItem.name,
    opponent: finalItem.opponent,
    won: false,
    viaPenalties: false,
    scoreLine: loseScore,
    shootout: null,
    summary: `No alcanzó en la final (${loseScore} ante ${finalItem.opponent}).`,
  };
}

/** Merge playable final outcomes back into a deferred season result before applyManagerSeason. */
export function finalizeManagerFinals(m, result, outcomes = []) {
  const nextTitles = [...(result.titles || [])];
  const nextDomestic = result.domestic ? { ...result.domestic } : null;
  const nextCup = result.cup ? { ...result.cup } : null;
  const nextIncidents = [...(result.incidents || [])];
  let anyFinalWon = false;

  outcomes.forEach(o => {
    if (o.kind === 'domestic' && nextDomestic) {
      nextDomestic.won = o.won;
      nextDomestic.summary = o.summary;
      if (!o.won) nextDomestic.eliminatedBy = o.opponent;
      else {
        anyFinalWon = true;
        nextTitles.push(`${nextDomestic.name} (${m.club.shortName}, ${result.year})`);
      }
      nextIncidents.unshift(`🏆 Final ${nextDomestic.name}: ${o.summary}`);
    } else if (o.kind === 'continental' && nextCup) {
      nextCup.won = o.won;
      nextCup.summary = o.summary;
      nextCup.eliminatedBy = o.won ? null : o.opponent;
      if (o.won) {
        anyFinalWon = true;
        nextTitles.push(`${nextCup.name} (${m.club.shortName}, ${result.year})`);
      }
      nextIncidents.unshift(`⭐ Final ${nextCup.name}: ${o.summary}`);
    }
  });

  const lg = getLeague(m.club.league);
  const qualifiedFor = computeQualification(m.club, lg.secondTier ? null : result.position, Boolean(nextDomestic?.won));
  const verdict = !result.relegated && anyFinalWon ? 'praised' : result.verdict;
  return {
    ...result,
    domestic: nextDomestic,
    cup: nextCup,
    titles: nextTitles,
    qualifiedFor,
    verdict,
    incidents: nextIncidents.slice(0, 6),
    pendingFinals: [],
  };
}

export function generateManagerOffers(m, prestige = getPrestige(m)) {
  return withWorld(m.world || {}, () => offersInWorld(m, prestige));
}

function offersInWorld(m, prestige) {
  const pool = getDtClubs().filter(c => c.id !== m.club.id && c.reputation <= prestige + 4);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const up = shuffled.filter(c => c.reputation > m.club.reputation).slice(0, 2);
  const rest = shuffled.filter(c => !up.includes(c)).slice(0, 3 - up.length);
  const offers = [...up, ...rest].slice(0, 3);
  // The club where you are a legend always calls back
  if (m.legacy?.clubId && m.legacy.clubId !== m.club.id && !offers.some(c => c.id === m.legacy.clubId)) {
    const home = getClubById(m.legacy.clubId);
    if (home) offers.unshift(home);
  }
  return offers.slice(0, 4);
}

export function applyManagerSeason(m, result) {
  const next = {
    ...m,
    seasons: m.seasons + 1,
    matches: m.matches + result.games,
    wins: m.wins + result.w,
    draws: m.draws + result.d,
    losses: m.losses + result.l,
    titles: m.titles + result.titles.length,
    trophyNames: [...m.trophyNames, ...result.titles],
    history: [{
      year: result.year, club: m.club.name, points: result.points, position: result.position,
      wins: result.w, draws: result.d, losses: result.l, gf: result.gf, ga: result.ga,
      isChampion: result.isChampion, cup: result.cup,
    }, ...m.history].slice(0, 40),
    inCup: Boolean(result.qualifiedFor?.tier),
    qualifiedFor: result.qualifiedFor,
    world: result.world || m.world || {},
    strikes: result.verdict === 'warning' ? m.strikes + 1 : 0,
    fired: result.verdict === 'fired',
  };
  // Your club's level after a year of change in the world
  const worldRep = result.world?.rep?.[m.club.id];
  const level = worldRep !== undefined ? Math.round(worldRep) : (getClubById(m.club.id).baseReputation ?? m.club.reputation);
  next.club = { ...m.club, reputation: level };
  // Promotion / relegation of your club
  const lg = getLeague(m.club.league);
  if (result.promoted && lg.secondTier && lg.promotesTo) {
    next.club = { ...next.club, league: lg.promotesTo };
  } else if (result.relegated) {
    const second = LEAGUES.find(l => l.secondTier && l.promotesTo === m.club.league);
    if (second) next.club = { ...next.club, league: second.id };
  }
  const baseSquad = Array.isArray(m.squad) && m.squad.length === 11 ? m.squad : generateSquadForClub(next.club);
  next.squad = advanceSquad(baseSquad, next.club);
  const baseBench = Array.isArray(m.bench) && m.bench.length >= 3 ? m.bench : generateBenchForClub(next.club);
  next.bench = advanceSquad(baseBench, next.club);

  // Return loaned youth players with +3 to +5 OVR growth
  const returnedLoans = (m.loanedOut || []).map(p => {
    const gain = 3 + Math.floor(Math.random() * 3);
    const grownOvr = clamp(p.ovr + gain, 56, p.potential || 90);
    return {
      ...p,
      loanClub: undefined,
      age: p.age + 1,
      ovr: grownOvr,
      att: clamp(p.att + gain, 45, 95),
      def: clamp(p.def + gain, 45, 95),
      price: playerPrice(grownOvr, p.age + 1),
      wage: playerWage({ ovr: grownOvr, age: p.age + 1 }),
    };
  });
  next.loanedOut = [];
  next.academyProspects = [
    ...returnedLoans,
    ...generateAcademyIntake(next.club, { youthAcademy: Boolean(m.legacy?.youthAcademy), seed: next.seasons }),
  ].slice(0, 6);

  // Settle matured resale clauses + annual wage-vs-revenue balance
  const resaleIncome = (m.resaleClauses || []).reduce((sum, cl) => sum + (cl.estValue || 0), 0);
  next.resaleClauses = [];
  const finances = evaluateClubFinances(next);
  const seasonGrant = Math.round(computeClubBudget(next.club) * 0.4) + result.titles.length * 1000000;
  const wageAdjustment = Math.round(finances.netBalance * 0.25);
  next.budget = Math.max(0, (m.budget || 0) + seasonGrant + wageAdjustment + resaleIncome);

  if (result.national?.won && next.nationalTeam) {
    next.nationalTeam = { ...next.nationalTeam, titles: (next.nationalTeam.titles || 0) + 1 };
  }

  next.marketTargets = generateManagerMarket(next);
  next.saleOffers = generateSaleOffers(next);
  const prestigeNow = getPrestige(next);
  next.pendingOffers = next.fired || result.isChampion || result.cup?.won || result.promoted || Math.random() < 0.5
    ? generateManagerOffers(next, prestigeNow)
    : null;
  next.nationalOffers = !next.fired && !next.nationalTeam && prestigeNow >= 74
    ? generateNationalOffers(next, prestigeNow)
    : (m.nationalOffers || []);
  return next;
}

export function signWithClub(m, clubId) {
  return withWorld(m.world || {}, () => signInWorld(m, clubId));
}

function signInWorld(m, clubId) {
  const club = getClubById(clubId);
  const next = {
    ...m,
    club: { ...club },
    squad: generateSquadForClub(club),
    bench: generateBenchForClub(club),
    academyProspects: generateAcademyIntake(club, { youthAcademy: Boolean(m.legacy?.youthAcademy), seed: m.seasons || 0 }),
    loanedOut: [],
    resaleClauses: [],
    budget: computeClubBudget(club),
    strikes: 0,
    fired: false,
    pendingOffers: null,
    inCup: Boolean(estimatedEntry(club).tier),
    qualifiedFor: estimatedEntry(club),
  };
  next.marketTargets = generateManagerMarket(next);
  next.saleOffers = generateSaleOffers(next);
  return next;
}
