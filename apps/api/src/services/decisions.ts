import type {
  ParsedDemo,
  ParsedRound,
  Team,
  MidRoundAnalysis,
  RoundDecisionData,
  InflectionPoint,
  InflectionType,
  InflectionState,
  DecisionCard,
  Decision,
  DecisionType,
  DecisionOutcome,
  KillEvent,
  BombEvent,
} from '@counterstrafe/shared';
import {
  getMapZones,
  getPrimaryZone,
  getTeamOccupiedZones,
} from './mapZones.js';
import type { MapZone } from '@counterstrafe/shared';

// Constants
const TICK_RATE = 64;
const DECISION_WINDOW_TICKS = 15 * TICK_RATE; // 15 seconds
const MAN_ADVANTAGE_THRESHOLD = 2; // Change needed to trigger inflection
const UTILITY_SPIKE_THRESHOLD = 3; // Grenades within window

/**
 * Analyze mid-round decisions across all rounds
 */
export function analyzeMidRoundDecisions(
  parsed: ParsedDemo,
  demoId: string
): MidRoundAnalysis {
  const zones = getMapZones(parsed.metadata.mapName);

  const rounds: RoundDecisionData[] = parsed.rounds.map((round) => {
    const inflectionPoints = detectInflectionPoints(round, zones, parsed);
    const decisionCards = generateDecisionCards(round, inflectionPoints, zones, parsed);

    // Find key decision
    const keyDecision = decisionCards.reduce<DecisionCard | undefined>(
      (best, card) => {
        if (!best) return card;
        return card.inflectionPoint.importance > best.inflectionPoint.importance
          ? card
          : best;
      },
      undefined
    );

    // Calculate decision quality
    const correctDecisions = decisionCards.filter(
      (c) => c.outcome.correctDecision
    ).length;
    const decisionQuality =
      decisionCards.length > 0
        ? (correctDecisions / decisionCards.length) * 100
        : 50;

    return {
      roundNumber: round.roundNumber,
      inflectionPoints,
      decisionCards,
      keyDecision,
      decisionQuality,
    };
  });

  const summary = calculateDecisionSummary(rounds);

  return {
    demoId,
    mapName: parsed.metadata.mapName,
    rounds,
    summary,
  };
}

/**
 * Detect inflection points in a round
 */
