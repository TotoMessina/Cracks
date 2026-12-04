import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AppHeader from '../AppHeader';
import PlayerCard from '../PlayerCard';
import FinalSeries from '../FinalSeries';
import TrainingZone from '../TrainingZone';
import SeasonRecap from '../SeasonRecap';
import ManagerModeModal from '../ManagerModeModal';
import CampNightModal from '../CampNightModal';
import FreeTimeModal from '../FreeTimeModal';
import SemifinalModal from '../SemifinalModal';
import NewGameModal from '../NewGameModal';
import QuickTournamentModal from '../QuickTournamentModal';
import CareerTournamentModal from '../CareerTournamentModal';
import RivalsPanel from '../RivalsPanel';
import TransfersModal from '../TransfersModal';
import AgentModal from '../AgentModal';
import StoreModal from '../StoreModal';
import SponsorsModal from '../SponsorsModal';
import RetirementScreen from '../RetirementScreen';
import LiveMatchChronicle from '../LiveMatchChronicle';
import KeyMatchModal from '../KeyMatchModal';
import TrophyCabinet from '../TrophyCabinet';
import TackleMinigame from '../minigames/TackleMinigame';
import TrucoMinigame from '../minigames/TrucoMinigame';
import TaTeTiMinigame from '../minigames/TaTeTiMinigame';
import MemotestMinigame from '../minigames/MemotestMinigame';
import PptMinigame from '../minigames/PptMinigame';
import { createInitialPlayer } from '../../game/career';
import { createCareerContinentalTournament } from '../../game/careerTournaments';
import { createManager } from '../../game/manager';
import { applyFreeTimeAction, getFreeTimeWindow } from '../../game/freeTime';
import { applyPersonalLifeChoice } from '../../game/personalLife';
import { getClubById } from '../../data/clubs';

