import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import PlayerCard, { PlayerStrip } from './components/PlayerCard';
import CareerTimeline from './components/CareerTimeline';
import SeasonRecap from './components/SeasonRecap';
import AppHeader from './components/AppHeader';
import ClubShield from './components/ClubShield';
import { checkPlayerAchievements } from './data/achievements';
import {
  createInitialPlayer,
  normalizePlayer,
  simulateSeasonMatches,
  simulateFirstHalf,
  simulateSecondHalf,
  refreshSeasonCondition,
  generateKeyMatches,
  seasonOpeners,
  getDifficulty,
  getNationalCallUp,
  nationalFinalBonus,
  clubFinalBonus,
  iconicShirtFor,
  autoResolveKeyMatch,
  resolveKeyMatchResult,
  generateOffseasonMarket,
  canRequestTransfer,
  requestTransfer,
  offerSignsContract,
  negotiateOffer,
  injuryNeedsDecision,
  applyInjuryChoice,
  makeContract,
  WORKLOADS,
  getWorkload,
  signingBonus,
  contractYearsRange,
  getPlayerOverall,
  getKeyStat,
  getInjuryRisk,
  computeSalary,
  START_YEAR,
  leagueName,
  VOLUNTARY_RETIREMENT_AGE,
  TRAINING_REWARDS_PER_SEASON,
  parentStatueClubId,
  canWinterLoan,
  getAgentSearchReport,
  getSquadRole,
  getRecruitmentPlan,
  generateWinterLoanOffers,
  applyWinterLoan,
  applyTrainingCampResult,
} from './game/career';
import { getSlotData, saveSlotData, getActiveSlotNumber, setActiveSlotNumber, computeGlory } from './utils/storage';
import { finalizeSeasonState } from './game/season';
import CalendarLoad from './components/CalendarLoad';
import PersonalTransferImpact from './components/PersonalTransferImpact';
import { resolveDilemmaOption } from './game/dilemmaEngine';
import { addMoment } from './game/moments';
import { getContinentalEntry, domesticCupName, resolveSemifinalOutcome } from './game/competitions';
import {
  createCareerContinentalTournament,
  createCareerNationalTournament,
  startContinentalSecondHalf,
  toContinentalCompetitionResult,
  toNationalActivityResult,
} from './game/careerTournaments';
import { applyEffects, addIdolatry, withStatueCheck, seasonsAtCurrentClub, STATUE_MIN_SEASONS, EFFECT_LABELS } from './game/effects';
import { drawPreseasonCards } from './data/cards';
import { CLUB_CONTRIBUTION, SPONSORS, SPONSOR_SECTORS, SPONSOR_CLAUSES, sponsorFixedPay, sponsorGoalBonusPay, changeResidence, getActiveSponsors, canSignSponsor, getSponsorAffinity } from './data/store';
import { DILEMMAS, getRandomDilemma } from './data/dilemmas';
import { areRivals, setWorld, refreshClub, getClubById } from './data/clubs';
import { getClubObjective, CLUB_DRIFT_LIMIT } from './game/world';
import {
  getCoach,
  coachFit,
  COACH_STYLES,
  tacticalFit,
  getAvailableTacticalRoles,
  changeTacticalRole,
  requestTacticalTalk,
} from './game/coach';
import { recordChase, RECORD_INFO } from './game/records';
import { getNemesis, pressOutletForLeague } from './game/rivals';
import { CHALLENGES, hasModifier } from './game/challenges';
import { getAgent, agentFee, salaryWithTerms, resaleShare, canChangeAgent, AGENTS, AGENT_DIRECTIVES, getAgentDirective, DEFAULT_TERMS, normalizeAgentSearch, agentSearchLabel } from './game/agents';
import { changeClubLockerRoom, TEAMMATE_ACTIONS, resolveTeammateAction } from './game/teammates';
import { getPersonalHeir, getPersonalLife, getRetirementProjectEffects, movePersonalLife } from './game/personalLife';
import { applyFreeTimeAction, getFreeTimeWindow } from './game/freeTime';
import { sound } from './utils/audio';
import { readLaunchAction } from './utils/pwa';
import {
  Play, Sparkles, Flame, Target, Zap, Save, Crown, Award, Briefcase, Trophy,
  X, Flag,
} from 'lucide-react';

// Windows and minigames load on demand (smaller first load)
const TrophyCabinet = lazy(() => import('./components/TrophyCabinet'));
const TrainingZone = lazy(() => import('./components/TrainingZone'));
const StoreModal = lazy(() => import('./components/StoreModal'));
const SponsorsModal = lazy(() => import('./components/SponsorsModal'));
const GuideModal = lazy(() => import('./components/GuideModal'));
const NewGameModal = lazy(() => import('./components/NewGameModal'));
const PreseasonCardsModal = lazy(() => import('./components/PreseasonCardsModal'));
const DilemmaModal = lazy(() => import('./components/DilemmaModal'));
const TransfersModal = lazy(() => import('./components/TransfersModal'));
const RetirementScreen = lazy(() => import('./components/RetirementScreen'));
const AchievementsModal = lazy(() => import('./components/AchievementsModal'));
const SavesModal = lazy(() => import('./components/SavesModal'));
const HallOfFameModal = lazy(() => import('./components/HallOfFameModal'));
const ManagerModeModal = lazy(() => import('./components/ManagerModeModal'));
const InteractiveTutorialModal = lazy(() => import('./components/InteractiveTutorialModal'));
const FinalSeries = lazy(() => import('./components/FinalSeries'));
const KeyMatchModal = lazy(() => import('./components/KeyMatchModal'));
const InjuryModal = lazy(() => import('./components/InjuryModal'));
const AgentModal = lazy(() => import('./components/AgentModal'));
const NationalCallModal = lazy(() => import('./components/NationalCallModal'));
const WorldAtlasModal = lazy(() => import('./components/WorldAtlasModal'));
const CampNightModal = lazy(() => import('./components/CampNightModal'));
const FreeTimeModal = lazy(() => import('./components/FreeTimeModal'));
const SemifinalModal = lazy(() => import('./components/SemifinalModal'));
const CareerTournamentModal = lazy(() => import('./components/CareerTournamentModal'));
const QuickTournamentModal = lazy(() => import('./components/QuickTournamentModal'));

const SIM_DURATION_MS = 1400;

function buildSeasonHalves(pl) {
  const all = [...seasonOpeners(pl), ...generateKeyMatches(pl, { includeContinental: false, includeMajorNational: false })];
  const firstKeyIdx = all.findIndex(m => !m.isTitle);
  const splitAt = firstKeyIdx >= 0 ? firstKeyIdx + 1 : all.length;
  const half1Matches = all.slice(0, splitAt);
  const half2Matches = all.slice(splitAt);
  const continentalCup = createCareerContinentalTournament(pl);
  return {
    stage: 'half1_matches',
    half1Matches,
    half2Matches,
    matches: half1Matches,
    halfOffset: 0,
    firstHalf: null,
    continentalCup,
    continentalHalf1Done: false,
    continentalHalf2Done: false,
    nationalTournament: null,
    nationalDone: false,
  };
}

function getTournamentDifficulty(name) {
  if (!name) return 'normal';
  if (name.includes('Champions') || name.includes('Mundo')) return 'hard';
  if (name.includes('Libertadores') || name.includes('América') || name.includes('Eurocopa') || name.includes('Concacaf') || name.includes('AFC')) return 'medium';
  return 'normal';
}

function finalTitle(tournament) {
  return tournament?.startsWith('Final') ? tournament : `Final: ${tournament}`;
}

function drawCardsFor(p) {
  return drawPreseasonCards(p.position, p.archetype === 'pibe_maravilla', p.lifestyle?.includes('jet_privado'));
}

/** What a retired player brings to the manager career. */
function getPlayerLegacy(p) {
  if (!p?.isRetired) return null;
  const home = p.statueClubId
    ? { clubId: p.statueClubId, clubName: p.statueClubName }
    : [...(p.clubHistory || [])].filter(h => !h.leftAsRival).sort((a, b) => b.seasons - a.seasons)[0];
  const isClubOwner = Boolean(p.lifestyle?.includes('dueno_club_ascenso') || p.lifestyle?.includes('accionista_club'));
  const child = getPersonalHeir(p);
  const heirInfo = child ? { name: child.name, ovr: child.ovr } : null;
  const projectEffects = getRetirementProjectEffects(p);
  return {
    clubId: home?.clubId || null,
    clubName: home?.clubName || null,
    fame: p.fame || 0,
    hasStatue: Boolean(p.hasStatue),
    playerName: p.name,
    trophiesCount: p.trophies?.length || 0,
    isClubOwner,
    coachingCourse: Boolean(getPersonalLife(p).coachingCourse),
    personalFortuneBonus: Math.min(1500000, Math.round((p.money || 0) * 0.04)),
    projectBudget: projectEffects.budgetBonus,
    projectPrestige: projectEffects.prestigeBonus,
    youthAcademy: Boolean(p.lifestyle?.includes('academia_juvenil')),
    projectNames: projectEffects.projects.map(x => x.name),
    heirInfo,
  };
}

function loadInitialPlayer() {
  try {
    return normalizePlayer(getSlotData(getActiveSlotNumber()));
  } catch {
    return null;
  }
}

const MINI_TONE = { good: 'text-[#22E748]', warn: 'text-amber-300', bad: 'text-red-400', gold: 'text-[#F6B40E]' };
function MiniStat({ label, value, tone = '', title }) {
  return (
    <div className="mini-stat" title={title}>
      <span className="text-[9px] font-bold uppercase tracking-wider text-gray-400 block">{label}</span>
      <span className={`text-sm font-black font-mono ${MINI_TONE[tone] || 'text-white'}`}>{value}</span>
    </div>
  );
}

function LoadingOverlay() {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center" aria-label="Cargando">
      <div className="text-4xl animate-roll">⚽</div>
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="py-20 flex justify-center" aria-label="Cargando">
      <div className="text-4xl animate-roll">⚽</div>
    </div>
  );
}