function detectInflectionPoints(
  round: ParsedRound,
  zones: MapZone[] | null,
  parsed: ParsedDemo
): InflectionPoint[] {
  const points: InflectionPoint[] = [];

  let prevCtAlive = 5;
  let prevTAlive = 5;
  let bombSite: 'A' | 'B' | undefined;

  // Track first contact
  const firstKill = round.events.find((e) => e.data.type === 'kill');
  if (firstKill) {
    const killData = firstKill.data as KillEvent;
    const state = getStateAtTick(round, firstKill.tick, zones, parsed);
    points.push({
      tick: firstKill.tick,
      roundNumber: round.roundNumber,
      type: 'first_contact',
      description: `First kill: ${killData.attackerName} killed ${killData.victimName}`,
      state,
      involvedPlayers: {
        attacker: killData.attacker,
        attackerName: killData.attackerName,
        victim: killData.victim,
        victimName: killData.victimName,
        weapon: killData.weapon,
      },
      importance: 0.8,
    });
  }

  // Track bomb events
  for (const event of round.events) {
    if (event.data.type === 'bomb_planted') {
      const bombData = event.data as BombEvent;
      bombSite = bombData.site;

      const state = getStateAtTick(round, event.tick, zones, parsed);
      state.bombStatus = 'planted';
      state.bombSite = bombSite;

      points.push({
        tick: event.tick,
        roundNumber: round.roundNumber,
        type: 'bomb_plant',
        description: `Bomb planted on ${bombSite} site`,
        state,
        involvedPlayers: {
          attacker: bombData.player,
          attackerName: bombData.playerName,
        },
        importance: 0.9,
      });
    }
  }

  // Track man-advantage swings
  for (let i = 0; i < round.ticks.length; i++) {
    const tick = round.ticks[i];
    const ctAlive = tick.players.filter((p) => p.team === 'CT' && p.isAlive).length;
    const tAlive = tick.players.filter((p) => p.team === 'T' && p.isAlive).length;

    const prevAdvantage = prevCtAlive - prevTAlive;
    const currAdvantage = ctAlive - tAlive;
    const swing = Math.abs(currAdvantage - prevAdvantage);

    // Detect significant swing
    if (swing >= MAN_ADVANTAGE_THRESHOLD) {
      const state = getStateAtTick(round, tick.tick, zones, parsed);
      const swingTeam: Team = currAdvantage > prevAdvantage ? 'CT' : 'T';

      points.push({
        tick: tick.tick,
        roundNumber: round.roundNumber,
        type: 'man_advantage_swing',
        description: `${swingTeam} gained advantage: ${ctAlive}v${tAlive}`,
        state,
        importance: 0.7 + swing * 0.05,
      });
    }

    prevCtAlive = ctAlive;
    prevTAlive = tAlive;
  }

  // Detect utility spikes
  const utilityEvents = round.events.filter(
    (e) => e.data.type === 'grenade_detonate'
  );
  for (let i = 0; i < utilityEvents.length; i++) {
    const currentEvent = utilityEvents[i];
    // Count grenades in a 3-second window
    const windowEnd = currentEvent.tick + 3 * TICK_RATE;
    const grenadesInWindow = utilityEvents.filter(
      (e) => e.tick >= currentEvent.tick && e.tick <= windowEnd
    ).length;

    if (grenadesInWindow >= UTILITY_SPIKE_THRESHOLD) {
      // Check if we already have an inflection point nearby
      const hasNearby = points.some(
        (p) =>
          p.type === 'utility_spike' &&
          Math.abs(p.tick - currentEvent.tick) < 2 * TICK_RATE
      );
      if (!hasNearby) {
        const state = getStateAtTick(round, currentEvent.tick, zones, parsed);
        points.push({
          tick: currentEvent.tick,
          roundNumber: round.roundNumber,
          type: 'utility_spike',
          description: `Utility spike: ${grenadesInWindow} grenades in quick succession`,
          state,
          importance: 0.6,
        });
      }
    }
  }

  // Sort by tick
  return points.sort((a, b) => a.tick - b.tick);
}

/**
 * Get game state snapshot at a specific tick
 */
