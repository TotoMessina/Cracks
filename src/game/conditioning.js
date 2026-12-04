import { getAgingProfile } from './aging';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const RETURN_APPEARANCES = { moderada: 3, grave: 6 };
const CLUB_COMPETITIONS = ['cup', 'continental', 'supercups'];

export function medicalPlan(incoming, injury) {
  const out = Math.max(incoming?.out || 0, injury?.missedMatches || 0);
  const ramp = Math.max(incoming?.ramp || 0, RETURN_APPEARANCES[injury?.type] || 0, injury?.relapse ? 6 : 0);
  return out || ramp ? { out, ramp } : null;
}

export function advanceMedicalPlan(plan, dates, appearances, normalMinutes, position) {
  const out = Math.max(0, (plan?.out || 0) - dates);
  let ramp = plan?.ramp || 0;
  const limitedAppearances = Math.min(appearances, ramp);
  let matches = appearances - limitedAppearances;
  let minutes = matches * normalMinutes;
  for (let i = 0; i < limitedAppearances; i += 1) {
    if (position === 'arquero') {
      // The keeper alternates matches while rebuilding match fitness.
      if ((ramp - i) % 2 === 1) {
        matches += 1;
        minutes += normalMinutes;
      }
    } else {
      const stage = ramp - i;
      const cap = stage >= 5 ? 30 : stage >= 3 ? 50 : 70;
      matches += 1;
      minutes += Math.min(cap, normalMinutes);
    }
  }
  ramp -= limitedAppearances;
  return { matches, minutes, limitedAppearances, recovery: out || ramp ? { out, ramp } : null };
}

export function calendarLoad(schedule, { minutes, medicallyMissed }) {
  const share = clamp(minutes / Math.max(90, schedule.league * 90), 0, 1);
  const byCompetition = { league: minutes };
  for (const competition of CLUB_COMPETITIONS) {
    byCompetition[competition] = Math.round((schedule[competition] || 0) * 90 * share);
  }
  const medicallyAvailable = clamp(1 - medicallyMissed / Math.max(1, schedule.league), 0, 1);
  byCompetition.national = Math.round((schedule.national || 0) * 90 * medicallyAvailable);
  const totalMinutes = Object.values(byCompetition).reduce((sum, value) => sum + value, 0);
  return { schedule, byCompetition, totalMinutes };
}

export function roundCondition(player, { schedule, available, startEnergy, startFatigue, quickReturn = false }) {
  const load = calendarLoad(schedule, available);
  const leagueGames = load.byCompetition.league / 90;
  const outsideLeague = (load.totalMinutes - load.byCompetition.league) / 90;
  const stamina = (player.stats?.resistencia ?? 65) - 65;
  const support = player.lifestyle?.includes('fisio_personal') ? 2 : 0;
  const ageCost = Math.max(0, (player.age ?? 25) - getAgingProfile(player.position).injuryAge + 1) * 0.45;
  const rest = 7 + support + stamina * 0.07;
  const strain = leagueGames * 0.92 + outsideLeague * 1.55;
  const change = Math.round(strain - rest + ageCost + startFatigue * 0.08 + (quickReturn ? 6 : 0));
  const endEnergy = clamp(startEnergy - change, 10, 100);
  const fatigue = clamp(Math.round(startFatigue * 0.65 + strain - rest - 2 + (quickReturn ? 5 : 0)), 0, 70);
  return { load, startEnergy, endEnergy, fatigue, energyChange: endEnergy - startEnergy };
}

export function restMedicalPlan(plan) {
  if (!plan) return null;
  const out = Math.max(0, plan.out - 3);
  return out || plan.ramp ? { out, ramp: plan.ramp } : null;
}
