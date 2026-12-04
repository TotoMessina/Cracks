import { describe, expect, it } from 'vitest';
import { getClubById } from '../../data/clubs';
import { DILEMMAS, getRandomDilemma } from '../../data/dilemmas';
import { applyWinterLoan, createInitialPlayer, normalizePlayer, START_YEAR } from '../career';
import { resolveDilemmaOption } from '../dilemmaEngine';
import { applyFreeTimeAction } from '../freeTime';
import { applyPersonalLifeChoice, getLocalAdaptation, getPersonalHeir, getTransferPersonalImpact, movePersonalLife } from '../personalLife';
import { finalizeSeasonState } from '../season';

const earlyCareer = () => ({ ...createInitialPlayer({ name: 'Mateo Rojas', initialClubId: 1001, country: 'ar' }), offseasonStep: null });
const ageBy = (player, years = 1) => ({ ...player, age: player.age + years, seasonsPlayed: player.seasonsPlayed + years });
const reload = player => normalizePlayer(JSON.parse(JSON.stringify(player)));

function choose(player, dilemmaId, optionIndex = 0) {
  const dilemma = DILEMMAS.find(item => item.id === dilemmaId);
  return resolveDilemmaOption(player, dilemma, dilemma.options[optionIndex]);
}

describe('personal arcs', () => {
  it('continues the wedding story on its due dates after loading and keeps a private ceremony out of the press', () => {
    const started = choose(ageBy(earlyCareer(), 5), 'familia_romance_boda').next;
    expect(started.pressFeed.at(-1).storyId).toBe('familia_romance_boda');
    expect(getRandomDilemma(started).id).not.toBe('vida_boda_calendario');
    const due = reload(ageBy(started));
    expect(getRandomDilemma(due).id).toBe('vida_boda_calendario');

    const { next, result } = choose(due, 'vida_boda_calendario', 1);
    expect(result.isFollowUp).toBe(true);
    expect(next.personalLife.partner.status).toBe('Casados');
    expect(next.pressFeed).toEqual(started.pressFeed);
    expect(next.scheduledDilemmas).toEqual([{ id: 'vida_boda_despues', dueSeason: 7 }]);
    expect(getRandomDilemma(ageBy(next)).id).toBe('vida_boda_despues');
    const ended = choose(ageBy(next), 'vida_boda_despues').next;
    expect(ended.scheduledDilemmas).toEqual([]);
    expect(getRandomDilemma(ageBy(ended)).id).not.toBe('vida_boda_despues');
  });

  it('connects a birth to a school-age tryout and applies mentoring to the heir', () => {
    const born = choose(ageBy(earlyCareer(), 8), 'familia_llegada_hijo', 1).next;
    expect(born.personalLife.children).toHaveLength(1);
    expect(born.pressFeed).toEqual([]);
    const firstYear = ageBy(born);
    expect(getRandomDilemma(firstYear).id).toBe('vida_crianza_primera');
    const parent = choose(firstYear, 'vida_crianza_primera').next;
    expect(getRandomDilemma(ageBy(parent, 3)).id).not.toBe('familia_inferiores_hijo');
    const schoolAge = ageBy(parent, 4);
    expect(getRandomDilemma(schoolAge).id).toBe('familia_inferiores_hijo');
    const academy = choose(schoolAge, 'familia_inferiores_hijo', 1).next;
    expect(getRandomDilemma(ageBy(academy)).id).toBe('vida_inferiores_prueba');
    const coached = choose(ageBy(academy), 'vida_inferiores_prueba').next;
    expect(getPersonalHeir(coached).ovr).toBeGreaterThan(getPersonalHeir(academy).ovr);
    expect(getRandomDilemma(ageBy(coached)).id).toBe('vida_inferiores_eleccion');
  });

  it('previews family roots against the real consequences of moving, including winter loans', () => {
    const base = ageBy(earlyCareer(), 11);
    const parent = { ...base, ...applyPersonalLifeChoice(base, { partner: 'Estable', hasChild: true }) };
    const rooted = reload(choose(parent, 'familia_raices_mudanza').next);
    const local = getClubById(451);
    const spain = getClubById(5001);
    const england = getClubById(5004);
    expect(getTransferPersonalImpact(rooted, local)).toMatchObject({ culture: 'continuity', family: 'stable', wellbeingLoss: 0 });
    expect(getTransferPersonalImpact(parent, spain)).toMatchObject({ culture: 'shared-language', family: 'transition' });
    expect(getTransferPersonalImpact(rooted, spain)).toMatchObject({ culture: 'shared-language', family: 'shock' });
    const preview = getTransferPersonalImpact(rooted, england);
    expect(preview).toMatchObject({ culture: 'shock', family: 'shock' });
    expect(preview.wellbeingLoss).toBeGreaterThan(getTransferPersonalImpact(parent, england).wellbeingLoss);

    const midway = { ...rooted, managerRelationship: 32, seasonInProgress: { stage: 'midseason', firstHalf: { matches: 5 } } };
    const moved = applyWinterLoan(midway, england);
    expect(moved.personalLife.wellbeing).toBe(rooted.personalLife.wellbeing - preview.wellbeingLoss);
    expect(moved.personalLife.partner.happiness).toBe(rooted.personalLife.partner.happiness - preview.partnerLoss);
    expect(moved.personalLife.children[0].affinity).toBe(rooted.personalLife.children[0].affinity - preview.childLoss);
    expect(getLocalAdaptation(moved).score).toBe(preview.score);
    expect(getTransferPersonalImpact(moved, local)).toMatchObject({ culture: 'familiar', family: 'stable', wellbeingLoss: 0 });

    const followingYear = ageBy(moved);
    expect(getRandomDilemma(followingYear).id).toBe('vida_raices_pacto');
    const negotiated = ageBy(choose(followingYear, 'vida_raices_pacto', 1).next);
    expect(getRandomDilemma(negotiated).id).toBe('vida_mudanza_adaptacion');
    const adapted = choose(negotiated, 'vida_mudanza_adaptacion').next;
    expect(getLocalAdaptation(adapted).score).toBeGreaterThan(preview.score);
    expect(getRandomDilemma(ageBy(adapted)).id).toBe('vida_mudanza_red');
    expect(getTransferPersonalImpact(adapted, england)).toMatchObject({ family: 'stable', wellbeingLoss: 0 });
    expect(movePersonalLife(adapted, england).scheduledDilemmas).toBeUndefined();
  });

  it('turns an actual leak into a newspaper story, an offseason follow-up and one recap headline', () => {
    const start = earlyCareer();
    const noLeak = applyFreeTimeAction(start, 'social', { rng: () => 0.9 }).next;
    expect(noLeak.pressFeed).toEqual([]);
    const leaked = applyFreeTimeAction(start, 'social', { rng: () => 0 }).next;
    expect(leaked.pressFeed.at(-1)).toMatchObject({ storyId: 'asado:1', year: START_YEAR, tag: '📸 PAPARAZZI' });
    const season = { matches: 30, goals: 10, assists: 5, cleanSheets: 0, earnings: 50000 };
    const { next, recap } = finalizeSeasonState(leaked, season);
    expect(recap.pressHeadlines).toHaveLength(3);
    expect(recap.pressHeadlines.at(-1)).toMatchObject({ storyId: 'asado:1' });
    expect(next.pressFeed.filter(item => item.storyId === 'asado:1')).toHaveLength(1);
    expect(getRandomDilemma(reload(next)).id).toBe('vida_paparazzi_portada');
    const publicResponse = choose(next, 'vida_paparazzi_portada', 1);
    expect(publicResponse.next.pressFeed.at(-1).headline).toContain('cruzó al programa');
    expect(publicResponse.result.consequences).toEqual(expect.arrayContaining([expect.stringContaining('Diario Olé')]));
    expect(getRandomDilemma(ageBy(publicResponse.next)).id).toBe('vida_paparazzi_respuesta');
  });

  it('only brings back the business story if the player lent their image', () => {
    const player = { ...ageBy(earlyCareer(), 7), fame: 45 };
    const publicChoice = choose(player, 'vida_entorno_negocio').next;
    const privateChoice = choose(player, 'vida_entorno_negocio', 1).next;
    expect(getRandomDilemma(ageBy(publicChoice)).id).toBe('vida_entorno_factura');
    expect(getRandomDilemma(ageBy(privateChoice)).id).not.toBe('vida_entorno_factura');
    expect(privateChoice.pressFeed).toEqual([]);
  });
});