function getStateAtTick(
  round: ParsedRound,
  tick: number,
  zones: MapZone[] | null,
  _parsed: ParsedDemo
): InflectionState {
  const tickData =
    round.ticks.find((t) => t.tick >= tick) || round.ticks[round.ticks.length - 1];

  if (!tickData) {
    return {
      ctAlive: 0,
      tAlive: 0,
      advantage: 'even',
      advantageSize: 0,
      bombStatus: null,
      timeInRound: 0,
      ctZones: [],
      tZones: [],
      ctPositions: [],
      tPositions: [],
    };
  }

  const ctAlive = tickData.players.filter((p) => p.team === 'CT' && p.isAlive).length;
  const tAlive = tickData.players.filter((p) => p.team === 'T' && p.isAlive).length;

  const advantage: InflectionState['advantage'] =
    ctAlive > tAlive ? 'CT' : tAlive > ctAlive ? 'T' : 'even';
  const advantageSize = Math.abs(ctAlive - tAlive);

  let ctZones: string[] = [];
  let tZones: string[] = [];
  const ctPositions: { steamId: string; zone: string }[] = [];
  const tPositions: { steamId: string; zone: string }[] = [];

  if (zones) {
    for (const player of tickData.players) {
      if (!player.isAlive) continue;

      const playerZone = getPrimaryZone(player.position, zones);
      const zoneId = playerZone?.id ?? 'unknown';

      if (player.team === 'CT') {
        if (!ctZones.includes(zoneId)) ctZones.push(zoneId);
        ctPositions.push({ steamId: player.steamId, zone: zoneId });
      } else {
        if (!tZones.includes(zoneId)) tZones.push(zoneId);
        tPositions.push({ steamId: player.steamId, zone: zoneId });
      }
    }
  }

  // Determine bomb status
  let bombStatus: InflectionState['bombStatus'] = null;
  let bombSite: 'A' | 'B' | undefined;

  const bombPlant = round.events.find(
    (e) => e.data.type === 'bomb_planted' && e.tick <= tick
  );
  if (bombPlant) {
    const defuse = round.events.find(
      (e) => e.data.type === 'bomb_defused' && e.tick <= tick
    );
    bombStatus = defuse ? 'defused' : 'planted';
    bombSite = (bombPlant.data as BombEvent).site;
  } else {
    // Check if bomb is carried or dropped
    const bombCarrier = tickData.players.find((p) => p.hasBomb && p.isAlive);
    bombStatus = bombCarrier ? 'carried' : 'dropped';
  }

  const timeInRound = (tick - round.freezeTimeEndTick) / TICK_RATE;

  return {
    ctAlive,
    tAlive,
    advantage,
    advantageSize,
    bombStatus,
    bombSite,
    timeInRound,
    ctZones,
    tZones,
    ctPositions,
    tPositions,
  };
}

/**
 * Generate decision cards from inflection points
 */
function generateDecisionCards(
  round: ParsedRound,
  inflectionPoints: InflectionPoint[],
  zones: MapZone[] | null,
  parsed: ParsedDemo
): DecisionCard[] {
  const cards: DecisionCard[] = [];

  for (const inflection of inflectionPoints) {
    const decision = detectDecision(round, inflection, zones, parsed);
    if (!decision) continue;

    const outcome = assessOutcome(round, inflection, decision, parsed);

    const displayTime = formatTime(inflection.state.timeInRound);

    const tags = generateTags(inflection, decision, outcome);

    cards.push({
      id: `${round.roundNumber}-${inflection.tick}`,
      inflectionPoint: inflection,
      decision,
      outcome,
      displayTime,
      tags,
    });
  }

  return cards;
}

/**
 * Detect decision made after an inflection point
 */