describe('UI component rendering', () => {
  const player = createInitialPlayer({ name: 'Mateo Rojas', position: 'delantero', difficulty: 'normal' });

  it('shows the choice and its requirements, then only the saved activity', () => {
    const renderFreeTime = p => renderToStaticMarkup(React.createElement(FreeTimeModal, {
      player: p, decision: getFreeTimeWindow(p),
    }));
    const ready = { ...player, offseasonStep: null };
    const available = renderFreeTime(ready);
    expect(available).toContain('Confirmar actividad');
    expect(available).toContain('Podés elegir una actividad');
    expect(available).toContain('Disponible desde los 28 años.');
    expect(available).toContain('Descanso');
    const chosen = renderFreeTime(applyFreeTimeAction(ready, 'rest').next);
    expect(chosen).toContain('✓ Descanso');
    expect(chosen).not.toContain('Confirmar actividad');
  });

  it('compares the cultural and family impact across offers and renders personal news', () => {
    const base = createInitialPlayer({ name: 'Mateo Rojas', initialClubId: 1001, country: 'ar' });
    const rooted = { ...base, ...applyPersonalLifeChoice(base, { partner: 'Estable', roots: true }), offseasonStep: null };
    const offers = [getClubById(5004), getClubById(5001), base.currentClub].map(club => ({ club, salary: 75000 }));
    const offersHtml = renderToStaticMarkup(React.createElement(TransfersModal, { player: rooted, offers }));
    expect(offersHtml).toContain('Choque cultural');
    expect(offersHtml).toContain('Choque familiar');
    expect(offersHtml).toContain('Mismo idioma');
    expect(offersHtml).toContain('Estabilidad familiar');
    expect(offersHtml).toContain('bienestar al mudarte');
    expect(offersHtml).toContain('Esquema DT:');

    const leaked = applyFreeTimeAction(rooted, 'social', { rng: () => 0 }).next;
    const pressHtml = renderToStaticMarkup(React.createElement(RivalsPanel, { player: leaked }));
    expect(pressHtml).toContain('una foto de un asado privado se hizo viral');
  });

  it('renders a saved club request and a playing-time priority in the agent panel', () => {
    const html = renderToStaticMarkup(React.createElement(AgentModal, {
      player: { ...player, agentSearch: { clubId: 451, priority: 'minutes' } },
      onSetSearch: () => {},
    }));
    expect(html).toContain('Encargo para el próximo mercado');
    expect(html).toContain('Boca Juniors · Más minutos');
    expect(html).toContain('Buscar por nombre');
    expect(html).toContain('Esquema de Boca:');
  });

  it('renders AppHeader and PlayerCard with expected navigation and metrics', () => {
    const headerHtml = renderToStaticMarkup(
      React.createElement(AppHeader, {
        player,
        activeTab: 'carrera',
        onTab: () => {},
        activeSlot: 1,
        isMuted: false,
        onToggleSound: () => {},
        onOpen: () => {},
      })
    );
    expect(headerHtml).toContain('EL ÍDOLO');
    expect(headerHtml).toContain('Sponsors');
    expect(headerHtml).toContain('Tienda');
    expect(headerHtml).toContain('Más');

    const cardHtml = renderToStaticMarkup(React.createElement(PlayerCard, { player: { ...player, traits: ['rey_clasico'] } }));
    expect(cardHtml).toContain('Mateo Rojas');
    expect(cardHtml).toContain('Idolatría');
    expect(cardHtml).toContain('Valor');
    expect(cardHtml).toContain('Plata');
    expect(cardHtml).toContain('Rey del Clásico');
    expect(cardHtml).toContain('Vestuario (4 jugadores)');
    expect(cardHtml).toContain('Vida Personal');
    expect(cardHtml).toContain('Bienestar');
    expect(cardHtml).toContain('Círculo íntimo');
  });

  it('renders FinalSeries and all 4 classic tournament minigames cleanly', () => {
    const finalObj = {
      title: 'Copa Argentina · Final',
      teamName: player.currentClub.name,
      tournament: 'Copa Argentina',
      kind: 'cup',
      opponent: 'River Plate',
      difficulty: 'normal',
      bonus: 4,
      condition: { form: 1, energy: 90 },
      queue: [1],
      index: 0,
    };

    const seriesHtml = renderToStaticMarkup(
      React.createElement(FinalSeries, { final: finalObj, player, onFinish: () => {} })
    );
    expect(seriesHtml).toContain('Copa Argentina');
    expect(seriesHtml).toContain('Ganá 2 de 3');

    const trucoHtml = renderToStaticMarkup(React.createElement(TrucoMinigame, { title: 'Mesa de Truco' }));
    expect(trucoHtml).toContain('Truco Argentino');
    expect(trucoHtml).toContain('Envido');
    expect(trucoHtml).toContain('¡TRUCO!');

    const tatetiHtml = renderToStaticMarkup(React.createElement(TaTeTiMinigame, { title: 'Duelo Ta-Te-Ti' }));
    expect(tatetiHtml).toContain('Ta-Te-Ti');
    expect(tatetiHtml).toContain('Casilla 9');

    const memoHtml = renderToStaticMarkup(React.createElement(MemotestMinigame, { title: 'Memotest', difficulty: 'normal' }));
    expect(memoHtml).toContain('Memotest');
    expect(memoHtml).toContain('Pares: 0/6');

    const pptHtml = renderToStaticMarkup(React.createElement(PptMinigame, { title: 'PPT' }));
    expect(pptHtml).toContain('Piedra');
    expect(pptHtml).toContain('Papel');
    expect(pptHtml).toContain('Tijera');
  });

  it('renders TrainingZone, SeasonRecap, and ManagerModeModal without errors', () => {
    const trainingHtml = renderToStaticMarkup(
      React.createElement(TrainingZone, { rewardsLeft: 3, maxRewards: 3, player })
    );
    expect(trainingHtml).toContain('Mano de Truco');
    expect(trainingHtml).toContain('Finales:');

    const recapHtml = renderToStaticMarkup(
      React.createElement(SeasonRecap, {
        player,
        recap: {
          year: 2026,
          matches: 32,
          goals: 18,
          assists: 7,
          earnings: 250000,
          titles: [{ title: 'Copa Argentina' }],
          agentDrama: 'El agente pidió una reunión.',
          sponsorPayout: { icon: '📣', name: 'Marca', fixed: 50000, bonus: 25000, met: true },
          statChanges: { definicion: 2 },
          lockerRoomChanges: [{ id: 'academy', type: 'promoted', name: 'Julián Sosa', challengesForPosition: true }],
        },
        onContinue: () => {},
      })
    );
    expect(recapHtml).toContain('Copa Argentina');
    expect(recapHtml).toContain('El agente pidió una reunión.');
    expect(recapHtml).toContain('Julián Sosa subió de la cantera y se metió en la pelea por tu puesto.');

    const ownerManager = createManager({
      clubId: 1001,
      legacy: { isClubOwner: true, heirInfo: { name: 'Mateo Jr. Rojas', ovr: 81 } },
    });
    expect(ownerManager.legacy.isClubOwner).toBe(true);
    const managerHtml = renderToStaticMarkup(
      React.createElement(ManagerModeModal, { initialDtName: 'Mateo', onClose: () => {} })
    );
    expect(managerHtml).toContain('Modo DT');

    const campHtml = renderToStaticMarkup(
      React.createElement(CampNightModal, { player, onFinish: () => {}, onClose: () => {} })
    );
    expect(campHtml).toContain('Noche de Concentración');
    expect(campHtml).toContain('Mano de Truco');

    const semiHtml = renderToStaticMarkup(
      React.createElement(SemifinalModal, {
        semi: { kind: 'cup', tournament: 'Copa Argentina', opponent: 'River Plate', opponentRep: 86, difficulty: 'medium' },
        player,
        index: 0,
        total: 1,
        onResolve: () => {},
      })
    );
    expect(semiHtml).toContain('Cruce de Semifinal');
    expect(semiHtml).toContain('Salir a buscarlo');

    const tackleHtml = renderToStaticMarkup(React.createElement(TackleMinigame, { title: 'Barrida 1v1' }));
    expect(tackleHtml).toContain('Defensa · Cruce 1v1');

    const defCard = renderToStaticMarkup(
      React.createElement(PlayerCard, { player: createInitialPlayer({ position: 'defensor', name: 'Cuti' }) })
    );
    expect(defCard).toContain('DEF');
    expect(defCard).toContain('marca');

    const newGameHtml = renderToStaticMarkup(React.createElement(NewGameModal, { onStartGame: () => {} }));
    expect(newGameHtml).toContain('Defensor');
    expect(newGameHtml).toContain('Reto de la Semana');
    expect(newGameHtml).toContain('Rey fuera del Top 5');

    const quickCupHtml = renderToStaticMarkup(React.createElement(QuickTournamentModal, { onClose: () => {} }));
    expect(quickCupHtml).toContain('Modo Torneo Rápido');
    expect(quickCupHtml).toContain('Copa del Mundo');

    const madridPlayer = createInitialPlayer({ initialClubId: 5001, name: 'Fede' });
    const careerTourney = createCareerContinentalTournament(madridPlayer);
    const careerCupHtml = renderToStaticMarkup(
      React.createElement(CareerTournamentModal, {
        tourney: careerTourney,
        player: madridPlayer,
        halfLabel: '1ª mitad del año · Fase de Grupos',
        onUpdate: () => {},
        onCompletePhase: () => {},
      }),
    );
    expect(careerCupHtml).toContain('UEFA Champions League');
    expect(careerCupHtml).toContain('Fase de Liga · 36 equipos');
    expect(careerCupHtml).toContain('Octavos directo');

    const rivalsHtml = renderToStaticMarkup(React.createElement(RivalsPanel, { player: madridPlayer }));
    expect(rivalsHtml).toContain('Cara a Cara vs Vos');
    expect(rivalsHtml).toContain('DEF');

    const transfersHtml = renderToStaticMarkup(
      React.createElement(TransfersModal, {
        player: madridPlayer,
        offers: [{ club: madridPlayer.currentClub, salary: 120000, isRenewal: true, message: 'Renovación' }],
        onAcceptOffer: () => {},
      }),
    );
    expect(transfersHtml).toContain('Evaluación de');
    expect(transfersHtml).toContain('Títulos en juego');
    expect(transfersHtml).toContain('Economía y futuro');

    const richPlayer = {
      ...madridPlayer,
      money: 3000000,
      lifestyle: ['campo_vinedo'],
      isRetired: false,
    };
    const storeHtml = renderToStaticMarkup(
      React.createElement(StoreModal, {
        player: richPlayer,
        onBuyItem: () => {},
        onChangeResidence: () => {},
        onClose: () => {},
      }),
    );
    expect(storeHtml).toContain('Nivel de vida y Residencia');
    expect(storeHtml).toContain('Barrio privado');
    expect(storeHtml).toContain('Campo y viñedo');
    expect(storeHtml).toContain('Suplementación Experimental');
    expect(storeHtml).not.toContain('Agencia de Sponsors');

    const retiredHtml = renderToStaticMarkup(
      React.createElement(RetirementScreen, {
        player: { ...richPlayer, age: 36, isRetired: true, family: { partner: 'Estable', hasChild: true, childBornAge: 28, childMentored: true } },
        onNewGame: () => {},
        onOpenManagerMode: () => {},
      }),
    );
    expect(retiredHtml).toContain('Tu vida fuera de la cancha');
    expect(retiredHtml).toContain('Campo y viñedo');

    const cardQualHtml = renderToStaticMarkup(
      React.createElement(PlayerCard, {
        player: {
          ...player,
          tacticalRole: 'falso_nueve',
          qualifiersCampaign: { position: 2, points: 14, status: 'in_zone' },
          nationalTeamStats: { calledUp: true, matches: 10, goals: 5, assists: 2, cleanSheets: 0, titles: 0 },
        },
      }),
    );
    expect(cardQualHtml).toContain('Falso 9 / Libre');
    expect(cardQualHtml).toContain('Eliminatorias: 2° · 14 pts');

    const chronicleHtml = renderToStaticMarkup(
      React.createElement(LiveMatchChronicle, {
        kind: 'clasico',
        position: 'delantero',
        opponentName: 'River Plate',
        onComplete: () => {},
      }),
    );
    expect(chronicleHtml).toContain('Crónica en vivo · Minuto a minuto');
    expect(chronicleHtml).toContain('Parcial: 0 - 0');
    expect(chronicleHtml).toContain('River Plate');

    const keyModalHtml = renderToStaticMarkup(
      React.createElement(KeyMatchModal, {
        event: {
          kind: 'clasico',
          label: 'Clásico',
          title: 'El Superclásico',
          context: 'Visitante',
          minigame: 'penalty',
          difficulty: 'normal',
          opponentClubId: 451,
          opponentName: 'Boca Juniors',
          stakes: { win: { idolatria: 5 }, lose: { idolatria: -3 } },
        },
        player: madridPlayer,
        index: 0,
        total: 1,
        onDone: () => {},
        autoResolve: () => true,
      }),
    );
    expect(keyModalHtml).toContain('¡Lo juego yo! (Minuto a minuto)');

    const mgrSetupHtml = renderToStaticMarkup(
      React.createElement(ManagerModeModal, {
        initialDtName: 'Bianchi',
        legacy: { clubId: 451, clubName: 'Boca Juniors', fame: 80, hasStatue: true, coachingCourse: true, projectBudget: 100000, projectPrestige: 2 },
        onClose: () => {},
      }),
    );
    expect(mgrSetupHtml).toContain('Proyectos post-retiro');

    const cabinetHtml = renderToStaticMarkup(
      React.createElement(TrophyCabinet, {
        player: {
          ...player,
          hasStatue: true,
          statueClubId: player.currentClub.id,
          statueClubName: player.currentClub.name,
        },
      }),
    );
    expect(cabinetHtml).toContain('Museo');

    const sponsorsModalHtml = renderToStaticMarkup(
      React.createElement(SponsorsModal, {
        player: {
          ...player,
          fame: 60,
          persona: 60,
          sponsors: ['supermercado_hogar'],
          sponsor: 'supermercado_hogar',
          personalLife: { ...player.personalLife, partner: 'Estable', child: true },
        },
        onSignSponsor: () => {},
        onClose: () => {},
      }),
    );
    expect(sponsorsModalHtml).toContain('Agencia de Sponsors');
    expect(sponsorsModalHtml).toContain('1/4 rubros cubiertos');
    expect(sponsorsModalHtml).toContain('Deportivo &amp; Fitness');
    expect(sponsorsModalHtml).toContain('Consumo &amp; Familiar');
    expect(sponsorsModalHtml).toContain('Mesa de Negociación');
    expect(sponsorsModalHtml).toContain('Fijo blindado (+12% fijo)');
    expect(sponsorsModalHtml).toContain('CR-Lab Fitness');
  });
});
