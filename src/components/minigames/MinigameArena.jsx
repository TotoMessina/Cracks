import React from 'react';
import PenaltyMinigame from './PenaltyMinigame';
import TrileMinigame from './TrileMinigame';
import GoalkeeperMinigame from './GoalkeeperMinigame';
import FreeKickMinigame from './FreeKickMinigame';
import HeaderMinigame from './HeaderMinigame';
import DribbleMinigame from './DribbleMinigame';
import ThroughBallMinigame from './ThroughBallMinigame';
import CrossClaimMinigame from './CrossClaimMinigame';
import TackleMinigame from './TackleMinigame';
import TaTeTiMinigame from './TaTeTiMinigame';
import MemotestMinigame from './MemotestMinigame';
import TrucoMinigame from './TrucoMinigame';
import PptMinigame from './PptMinigame';

const COMPONENTS = {
  penalty: PenaltyMinigame,
  freekick: FreeKickMinigame,
  header: HeaderMinigame,
  trile: TrileMinigame,
  goalkeeper: GoalkeeperMinigame,
  dribble: DribbleMinigame,
  throughball: ThroughBallMinigame,
  crossclaim: CrossClaimMinigame,
  tackle: TackleMinigame,
  tateti: TaTeTiMinigame,
  memotest: MemotestMinigame,
  truco: TrucoMinigame,
  ppt: PptMinigame,
};

/** Single shared dispatcher for all 12 playable minigames. */
export default function MinigameArena({ type, ...props }) {
  const Component = COMPONENTS[type];
  if (!Component) return null;
  return <Component {...props} />;
}