function detectDecision(
  round: ParsedRound,
  inflection: InflectionPoint,
  zones: MapZone[] | null,
  _parsed: ParsedDemo
): Decision | null {
  const { tick, state } = inflection;

  // Look at state changes after the inflection
  const postInflectionTicks = round.ticks.filter(
    (t) => t.tick > tick && t.tick < tick + DECISION_WINDOW_TICKS
  );

  if (postInflectionTicks.length === 0) return null;

  // Determine which team we're analyzing
  const teamToAnalyze: Team =
    inflection.type === 'bomb_plant'
      ? 'CT' // CT makes decisions after plant
      : state.advantage === 'CT'
        ? 'T' // Disadvantaged team needs to decide
        : state.advantage === 'T'
          ? 'CT'
          : 'T'; // Default to T

  // Track zone movements
  const initialZones = new Set(
    teamToAnalyze === 'CT' ? state.ctZones : state.tZones
  );

  let decisionType: DecisionType = 'unknown';
  let description = '';
  const playersInvolved: string[] = [];
  const playerNames: string[] = [];
  let fromZone: string | undefined;
  let toZone: string | undefined;

  // Check for rotation (players leaving current zone toward other site)
  if (zones) {
    const lastTick = postInflectionTicks[postInflectionTicks.length - 1];
    const finalZones =
      teamToAnalyze === 'CT'
        ? getTeamOccupiedZones(lastTick, zones, 'CT')
        : getTeamOccupiedZones(lastTick, zones, 'T');

    const finalZoneIds = new Set(finalZones.map((z) => z.id));

    // Check if zones changed significantly
    const zonesLeft = [...initialZones].filter((z) => !finalZoneIds.has(z));
    const zonesEntered = [...finalZoneIds].filter((z) => !initialZones.has(z));

    if (zonesLeft.length > 0 && zonesEntered.length > 0) {
      // Movement detected
      fromZone = zonesLeft[0];
      toZone = [...finalZoneIds][0];

      // Check if this is a rotation toward the planted site
      if (inflection.type === 'bomb_plant' && teamToAnalyze === 'CT') {
        decisionType = 'retake';
        description = 'CT rotating for retake';
      } else {
        decisionType = 'rotate';
        description = `${teamToAnalyze} rotating from ${fromZone} to ${toZone}`;
      }
    } else if (zonesLeft.length === 0 && zonesEntered.length === 0) {
      decisionType = 'hold';
      description = `${teamToAnalyze} holding position`;
    }
  }

  // Get players involved
  const firstPostTick = postInflectionTicks[0];
  if (firstPostTick) {
    for (const player of firstPostTick.players) {
      if (player.team === teamToAnalyze && player.isAlive) {
        playersInvolved.push(player.steamId);
        playerNames.push(player.name);
      }
    }
  }

  // Calculate response time
  const responseTime = postInflectionTicks.length > 0
    ? (postInflectionTicks[0].tick - tick) / TICK_RATE
    : undefined;

  return {
    type: decisionType,
    description,
    team: teamToAnalyze,
    playersInvolved,
    playerNames,
    fromZone,
    toZone,
    responseTime,
  };
}

/**
 * Assess the outcome of a decision
 */
function assessOutcome(
  round: ParsedRound,
  inflection: InflectionPoint,
  decision: Decision,
  parsed: ParsedDemo
): DecisionOutcome {
  const decisionTeamWon = round.winner === decision.team;

  // Simple heuristic for correct decision
  let correctDecision = decisionTeamWon;
  let assessmentReason = decisionTeamWon
    ? 'Round won after decision'
    : 'Round lost after decision';

  // More nuanced assessment based on situation
  if (inflection.type === 'bomb_plant') {
    if (decision.type === 'retake' && decisionTeamWon) {
      correctDecision = true;
      assessmentReason = 'Successful retake execution';
    } else if (decision.type === 'save' && !decisionTeamWon) {
      // Saving can be correct even if round is lost
      correctDecision = true;
      assessmentReason = 'Correct save decision given situation';
    }
  }

  if (inflection.type === 'man_advantage_swing') {
    if (inflection.state.advantage === decision.team) {
      // Team had advantage
      if (decision.type === 'hold' && decisionTeamWon) {
        correctDecision = true;
        assessmentReason = 'Correctly held advantage';
      }
    }
  }

  // Count kills after inflection
  const postInflectionKills = round.events.filter(
    (e) =>
      e.data.type === 'kill' &&
      e.tick > inflection.tick &&
      e.tick < inflection.tick + DECISION_WINDOW_TICKS
  );

  const killsGained = postInflectionKills.filter((k) => {
    const kill = k.data as KillEvent;
    const attacker = parsed.players.find((p) => p.steamId === kill.attacker);
    return attacker?.team === decision.team;
  }).length;

  const killsLost = postInflectionKills.filter((k) => {
    const kill = k.data as KillEvent;
    const victim = parsed.players.find((p) => p.steamId === kill.victim);
    return victim?.team === decision.team;
  }).length;

  // Determine objective progress
  let objectiveProgress: DecisionOutcome['objectiveProgress'] = null;
  if (round.winReason === 'bomb_defused' && decision.team === 'CT') {
    objectiveProgress = 'defuse';
  } else if (round.winReason === 'bomb_exploded' && decision.team === 'T') {
    objectiveProgress = 'plant';
  } else if (round.winReason === 'elimination') {
    objectiveProgress = 'elimination';
  }

  return {
    roundWinner: round.winner,
    decisionTeamWon,
    correctDecision,
    assessmentReason,
    killsGained,
    killsLost,
    objectiveProgress,
  };
}

