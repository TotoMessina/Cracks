import { applyEffects } from './effects';
import { applyPersonalLifeChoice, getLocalAdaptation, getPersonalLife } from './personalLife';
import { recordPersonalPress, seededRandom } from './rivals';
import { scheduleDilemma } from './dilemmaSchedule';
import { START_YEAR } from './career';

const ACTIVITIES = [
  { id: 'family', label: 'Escapada familiar', cost: 3000, description: '+9 de bienestar y +8 en el vínculo con tu pareja e hijos.', life: { wellbeing: 9, partnerHappiness: 8, childAffinity: 8 } },
  { id: 'youth', label: 'Acompañar a tu hijo en inferiores', cost: 0, description: 'Fortalecé el vínculo y mejorá la formación de tu heredero.', life: { wellbeing: 4, childMentored: true, childAffinity: 14 } },
  { id: 'language', label: 'Clases de idioma', cost: 2000, description: '+22 en el idioma local y +6 de adaptación cultural.', life: { languageGain: 22, cultureGain: 6 } },
  { id: 'coaching', label: 'Curso de DT', cost: 25000, description: '+3 de prestigio en tus primeras dos temporadas del Modo DT.' },
  { id: 'social', label: 'Asado con amigos', cost: 300, description: '+7 de bienestar y +10 en el vínculo con tu amistad del barrio. Hay un 15% de riesgo de que se filtre una foto.', life: { wellbeing: 7, circleAffinity: 10 } },
  { id: 'charity', label: 'Noche solidaria', cost: 8000, description: '+4 de fama y +7 de perfil ejemplar.', effects: { fama: 4, persona: 7 } },
  { id: 'vip', label: 'Noche VIP', cost: 10000, description: '+8 de fama y +6 de perfil polémico. Perdís 5 de energía.', effects: { fama: 8, persona: -6, energia: -5 } },
  { id: 'therapy', label: 'Terapia deportiva', cost: 2000, description: '+10 de bienestar y amortiguá en 1 punto la pérdida de forma por estrés al cerrar la temporada.', life: { wellbeing: 10 } },
  { id: 'rest', label: 'Descanso', cost: 0, description: '+15 de energía, −6 de fatiga y +3 de bienestar.', life: { wellbeing: 3 } },
];

function seasonActions(player) {
  return player.freeTime?.season === player.seasonsPlayed ? player.freeTime.actions : {};
}

export function getFreeTimeActivities(player) {
  return Object.values(seasonActions(player) || {});
}

export function getFreeTimeWindow(player) {
  if (!player || player.isRetired || player.offseasonStep) return null;
  const progress = player.seasonInProgress;
  const half = !progress ? 1 : progress.stage === 'midseason' && progress.firstHalf ? 2 : null;
  return half ? { half, activity: seasonActions(player)?.[half] ?? null } : null;
}

export function getFreeTimeOptions(player) {
  const life = getPersonalLife(player);
  const child = life.children[0];
  const childAge = child ? player.age - child.bornAtAge : null;
  const language = getLocalAdaptation(player, life);
  const restrictions = {
    family: life.partner || life.children.length ? null : 'Disponible cuando tenés pareja o hijos.',
    youth: childAge >= 5 && childAge <= 15 ? null : 'Tu heredero tiene que tener entre 5 y 15 años.',
    language: language.languageSkill >= 100 ? 'Ya dominás el idioma local.' : null,
    coaching: life.coachingCourse ? 'Ya completaste el curso.' : player.age < 28 ? 'Disponible desde los 28 años.' : null,
    charity: player.age < 18 ? 'Disponible desde los 18 años.' : null,
    vip: player.age < 18 ? 'Disponible desde los 18 años.' : null,
  };
  return ACTIVITIES.map(activity => ({
    ...activity,
    label: activity.id === 'language' ? `Clases de ${language.languageName.toLowerCase()}` : activity.label,
    reason: restrictions[activity.id] || ((player.money ?? 0) < activity.cost ? 'No te alcanza el dinero.' : null),
  }));
}

function adjustCondition(player, half, energyChange, fatigueChange) {
  const firstHalf = half === 2 ? player.seasonInProgress.firstHalf : null;
  const energy = firstHalf?.midEnergy ?? player.energy ?? 100;
  const fatigue = firstHalf?.midFatigue ?? firstHalf?.condition?.fatigue ?? player.fatigue ?? 0;
  const nextEnergy = Math.max(0, Math.min(100, energy + energyChange));
  const nextFatigue = Math.max(0, fatigue + fatigueChange);
  return firstHalf ? {
    seasonInProgress: { ...player.seasonInProgress, firstHalf: { ...firstHalf, midEnergy: nextEnergy, midFatigue: nextFatigue } },
  } : { energy: nextEnergy, fatigue: nextFatigue };
}

export function applyFreeTimeAction(player, id, { rng } = {}) {
  const window = getFreeTimeWindow(player);
  if (!window || window.activity) return null;
  const option = getFreeTimeOptions(player).find(activity => activity.id === id);
  if (!option || option.reason) return null;

  const { half } = window;
  const season = player.seasonsPlayed;
  const leaked = id === 'social' && (rng ? rng() : seededRandom(`${player.name}:${player.country}:${season}:${half}:free-time`)) < 0.15;
  const effects = leaked ? { fama: 2, persona: -5 } : option.effects;
  const { energia: energyChange = 0, ...publicEffects } = effects || {};
  const life = id === 'coaching' ? { coachingCourse: { completedAtAge: player.age, season } } : option.life;
  const activity = {
    id, half, label: option.label,
    note: leaked ? 'Se filtró una foto del asado. Ganaste 2 de fama y tu perfil se volvió 5 puntos más polémico.' : null,
  };
  const next = {
    ...applyEffects(player, { ...publicEffects, dinero: -option.cost }),
    ...(life && applyPersonalLifeChoice(player, life)),
    ...(id === 'rest' ? adjustCondition(player, half, 15, -6)
      : energyChange ? adjustCondition(player, half, energyChange, 0) : {}),
    freeTime: { season, actions: { ...seasonActions(player), [half]: activity } },
  };
  if (leaked) {
    const { pressFeed } = recordPersonalPress(player, {
      tag: '📸 PAPARAZZI', headline: 'una foto de un asado privado se hizo viral',
      sub: 'La imagen salió del grupo de amigos y llegó a los programas deportivos.',
    }, { id: `asado:${half}`, year: START_YEAR + season });
    next.pressFeed = pressFeed;
    next.scheduledDilemmas = scheduleDilemma(player, 'vida_paparazzi_portada');
  }
  return { next, activity };
}