export default function App() {
  const [activeSlot, setActiveSlot] = useState(() => getActiveSlotNumber());
  const [player, setPlayerState] = useState(loadInitialPlayer);
  const playerRef = useRef(player);

  /** Single source of truth: every change goes through here with a NEW object. */
  const commitPlayer = useCallback((next) => {
    // Clubs' divisions follow this career's world (promotions / relegations)
    if (next?.world !== playerRef.current?.world) setWorld(next?.world || {});
    playerRef.current = next;
    setPlayerState(next);
  }, []);

  const [activeTab, setActiveTab] = useState('carrera');
  const [isMuted, setIsMuted] = useState(sound.isMuted());
  const [modal, setModal] = useState(() => readLaunchAction()); // 'store' | 'sponsors' | 'guide' | 'achievements' | 'saves' | 'hall' | 'manager' | 'newGame'
  const [showTutorial, setShowTutorial] = useState(() => {
    try { return !localStorage.getItem('el_idolo_tutorial_seen_v1'); } catch { return false; }
  });
  const [toasts, setToasts] = useState([]);
  const [offseasonOpen, setOffseasonOpen] = useState(false);
  const [activeFinal, setActiveFinal] = useState(null);
  const [simProgress, setSimProgress] = useState(null); // null | 0..1
  const [fastSimulation, setFastSimulation] = useState(() => {
    try { return localStorage.getItem('el_idolo_fast_sim') === 'true'; } catch { return false; }
  });
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [showPlayerCard, setShowPlayerCard] = useState(false);
  const [showSeasonDetails, setShowSeasonDetails] = useState(false);
  const [campOpen, setCampOpen] = useState(false);
  const [freeTimeOpen, setFreeTimeOpen] = useState(false);
  const [activeSemi, setActiveSemi] = useState(null); // { queue, index, seasonResult }
  const [careerTourneyMode, setCareerTourneyMode] = useState(null); // null | 'continental' | 'national'
  const [keyMatchOpen, setKeyMatchOpen] = useState(false);
  const [ntCallOpen, setNtCallOpen] = useState(false);
  const simRef = useRef({ timer: null, result: null, phase: 'full' });
  const [simResult, setSimResult] = useState(null);
  const [simPhase, setSimPhase] = useState('full'); // 'half1' | 'half2' | 'full'
  const [injuryDecision, setInjuryDecision] = useState(null); // { result, resolved, phase }
  const [dynastyParent, setDynastyParent] = useState(null);
  const [tacticPanelOpen, setTacticPanelOpen] = useState(false);

  // Persist the active career
  useEffect(() => {
    if (player) saveSlotData(activeSlot, player);
  }, [player, activeSlot]);

  useEffect(() => {
    try { localStorage.setItem('el_idolo_fast_sim', String(fastSimulation)); } catch { /* ignore */ }
  }, [fastSimulation]);

  // Achievement toasts: one at a time
  useEffect(() => {
    if (toasts.length === 0) return undefined;
    const t = setTimeout(() => setToasts(q => q.slice(1)), 5000);
    return () => clearTimeout(t);
  }, [toasts]);

  useEffect(() => () => clearInterval(simRef.current.timer), []);

  /** A one-off notice in the same toast slot as achievements. */
  const pushToast = (t) => setToasts(q => [...q, { id: `n${q.length}-${t.title}`, kicker: 'Aviso', ...t }]);

  const pushAchievements = (p) => {
    const newly = checkPlayerAchievements(p);
    if (newly.length > 0) {
      sound.playFanfare();
      setToasts(q => [...q, ...newly]);
    }
  };

  const openModal = (name) => {
    if (name === 'newGame') {
      setDynastyParent(null);
      setModal('newGame');
    } else setModal(name);
  };
  const closeModal = () => {
    setDynastyParent(null);
    setModal(null);
  };

  // ---------- Slots ----------
  const handleLoadSlot = (slotNumber, savedPlayer) => {
    setActiveSlot(slotNumber);
    setActiveSlotNumber(slotNumber);
    const normalized = normalizePlayer(savedPlayer);
    commitPlayer(normalized);
    setModal(null);
    setOffseasonOpen(false);
    setFreeTimeOpen(false);
    setActiveFinal(null);
    setActiveTab('carrera');
    if (normalized) pushAchievements(normalized);
  };

  const handleSaveToSlot = (slotNumber) => {
    if (!player) return;
    saveSlotData(slotNumber, player);
    setActiveSlot(slotNumber);
    setActiveSlotNumber(slotNumber);
  };

  const handleDeleteSlot = (slotNumber) => {
    saveSlotData(slotNumber, null);
    if (activeSlot === slotNumber) commitPlayer(null);
  };

  const handleStartNewInSlot = (slotNumber) => {
    setActiveSlot(slotNumber);
    setActiveSlotNumber(slotNumber);
    setModal('newGame');
  };

  const handleToggleSound = () => setIsMuted(sound.toggleMute());

  // ---------- New career & Dynasty ----------
  const handleStartNewGame = (config) => {
    const p = createInitialPlayer(config);
    p.pendingCards = drawCardsFor(p);
    commitPlayer(p);
    setFreeTimeOpen(false);
    setDynastyParent(null);
    setModal(null);
    setActiveFinal(null);
    setActiveTab('carrera');
    setOffseasonOpen(true);
  };

  const handlePlayDynasty = () => {
    const prev = playerRef.current;
    if (!prev) return;
    const clubId = parentStatueClubId(prev);
    const club = getClubById(clubId);
    const child = getPersonalHeir(prev);
    setDynastyParent({
      parentName: prev.name,
      parentGlory: computeGlory(prev).total,
      parentClubId: club.id,
      parentClubName: club.name,
      childName: child?.name,
      childMentored: Boolean(child?.mentored),
      childAffinity: child?.affinity,
      generation: (prev.dynasty?.generation || 1) + 1,
    });
    setModal('newGame');
  };

  // ---------- Off-season flow: dilemma -> transfers -> cards ----------
  const handleContinueOffseason = () => {
    const p = playerRef.current;
    if (!p?.offseasonStep) return;
    let next = p;
    if (p.offseasonStep === 'dilemma' && !p.pendingDilemmaResult && !DILEMMAS.some(d => d.id === p.pendingDilemmaId)) {
      next = { ...p, pendingDilemmaId: getRandomDilemma(p, p.seenDilemmas || []).id };
    } else if (p.offseasonStep === 'transfers' && !p.pendingOffers?.length) {
      const market = generateOffseasonMarket(p);
      const lastAgentSearchReport = getAgentSearchReport(p, market);
      next = market
        ? { ...p, pendingOffers: market.offers, pendingMarketFree: market.free, pendingMarketReleased: Boolean(market.released), pendingMarketPrecontract: Boolean(market.precontractArrival), lastAgentSearchReport }
        : { ...p, pendingOffers: null, offseasonStep: 'cards', pendingCards: drawCardsFor(p), lastAgentSearchReport };
    } else if (p.offseasonStep === 'cards' && !p.pendingCards?.length) {
      next = { ...p, pendingCards: drawCardsFor(p) };
    }
    if (next !== p) commitPlayer(next);
    sound.playClick();
    setOffseasonOpen(true);
  };

  const currentDilemma = player?.offseasonStep === 'dilemma'
    ? DILEMMAS.find(d => d.id === player.pendingDilemmaId) || null
    : null;

  const handleResolveDilemma = (option) => {
    const prev = playerRef.current;
    const dilemma = DILEMMAS.find(d => d.id === prev.pendingDilemmaId);
    if (!dilemma) return;
    const { next: resolved, result } = resolveDilemmaOption(prev, dilemma, option);
    const next = {
      ...resolved,
      // Signing with the European mega-agent in a dilemma makes him your agent
      ...(resolved.flags?.europeanAgent && !prev.flags?.europeanAgent ? { agent: 'super', agentChangedSeason: prev.seasonsPlayed } : {}),
      pendingDilemmaId: null,
      pendingDilemmaResult: result,
    };
    if (result.transferredTo) sound.playTrophy();
    commitPlayer(next);
    pushAchievements(next);
  };

  /** After reading the consequences: go to the market (or straight to pre-season). */
  const handleDilemmaContinue = () => {
    const prev = playerRef.current;
    const result = prev.pendingDilemmaResult;
    const next = { ...prev, pendingDilemmaResult: null };
    if (result?.transferredTo) {
      // You already changed club in the dilemma: no market this off-season
      next.offseasonStep = 'cards';
      next.pendingOffers = null;
      next.loan = null;
      next.pendingCards = drawCardsFor(next);
      commitPlayer(next);
      return;
    }
    // Under contract and nobody came for you? Straight to pre-season.
    const market = generateOffseasonMarket(next);
    next.lastAgentSearchReport = getAgentSearchReport(next, market);
    if (market) {
      next.offseasonStep = 'transfers';
      next.pendingOffers = market.offers;
      next.pendingMarketFree = market.free;
      next.pendingMarketReleased = Boolean(market.released);
      next.pendingMarketPrecontract = Boolean(market.precontractArrival);
    } else {
      next.offseasonStep = 'cards';
      next.pendingOffers = null;
      next.pendingCards = drawCardsFor(next);
    }
    commitPlayer(next);
    if (!market && next.lastAgentSearchReport) pushToast({ icon: '🔎', title: 'Informe de tu representante', desc: next.lastAgentSearchReport.text });
    pushAchievements(next);
  };

  const handleAcceptOffer = (offer, years, terms, chosenShirt = null) => {
    const prev = playerRef.current;
    const next = { ...prev, clubHistory: prev.clubHistory.map(h => ({ ...h })) };
    const oldClubId = prev.currentClub.id;

    if (offer.withdrawn) return;
    if (offer.isPrecontract) {
      // Precontract: stay 1 final year at current club, lock next destination and collect signing bonus now
      const baseSalary = offer.salary || computeSalary(offer.club, getPlayerOverall(next));
      const agreedSalary = salaryWithTerms(baseSalary, terms);
      const range = contractYearsRange(prev.age + 1, prev.position);
      const length = Math.max(range.min, Math.min(offer.maxYears ?? range.max, years || range.suggested));
      const bonus = signingBonus(agreedSalary, length);
      const netBonus = bonus - agentFee(prev, bonus);
      next.precontract = {
        club: offer.club,
        salary: agreedSalary,
        years: length,
        terms: { ...DEFAULT_TERMS, ...terms },
        shirtNumber: chosenShirt || prev.shirtNumber,
        role: offer.role || getRecruitmentPlan(prev, offer.club),
        yearSigned: START_YEAR + prev.seasonsPlayed,
      };
      next.money = (next.money ?? prev.money ?? 0) + netBonus;
      next.managerRelationship = Math.max(0, (prev.managerRelationship ?? 65) - 6);
      next.idolatry = Math.max(0, (prev.idolatry ?? 0) - 4);
      Object.assign(next, addMoment(next, { type: 'precontract', icon: '📝', text: `Firmaste un precontrato con ${offer.club.name} para la próxima temporada` }));
      pushToast({ icon: '📝', title: 'Precontrato firmado', desc: `Cobraste $${netBonus.toLocaleString('es-AR')} de prima anticipada. Jugás este último año en ${prev.currentClub.shortName || prev.currentClub.name} y pasás a ${offer.club.name}.` });
    } else if (offer.isPrecontractArrival) {
      // Executing agreed precontract at contract end (signing bonus was paid upfront)
      const newClub = offer.club;
      const isRival = areRivals(oldClubId, newClub.id);
      next.currentClub = newClub;
      const existing = next.clubHistory.find(h => h.clubId === newClub.id);
      next.idolatry = isRival ? 0 : existing && !existing.leftAsRival ? Math.round(existing.maxIdolatry * 0.6) : 10;
      next.managerRelationship = 70;
      next.lockerRoomChemistry = 68;
      next.isClubCaptain = false;
      if (!existing) {
        next.clubHistory.push({
          clubId: newClub.id, clubName: newClub.name, seasons: 0, goals: 0, matches: 0,
          cleanSheets: 0, titles: 0, maxIdolatry: next.idolatry, leftAsRival: false,
        });
      }
      next.salary = offer.salary;
      next.contract = makeContract(offer.salary, offer.years || 3, offer.terms || DEFAULT_TERMS);
      if (offer.shirtNumber) {
        next.shirtNumber = offer.shirtNumber;
        if (offer.shirtNumber === iconicShirtFor(prev.position) && prev.shirtNumber !== offer.shirtNumber) {
          next.fame = Math.min(100, (next.fame || 0) + 2);
        }
      }
      next.precontract = null;
      next.loan = null;
      Object.assign(next, withStatueCheck(next));
      Object.assign(next, addMoment(next, { type: 'transfer', icon: '✈️', text: `Llegaste libre a ${newClub.name} tras cumplir tu precontrato` }));
    } else if (offer.isStay) {
      // Keep the current contract as it is
    } else if (offer.isLoan) {
      // Loaned out for a year: same contract, new club, your club keeps you in mind
      const loanClub = offer.club;
      next.loan = {
        parentClubId: prev.loan?.parentClubId ?? oldClubId,
        parentClubName: prev.loan?.parentClubName ?? prev.currentClub.name,
        parentIdolatry: prev.loan?.parentIdolatry ?? prev.idolatry,
        year: START_YEAR + prev.seasonsPlayed,
      };
      next.currentClub = loanClub;
      const existing = next.clubHistory.find(h => h.clubId === loanClub.id);
      next.idolatry = existing ? Math.round(existing.maxIdolatry * 0.6) : 15;
      next.managerRelationship = 75; // they asked for you: you'll play
      next.lockerRoomChemistry = 65;
      if (!existing) {
        next.clubHistory.push({
          clubId: loanClub.id, clubName: loanClub.name, seasons: 0, goals: 0, matches: 0,
          cleanSheets: 0, titles: 0, maxIdolatry: next.idolatry, leftAsRival: false, loan: true,
        });
      }
      Object.assign(next, addMoment(next, { type: 'loan', icon: '🔁', text: `Cedido a ${loanClub.name} para sumar minutos` }));
    } else if (offer.isLoanReturn) {
      // Back home after the loan, with more experience
      next.currentClub = offer.club;
      next.idolatry = addIdolatry(prev.loan?.parentIdolatry ?? 10, 3);
      next.managerRelationship = 70;
      next.lockerRoomChemistry = 65;
      if (!next.clubHistory.some(h => h.clubId === offer.club.id)) {
        next.clubHistory.push({
          clubId: offer.club.id, clubName: offer.club.name, seasons: 0, goals: 0, matches: 0,
          cleanSheets: 0, titles: 0, maxIdolatry: next.idolatry, leftAsRival: false,
        });
      }
      Object.assign(next, addMoment(next, { type: 'loan_return', icon: '🏠', text: `Volviste a ${offer.club.name} después del préstamo` }));
    } else if (offer.isRenewal && offer.loyalRelegation) {
      // Staying to bring the club back up: the fans will never forget it
      next.idolatry = addIdolatry(prev.idolatry, 12);
      next.persona = Math.min(100, (prev.persona || 0) + 15);
      Object.assign(next, addMoment(next, { type: 'loyal_relegation', icon: '🫡', text: `Te quedaste en ${prev.currentClub.name} después del descenso` }));
    } else if (offer.isRenewal) {
      next.idolatry = addIdolatry(prev.idolatry, 5);
    } else {
      const newClub = offer.club;
      const isRival = offer.isRival || areRivals(oldClubId, newClub.id);
      if (isRival) {
        const old = next.clubHistory.find(h => h.clubId === oldClubId);
        if (old) old.leftAsRival = true;
        next.persona = Math.max(-100, (prev.persona || 0) - 25);
        // Breaking a public oath of loyalty costs you everywhere
        if (prev.flags?.swornLoyalty === oldClubId) {
          next.fame = Math.max(0, (prev.fame || 0) - 10);
          next.flags = { ...(prev.flags || {}), swornLoyalty: null, oathBroken: true };
        }
      }
      next.currentClub = newClub;
      const existing = next.clubHistory.find(h => h.clubId === newClub.id);
      // Coming back home keeps part of the love (unless you betrayed them)
      next.idolatry = isRival ? 0 : existing && !existing.leftAsRival ? Math.round(existing.maxIdolatry * 0.6) : 10;
      next.managerRelationship = offer.tradeoff?.type === 'turbulent' ? 57 : 65;
      next.lockerRoomChemistry = offer.tradeoff?.type === 'turbulent' ? 57 : 65;
      next.isClubCaptain = false;
      if (offer.tradeoff?.type === 'golden_cage') {
        next.form = Math.max(-2, (prev.form || 0) - 1);
        next.persona = Math.max(-100, (prev.persona || 0) - 4);
      }
      if (!existing) {
        next.clubHistory.push({
          clubId: newClub.id, clubName: newClub.name, seasons: 0, goals: 0, matches: 0,
          cleanSheets: 0, titles: 0, maxIdolatry: next.idolatry, leftAsRival: false,
        });
      }
    }

    // Any choice other than a new loan ends the current one
    if (!offer.isLoan && !offer.isPrecontract && !offer.isPrecontractArrival) next.loan = null;

    // Sold by release clause: your share of the deal (if you signed for it)
    if (offer.paysClause && prev.contract) {
      const share = resaleShare(prev.contract, offer.clausePaid);
      if (share > 0) {
        next.money = (next.money ?? prev.money ?? 0) + share - agentFee(prev, share);
        pushToast({ icon: '💰', title: 'Tu parte del pase', desc: `Cobraste $${share.toLocaleString('es-AR')} por el % de tu pase.` });
      }
    }
    // Your agent forced an exit and you said no: the media mess
    if (offer.isStay && (prev.pendingOffers || []).some(o => o.forcedByAgent)) {
      next.idolatry = Math.max(0, (next.idolatry ?? prev.idolatry) - 3);
      next.managerRelationship = Math.max(0, (prev.managerRelationship ?? 65) - 5);
      pushToast({ icon: '📰', title: 'Lío mediático', desc: `${getAgent(prev).name} salió a decir que te ibas. Te quedaste, pero la hinchada y el DT quedaron molestos.` });
    }

    if (next.currentClub.id !== oldClubId) {
      next.recruitmentPlan = { ...(offer.role || getRecruitmentPlan(prev, next.currentClub)), season: next.seasonsPlayed };
      Object.assign(next, changeClubLockerRoom(prev, next.currentClub, getPlayerOverall(next)));
      Object.assign(next, movePersonalLife(prev, next.currentClub));
    }

    if (offerSignsContract(offer) && !offer.isPrecontract) {
      const baseSalary = offer.salary || computeSalary(next.currentClub, getPlayerOverall(next));
      const salary = salaryWithTerms(baseSalary, terms);
      const range = contractYearsRange(prev.age, prev.position);
      const length = Math.max(range.min, Math.min(offer.maxYears ?? range.max, years || range.suggested));
      next.salary = salary;
      next.contract = makeContract(salary, length, terms);
      const bonus = signingBonus(salary, length);
      next.money = (next.money ?? prev.money ?? 0) + bonus - agentFee(prev, bonus);
      if (chosenShirt) {
        next.shirtNumber = chosenShirt;
        if (chosenShirt === iconicShirtFor(prev.position) && prev.shirtNumber !== chosenShirt) {
          next.fame = Math.min(100, (next.fame || 0) + 2);
        }
      }
      // Committing long-term to your club wins the fans over
      if (offer.isRenewal && length >= 4) next.idolatry = addIdolatry(next.idolatry, 3);
    }
    Object.assign(next, withStatueCheck(next));
    // Career highlight: changing club (and betrayals)
    if (!offer.isRenewal && !offer.isStay && !offer.isLoan && !offer.isLoanReturn && !offer.isPrecontract && !offer.isPrecontractArrival && offer.club?.id !== oldClubId) {
      const betrayal = offer.isRival || areRivals(oldClubId, offer.club.id);
      Object.assign(next, addMoment(next, betrayal
        ? { type: 'betrayal', icon: '🐍', text: `La traición: dejaste ${prev.currentClub.name} por el clásico rival, ${offer.club.name}` }
        : { type: 'transfer', icon: '✈️', text: `${offer.isLoanBuy ? 'Compra definitiva de' : 'Pase a'} ${offer.club.name}${offer.paysClause ? ' (pagaron tu cláusula)' : ''}` }));
    }
    next.pendingOffers = null;
    next.pendingMarketFree = null;
    next.pendingMarketReleased = null;
    next.pendingMarketPrecontract = null;
    next.pendingMarketSkipCards = null;
    next.relegationRelease = null;
    // Market-related promises/requests are used up once resolved
    if (prev.flags?.europeanAgent || prev.flags?.boardAngry || prev.flags?.transferRequested) {
      next.flags = {
        ...(next.flags || prev.flags),
        europeanAgent: false,
        transferRequested: false,
        boardAngry: offer.isStay || offer.isPrecontract ? prev.flags?.boardAngry : false,
      };
    }
    if (prev.pendingMarketSkipCards) {
      next.offseasonStep = null;
      setOffseasonOpen(false);
    } else {
      next.offseasonStep = 'cards';
      next.pendingCards = prev.pendingCards?.length ? prev.pendingCards : drawCardsFor(next);
    }
    commitPlayer(next);
    pushAchievements(next);
  };

  const handleChangeAgent = (agentId) => {
    const prev = playerRef.current;
    if (!prev || !AGENTS[agentId] || prev.agent === agentId || !canChangeAgent(prev)) return;
    sound.playCoin();
    commitPlayer({ ...prev, agent: agentId, agentChangedSeason: prev.seasonsPlayed });
    pushToast({ icon: AGENTS[agentId].icon, title: 'Nuevo representante', desc: AGENTS[agentId].name });
    setModal(null);
  };

  const handleChangeAgentDirective = (directiveId) => {
    const prev = playerRef.current;
    if (!prev || !AGENT_DIRECTIVES[directiveId] || prev.agentDirective === directiveId || prev.seasonInProgress?.results?.length) return;
    sound.playClick();
    commitPlayer({ ...prev, agentDirective: directiveId });
    pushToast({ icon: AGENT_DIRECTIVES[directiveId].icon, title: 'Directiva al agente', desc: AGENT_DIRECTIVES[directiveId].label });
  };

  const handleAgentSearch = (input) => {
    const prev = playerRef.current;
    if (!prev || prev.isRetired || hasModifier(prev, 'solo_agent')) return;
    const agentSearch = normalizeAgentSearch(input);
    if (agentSearch?.clubId === prev.currentClub.id) return;
    sound.playClick();
    commitPlayer({ ...prev, agentSearch, lastAgentSearchReport: prev.pendingOffers?.length ? prev.lastAgentSearchReport : null });
    pushToast({ icon: '🔎', title: agentSearch ? 'Encargo guardado' : 'Encargo quitado', desc: agentSearch ? agentSearchLabel(agentSearch) : 'Volvés a la directiva general.' });
  };

  const handleRequestTransfer = () => {
    const prev = playerRef.current;
    if (!canRequestTransfer(prev)) return;
    sound.playBuzzer();
    let next = requestTransfer(prev);
    const market = generateOffseasonMarket(next);
    if (prev.offseasonStep !== 'dilemma' && market) {
      next = {
        ...next,
        offseasonStep: 'transfers',
        pendingOffers: market.offers,
        pendingMarketFree: market.free,
        pendingMarketReleased: Boolean(market.released),
        pendingMarketPrecontract: Boolean(market.precontractArrival),
        lastAgentSearchReport: getAgentSearchReport(next, market),
        pendingMarketSkipCards: prev.offseasonStep === null,
      };
      commitPlayer(next);
      setModal(null);
      setOffseasonOpen(true);
      pushToast({ icon: '🏷️', title: 'Pediste el pase', desc: 'DT -15 · Idolatría -8. Tu club bajó la cláusula y llegaron ofertas.' });
      return;
    }
    commitPlayer(next);
    setModal(null);
    pushToast({ icon: '🏷️', title: 'Pediste el pase', desc: 'DT -15 · Idolatría -8. Apenas abra el mercado llegan ofertas con rebaja.' });
  };

  /** Ask a club for better terms (one try per offer). */
  const handleNegotiate = (index, askId) => {
    const prev = playerRef.current;
    const offers = prev.pendingOffers || [];
    const offer = offers[index];
    if (!offer) return null;
    const alive = offers.filter(o => !o.withdrawn).length;
    const { outcome, offer: updated } = negotiateOffer(prev, offer, askId, { canWithdraw: alive > 1 });
    if (!outcome) return null;
    if (outcome === 'withdrawn') sound.playBuzzer(); else if (outcome === 'accepted') sound.playCoin(); else sound.playClick();
    commitPlayer({ ...prev, pendingOffers: offers.map((o, i) => (i === index ? updated : o)) });
    return outcome;
  };

  const handleSelectCard = (selected) => {
    const prev = playerRef.current;
    const cards = Array.isArray(selected) ? selected : [selected];
    let next = cards.reduce((acc, card) => applyEffects(acc, card?.effects || {}), prev);
    next = { ...next, pendingCards: null, offseasonStep: null, lastRecap: null };
    commitPlayer(next);
    setOffseasonOpen(false);
    pushAchievements(next);
  };

  const handleRerollCards = () => {
    const prev = playerRef.current;
    if (!prev || (prev.coins || 0) < 5) return;
    sound.playCardFlip();
    commitPlayer({ ...prev, coins: prev.coins - 5, pendingCards: drawCardsFor(prev) });
  };

  const handleBuySecondCardSlot = () => {
    const prev = playerRef.current;
    if (!prev || (prev.coins || 0) < 15 || prev.seasonBoosts?.secondCard) return;
    sound.playTrophy();
    commitPlayer({ ...prev, coins: prev.coins - 15, seasonBoosts: { ...prev.seasonBoosts, secondCard: true } });
  };

  // ---------- Tactical boosts (coins) ----------
  const BOOSTS = [
    {
      id: 'finalBonus', cost: 10, Icon: Target, color: 'amber',
      title: 'Ventaja final', done: '✓ Ventaja lista',
      desc: '+15% en los minijuegos si llegás a una final.',
      apply: (p) => ({ bonusFinal: Math.min(40, (p.bonusFinal || 0) + 15) }),
    },
    {
      id: 'specialConcentration', cost: 8, Icon: Flame, color: 'emerald',
      title: 'Concentración', done: '✓ En su pico',
      desc: '+1 de forma: más goles y más chances de final.',
      apply: (p) => ({ form: Math.min(2, (p.form || 0) + 1) }),
      disabled: (p) => (p.form || 0) >= 2,
    },
    {
      id: 'recoveryPhysio', cost: 5, Icon: Zap, color: 'cyan',
      title: 'Fisioterapia', done: '✓ Fisio lista',
      desc: '+25 de energía y −3% de riesgo de lesión.',
      apply: (p) => ({ energy: Math.min(100, (p.energy ?? 100) + 25) }),
    },
  ];

  const handleBuyBoost = (boost) => {
    const prev = playerRef.current;
    if (!prev || (prev.coins || 0) < boost.cost || prev.seasonBoosts?.[boost.id] || boost.disabled?.(prev)) return;
    sound.playCoin();
    const updated = {
      ...prev,
      ...boost.apply(prev),
      coins: prev.coins - boost.cost,
      seasonBoosts: { ...prev.seasonBoosts, [boost.id]: true },
    };
    if (boost.id === 'recoveryPhysio' && prev.seasonInProgress?.stage === 'midseason' && prev.seasonInProgress.firstHalf) {
      updated.seasonInProgress = {
        ...prev.seasonInProgress,
        firstHalf: {
          ...prev.seasonInProgress.firstHalf,
          midEnergy: Math.min(100, (prev.seasonInProgress.firstHalf.midEnergy ?? 100) + 25),
        },
      };
    }
    commitPlayer(updated);
  };

  // ---------- Season simulation ----------
  const launchFinalsOrFinish = (p, result) => {
    const keyStat = getKeyStat(p.position);
    const condition = { form: p.form || 0, energy: result.endEnergy ?? p.energy ?? 100 };
    const playerStat = p.stats?.[keyStat] || 75;

    const queue = (result.finals || []).map(f => ({
      ...f,
      stage: 'club',
      teamName: p.currentClub.name,
      bonus: clubFinalBonus(p),
    }));
    if (result.nationalTeam?.reachedFinal) {
      queue.push({
        stage: 'national',
        kind: 'national',
        tournament: result.nationalTeam.finalTournament,
        title: finalTitle(result.nationalTeam.finalTournament),
        teamName: result.nationalTeam.nationalTeamName,
        opponentCountry: result.nationalTeam.opponentCountry || null,
        opponentName: result.nationalTeam.opponentName || null,
        bonus: nationalFinalBonus(p),
        difficulty: getTournamentDifficulty(result.nationalTeam.finalTournament),
      });
    }
    if (queue.length === 0) {
      finalizeSeason(result, { finals: [] });
      return;
    }
    sound.playWhistle();
    setActiveFinal({ ...queue[0], condition, playerStat, seasonResult: result, queue, index: 0, results: [], rested: false });
  };

  const handleSemifinalResolve = (won) => {
    const p = playerRef.current;
    if (!activeSemi || !p) return;
    const semi = activeSemi.queue[activeSemi.index];
    const semifinalResult = resolveSemifinalOutcome(p.currentClub, activeSemi.seasonResult, semi, won);
    const updatedResult = refreshSeasonCondition(p, semifinalResult);
    const nextIdx = activeSemi.index + 1;
    if (nextIdx < activeSemi.queue.length) {
      setActiveSemi({ queue: activeSemi.queue, index: nextIdx, seasonResult: updatedResult });
      return;
    }
    setActiveSemi(null);
    launchFinalsOrFinish(p, updatedResult);
  };

  const handleTeammateAction = (actionId) => {
    const prev = playerRef.current;
    if (!prev || prev.seasonBoosts?.teammateActionDone) return;
    sound.playClick();
    const { next, summary } = resolveTeammateAction(prev, actionId);
    commitPlayer(next);
    pushToast({ icon: '🤝', kicker: 'Vestuario', title: 'Charla de plantel', desc: summary });
  };

  const handleFreeTimeAction = (id) => {
    const result = applyFreeTimeAction(playerRef.current, id);
    if (!result) return;
    sound.playClick();
    commitPlayer(result.next);
    setFreeTimeOpen(false);
    pushToast({ icon: '☀️', kicker: 'Tiempo Libre', title: result.activity.label, desc: result.activity.note });
  };

  const handleCampFinish = (won) => {
    const prev = playerRef.current;
    if (!prev) return;
    const { next, summary } = applyTrainingCampResult(prev, won);
    commitPlayer(next);
    setCampOpen(false);
    pushToast({
      icon: won ? '🃏' : '🧉',
      kicker: 'Noche de Concentración',
      title: won ? '¡Mesa ganada!' : 'Partida terminada',
      desc: summary,
    });
  };

  const finishSimulationPhase = (result, phase = simRef.current.phase) => {
    const p = playerRef.current;
    setSimProgress(null);
    setSimResult(null);
    simRef.current.result = null;

    if (phase === 'half1') {
      const sip = p?.seasonInProgress || {};
      const midSnapshot = {
        ...p,
        seasonInProgress: { ...sip, stage: 'midseason', firstHalf: result },
      };
      const winterOffers = canWinterLoan(midSnapshot) ? generateWinterLoanOffers(midSnapshot) : [];
      commitPlayer({
        ...p,
        seasonInProgress: {
          ...sip,
          stage: 'midseason',
          firstHalf: { ...result, winterOffers },
        },
      });
      return;
    }

    if (result.pendingSemis?.length > 0) {
      sound.playWhistle();
      setActiveSemi({ queue: result.pendingSemis, index: 0, seasonResult: result });
      return;
    }

    launchFinalsOrFinish(p, result);
  };

  const handlePlaySeason = () => {
    const p = playerRef.current;
    if (!p || simProgress !== null || p.offseasonStep || p.isRetired) return;
    setConfirmRetire(false);

    // 0) Big national team tournament? You decide whether to go (persisted)
    let sip = p.seasonInProgress;
    if (!sip) {
      const call = getNationalCallUp(p);
      const needsDecision = Boolean(call?.isMajor);
      sip = {
        ntCall: needsDecision ? { name: call.name, icon: call.icon, isMajor: true } : null,
        ntDecision: needsDecision ? null : (call ? 'auto' : null),
        ...(needsDecision ? { stage: 'half1_matches', matches: null, results: [] } : buildSeasonHalves(p)),
        ...(needsDecision ? {} : { results: [] }),
      };
      commitPlayer({ ...p, seasonInProgress: sip });
    }
    if (sip.ntCall && !sip.ntDecision) {
      sound.playWhistle();
      setNtCallOpen(true);
      return;
    }
    if (!sip.matches) {
      sip = { ...sip, ...buildSeasonHalves(playerRef.current) };
      commitPlayer({ ...playerRef.current, seasonInProgress: sip });
    }
    if (sip.stage === 'midseason') {
      handlePlaySecondHalf();
      return;
    }
    // 1) Key matches for the active half (persisted, so a reload can't skip or replay them)
    const offset = sip.halfOffset || 0;
    if (sip.results.length - offset < sip.matches.length) {
      sound.playWhistle();
      setKeyMatchOpen(true);
      return;
    }
    if (sip.stage === 'half2_matches' && sip.firstHalf) {
      continueHalf2Flow(playerRef.current);
    } else if (sip.stage === 'half1_matches') {
      continueHalf1Flow(playerRef.current);
    } else {
      runSeasonSimulation(playerRef.current);
    }
  };

  const continueHalf1Flow = (p) => {
    const sip = p?.seasonInProgress;
    if (!sip) return;
    if (sip.continentalCup && !sip.continentalHalf1Done) {
      sound.playWhistle();
      setCareerTourneyMode('continental');
      return;
    }
    runFirstHalfSimulation(p);
  };

  const continueHalf2Flow = (p) => {
    let cur = p;
    const sip = cur?.seasonInProgress;
    if (!sip) return;

    const cont = sip.continentalCup;
    if (cont && cont.clubId === cur.currentClub?.id && !sip.continentalHalf2Done) {
      const ready = cont.stage === 'waiting_half2' ? startContinentalSecondHalf(cont) : cont;
      if (['r32', 'r16', 'quarter', 'semi', 'final_ready'].includes(ready.stage)) {
        if (ready !== cont) {
          cur = { ...cur, seasonInProgress: { ...sip, continentalCup: ready } };
          commitPlayer(cur);
        }
        sound.playWhistle();
        setCareerTourneyMode('continental');
        return;
      }
    }

    if (sip.ntDecision === 'go' && !sip.nationalDone) {
      let nt = sip.nationalTournament;
      if (!nt) {
        nt = createCareerNationalTournament(cur);
        if (nt) {
          cur = { ...cur, seasonInProgress: { ...cur.seasonInProgress, nationalTournament: nt } };
          commitPlayer(cur);
        }
      }
      if (nt) {
        sound.playWhistle();
        setCareerTourneyMode('national');
        return;
      }
    }

    runSecondHalfSimulation(cur);
  };

  const handleCareerTourneyUpdate = (updated) => {
    const prev = playerRef.current;
    if (!prev?.seasonInProgress || !careerTourneyMode) return;
    const key = careerTourneyMode === 'national' ? 'nationalTournament' : 'continentalCup';
    commitPlayer({ ...prev, seasonInProgress: { ...prev.seasonInProgress, [key]: updated } });
  };

  const handleCareerTourneyCompletePhase = (finalTourney) => {
    const prev = playerRef.current;
    if (!prev?.seasonInProgress || !careerTourneyMode) return;
    const mode = careerTourneyMode;
    setCareerTourneyMode(null);
    if (mode === 'continental') {
      const isHalf1 = prev.seasonInProgress.stage === 'half1_matches';
      const next = {
        ...prev,
        seasonInProgress: {
          ...prev.seasonInProgress,
          continentalCup: finalTourney,
          ...(isHalf1 ? { continentalHalf1Done: true } : { continentalHalf2Done: true }),
        },
      };
      commitPlayer(next);
      if (isHalf1) runFirstHalfSimulation(next);
      else continueHalf2Flow(next);
      return;
    }
    const next = {
      ...prev,
      seasonInProgress: {
        ...prev.seasonInProgress,
        nationalTournament: finalTourney,
        nationalDone: true,
      },
    };
    commitPlayer(next);
    runSecondHalfSimulation(next);
  };

  const handlePlaySecondHalf = () => {
    const p = playerRef.current;
    const sip = p?.seasonInProgress;
    if (!sip || sip.stage !== 'midseason') return;
    const half2Matches = sip.half2Matches || [];
    const nextSip = {
      ...sip,
      stage: 'half2_matches',
      matches: half2Matches,
      halfOffset: sip.results.length,
    };
    const next = { ...p, seasonInProgress: nextSip };
    commitPlayer(next);
    if (half2Matches.length > 0) {
      sound.playWhistle();
      setKeyMatchOpen(true);
      return;
    }
    continueHalf2Flow(next);
  };

  const handleAcceptWinterLoan = (offer) => {
    const prev = playerRef.current;
    if (!offer?.club || !canWinterLoan(prev)) return;
    sound.playCoin();
    let next = applyWinterLoan(prev, offer.club, offer.role);
    const half2Matches = generateKeyMatches(next, { includeContinental: false, includeMajorNational: false });
    next = {
      ...next,
      seasonInProgress: {
        ...next.seasonInProgress,
        half2Matches,
        continentalCup: null,
        continentalHalf2Done: true,
      },
    };
    next = addMoment(next, { type: 'loan', icon: '❄️', text: `Préstamo de invierno a ${offer.club.name} para sumar minutos` });
    commitPlayer(next);
    pushToast({
      icon: '❄️',
      title: `Pase de invierno a ${offer.club.shortName || offer.club.name}`,
      desc: `Rol previsto para la 2ª rueda · ${next.recruitmentPlan.label}.`,
    });
  };

  const handleNationalDecision = (decision) => {
    const p = playerRef.current;
    if (!p?.seasonInProgress) return;
    const effects = decision === 'go' ? { dt: -2 } : { dt: 4, idolatria: 3, fama: -3 };
    const decided = applyEffects(p, effects);
    const baseSip = { ...p.seasonInProgress, ntDecision: decision };
    const withSip = { ...decided, seasonInProgress: baseSip };
    // Key matches depend on the decision (no national-team game if you stay home)
    commitPlayer({ ...withSip, seasonInProgress: { ...baseSip, ...buildSeasonHalves(withSip) } });
    setNtCallOpen(false);
    setTimeout(() => handlePlaySeasonRef.current?.(), 0);
  };

  const handleKeyMatchDone = (won, auto) => {
    const p = playerRef.current;
    const sip = p?.seasonInProgress;
    if (!sip) return;
    const offset = sip.halfOffset || 0;
    const event = sip.matches[sip.results.length - offset];
    if (!event) return;
    const results = [...sip.results, resolveKeyMatchResult(p, event, won, auto)];
    const next = { ...p, seasonInProgress: { ...sip, results } };
    commitPlayer(next);
    if (results.length - offset >= sip.matches.length) {
      setKeyMatchOpen(false);
      if (sip.stage === 'half2_matches' && sip.firstHalf) continueHalf2Flow(next);
      else if (sip.stage === 'half1_matches') continueHalf1Flow(next);
      else runSeasonSimulation(next);
    }
  };

  const runFirstHalfSimulation = (p) => {
    sound.playWhistle();
    const result = simulateFirstHalf(p);
    if (injuryNeedsDecision(result.injury)) {
      sound.playCrowdGasp();
      setInjuryDecision({ result, resolved: null, phase: 'half1' });
      return;
    }
    playSimulation(result, 'half1');
  };

  const runSecondHalfSimulation = (p) => {
    sound.playWhistle();
    const firstHalf = p.seasonInProgress?.firstHalf;
    if (!firstHalf) {
      runSeasonSimulation(p);
      return;
    }
    const sip = p.seasonInProgress || {};
    const compOverrides = {};
    if (sip.continentalCup && sip.continentalCup.clubId === p.currentClub?.id) {
      compOverrides.continental = toContinentalCompetitionResult(sip.continentalCup, p.currentClub);
    }
    if (sip.ntDecision === 'go' && sip.nationalTournament) {
      compOverrides.national = toNationalActivityResult(sip.nationalTournament, p);
    }
    const result = simulateSecondHalf(p, firstHalf, {
      interactiveSemis: true,
      ...(Object.keys(compOverrides).length > 0 ? { competitionResults: compOverrides } : {}),
    });
    if (result.injury !== firstHalf.injury && injuryNeedsDecision(result.injury)) {
      sound.playCrowdGasp();
      setInjuryDecision({ result, resolved: null, phase: 'half2' });
      return;
    }
    playSimulation(result, 'half2');
  };

  const runSeasonSimulation = (p) => {
    sound.playWhistle();
    const result = simulateSeasonMatches(p, { interactiveSemis: true });
    // A serious injury: you decide how to recover before the season plays out
    if (injuryNeedsDecision(result.injury)) {
      sound.playCrowdGasp();
      setInjuryDecision({ result, resolved: null, phase: 'full' });
      return;
    }
    playSimulation(result, 'full');
  };

  const handleInjuryChoice = (choice) => {
    if (!injuryDecision) return;
    const { phase, result } = injuryDecision;
    const recovery = applyInjuryChoice(result, choice);
    const p = playerRef.current;
    const options = {
      interactiveSemis: true, injury: recovery.injury, injuryRound: result.injuryRound,
      ...(result.competitions ? { competitionResults: {
        cup: result.competitions.cup,
        continental: result.competitions.continental,
        national: result.conditionInputs?.nationalCompetition ?? result.nationalTeam,
      } } : {}),
    };
    const resolved = phase === 'half1' ? simulateFirstHalf(p, options)
      : phase === 'half2' ? simulateSecondHalf(p, p.seasonInProgress.firstHalf, options)
      : simulateSeasonMatches(p, options);
    if (resolved.injury?.relapse) sound.playBuzzer(); else sound.playCoin();
    setInjuryDecision({ ...injuryDecision, resolved });
  };

  const handleInjuryContinue = () => {
    const resolved = injuryDecision?.resolved;
    const phase = injuryDecision?.phase || 'full';
    setInjuryDecision(null);
    if (resolved) playSimulation(resolved, phase);
  };

  const playSimulation = (result, phase = 'full') => {
    simRef.current.result = result;
    simRef.current.phase = phase;
    setSimPhase(phase);
    setSimResult(result);

    if (fastSimulation) {
      finishSimulationPhase(result, phase);
      return;
    }
    let elapsed = 0;
    setSimProgress(0);
    simRef.current.timer = setInterval(() => {
      elapsed += 60;
      const prog = Math.min(1, elapsed / SIM_DURATION_MS);
      setSimProgress(prog);
      if (prog >= 1) {
        clearInterval(simRef.current.timer);
        finishSimulationPhase(result, phase);
      }
    }, 60);
  };

  const handleSkipSimulation = () => {
    if (!simRef.current.result) return;
    clearInterval(simRef.current.timer);
    finishSimulationPhase(simRef.current.result, simRef.current.phase);
  };

  const handlePlaySeasonRef = useRef(null);
  useEffect(() => { handlePlaySeasonRef.current = handlePlaySeason; });

  const handleFinalResult = (won, meta = {}) => {
    let f = activeFinal;
    if (!f) return;
    // Skipping the last league game to rest: the coach doesn't love it (only once per season)
    if (meta.rested && !f.rested && f.seasonResult) {
      f = {
        ...f,
        rested: true,
        condition: { ...f.condition, energy: Math.min(100, (f.condition?.energy ?? 100) + 20) },
        seasonResult: { ...f.seasonResult, newManagerRel: Math.max(0, (f.seasonResult.newManagerRel ?? 65) - 3) },
      };
    }
    const results = [...f.results, {
      stage: f.stage, kind: f.kind, tier: f.tier, tournament: f.tournament, opponent: f.opponent, weight: f.weight, won, rested: Boolean(meta.rested),
    }];
    const nextIndex = f.index + 1;
    if (nextIndex < f.queue.length) {
      setActiveFinal({ ...f, ...f.queue[nextIndex], index: nextIndex, results });
      return;
    }
    setActiveFinal(null);
    finalizeSeason(f.seasonResult, { finals: results });
  };


  const finalizeSeason = (seasonData, outcome) => {
    const { next } = finalizeSeasonState(playerRef.current, seasonData, outcome);
    if (!next.isRetired) {
      next.offseasonStep = 'dilemma';
      next.pendingDilemmaId = getRandomDilemma(next, next.seenDilemmas || []).id;
    } else {
      next.offseasonStep = null;
    }
    commitPlayer(next);
    setOffseasonOpen(false);
    if ((outcome.finals || []).some(f => f.won) || next.lastRecap?.titles?.length) sound.playTrophy();
    pushAchievements(next);
  };

  const handleRetire = () => {
    const p = playerRef.current;
    if (!p) return;
    commitPlayer(addMoment({ ...p, isRetired: true, retirementReason: 'voluntary', offseasonStep: null }, { type: 'retire', icon: '👋', text: `Colgaste los botines a los ${p.age} años en ${p.currentClub.name}` }));
    setConfirmRetire(false);
  };

  // ---------- Store ----------
  const handleBuyStoreItem = (item) => {
    const prev = playerRef.current;
    if (!prev || prev.money < item.cost || prev.lifestyle?.includes(item.id)) return;
    if (item.minOvr && getPlayerOverall(prev) < item.minOvr) return;
    let next = {
      ...prev,
      stats: { ...prev.stats },
      money: prev.money - item.cost,
      fame: Math.min(100, (prev.fame || 0) + (item.fame || 0)),
      lifestyle: [...(prev.lifestyle || []), item.id],
    };
    const keyStat = getKeyStat(prev.position);
    if (item.id === 'fundacion_infancias') next = applyEffects(next, { idolatria: 15 });
    else if (item.id === 'fisio_personal') next = applyEffects(next, { resistencia: 2 });
    else if (item.id === 'nutricionista_elite') next = applyEffects(next, { resistencia: 2, forma: 1 });
    else if (item.id === 'centro_alto_rendimiento') {
      const physical = next.stats.potencia !== undefined ? 'potencia' : 'resistencia';
      next = applyEffects(next, { [physical]: 3, [keyStat]: 2 });
    } else if (item.id === 'academia_juvenil') {
      next = applyEffects(next, { idolatria: 8, [keyStat]: 2 });
    } else if (item.id === 'complejo_leyenda') {
      next = applyEffects(next, { idolatria: 15 });
    } else if (item.id === 'preparador_elite') {
      next = applyEffects(next, { resistencia: 1 });
    } else if (item.id === 'suplemento_dudoso') {
      const physical = next.stats.potencia !== undefined ? 'potencia' : 'reflejos';
      next = applyEffects(next, { [physical]: 3, [keyStat]: 2 });
    }
    if (item.downsideEffects) next = applyEffects(next, item.downsideEffects);
    commitPlayer(next);
    pushAchievements(next);
  };

  const handleChangeResidence = (levelId) => {
    const prev = playerRef.current;
    const next = changeResidence(prev, levelId);
    if (!next) return;
    commitPlayer(next);
  };

  const handleContributeClub = () => {
    const prev = playerRef.current;
    if (!prev || prev.isRetired || prev.seasonBoosts?.clubDonation || prev.money < CLUB_CONTRIBUTION.cost) return;
    const club = prev.currentClub;
    const prevWorld = prev.world || {};
    const prevReps = prevWorld.rep || {};
    const currentRep = prevReps[club.id] ?? club.reputation;
    const maxRep = Math.min(98, (club.baseReputation ?? club.reputation) + CLUB_DRIFT_LIMIT);
    const newRep = Math.min(maxRep, currentRep + CLUB_CONTRIBUTION.clubRepDelta);
    const nextWorld = { ...prevWorld, rep: { ...prevReps, [club.id]: newRep } };
    setWorld(nextWorld);

    let next = {
      ...prev,
      money: prev.money - CLUB_CONTRIBUTION.cost,
      world: nextWorld,
      currentClub: refreshClub(club),
      seasonBoosts: { ...prev.seasonBoosts, clubDonation: true },
    };
    next = applyEffects(next, { idolatria: CLUB_CONTRIBUTION.idolatry, dt: CLUB_CONTRIBUTION.dt });
    commitPlayer(next);
    pushToast({
      icon: '🏛️',
      title: 'Inversión en el club',
      desc: `Aportaste $${CLUB_CONTRIBUTION.cost.toLocaleString('es-AR')} a ${club.shortName}: +${CLUB_CONTRIBUTION.idolatry} idolatría, +${CLUB_CONTRIBUTION.dt} DT y nivel ${club.reputation}→${next.currentClub.reputation}.`,
    });
    pushAchievements(next);
  };

  const handleSignSponsor = (sponsorId, clauseId = 'balanceado') => {
    const prev = playerRef.current;
    if (!prev || prev.isRetired || prev.seasonInProgress?.results?.length) return;
    const sp = SPONSORS.find(s => s.id === sponsorId);
    if (!sp) return;
    const check = canSignSponsor(sp, prev);
    if (!check.ok) return;
    const prevSponsors = Array.isArray(prev.sponsors) && prev.sponsors.length
      ? prev.sponsors
      : (prev.sponsor ? [prev.sponsor] : []);
    const nextSponsors = [...prevSponsors, sp.id];
    const clause = SPONSOR_CLAUSES[clauseId] || SPONSOR_CLAUSES.balanceado;
    const aff = check.affinity || getSponsorAffinity(sp, prev);
    const fixedPay = sponsorFixedPay(sp, prev.fame, prev, clause.id);
    const goalBonus = sponsorGoalBonusPay(sp, prev, clause.id);
    const sector = SPONSOR_SECTORS[sp.sector];
    let next = {
      ...prev,
      sponsors: nextSponsors,
      sponsor: nextSponsors[0] || null,
      sponsorClauses: { ...(prev.sponsorClauses || {}), [sp.id]: clause.id },
      ...(sp.personaDelta ? { persona: Math.max(-100, Math.min(100, (prev.persona || 0) + sp.personaDelta)) } : {}),
    };
    next = applyEffects(next, {
      ...(sp.idolatryDelta ? { idolatria: sp.idolatryDelta } : {}),
      ...(sp.energyDelta ? { energia: sp.energyDelta } : {}),
      ...(sp.dtDelta ? { dt: sp.dtDelta } : {}),
      ...(sp.formDelta ? { forma: sp.formDelta } : {}),
    });
    commitPlayer(next);
    pushToast({
      icon: sp.icon,
      title: `Sponsor (${sector?.label || sp.sector}): ${sp.short}`,
      desc: `+$${fixedPay.toLocaleString('es-AR')} asegurados + $${goalBonus.toLocaleString('es-AR')} si cumplís la meta${aff?.label ? ` · ${aff.label}` : ''}.${sp.warning ? ` (${sp.warning})` : ''}`,
    });
  };

  const handlePressConference = (stance) => {
    const prev = playerRef.current;
    const nemesis = getNemesis(prev);
    if (!prev || prev.isRetired || !nemesis || prev.seasonInProgress?.results?.length || prev.seasonBoosts?.pressStance) return;
    sound.playClick();
    let next = {
      ...prev,
      seasonBoosts: { ...(prev.seasonBoosts || {}), pressStance: stance },
    };
    if (stance === 'fire') {
      next = applyEffects(next, { persona: -6, fama: 2 });
      pushToast({ icon: '🔥', title: 'Conferencia picante', desc: `Apuntaste a ${nemesis.name}: +6 pts Balón de Oro si le ganás el año (si perdés: −4 idol., −3 fama).` });
    } else {
      next = applyEffects(next, { persona: 4 });
      pushToast({ icon: '🧊', title: 'Perfil sereno', desc: `Respondiste con altura a ${nemesis.name}: +4 perfil público y +2 pts Balón de Oro.` });
    }
    commitPlayer(next);
  };

  // ---------- Training rewards ----------
  const handlePracticeResult = (won) => {
    const prev = playerRef.current;
    if (!won || !prev || (prev.trainingRewardsLeft ?? 0) <= 0) return null;
    commitPlayer({ ...prev, coins: (prev.coins || 0) + 2, trainingRewardsLeft: prev.trainingRewardsLeft - 1 });
    sound.playCoin();
    return '(+2 🪙)';
  };

  const handleAttributeTraining = (statKey, won) => {
    const prev = playerRef.current;
    if (!prev || prev.seasonBoosts?.attributeTraining || prev.offseasonStep || prev.isRetired) return null;
    const gain = won ? (prev.age <= 21 ? 2 : 1) : 0;
    let next = {
      ...prev,
      energy: Math.max(0, (prev.energy ?? 100) - 10),
      seasonBoosts: { ...prev.seasonBoosts, attributeTraining: true },
    };
    if (prev.seasonInProgress?.stage === 'midseason' && prev.seasonInProgress.firstHalf) {
      next.seasonInProgress = {
        ...prev.seasonInProgress,
        firstHalf: {
          ...prev.seasonInProgress.firstHalf,
          midEnergy: Math.max(15, (prev.seasonInProgress.firstHalf.midEnergy ?? 100) - 10),
        },
      };
    }
    if (gain > 0) {
      next = applyEffects(next, { [statKey]: gain });
      sound.playTrophy();
    } else {
      sound.playBuzzer();
    }
    commitPlayer(next);
    pushAchievements(next);
    const label = EFFECT_LABELS[statKey] || statKey;
    return gain > 0
      ? `¡Sesión superada! +${gain} ${label} permanente (−10⚡).`
      : `No salió en esta práctica (−10⚡). Podés volver a intentar la próxima temporada.`;
  };

  // ========== RENDER ==========
  const sharedModals = (
    <>
      {modal === 'newGame' && (
        <NewGameModal
          onStartGame={handleStartNewGame}
          onClose={closeModal}
          dynastyParent={dynastyParent}
          replacing={player && !player.isRetired ? { name: player.name, slot: activeSlot } : null}
        />
      )}
      {modal === 'saves' && (
        <SavesModal
          currentPlayer={player}
          activeSlot={activeSlot}
          onLoadSlot={handleLoadSlot}
          onSaveToSlot={handleSaveToSlot}
          onDeleteSlot={handleDeleteSlot}
          onStartNewInSlot={handleStartNewInSlot}
          onClose={closeModal}
        />
      )}
      {modal === 'hall' && <HallOfFameModal onClose={closeModal} />}
      {modal === 'world' && <WorldAtlasModal player={player} onClose={closeModal} />}
      {modal === 'achievements' && <AchievementsModal onClose={closeModal} />}
      {modal === 'manager' && (
        <ManagerModeModal initialDtName={player?.name || 'El Míster'} legacy={getPlayerLegacy(player)} onClose={closeModal} />
      )}
      {modal === 'quickCup' && <QuickTournamentModal onClose={closeModal} />}
      {modal === 'guide' && <GuideModal onClose={closeModal} onOpenTutorial={() => setShowTutorial(true)} />}
      {showTutorial && <InteractiveTutorialModal onClose={() => setShowTutorial(false)} />}
    </>
  );

  if (!player) {
    return (
      <div className="min-h-screen app-bg flex flex-col items-center justify-center text-white p-4">
        <div className="max-w-md w-full title-card text-center space-y-6 animate-pop">
          <div className="hero-ball">⚽</div>
          <div>
            <h1 className="font-display text-6xl sm:text-7xl text-white leading-none tracking-wide">EL ÍDOLO</h1>
            <p className="text-[11px] uppercase tracking-[0.3em] text-[#22E748] font-bold mt-2">De pibe a leyenda</p>
            <p className="text-sm text-gray-400 mt-4">
              Arrancás a los 16 en un club chico. Goles, finales, clásicos, decisiones y traiciones… ¿llegás a tener tu estatua?
            </p>
          </div>

          <div className="space-y-2.5">
            <button onClick={() => setModal('newGame')} className="btn-primary w-full flex items-center justify-center gap-2 text-base">
              <Play className="w-5 h-5 fill-current" />
              Nueva carrera
            </button>
            <button
              onClick={() => setModal('saves')}
              className="w-full py-3 bg-white/5 hover:bg-white/10 text-white font-bold text-sm rounded-xl border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4 text-amber-400" />
              Cargar partida
            </button>
            <p className="text-[11px] text-gray-500">Ranura activa: #{activeSlot} (vacía)</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              {[
                { id: 'quickCup', label: 'Torneo Rápido', Icon: Trophy, c: 'text-amber-300' },
                { id: 'hall', label: 'Salón', Icon: Crown, c: 'text-amber-400' },
                { id: 'achievements', label: 'Logros', Icon: Award, c: 'text-[#22E748]' },
                { id: 'manager', label: 'Modo DT', Icon: Briefcase, c: 'text-sky-400' },
              ].map(({ id, label, Icon, c }) => (
                <button key={id} onClick={() => setModal(id)} className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-[11px] font-bold text-gray-300 transition-all cursor-pointer flex flex-col items-center">
                  <Icon className={`w-4 h-4 mb-1 ${c}`} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Suspense fallback={<LoadingOverlay />}>{sharedModals}</Suspense>
      </div>
    );
  }

  const isSimulating = simProgress !== null;
  const seasonYear = START_YEAR + player.seasonsPlayed;
  const league = leagueName(player.currentClub?.league);
  const offseasonPending = Boolean(player.offseasonStep);
  const showRecap = Boolean(player.lastRecap && offseasonPending);
  const isGk = player.position === 'arquero' || player.position === 'defensor';
  const coach = getCoach(player);
  const coachFitNow = coach ? coachFit(coach, player) : 0;
  const tFit = coach ? tacticalFit(coach, player) : null;
  const availableRoles = getAvailableTacticalRoles(player);
  const handleSelectTacticalRole = (roleId) => {
    const next = changeTacticalRole(playerRef.current, roleId);
    if (!next) return;
    sound.playClick();
    commitPlayer(next);
  };
  const handleTacticalTalk = (mode) => {
    const res = requestTacticalTalk(playerRef.current, mode);
    if (!res) return;
    if (res.ok) sound.playWhistle();
    else sound.playBuzzer();
    commitPlayer(res.next);
    pushToast({ icon: res.ok ? '📋' : '⚠️', title: 'Charla táctica con el DT', desc: res.message });
  };
  const chase = recordChase(player).filter(r => !r.broken);
  const activeChallenge = player.challenge?.status === 'active' ? player.challenge : null;
  const canRetire = player.age >= VOLUNTARY_RETIREMENT_AGE && !offseasonPending && !isSimulating;
  const ultraSeasonsLeft = Math.max(0, 2 - player.seasonsPlayed);

  const isMidseason = player.seasonInProgress?.stage === 'midseason' && Boolean(player.seasonInProgress?.firstHalf);
  const freeTime = getFreeTimeWindow(player);
  const firstHalf = player.seasonInProgress?.firstHalf || null;
  const physicalState = firstHalf ? {
    ...player, energy: firstHalf.midEnergy ?? player.energy, fatigue: firstHalf.midFatigue ?? firstHalf.condition?.fatigue ?? player.fatigue,
  } : player;
  const injuryRisk = getInjuryRisk(physicalState);
  const squadRole = getSquadRole(player);

  // Live season ticker during simulation
  const tickerMatches = (() => {
    if (!simResult || !isSimulating) return 0;
    if (simPhase === 'half2' && firstHalf) {
      return Math.round(firstHalf.matches + (simResult.matches - firstHalf.matches) * simProgress);
    }
    return Math.round(simResult.matches * simProgress);
  })();
  const tickerMain = (() => {
    if (!simResult || !isSimulating) return 0;
    const target = isGk ? simResult.cleanSheets : simResult.goals;
    if (simPhase === 'half2' && firstHalf) {
      const base = isGk ? firstHalf.cleanSheets : firstHalf.goals;
      return Math.round(base + (target - base) * simProgress);
    }
    return Math.round(target * simProgress);
  })();
  const tickerMatchday = (() => {
    if (!isSimulating) return 0;
    const dates = simResult?.condition?.load.schedule.league ?? 19;
    const firstDates = firstHalf?.scheduledMatches ?? simResult?.firstHalfCondition?.load.schedule.league ?? 19;
    if (simPhase === 'half1') return Math.max(1, Math.round(simProgress * dates));
    if (simPhase === 'half2') return firstDates + Math.max(1, Math.round(simProgress * dates));
    return Math.max(1, Math.round(simProgress * (firstDates + dates)));
  })();

  return (
    <div className="min-h-screen app-bg text-gray-100 flex flex-col pb-16 md:pb-0">
      <AppHeader
        player={player}
        activeTab={activeTab}
        onTab={setActiveTab}
        activeSlot={activeSlot}
        isMuted={isMuted}
        onToggleSound={handleToggleSound}
        onOpen={openModal}
      />

      <main className="max-w-6xl mx-auto w-full p-3 sm:p-4 md:p-6 flex-1">
        <Suspense fallback={<LoadingBlock />}>
        {player.isRetired ? (
          <RetirementScreen
            player={player}
            onNewGame={() => { setDynastyParent(null); setModal('newGame'); }}
            onPlayDynasty={handlePlayDynasty}
            onOpenHallOfFame={() => setModal('hall')}
            onOpenManagerMode={() => setModal('manager')}
          />
        ) : (
          <>
            {activeTab === 'carrera' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-5">
                {/* Left column (desktop): full player card */}
                <div className="hidden lg:block lg:col-span-1">
                  <PlayerCard player={player} />
                </div>

                <div className="lg:col-span-2 space-y-3 lg:space-y-5">
                  {/* Mobile: one-line player strip, full card in a sheet */}
                  <div className="lg:hidden">
                    <PlayerStrip player={player} onOpen={() => setShowPlayerCard(true)} />
                  </div>

                  <section className="panel p-3.5 sm:p-5 relative overflow-hidden">
                    <div className="season-glow" />

                    {/* Club header */}
                    <div className="relative flex items-center gap-3">
                      <ClubShield club={player.currentClub} size={44} />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[#22E748]">
                          Temporada {seasonYear} · Año {player.seasonsPlayed + 1}
                        </span>
                        <h2 className="font-display text-2xl sm:text-4xl text-white leading-none truncate">
                          {player.currentClub?.name}
                        </h2>
                        <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                          {league} · ${Math.round(player.salary || 0).toLocaleString('es-AR')}/año
                          {player.contract && (
                            <span className={player.contract.yearsLeft <= 1 ? 'text-amber-300' : ''}>
                              {' '}· {player.contract.yearsLeft > 0 ? `${player.contract.yearsLeft} ${player.contract.yearsLeft === 1 ? 'año' : 'años'} de contrato` : 'contrato vence'}
                            </span>
                          )}
                        </p>
                        {coach && (
                          <div className="mt-0.5 space-y-1">
                            <p className="text-[11px] truncate" title={`${COACH_STYLES[coach.style]?.label} · ${tFit?.tacticalStyle?.desc || ''}`}>
                              <span className="text-gray-400">DT {coach.name} ({coach.scheme || '4-3-3'}) · </span>
                              <span className={coachFitNow > 0 ? 'text-[#22E748]' : coachFitNow < 0 ? 'text-red-300' : 'text-gray-300'}>
                                {COACH_STYLES[coach.style]?.icon} {COACH_STYLES[coach.style]?.label}
                              </span>
                              {tFit && (
                                <span className={tFit.fit > 0 ? 'text-[#22E748]' : tFit.fit < 0 ? 'text-amber-300' : 'text-gray-400'}>
                                  {' '}· {tFit.tacticalStyle.icon} {tFit.tacticalStyle.label}
                                  {tFit.fit > 0 ? ' ✓' : tFit.fit < 0 ? ' (desencaje)' : ''}
                                </span>
                              )}
                            </p>
                            {!isSimulating && !offseasonPending && tFit && (
                              <button
                                type="button"
                                onClick={() => { sound.playClick(); setTacticPanelOpen(o => !o); }}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-emerald-200 cursor-pointer transition-colors"
                              >
                                📋 Rol: {tFit.role.label} {tacticPanelOpen ? '▲' : '· Táctica ▼'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {tacticPanelOpen && !isSimulating && !offseasonPending && tFit && (
                      <div className="relative mt-3 p-3 rounded-2xl border border-emerald-500/30 bg-[#0b1610] space-y-2.5 animate-fadeIn">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                            {tFit.tacticalStyle.icon} Esquema {tFit.scheme} · {tFit.tacticalStyle.label}
                          </span>
                          <span className={`text-[10px] font-mono font-bold ${tFit.fit > 0 ? 'text-[#22E748]' : tFit.fit < 0 ? 'text-amber-300' : 'text-gray-300'}`}>
                            Encaje {tFit.score} pts ({tFit.prodMult >= 1 ? `+${Math.round((tFit.prodMult - 1) * 100)}%` : `${Math.round((tFit.prodMult - 1) * 100)}%`} prod.)
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400">
                          {tFit.tacticalStyle.desc} Valora: <strong className="text-gray-200">{tFit.keyAttrs.join(', ')}</strong>.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          {availableRoles.map(role => {
                            const active = tFit.role.id === role.id;
                            return (
                              <button
                                key={role.id}
                                type="button"
                                disabled={!role.available || active}
                                onClick={() => handleSelectTacticalRole(role.id)}
                                className={`p-2 rounded-xl border text-left transition-all ${
                                  active
                                    ? 'border-[#22E748] bg-[#13261b] text-white'
                                    : role.available
                                      ? 'border-white/10 bg-black/35 hover:border-white/25 text-gray-200 cursor-pointer'
                                      : 'border-white/5 bg-black/20 text-gray-500 cursor-not-allowed'
                                }`}
                              >
                                <span className="text-[11px] font-black block">{active ? `✓ ${role.label}` : role.label}</span>
                                <span className="text-[10px] text-gray-400 block mt-0.5 leading-snug">
                                  {role.available ? role.desc : role.lockedReason}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
                          <span className="text-[10px] font-bold text-gray-400">Charla anual con {coach.name}:</span>
                          {player.seasonBoosts?.tacticalTalk ? (
                            <span className="text-[10px] text-emerald-300 font-semibold">✓ Ya tuviste la charla táctica esta temporada</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleTacticalTalk('adapt')}
                                className="px-2.5 py-1 rounded-lg bg-[#22E748]/15 hover:bg-[#22E748]/25 border border-[#22E748]/40 text-[10px] font-black text-[#22E748] cursor-pointer"
                              >
                                Alinearme al esquema (+4 DT)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTacticalTalk('freedom')}
                                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[10px] font-bold text-gray-200 cursor-pointer"
                              >
                                Pedir libertad ofensiva
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {!isSimulating && !offseasonPending && (
                      <>
                        {/* Key numbers */}
                        <div className="relative mt-3 grid grid-cols-4 gap-1.5">
                          <MiniStat
                            label="Energía"
                            value={`${isMidseason ? firstHalf.midEnergy : (player.energy ?? 100)}%`}
                            tone={(isMidseason ? firstHalf.midEnergy : (player.energy ?? 100)) >= 70 ? 'good' : (isMidseason ? firstHalf.midEnergy : (player.energy ?? 100)) >= 45 ? 'warn' : 'bad'}
                          />
                          <MiniStat label="Lesión" value={`${injuryRisk}%`} tone={injuryRisk >= 15 ? 'bad' : injuryRisk >= 9 ? 'warn' : 'good'} />
                          <MiniStat label="Forma" value={player.form > 0 ? `+${player.form}` : `${player.form || 0}`} tone={player.form > 0 ? 'good' : player.form < 0 ? 'bad' : ''} />
                          <MiniStat
                            label="DT"
                            value={`${player.managerRelationship ?? 65}%`}
                            tone={(player.managerRelationship ?? 65) >= 75 ? 'good' : (player.managerRelationship ?? 65) < 45 ? 'bad' : ''}
                            title="Confianza del entrenador en vos"
                          />
                        </div>

                        {!isMidseason && (player.recovery || player.fatigue > 0) && (
                          <div className="relative mt-3">
                            <CalendarLoad fatigue={player.fatigue} recovery={player.recovery} />
                          </div>
                        )}

                        {isMidseason && (
                          <div className="relative mt-3 p-3.5 rounded-2xl border border-[#22E748]/30 bg-[#0b1710] space-y-3 animate-fadeIn">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black uppercase tracking-wider text-[#22E748]">
                                ⏱️ Mitad de Temporada · Fecha {firstHalf.scheduledMatches ?? 19}
                              </span>
                              <span className="text-[11px] font-mono font-bold text-amber-300">
                                {firstHalf.standing.position}° de {firstHalf.standing.totalTeams} · {firstHalf.standing.points} pts
                                {firstHalf.standing.position > 1 && ` (a ${firstHalf.standing.leaderPoints - firstHalf.standing.points} del líder)`}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 text-center">
                              <div className="stat-tile">
                                <span className="text-[9px] uppercase text-gray-400 font-bold block">1ª Rueda PJ</span>
                                <span className="text-base font-black font-mono text-white">{firstHalf.matches}</span>
                              </div>
                              <div className="stat-tile">
                                <span className="text-[9px] uppercase text-gray-400 font-bold block">{isGk ? 'Vallas' : 'Goles'}</span>
                                <span className="text-base font-black font-mono text-[#22E748]">{isGk ? firstHalf.cleanSheets : firstHalf.goals}</span>
                              </div>
                              <div className="stat-tile">
                                <span className="text-[9px] uppercase text-gray-400 font-bold block">Asistencias</span>
                                <span className="text-base font-black font-mono text-white">{firstHalf.assists}</span>
                              </div>
                            </div>

                            {firstHalf.streak && (
                              <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/10">
                                <span className="text-[11px] font-bold text-gray-200">{firstHalf.streak.label}</span>
                                <div className="flex items-center gap-1">
                                  {firstHalf.streak.recentForm.map((r, i) => (
                                    <span
                                      key={i}
                                      className={`w-5 h-5 rounded text-[10px] font-black font-mono flex items-center justify-center ${
                                        r === 'G' ? 'bg-[#22E748]/25 text-[#22E748] border border-[#22E748]/40'
                                          : r === 'E' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                            : 'bg-red-500/20 text-red-300 border border-red-500/30'
                                      }`}
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {firstHalf.injury && (
                              <p className="text-[11px] text-amber-300 font-bold bg-amber-500/10 border border-amber-500/25 rounded-xl px-2.5 py-1.5">
                                🩹 {firstHalf.injury.name}: perdiste {firstHalf.injury.missedMatches} fechas en la 1ª rueda.
                              </p>
                            )}

                            <CalendarLoad
                              condition={firstHalf.condition}
                              recovery={firstHalf.recovery}
                              limitedAppearances={firstHalf.limitedAppearances}
                              energy={firstHalf.midEnergy}
                              fatigue={firstHalf.midFatigue ?? firstHalf.condition?.fatigue}
                            />

                            {canWinterLoan(player) && firstHalf.winterOffers?.length > 0 && (
                              <div className="p-3 rounded-xl border border-sky-400/40 bg-sky-950/30 space-y-2">
                                <div>
                                  <span className="text-[10px] font-black uppercase tracking-wider text-sky-300 block">
                                    {(player.managerRelationship ?? 65) < 40
                                      ? `❄️ Mercado de Invierno · Estás borrado (DT ${player.managerRelationship}/100)`
                                      : `❄️ Mercado de Invierno · Pocos minutos (${firstHalf.matches} PJ en 1ª rueda)`}
                                  </span>
                                  <p className="text-[11px] text-gray-300">
                                    {(player.managerRelationship ?? 65) < 40
                                      ? 'El técnico no te tiene en cuenta. Podés salir cedido para jugar la 2ª rueda como titular y volver al cierre del año.'
                                      : 'Estás comiendo banco y eso frena tu crecimiento. Podés salir cedido para tener rodaje en la 2ª rueda y volver al cierre del año.'}
                                  </p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {firstHalf.winterOffers.map((wo, i) => (
                                    <div key={i} className="p-2.5 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <ClubShield club={wo.club} size={28} />
                                        <div className="min-w-0">
                                          <span className="text-xs font-black text-white block truncate">{wo.club.name}</span>
                                          <span className="text-[10px] text-gray-400 block truncate">{leagueName(wo.club.league)}{wo.role ? ` · ${wo.role.label}` : ''} · Prestigio {wo.club.reputation}</span>
                                          <PersonalTransferImpact player={player} club={wo.club} />
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleAcceptWinterLoan(wo)}
                                        className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-black font-black text-[10px] shrink-0 cursor-pointer transition-all"
                                      >
                                        Ir cedido ➔
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                            {player.seasonInProgress?.continentalCup && (
                              <p className={`text-[11px] font-bold rounded-xl px-2.5 py-1.5 border ${
                                player.seasonInProgress.continentalCup.stage === 'waiting_half2'
                                  ? 'text-emerald-200 bg-[#22E748]/10 border-[#22E748]/30'
                                  : 'text-gray-300 bg-black/30 border-white/10'
                              }`}>
                                {player.seasonInProgress.continentalCup.icon} {player.seasonInProgress.continentalCup.tournamentName}:{' '}
                                {player.seasonInProgress.continentalCup.stage === 'waiting_half2'
                                  ? `clasificaste ${player.seasonInProgress.continentalCup.groupPosition}° a ${player.seasonInProgress.continentalCup.reached} (se juega en la 2ª rueda)`
                                  : `afuera en fase de grupos (${player.seasonInProgress.continentalCup.groupPosition}°)`}
                              </p>
                            )}
                            {firstHalf.winterTransferredTo && (
                              <p className="text-[11px] text-sky-200 font-bold bg-sky-500/10 border border-sky-500/30 rounded-xl px-2.5 py-1.5">
                                ❄️ Pase de invierno cerrado: jugás la 2ª rueda a préstamo en {firstHalf.winterTransferredTo}.
                              </p>
                            )}

                            {!player.seasonBoosts?.teammateActionDone && player.teammates?.length > 0 && (
                              <div className="p-2.5 rounded-xl border border-white/10 bg-black/35 space-y-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300 block">
                                  🤝 Momento de vestuario (1 por año)
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                  {TEAMMATE_ACTIONS.map(act => (
                                    <button
                                      key={act.id}
                                      type="button"
                                      onClick={() => handleTeammateAction(act.id)}
                                      title={act.desc}
                                      className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-[#22E748]/15 border border-white/10 hover:border-[#22E748]/40 text-left cursor-pointer transition-all"
                                    >
                                      <span className="text-[11px] font-black text-white block">{act.icon} {act.label}</span>
                                      <span className="text-[9.5px] text-gray-400 block truncate">{act.desc}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1">
                              <span className="text-[10px] uppercase font-black text-gray-400 block">Tabla parcial · {league}</span>
                              {firstHalf.standing.miniTable.map(row => (
                                <div
                                  key={row.clubId}
                                  className={`flex items-center justify-between text-xs px-2.5 py-1 rounded-lg ${
                                    row.isPlayerTeam ? 'bg-[#22E748]/15 text-white font-black border border-[#22E748]/30' : 'bg-black/30 text-gray-300'
                                  }`}
                                >
                                  <span className="truncate"><span className="font-mono text-gray-500 mr-2">{row.pos}°</span>{row.name}</span>
                                  <span className="font-mono font-bold">{row.points} pts</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Season context: essentials first, secondary info collapsible */}
                        <div className="relative mt-2.5 flex flex-wrap gap-1.5">
                          <span className="chip chip-gold shrink-0" title="Objetivo de la dirigencia">
                            {getClubObjective(player.currentClub).icon} {getClubObjective(player.currentClub).label}
                          </span>
                          <button onClick={() => setModal('agent')} className="chip shrink-0 cursor-pointer hover:border-white/30" title="Tu representante y mercado">
                            {hasModifier(player, 'solo_agent')
                              ? '🤝 Sin agente · 0%'
                              : `${getAgent(player).icon} ${getAgent(player).short} · ${Math.round(getAgent(player).commission * 100)}%`}
                            {player.agentDirective && player.agentDirective !== 'balanced' ? ` · ${getAgentDirective(player).icon}` : ''}
                          </button>
                          {(() => {
                            const activeSponsors = getActiveSponsors(player);
                            const maxSectors = Object.keys(SPONSOR_SECTORS).length;
                            const canAddMore = !player.seasonInProgress?.results?.length && activeSponsors.length < maxSectors;
                            return (
                              <>
                                {activeSponsors.map(sp => {
                                  const sector = SPONSOR_SECTORS[sp.sector];
                                  return (
                                    <span key={sp.id} className="chip chip-up shrink-0" title={`${sector?.label || ''}: ${sp.goalDesc}`}>
                                      {sp.icon} {sp.short}
                                    </span>
                                  );
                                })}
                                {canAddMore && (
                                  <button onClick={() => setModal('sponsors')} className="chip shrink-0 cursor-pointer hover:border-white/30" title="Abrir Agencia de Sponsors por rubro">
                                    {activeSponsors.length > 0 ? `📣 +Sponsor (${activeSponsors.length}/${maxSectors})` : '📣 Elegir sponsor'}
                                  </button>
                                )}
                              </>
                            );
                          })()}
                          {getContinentalEntry(player) && (
                            <span className="chip chip-up shrink-0" title="Copa internacional">
                              🌎 {getContinentalEntry(player).name}
                            </span>
                          )}
                          {player.precontract && (
                            <span className="chip chip-gold shrink-0" title={`Precontrato acordado con ${player.precontract.club.name} para el final de esta temporada`}>
                              📝 Precontrato: {player.precontract.club.shortName || player.precontract.club.name}
                            </span>
                          )}
                          {player.loan && <span className="chip chip-up shrink-0" title="Al final de la temporada elegís si volver">🔁 Cedido por {player.loan.parentClubName}</span>}
                          {activeChallenge && (
                            <span className="chip chip-gold shrink-0" title={CHALLENGES[activeChallenge.id]?.desc}>
                              {CHALLENGES[activeChallenge.id]?.icon} Desafío{
                                activeChallenge.id === 'salvar'
                                  ? `: ${activeChallenge.seasonsDone || 0}/${CHALLENGES.salvar.seasons}`
                                  : activeChallenge.id === 'pentacampeon'
                                  ? `: ${(activeChallenge.leaguesDone || []).length}/5 ligas`
                                  : activeChallenge.id === 'one_club'
                                  ? ': One Club'
                                  : activeChallenge.id === 'superar_padre'
                                  ? `: >${activeChallenge.targetGlory} pts`
                                  : ': Copa grande'
                              }
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowSeasonDetails(d => !d)}
                            className="chip shrink-0 cursor-pointer hover:border-white/30 text-gray-300"
                          >
                            {showSeasonDetails ? 'Menos detalles' : '+ Detalles'}
                          </button>

                          {showSeasonDetails && (
                            <>
                              {player.nextSeasonMods?.labels?.map((l, i) => <span key={`m${i}`} className="chip chip-gold shrink-0">{l}</span>)}
                              {player.dynasty && (
                                <span className="chip chip-gold shrink-0" title={`Dinastía Gen #${player.dynasty.generation}: hijo de ${player.dynasty.parentName}`}>
                                  🧬 Hijo de {player.dynasty.parentName}
                                </span>
                              )}
                              {player.family?.hasChild && (
                                <span className="chip shrink-0" title="Tu hijo/a heredará tu apellido al retirarte">
                                  👶 Heredero{player.family.childMentored ? ' ⭐' : ''}
                                </span>
                              )}
                              {chase.map(r => (
                                <span key={r.scope} className="chip shrink-0" title={`Récord de ${r.teamName}: ${r.holder} (${r.value} ${RECORD_INFO[r.stat].unit})`}>
                                  📜 {r.scope === 'national' ? 'Selección' : 'Récord'}: {r.mine}/{r.value}
                                </span>
                              ))}
                              <span
                                className={`chip shrink-0 ${player.hasStatue ? 'chip-gold' : ''}`}
                                title={player.hasStatue ? `Tenés tu estatua en ${player.statueClubName || 'el club'}` : `Idolatría ${player.idolatry}/95 y ${STATUE_MIN_SEASONS} temporadas en el club`}
                              >
                                🗽 {player.hasStatue ? 'Estatua en el club' : `Estatua ${Math.min(seasonsAtCurrentClub(player), STATUE_MIN_SEASONS)}/${STATUE_MIN_SEASONS}`}
                              </span>
                              {player.isClubCaptain && <span className="chip chip-gold shrink-0" title="Capitán del club: +3% en finales y +2 poder de equipo">©️ Capitán #{player.shirtNumber}</span>}
                              {!player.isClubCaptain && player.shirtNumber && <span className="chip shrink-0">👕 Dorsal #{player.shirtNumber}</span>}
                              {player.bonusFinal > 0 && <span className="chip chip-gold shrink-0">🎯 Final +{player.bonusFinal}%</span>}
                              <span className="chip shrink-0" title="Copa nacional">🥇 {domesticCupName(player.currentClub.league)}</span>
                              <span className="chip shrink-0" title={getDifficulty(player).desc}>{getDifficulty(player).icon} {getDifficulty(player).label}</span>
                              {player.gameMode === 'ultra' && <span className="chip shrink-0">⏳ {ultraSeasonsLeft} temp. restantes</span>}
                              {(() => {
                                const nem = getNemesis(player);
                                if (!nem) return null;
                                if ((player.currentClub?.rivals || []).includes(nem.clubId)) {
                                  return <span className="chip chip-down shrink-0" title={`${nem.name} juega en tu clásico rival`}>💣 Némesis en el rival</span>;
                                }
                                return null;
                              })()}
                              {player.seasonBoosts?.pressStance && (
                                <span className="chip shrink-0">{player.seasonBoosts.pressStance === 'fire' ? '🔥 Conferencia picante' : '🧊 Perfil sereno'}</span>
                              )}
                            </>
                          )}
                        </div>

                        {!player.seasonInProgress?.results?.length && !offseasonPending && getNemesis(player) && !player.seasonBoosts?.pressStance && (() => {
                          const nem = getNemesis(player);
                          const outlet = pressOutletForLeague(player.currentClub?.league);
                          return (
                            <div className="relative mt-2.5 p-2.5 rounded-xl border border-red-500/30 bg-red-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-[10px] font-black uppercase text-red-300 block">🎙️ Micrófonos de {outlet}</span>
                                <span className="text-xs text-gray-200 block">
                                  <strong>{nem.name}</strong> te picanteó antes de arrancar: «Este año me llevo el Balón de Oro».
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handlePressConference('fire')}
                                  className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-black cursor-pointer transition-all"
                                  title="Si quedás arriba suyo: +6 pts Balón de Oro y +3 fama. Si perdés: −4 idolatría."
                                >
                                  🔥 Retrucar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePressConference('calm')}
                                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-100 text-[11px] font-bold cursor-pointer transition-all"
                                  title="+4 perfil público y +2 pts seguros al Balón de Oro"
                                >
                                  🧊 Con altura
                                </button>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Minutes plan: segmented control (available before start or at mid-season) */}
                        {(!player.seasonInProgress?.results?.length || isMidseason) && (
                          <div className="relative mt-3">
                            <span className="section-label text-sky-300">
                              {isMidseason ? 'Minutos para la 2ª rueda' : 'Minutos'}
                            </span>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <strong className="text-white">{squadRole.label}</strong>
                              {isMidseason && !firstHalf.winterTransferredTo && firstHalf.squadRole && firstHalf.squadRole.tier !== squadRole.tier && (
                                <span className="text-sky-200">Antes venías como {firstHalf.squadRole.label.toLowerCase()}</span>
                              )}
                              {squadRole.competitor && <span className="text-gray-400">Competís con {squadRole.competitor}</span>}
                            </div>
                            {squadRole.review && <p className="mt-1 text-[11px] text-sky-200">{squadRole.review}</p>}
                            <div className="segmented mt-2">
                              {Object.values(WORKLOADS).map(w => {
                                const active = getWorkload(player).id === w.id;
                                return (
                                  <button
                                    key={w.id}
                                    onClick={() => { sound.playClick(); commitPlayer({ ...playerRef.current, workload: w.id }); }}
                                    className={active ? 'is-active' : ''}
                                    aria-pressed={active}
                                    title={w.desc}
                                  >
                                    {w.icon} {w.label}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-gray-400 mt-1 truncate">{getWorkload(player).desc}</p>
                          </div>
                        )}

                        {/* Tactical prep: three compact tiles */}
                        <div className="relative mt-3">
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                            <span className="section-label text-amber-400">Preparación</span>
                            <div className="flex flex-wrap items-center gap-2">
                              {freeTime && (
                                <button
                                  type="button"
                                  onClick={() => { sound.playClick(); setFreeTimeOpen(true); }}
                                  className="px-2 py-0.5 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/40 text-[10px] font-black text-amber-200 cursor-pointer transition-all"
                                >
                                  {freeTime.activity ? '✓ Tiempo Libre' : '☀️ Tiempo Libre'}
                                </button>
                              )}
                              {(!player.seasonInProgress?.results?.length || isMidseason) && (player.seasonBoosts?.campUsed || 0) < (isMidseason ? 2 : 1) && (
                                <button
                                  type="button"
                                  onClick={() => { sound.playClick(); setCampOpen(true); }}
                                  className="px-2 py-0.5 rounded-lg bg-[#22E748]/15 hover:bg-[#22E748]/25 border border-[#22E748]/40 text-[10px] font-black text-[#22E748] cursor-pointer transition-all"
                                  title="Jugá Truco, Ta-Te-Ti, Memotest o PPT en el hotel para subir vestuario y forma (gratis)"
                                >
                                  🃏 Concentración
                                </button>
                              )}
                              <span className="text-[10px] font-mono font-bold text-gray-400">🪙 {player.coins}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 mt-1">
                            {BOOSTS.map(b => {
                              const bought = player.seasonBoosts?.[b.id];
                              const blocked = !bought && ((player.coins || 0) < b.cost || b.disabled?.(player));
                              return (
                                <button
                                  key={b.id}
                                  onClick={() => handleBuyBoost(b)}
                                  disabled={bought || blocked}
                                  title={b.desc}
                                  className={`boost-tile boost-${b.color} ${bought ? 'boost-bought' : blocked ? 'boost-blocked' : ''}`}
                                >
                                  <span className="flex items-center justify-between w-full">
                                    <b.Icon className="w-3.5 h-3.5 boost-tile-icon" />
                                    <span className="text-[10px] font-mono font-bold text-amber-400">{bought ? '✓' : `🪙${b.cost}`}</span>
                                  </span>
                                  <span className="text-[11px] font-black leading-tight block mt-1 truncate w-full text-left">{b.title}</span>
                                  <span className="text-[9.5px] text-gray-400 leading-tight block mt-0.5 truncate w-full text-left">{b.desc}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Simulation */}
                    {isSimulating && (
                      <div className="relative py-6 text-center space-y-4">
                        <div className="text-5xl select-none animate-roll inline-block">⚽</div>
                        <p className="text-xs font-black uppercase tracking-widest text-[#22E748]">
                          {simPhase === 'half1' ? '1ª Rueda' : simPhase === 'half2' ? '2ª Rueda' : 'Temporada'} · Fecha {tickerMatchday} de {simPhase === 'half1' ? 19 : 38}
                        </p>
                        <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                          <div className="stat-tile">
                            <span className="text-[10px] uppercase text-gray-400 font-bold block">Partidos</span>
                            <span className="text-2xl font-black font-mono text-white">{tickerMatches}</span>
                          </div>
                          <div className="stat-tile">
                            <span className="text-[10px] uppercase text-gray-400 font-bold block">{isGk ? 'Vallas invictas' : 'Goles'}</span>
                            <span className="text-2xl font-black font-mono text-[#22E748]">{tickerMain}</span>
                          </div>
                        </div>
                        <div className="max-w-sm mx-auto h-2 rounded-full bg-black/50 overflow-hidden border border-white/10">
                          <div className="h-full bg-gradient-to-r from-[#16a34a] to-[#22E748]" style={{ width: `${Math.round(simProgress * 100)}%` }} />
                        </div>
                        <button onClick={handleSkipSimulation} className="text-xs font-black text-amber-400 hover:text-amber-300 underline cursor-pointer">
                          ⚡ Ver resultado ya
                        </button>
                      </div>
                    )}

                    {/* Recap / off-season */}
                    {showRecap && !isSimulating && (
                      <SeasonRecap recap={player.lastRecap} player={player} onContinue={handleContinueOffseason} />
                    )}
                    {offseasonPending && !showRecap && !isSimulating && (
                      <div className="relative mt-4 p-4 rounded-2xl border border-[#22E748]/30 bg-[#22E748]/5 text-center">
                        <p className="text-sm text-gray-200 font-bold mb-3">
                          {player.offseasonStep === 'cards' ? 'Elegí tu entrenamiento de pretemporada para arrancar el año.' : 'Tenés el receso de temporada pendiente.'}
                        </p>
                        <button onClick={handleContinueOffseason} className="btn-primary">Continuar ➔</button>
                      </div>
                    )}

                    {/* Play */}
                    {!isSimulating && !offseasonPending && (
                      <div className="relative mt-3.5">
                        <button onClick={handlePlaySeason} className="play-btn w-full">
                          <Play className="w-5 h-5 fill-current" />
                          <span>{isMidseason ? 'Jugar 2ª rueda ➔' : player.seasonInProgress ? 'Seguir la temporada' : `Jugar temporada ${seasonYear}`}</span>
                        </button>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <button
                            onClick={() => { sound.playClick(); setFastSimulation(f => !f); }}
                            className={`text-[11px] font-bold flex items-center gap-1 cursor-pointer ${fastSimulation ? 'text-amber-300' : 'text-gray-400 hover:text-white'}`}
                            title="Simulación animada o instantánea"
                          >
                            <Zap className="w-3 h-3 text-amber-400" />
                            {fastSimulation ? 'Instantánea' : 'Animada'}
                          </button>
                          {canRetire && (confirmRetire ? (
                            <span className="flex items-center gap-1.5">
                              <span className="text-[11px] text-gray-300">¿Retirarte?</span>
                              <button onClick={handleRetire} className="px-2.5 py-1 rounded-lg bg-amber-500 text-black text-[11px] font-black cursor-pointer">Sí</button>
                              <button onClick={() => setConfirmRetire(false)} className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold cursor-pointer">No</button>
                            </span>
                          ) : (
                            <button onClick={() => setConfirmRetire(true)} className="text-[11px] font-bold text-gray-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer">
                              <Flag className="w-3 h-3" /> Colgar los botines
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Desktop extras (on mobile they live in Palmarés) */}
                  <div className="hidden lg:block">
                    <CareerTimeline player={player} />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'vitrina' && (
              <TrophyCabinet player={player} />
            )}
            {activeTab === 'entrenamiento' && (
              <TrainingZone
                rewardsLeft={player.trainingRewardsLeft ?? 0}
                maxRewards={TRAINING_REWARDS_PER_SEASON}
                onPracticeResult={handlePracticeResult}
                onAttributeTraining={handleAttributeTraining}
                playerStat={player.stats?.[getKeyStat(player.position)] || 75}
                player={player}
              />
            )}
          </>
        )}
        </Suspense>
      </main>

      <Suspense fallback={<LoadingOverlay />}>
      {/* Off-season modals */}
      {offseasonOpen && player.offseasonStep === 'cards' && player.pendingCards && (
        <PreseasonCardsModal
          key={player.pendingCards.map(c => c.id).join('-')}
          cards={player.pendingCards}
          coins={player.coins || 0}
          player={player}
          hasSecondSlot={Boolean(player.seasonBoosts?.secondCard)}
          onSelectCard={handleSelectCard}
          onReroll={handleRerollCards}
          onBuySecondSlot={handleBuySecondCardSlot}
        />
      )}
      {offseasonOpen && player.offseasonStep === 'dilemma' && (player.pendingDilemmaResult || currentDilemma) && (
        <DilemmaModal
          key={player.pendingDilemmaResult ? `result-${player.pendingDilemmaResult.dilemmaId}` : currentDilemma.id}
          dilemma={currentDilemma}
          result={player.pendingDilemmaResult}
          player={player}
          onResolve={handleResolveDilemma}
          onContinue={handleDilemmaContinue}
        />
      )}
      {offseasonOpen && player.offseasonStep === 'transfers' && player.pendingOffers && (
        <TransfersModal
          player={player}
          offers={player.pendingOffers}
          isFreeAgent={player.pendingMarketFree !== false}
          released={Boolean(player.pendingMarketReleased)}
          precontractArrival={Boolean(player.pendingMarketPrecontract)}
          yearsRange={contractYearsRange(player.age, player.position)}
          onAcceptOffer={handleAcceptOffer}
          onNegotiate={handleNegotiate}
          onRequestTransfer={handleRequestTransfer}
          loanEnd={Boolean(player.loan)}
        />
      )}

      {modal === 'agent' && (
        <AgentModal
          player={player}
          onChoose={handleChangeAgent}
          onSetDirective={handleChangeAgentDirective}
          onSetSearch={handleAgentSearch}
          onRequestTransfer={handleRequestTransfer}
          onClose={closeModal}
        />
      )}
      {modal === 'store' && <StoreModal player={player} onBuyItem={handleBuyStoreItem} onChangeResidence={handleChangeResidence} onContributeClub={handleContributeClub} onClose={closeModal} />}
      {modal === 'sponsors' && <SponsorsModal player={player} onSignSponsor={handleSignSponsor} onClose={closeModal} />}

      {/* National team call-up decision */}
      {ntCallOpen && player.seasonInProgress?.ntCall && !player.seasonInProgress.ntDecision && (
        <NationalCallModal player={player} tournament={player.seasonInProgress.ntCall} onDecide={handleNationalDecision} />
      )}

      {/* Key matches during the season */}
      {injuryDecision && (
        <InjuryModal
          injury={injuryDecision.result.injury}
          resolved={injuryDecision.resolved}
          onChoose={handleInjuryChoice}
          onContinue={handleInjuryContinue}
        />
      )}
      {keyMatchOpen && player.seasonInProgress && (() => {
        const sip = player.seasonInProgress;
        const idx = sip.results.length - (sip.halfOffset || 0);
        const ev = sip.matches?.[idx];
        return ev ? (
          <KeyMatchModal
            key={ev.id}
            event={ev}
            index={idx}
            total={sip.matches.length}
            player={physicalState}
            onDone={handleKeyMatchDone}
            autoResolve={(e) => autoResolveKeyMatch(physicalState, e)}
          />
        ) : null;
      })()}

      {/* Semifinals & Finals */}
      {campOpen && (
        <CampNightModal
          player={player}
          onFinish={handleCampFinish}
          onClose={() => setCampOpen(false)}
        />
      )}
      {freeTimeOpen && freeTime && (
        <FreeTimeModal
          key={`${activeSlot}:${player.seasonsPlayed}:${freeTime.half}`}
          player={player}
          decision={freeTime}
          onChoose={handleFreeTimeAction}
          onClose={() => setFreeTimeOpen(false)}
        />
      )}
      {careerTourneyMode && player.seasonInProgress && (
        <CareerTournamentModal
          key={`${careerTourneyMode}-${player.seasonInProgress.stage}`}
          tourney={careerTourneyMode === 'national' ? player.seasonInProgress.nationalTournament : player.seasonInProgress.continentalCup}
          player={player}
          halfLabel={
            careerTourneyMode === 'national'
              ? '2ª mitad del año · Selección Nacional'
              : player.seasonInProgress.stage === 'half1_matches'
                ? '1ª mitad del año · Fase de Grupos'
                : '2ª mitad del año · Llaves Eliminatorias'
          }
          onUpdate={handleCareerTourneyUpdate}
          onCompletePhase={handleCareerTourneyCompletePhase}
        />
      )}
      {activeSemi && (
        <SemifinalModal
          key={`${activeSemi.index}-${activeSemi.queue[activeSemi.index].kind}`}
          semi={activeSemi.queue[activeSemi.index]}
          player={player}
          index={activeSemi.index}
          total={activeSemi.queue.length}
          onResolve={handleSemifinalResolve}
        />
      )}
      {activeFinal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn">
          <FinalSeries
            key={`${activeFinal.index}-${activeFinal.stage}-${activeFinal.tournament}`}
            final={activeFinal}
            player={player}
            onFinish={handleFinalResult}
          />
        </div>
      )}

      {sharedModals}
      </Suspense>

      {showPlayerCard && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fadeIn" onClick={() => setShowPlayerCard(false)}>
          <div className="sheet animate-slideUp" onClick={e => e.stopPropagation()} role="dialog" aria-label="Ficha del jugador">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-2" />
            <PlayerCard player={player} />
            <button onClick={() => setShowPlayerCard(false)} className="w-full mt-2 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm font-bold text-gray-200 cursor-pointer">Cerrar</button>
          </div>
        </div>
      )}

      {toasts[0] && (
        <div key={toasts[0].id} className="fixed bottom-20 md:bottom-6 right-3 left-3 sm:left-auto sm:right-6 z-[60] toast animate-slideUp sm:max-w-sm">
          <div className="text-3xl flex-shrink-0">{toasts[0].icon}</div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-black uppercase text-[#22E748] tracking-widest block">{toasts[0].kicker || '¡Logro desbloqueado!'}</span>
            <h4 className="text-sm font-black text-white truncate">{toasts[0].title}</h4>
            <p className="text-xs text-gray-300 leading-snug">{toasts[0].desc}</p>
          </div>
          <button onClick={() => setToasts(q => q.slice(1))} className="p-1 rounded-lg text-gray-400 hover:text-white flex-shrink-0 cursor-pointer" aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <footer className="border-t border-white/5 py-4 px-4 text-center text-[11px] text-gray-500 hidden md:block">
        <Sparkles className="w-3 h-3 inline mr-1 text-[#22E748]" />
        El Ídolo · Simulador de carrera futbolística · Hecho con React, Tailwind y Web Audio
      </footer>
    </div>
  );
}