/**
 * Generate tags for a decision card
 */
function generateTags(
  inflection: InflectionPoint,
  decision: Decision,
  outcome: DecisionOutcome
): string[] {
  const tags: string[] = [];

  // Inflection type tag
  tags.push(inflection.type.replace('_', '-'));

  // Decision type tag
  tags.push(decision.type);

  // Outcome tag
  tags.push(outcome.decisionTeamWon ? 'win' : 'loss');

  // Special tags
  if (inflection.state.advantageSize >= 2) {
    tags.push(
      inflection.state.advantage === decision.team
        ? 'had-advantage'
        : 'disadvantage'
    );
  }

  if (inflection.state.ctAlive === 1 || inflection.state.tAlive === 1) {
    tags.push('clutch');
  }

  if (inflection.state.bombStatus === 'planted') {
    tags.push('post-plant');
  }

  return tags;
}

/**
 * Format time as mm:ss
 */
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Calculate summary statistics for all decisions
 */
function calculateDecisionSummary(rounds: RoundDecisionData[]): MidRoundAnalysis['summary'] {
  const allInflections = rounds.flatMap((r) => r.inflectionPoints);
  const allCards = rounds.flatMap((r) => r.decisionCards);

  // By decision type
  const decisionTypes: DecisionType[] = [
    'rotate',
    'hold',
    'push',
    'retake',
    'save',
    'stack',
    'lurk',
    'execute',
    'fake',
    'trade',
    'unknown',
  ];

  const byDecisionType: MidRoundAnalysis['summary']['byDecisionType'] = {} as any;
  for (const type of decisionTypes) {
    const matching = allCards.filter((c) => c.decision.type === type);
    const successful = matching.filter((c) => c.outcome.correctDecision).length;
    const avgResponseTime =
      matching.reduce((sum, c) => sum + (c.decision.responseTime ?? 0), 0) /
      Math.max(matching.length, 1);

    byDecisionType[type] = {
      count: matching.length,
      successRate: matching.length > 0 ? successful / matching.length : 0,
      avgResponseTime,
    };
  }

  // By inflection type
  const inflectionTypes: InflectionType[] = [
    'first_contact',
    'first_kill',
    'first_death',
    'bomb_pickup',
    'bomb_plant',
    'bomb_defuse_start',
    'rotation_trigger',
    'man_advantage_swing',
    'utility_spike',
    'site_take',
    'post_plant',
  ];

  const byInflectionType: MidRoundAnalysis['summary']['byInflectionType'] = {} as any;
  for (const type of inflectionTypes) {
    const matching = allInflections.filter((i) => i.type === type);
    const avgImportance =
      matching.reduce((sum, i) => sum + i.importance, 0) /
      Math.max(matching.length, 1);

    byInflectionType[type] = {
      count: matching.length,
      avgImportance,
    };
  }

  // Team decision quality
  const ctCards = allCards.filter((c) => c.decision.team === 'CT');
  const tCards = allCards.filter((c) => c.decision.team === 'T');

  const ctCorrect = ctCards.filter((c) => c.outcome.correctDecision).length;
  const tCorrect = tCards.filter((c) => c.outcome.correctDecision).length;

  const teamDecisionQuality = {
    ct: ctCards.length > 0 ? (ctCorrect / ctCards.length) * 100 : 50,
    t: tCards.length > 0 ? (tCorrect / tCards.length) * 100 : 50,
  };

  return {
    totalInflectionPoints: allInflections.length,
    totalDecisionCards: allCards.length,
    byDecisionType,
    byInflectionType,
    teamDecisionQuality,
  };
}
