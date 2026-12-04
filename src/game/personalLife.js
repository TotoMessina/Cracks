import { CLUBS, findClub, getCountryById, getLeague } from '../data/clubs';
import { getResidenceCosts, getResidenceLevel, RETIREMENT_PROJECTS } from '../data/store';
import { seededName, seededRandom } from './rivals';
import { scheduleDilemma } from './dilemmaSchedule';

const LANGUAGES_BY_COUNTRY = {
  ar: 'es', uy: 'es', co: 'es', cl: 'es', py: 'es', pe: 'es', mx: 'es', es: 'es',
  br: 'pt', pt: 'pt', en: 'en', sco: 'en', us: 'en', it: 'it', fr: 'fr', de: 'de', nl: 'nl', tr: 'tr', ksa: 'ar',
};
const LANGUAGE_LABELS = { es: 'Español', pt: 'Portugués', en: 'Inglés', it: 'Italiano', fr: 'Francés', de: 'Alemán', nl: 'Neerlandés', tr: 'Turco', ar: 'Árabe' };
const ROMANCE_LANGUAGES = new Set(['es', 'pt', 'it', 'fr']);
const CIRCLE = [
  { id: 'friend', role: 'Amistad del barrio', affinity: 76 },
  { id: 'family', role: 'Referente familiar', affinity: 77 },
  { id: 'advisor', role: 'Asesor de imagen', affinity: 62 },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const metric = (value, fallback = 0) => clamp(Math.round(Number.isFinite(value) ? value : fallback), 0, 100);
const languageIn = country => LANGUAGES_BY_COUNTRY[country] || 'es';

function localContext(club) {
  const league = getLeague(club?.league);
  const country = league.country || 'ar';
  return { country, language: languageIn(country), countryName: league.countryName || 'Argentina' };
}

const identity = player => `${player.name || 'pibe'}:${player.country || 'ar'}`;

function visit(adaptation, context, nativeLanguage) {
  if (adaptation.countries[context.country] !== undefined && adaptation.languages[context.language] !== undefined) return adaptation;
  const language = adaptation.languages[context.language] ?? (ROMANCE_LANGUAGES.has(nativeLanguage) && ROMANCE_LANGUAGES.has(context.language) ? 42 : 27);
  return {
    countries: { ...adaptation.countries, [context.country]: adaptation.countries[context.country] ?? (language >= 75 ? 70 : 52) },
    languages: { ...adaptation.languages, [context.language]: language },
  };
}

function learn(adaptation, context, cultureGain, languageGain) {
  return {
    countries: { ...adaptation.countries, [context.country]: metric(adaptation.countries[context.country] + cultureGain) },
    languages: { ...adaptation.languages, [context.language]: metric(adaptation.languages[context.language] + languageGain) },
  };
}

function initialAdaptation(player, nativeLanguage) {
  const nativeCountry = player.country || 'ar';
  let adaptation = { countries: { [nativeCountry]: 100 }, languages: { [nativeLanguage]: 100 } };
  for (const season of player.seasonHistory || []) {
    const league = season.clubLeague || CLUBS.find(club => club.name === season.clubName)?.league;
    if (!league) continue;
    const context = localContext({ league });
    adaptation = learn(visit(adaptation, context, nativeLanguage), context, 26, 25);
  }
  return adaptation;
}

function createPartner(player, status, sinceAge) {
  const key = `${identity(player)}:partner:${sinceAge}`;
  return {
    name: seededName(player.country, key), status, sinceAge,
    compatibility: 66 + Math.floor(seededRandom(key) * 24), happiness: 76,
  };
}

function createChild(player, bornAtAge, mentored, index = 0) {
  const key = `${identity(player)}:child:${bornAtAge}:${index}`;
  const [firstName, ...fallbackSurname] = seededName(player.country, key).split(' ');
  const surname = (player.name || '').trim().split(/\s+/).slice(1).join(' ') || fallbackSurname.join(' ');
  return { id: `child:${bornAtAge}:${index}`, name: `${firstName} ${surname}`, bornAtAge, mentored, affinity: mentored ? 84 : 72 };
}

export function getPersonalLife(player) {
  const saved = player.personalLife;
  const legacy = player.family;
  const age = player.age ?? 16;
  const nativeLanguage = languageIn(player.country || 'ar');
  const context = localContext(player.currentClub);
  const savedAdaptation = saved?.adaptation;
  const adaptation = visit(savedAdaptation?.countries && savedAdaptation?.languages
    ? savedAdaptation : initialAdaptation(player, nativeLanguage), context, nativeLanguage);
  return {
    partner: saved?.partner || (legacy?.partner ? createPartner(player, legacy.partner, legacy.childBornAge ?? age) : null),
    children: saved?.children?.length ? saved.children : legacy?.hasChild
      ? [createChild(player, legacy.childBornAge ?? age, Boolean(legacy.childMentored))] : [],
    circle: saved?.circle?.length ? saved.circle : CIRCLE.map(member => ({ ...member, name: seededName(player.country, `${identity(player)}:${member.id}`) })),
    wellbeing: metric(saved?.wellbeing, 72),
    adaptation,
    coachingCourse: saved?.coachingCourse ?? null,
    rootsCountry: saved?.rootsCountry ?? null,
  };
}

export function personalLifeState(player, personalLife = getPersonalLife(player)) {
  const eldest = personalLife.children[0];
  return {
    personalLife,
    family: {
      ...player.family,
      partner: personalLife.partner?.status ?? null,
      hasChild: Boolean(eldest), childBornAge: eldest?.bornAtAge ?? null, childMentored: Boolean(eldest?.mentored),
    },
  };
}

export function getLocalAdaptation(player, personalLife = getPersonalLife(player)) {
  const context = localContext(player.currentClub);
  const culture = personalLife.adaptation.countries[context.country];
  const language = personalLife.adaptation.languages[context.language];
  return { ...context, languageName: LANGUAGE_LABELS[context.language], languageSkill: language, score: metric(culture * 0.55 + language * 0.45) };
}

export function getTransferPersonalImpact(player, club, life = getPersonalLife(player)) {
  const previous = localContext(player.currentClub);
  const destination = localContext(club);
  const countryChanged = previous.country !== destination.country;
  const sharedLanguage = previous.language === destination.language;
  const adaptation = visit(life.adaptation, destination, languageIn(player.country || 'ar'));
  const local = getLocalAdaptation({ ...player, currentClub: club }, { ...life, adaptation });
  const culture = !countryChanged ? 'continuity' : local.score < 55 ? 'shock'
    : sharedLanguage ? 'shared-language' : local.score >= 75 ? 'familiar' : 'adjustment';
  const hasFamily = Boolean(life.partner || life.children.length);
  const leavesRoots = countryChanged && life.rootsCountry === previous.country;
  const family = !hasFamily ? null : !countryChanged || life.rootsCountry === destination.country ? 'stable'
    : leavesRoots || culture === 'shock' ? 'shock' : 'transition';
  const strain = countryChanged ? Math.round((100 - local.score) / 8) : 0;
  const familyStrain = family === 'shock' ? (leavesRoots ? 5 : 3) : 0;
  return {
    ...local, countryChanged, culture, family, adaptation,
    wellbeingLoss: Math.min(life.wellbeing, strain + familyStrain),
    partnerLoss: life.partner ? Math.min(life.partner.happiness, Math.round(strain / 2) + familyStrain) : 0,
    childLoss: life.children.length ? familyStrain : 0,
  };
}

export function movePersonalLife(player, club) {
  const life = getPersonalLife(player);
  const impact = getTransferPersonalImpact(player, club, life);
  if (!impact.countryChanged) return personalLifeState(player, life);
  const changes = personalLifeState(player, {
    ...life,
    adaptation: impact.adaptation,
    wellbeing: metric(life.wellbeing - impact.wellbeingLoss),
    partner: life.partner && { ...life.partner, happiness: metric(life.partner.happiness - impact.partnerLoss) },
    children: impact.childLoss ? life.children.map(child => ({ ...child, affinity: metric(child.affinity - impact.childLoss) })) : life.children,
  });
  if (impact.culture === 'shock' || impact.family === 'shock') {
    changes.scheduledDilemmas = scheduleDilemma(player, 'vida_mudanza_adaptacion');
  }
  return changes;
}

export function applyPersonalLifeChoice(player, action) {
  const life = getPersonalLife(player);
  let partner = life.partner;
  if (action.partner === null) partner = null;
  else if (action.partner) partner = partner ? { ...partner, status: action.partner } : createPartner(player, action.partner, player.age);
  if (partner && action.partnerHappiness) partner = { ...partner, happiness: metric(partner.happiness + action.partnerHappiness) };
  let children = life.children;
  if (action.hasChild && !children.length) children = [createChild(player, player.age, false)];
  if (action.childMentored || action.childAffinity) {
    children = children.map((child, index) => index === 0 && action.childMentored
      ? { ...child, mentored: true, affinity: metric(child.affinity + (action.childAffinity || 12)) }
      : { ...child, affinity: metric(child.affinity + (action.childAffinity || 0)) });
  }
  const adaptation = action.languageGain || action.cultureGain
    ? learn(life.adaptation, localContext(player.currentClub), action.cultureGain || 0, action.languageGain || 0)
    : life.adaptation;
  const circle = action.circleAffinity ? life.circle.map(member => member.id === 'friend'
    ? { ...member, affinity: metric(member.affinity + action.circleAffinity) } : member) : life.circle;
  const rootsCountry = action.roots === true ? localContext(player.currentClub).country
    : action.roots === false ? null : life.rootsCountry;
  return personalLifeState(player, {
    ...life, partner, children, circle, adaptation,
    wellbeing: metric(life.wellbeing + (action.wellbeing || 0)),
    coachingCourse: action.coachingCourse ?? life.coachingCourse,
    rootsCountry,
  });
}

export function advancePersonalLife(player, season, { rng } = {}) {
  const life = getPersonalLife(player);
  const context = localContext(player.currentClub);
  const priorClub = findClub(season.previousRound?.clubId);
  const livedInTwoCountries = priorClub && localContext(priorClub).country !== context.country;
  let adaptation = life.adaptation;
  const cultureGain = (player.lockerRoomChemistry ?? 70) >= 75 ? 32 : 26;
  const languageGain = (player.persona ?? 0) >= 20 ? 29 : 25;
  if (livedInTwoCountries) {
    const prior = localContext(priorClub);
    adaptation = learn(visit(adaptation, prior, languageIn(player.country || 'ar')), prior, Math.round(cultureGain / 2), Math.round(languageGain / 2));
  }
  adaptation = learn(adaptation, context, Math.round(cultureGain / (livedInTwoCountries ? 2 : 1)), Math.round(languageGain / (livedInTwoCountries ? 2 : 1)));

  const fatigue = season.condition?.fatigue ?? player.fatigue ?? 0;
  const workload = season.workload || player.workload;
  const support = life.circle.reduce((sum, member) => sum + member.affinity, 0) / life.circle.length;
  const relationship = life.partner ? (life.partner.happiness - 65) / 9 : 0;
  const load = Math.max(0, fatigue - 18) / 9 + (workload === 'total' ? 2 : 0) + (season.injury?.type === 'grave' ? 5 : 0);
  const wellbeingTarget = getResidenceLevel(player).wellbeingTarget;
  const base = life.wellbeing + (wellbeingTarget - life.wellbeing) * 0.10 + (support - 63) / 8 + relationship + (workload === 'rotacion' ? 2 : 0) - load;
  const wellbeing = metric(base);
  const burnoutRisk = Math.min(0.52, Math.max(0, 52 - wellbeing) / 100 + Math.max(0, fatigue - 25) / 170);
  const roll = rng ? rng() : seededRandom(`${identity(player)}:${player.seasonsPlayed}:burnout`);
  const burnout = wellbeing < 52 && roll < burnoutRisk;
  const partner = life.partner && {
    ...life.partner,
    happiness: metric(life.partner.happiness + (life.partner.compatibility - 72) / 8 + (workload === 'rotacion' ? 2 : 0) - load / 2),
  };
  const children = life.children.map(child => ({
    ...child, affinity: metric(child.affinity + (workload === 'rotacion' ? 2 : workload === 'total' && fatigue >= 30 ? -2 : 1)),
  }));
  const circle = life.circle.map(member => ({ ...member, affinity: metric(member.affinity + (workload === 'rotacion' ? 1 : load >= 7 ? -1 : 0)) }));
  return {
    ...personalLifeState(player, { ...life, wellbeing, partner, children, circle, adaptation }),
    burnout,
    formEffect: (wellbeing >= 86 ? 1 : wellbeing <= 43 ? -1 : 0) - Number(burnout),
    recoveryEffect: clamp(Math.round((wellbeing - 70) / 6), -9, 5) - (burnout ? 7 : 0),
  };
}

function heirAffinityBonus(affinity) {
  return affinity >= 86 ? 2 : affinity >= 75 ? 1 : 0;
}

export function heirDevelopmentBonus(dynasty) {
  return (dynasty?.childMentored ? 3 : 0) + heirAffinityBonus(dynasty?.childAffinity);
}

export function getPersonalHeir(player) {
  const child = getPersonalLife(player).children[0];
  return child ? { ...child, ovr: 76 + (child.mentored ? 5 : 0) + heirAffinityBonus(child.affinity) } : null;
}

/** Post-retirement business & academy bonuses carried into Manager Mode. */
export function getRetirementProjectEffects(player) {
  const owned = new Set(player?.lifestyle || []);
  const projects = RETIREMENT_PROJECTS.filter(item => owned.has(item.id));
  return {
    projects,
    budgetBonus: projects.reduce((sum, item) => sum + (item.retirementProject?.budget || 0), 0),
    prestigeBonus: projects.reduce((sum, item) => sum + (item.retirementProject?.prestige || 0), 0),
  };
}

/** Structured off-pitch biography shown on the retirement screen. */
export function buildPersonalEpilogue(player) {
  const life = getPersonalLife(player);
  const residenceCosts = getResidenceCosts(player);
  const local = getLocalAdaptation(player, life);
  const { projects, budgetBonus, prestigeBonus } = getRetirementProjectEffects(player);
  const age = player?.age ?? 35;
  const yearsWithPartner = life.partner ? Math.max(1, age - (life.partner.sinceAge ?? age)) : 0;
  const children = life.children.map(child => ({
    ...child,
    age: Math.max(0, age - (child.bornAtAge ?? age)),
  }));
  const rootsCountryName = life.rootsCountry ? getCountryById(life.rootsCountry).name : null;

  const summaryLines = [];
  if (life.partner) {
    summaryLines.push(`Construyó su vida junto a ${life.partner.name} (${yearsWithPartner} ${yearsWithPartner === 1 ? 'año' : 'años'} de relación).`);
  } else {
    summaryLines.push('Transitó toda su carrera con perfil independiente fuera de la cancha.');
  }
  if (children.length) {
    const first = children[0];
    summaryLines.push(
      first.mentored
        ? `Entrenó codo a codo con ${first.name} (${first.age} años), preparando al futuro heredero.`
        : `Disfruta el crecimiento de ${first.name} (${first.age} años) lejos de la presión del vestuario.`,
    );
  }
  if (rootsCountryName) {
    summaryLines.push(`Echó raíces definitivas en ${rootsCountryName} viviendo en ${residenceCosts.level.name.toLowerCase()}.`);
  } else {
    summaryLines.push(`Cerró su etapa profesional instalado en ${residenceCosts.level.name.toLowerCase()} en ${local.countryName}.`);
  }
  if (life.coachingCourse) {
    summaryLines.push(`Completó el curso oficial de Director Técnico a los ${life.coachingCourse.completedAtAge} años.`);
  }
  projects.forEach(item => {
    if (item.retirementProject?.epilogue) summaryLines.push(item.retirementProject.epilogue);
  });

  return {
    residence: residenceCosts.level,
    residenceCost: residenceCosts.total,
    local,
    rootsCountryName,
    wellbeing: life.wellbeing,
    partner: life.partner ? { ...life.partner, years: yearsWithPartner } : null,
    children,
    circle: life.circle,
    coachingCourse: life.coachingCourse,
    projects,
    budgetBonus,
    prestigeBonus,
    summaryLines,
  };
}
