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
  getZonesByType,
  distance2D,
  isPointInZone,
} from './mapZones.js';
import type { MapZone } from '@counterstrafe/shared';

// Constants
const DEFAULT_TICK_RATE = 64;
const DECISION_WINDOW_SECONDS = 15;
const MAN_ADVANTAGE_THRESHOLD = 2; // Change needed to trigger inflection
const UTILITY_SPIKE_THRESHOLD = 3; // Grenades within window
const CLUSTER_THRESHOLD = 3;
const MOVEMENT_DISTANCE_THRESHOLD = 400;
const LURK_DISTANCE_THRESHOLD = 800;

/**
 * Analyze mid-round decisions across all rounds
 */
export function analyzeMidRoundDecisions(
  parsed: ParsedDemo,
  demoId: string
): MidRoundAnalysis {
  const zones = getMapZones(parsed.metadata.mapName);
  const tickRate = parsed.metadata.tickRate || DEFAULT_TICK_RATE;
  const decisionWindowTicks = DECISION_WINDOW_SECONDS * tickRate;

  const rounds: RoundDecisionData[] = parsed.rounds.map((round) => {
    const inflectionPoints = detectInflectionPoints(round, zones, parsed, tickRate);
    const decisionCards = generateDecisionCards(
      round,
      inflectionPoints,
      zones,
      parsed,
      tickRate,
      decisionWindowTicks
    );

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

  const summary = calculateDecisionSummary(rounds, parsed);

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
  parsed: ParsedDemo,
  tickRate: number
): InflectionPoint[] {
  const points: InflectionPoint[] = [];

  let prevCtAlive = 5;
  let prevTAlive = 5;
  let bombSite: 'A' | 'B' | undefined;
  let lastBombCarrier: string | null = null;
  let bombPlantedTick: number | null = null;
  let postPlantLogged = false;
  let siteTakeLogged = false;

  // Track first contact
  const firstContact = round.events.find(
    (e) => e.data.type === 'kill' || e.data.type === 'player_hurt'
  );
  if (firstContact) {
    const state = getStateAtTick(round, firstContact.tick, zones, parsed, tickRate);
    points.push({
      tick: firstContact.tick,
      roundNumber: round.roundNumber,
      type: 'first_contact',
      description: 'First contact in round',
      state,
      importance: 0.8,
    });
  }

  const firstKill = round.events.find((e) => e.data.type === 'kill');
  if (firstKill) {
    const killData = firstKill.data as KillEvent;
    const state = getStateAtTick(round, firstKill.tick, zones, parsed, tickRate);
    points.push({
      tick: firstKill.tick,
      roundNumber: round.roundNumber,
      type: 'first_kill',
      description: `First kill: ${killData.attackerName} killed ${killData.victimName}`,
      state,
      involvedPlayers: {
        attacker: killData.attacker,
        attackerName: killData.attackerName,
        victim: killData.victim,
        victimName: killData.victimName,
        weapon: killData.weapon,
      },
      importance: 0.85,
    });
    points.push({
      tick: firstKill.tick,
      roundNumber: round.roundNumber,
      type: 'first_death',
      description: `First death: ${killData.victimName}`,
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
      bombPlantedTick = event.tick;

      const state = getStateAtTick(round, event.tick, zones, parsed, tickRate);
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
    if (event.data.type === 'bomb_defused') {
      const state = getStateAtTick(round, event.tick, zones, parsed, tickRate);
      state.bombStatus = 'defused';
      points.push({
        tick: event.tick,
        roundNumber: round.roundNumber,
        type: 'bomb_defuse_start',
        description: 'Defuse initiated',
        state,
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
      const state = getStateAtTick(round, tick.tick, zones, parsed, tickRate);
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

    // Detect bomb pickup
    const bombCarrier = tick.players.find((p) => p.hasBomb && p.isAlive);
    if (!bombPlantedTick && bombCarrier && bombCarrier.steamId !== lastBombCarrier) {
      const state = getStateAtTick(round, tick.tick, zones, parsed, tickRate);
      state.bombStatus = 'carried';
      state.bombHolder = bombCarrier.steamId;
      points.push({
        tick: tick.tick,
        roundNumber: round.roundNumber,
        type: 'bomb_pickup',
        description: `${bombCarrier.name} picked up the bomb`,
        state,
        importance: 0.6,
      });
    }
    lastBombCarrier = bombCarrier?.steamId ?? null;

    // Detect post-plant phase and site take
    if (bombPlantedTick && !postPlantLogged && tick.tick - bombPlantedTick >= 5 * tickRate) {
      const state = getStateAtTick(round, tick.tick, zones, parsed, tickRate);
      state.bombStatus = 'planted';
      state.bombSite = bombSite;
      points.push({
        tick: tick.tick,
        roundNumber: round.roundNumber,
        type: 'post_plant',
        description: 'Post-plant phase',
        state,
        importance: 0.7,
      });
      postPlantLogged = true;
    }

    if (zones && !siteTakeLogged) {
      const siteZones = getZonesByType('a_site', zones).concat(
        getZonesByType('b_site', zones)
      );
      const tInSite = tick.players.filter(
        (p) =>
          p.team === 'T' &&
          p.isAlive &&
          siteZones.some((z) => isPointInZone({ x: p.position.x, y: p.position.y }, z))
      );
      const ctInSite = tick.players.filter(
        (p) =>
          p.team === 'CT' &&
          p.isAlive &&
          siteZones.some((z) => isPointInZone({ x: p.position.x, y: p.position.y }, z))
      );
      if (tInSite.length >= 3 && ctInSite.length === 0) {
        const state = getStateAtTick(round, tick.tick, zones, parsed, tickRate);
        points.push({
          tick: tick.tick,
          roundNumber: round.roundNumber,
          type: 'site_take',
          description: 'Site control established',
          state,
          importance: 0.75,
        });
        siteTakeLogged = true;
      }
    }
  }

  // Detect utility spikes
  const utilityEvents = round.events.filter(
    (e) => e.data.type === 'grenade_detonate'
  );
  for (let i = 0; i < utilityEvents.length; i++) {
    const currentEvent = utilityEvents[i];
    // Count grenades in a 3-second window
    const windowEnd = currentEvent.tick + 3 * tickRate;
    const grenadesInWindow = utilityEvents.filter(
      (e) => e.tick >= currentEvent.tick && e.tick <= windowEnd
    ).length;

    if (grenadesInWindow >= UTILITY_SPIKE_THRESHOLD) {
      // Check if we already have an inflection point nearby
      const hasNearby = points.some(
        (p) =>
          p.type === 'utility_spike' &&
          Math.abs(p.tick - currentEvent.tick) < 2 * tickRate
      );
      if (!hasNearby) {
        const state = getStateAtTick(round, currentEvent.tick, zones, parsed, tickRate);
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
  _parsed: ParsedDemo,
  tickRate: number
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
  let bombHolder: string | undefined;
  let plantTime: number | undefined;

  const bombPlant = round.events.find(
    (e) => e.data.type === 'bomb_planted' && e.tick <= tick
  );
  if (bombPlant) {
    const defuse = round.events.find(
      (e) => e.data.type === 'bomb_defused' && e.tick <= tick
    );
    bombStatus = defuse ? 'defused' : 'planted';
    bombSite = (bombPlant.data as BombEvent).site;
    plantTime = (tick - bombPlant.tick) / tickRate;
  } else {
    // Check if bomb is carried or dropped
    const bombCarrier = tickData.players.find((p) => p.hasBomb && p.isAlive);
    bombStatus = bombCarrier ? 'carried' : 'dropped';
    bombHolder = bombCarrier?.steamId;
  }

  const timeInRound = (tick - round.freezeTimeEndTick) / tickRate;
  const timeRemaining = (round.endTick - tick) / tickRate;

  return {
    ctAlive,
    tAlive,
    advantage,
    advantageSize,
    bombStatus,
    bombSite,
    bombHolder,
    plantTime,
    timeInRound,
    timeRemaining,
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
  parsed: ParsedDemo,
  tickRate: number,
  decisionWindowTicks: number
): DecisionCard[] {
  const cards: DecisionCard[] = [];

  for (const inflection of inflectionPoints) {
    const decision = detectDecision(
      round,
      inflection,
      zones,
      parsed,
      decisionWindowTicks,
      tickRate
    );
    if (!decision) continue;

    const outcome = assessOutcome(
      round,
      inflection,
      decision,
      parsed,
      tickRate,
      decisionWindowTicks
    );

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
  parsed: ParsedDemo,
  decisionWindowTicks: number,
  tickRate: number
): Decision | null {
  const { tick, state } = inflection;

  // Look at state changes after the inflection
  const postInflectionTicks = round.ticks.filter(
    (t) => t.tick > tick && t.tick < tick + decisionWindowTicks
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

  const teamIdentity = getTeamIdentity(parsed, round, teamToAnalyze, tick);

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

  const firstPostTick = postInflectionTicks[0];
  const lastTick = postInflectionTicks[postInflectionTicks.length - 1];

  const firstPositions = firstPostTick
    ? firstPostTick.players.filter((p) => p.team === teamToAnalyze && p.isAlive)
    : [];
  const lastPositions = lastTick
    ? lastTick.players.filter((p) => p.team === teamToAnalyze && p.isAlive)
    : [];

  const initialCentroid = getTeamCentroid(firstPositions);
  const finalCentroid = getTeamCentroid(lastPositions);
  const centroidMovement = initialCentroid && finalCentroid
    ? distance2D(initialCentroid, finalCentroid)
    : 0;

  // Check for rotation (players leaving current zone toward other site)
  if (zones) {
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

    const stackedZones = countStackedZones(lastTick, zones, teamToAnalyze);
    if (stackedZones >= 1) {
      decisionType = 'stack';
      description = `${teamToAnalyze} stacking a site`;
    }

    if (inflection.type === 'bomb_plant' && teamToAnalyze === 'CT') {
      const siteZones = getZonesByType('a_site', zones).concat(
        getZonesByType('b_site', zones)
      );
      const nearSite = finalZones.some((z) =>
        siteZones.some((siteZone) => siteZone.id === z.id)
      );
      if (state.ctAlive <= 2 && state.advantage === 'T' && !nearSite) {
        decisionType = 'save';
        description = 'CT saving after plant';
      }
    }

    if (teamToAnalyze === 'T' && inflection.type === 'utility_spike') {
      decisionType = 'execute';
      description = 'T executing after utility usage';
    }

    const victimId = inflection.involvedPlayers?.victim;
    if (victimId && (inflection.type === 'first_death' || inflection.type === 'man_advantage_swing')) {
      const victimZone = getPlayerZoneAtTick(round, victimId, inflection.tick, zones);
      if (victimZone) {
        const teammatesInZone = lastTick.players.filter(
          (p) =>
            p.team === teamToAnalyze &&
            p.isAlive &&
            getPrimaryZone(p.position, zones)?.id === victimZone.id
        ).length;
        if (teammatesInZone >= 2) {
          decisionType = 'trade';
          description = `${teamToAnalyze} moving to trade`;
        }
      }
    }

    if (teamToAnalyze === 'T' && (decisionType === 'hold' || decisionType === 'unknown')) {
      const lurker = findLurker(lastPositions, initialCentroid);
      if (lurker) {
        decisionType = 'lurk';
        description = `${teamToAnalyze} lurking away from main group`;
      }
    }
  } else if (centroidMovement > MOVEMENT_DISTANCE_THRESHOLD) {
    decisionType = 'push';
    description = `${teamToAnalyze} pushing after inflection`;
  }

  // Get players involved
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
    ? (postInflectionTicks[0].tick - tick) / tickRate
    : undefined;

  if (decisionType === 'unknown' && centroidMovement > MOVEMENT_DISTANCE_THRESHOLD) {
    decisionType = teamToAnalyze === 'CT' ? 'rotate' : 'push';
    description = `${teamToAnalyze} repositioning after inflection`;
  }

  return {
    type: decisionType,
    description,
    team: teamToAnalyze,
    teamId: teamIdentity.teamId,
    teamName: teamIdentity.teamName,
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
  parsed: ParsedDemo,
  tickRate: number,
  decisionWindowTicks: number
): DecisionOutcome {
  const decisionTeamWon = round.winner === decision.team;

  const endTick = Math.min(round.endTick, inflection.tick + decisionWindowTicks);
  const postState = getStateAtTick(round, endTick, null, parsed, tickRate);

  const preWinProb = estimateWinProbability(inflection.state, decision.team);
  const postWinProb = estimateWinProbability(postState, decision.team);
  const winProbDelta = postWinProb - preWinProb;

  let correctDecision = winProbDelta >= 0.02;
  let assessmentReason = correctDecision
    ? 'Decision improved win probability'
    : 'Decision reduced win probability';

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
      e.tick < inflection.tick + decisionWindowTicks
  );

  const killsGained = postInflectionKills.filter((k) => {
    const kill = k.data as KillEvent;
    const attackerTeam = getTeamAtTick(round, kill.attacker, k.tick);
    return attackerTeam === decision.team;
  }).length;

  const killsLost = postInflectionKills.filter((k) => {
    const kill = k.data as KillEvent;
    const victimTeam = getTeamAtTick(round, kill.victim, k.tick);
    return victimTeam === decision.team;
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
    winProbBefore: preWinProb,
    winProbAfter: postWinProb,
    winProbDelta,
    killsGained,
    killsLost,
    objectiveProgress,
  };
}

function estimateWinProbability(state: InflectionState, team: Team): number {
  const advantage = state.ctAlive - state.tAlive;
  const advantageForTeam = team === 'CT' ? advantage : -advantage;
  const base = 0.5 + Math.min(0.25, advantageForTeam * 0.08);

  let bombAdjust = 0;
  if (state.bombStatus === 'planted') {
    bombAdjust = team === 'T' ? 0.15 : -0.15;
    if (state.plantTime !== undefined && state.plantTime > 20) {
      bombAdjust += team === 'T' ? 0.05 : -0.05;
    }
  } else if (state.bombStatus === 'carried') {
    bombAdjust = team === 'T' ? 0.05 : -0.02;
  }

  let timeAdjust = 0;
  if (state.timeRemaining !== undefined) {
    if (state.timeRemaining < 20) {
      timeAdjust = team === 'CT' ? 0.06 : -0.03;
    }
    if (state.timeRemaining > 60) {
      timeAdjust = team === 'T' ? 0.03 : -0.02;
    }
  }

  return Math.max(0.05, Math.min(0.95, base + bombAdjust + timeAdjust));
}

function getTeamAtTick(
  round: ParsedRound,
  steamId: string,
  tick: number
): Team | null {
  const tickData = round.ticks.find((t) => t.tick >= tick) ?? round.ticks[round.ticks.length - 1];
  const playerState = tickData?.players.find((p) => p.steamId === steamId);
  return playerState?.team ?? null;
}

function getTeamCentroid(players: ParsedRound['ticks'][number]['players']): { x: number; y: number } | null {
  if (players.length === 0) return null;
  const sum = players.reduce(
    (acc, p) => {
      acc.x += p.position.x;
      acc.y += p.position.y;
      return acc;
    },
    { x: 0, y: 0 }
  );
  return { x: sum.x / players.length, y: sum.y / players.length };
}

function countStackedZones(
  tick: ParsedRound['ticks'][number],
  zones: MapZone[],
  team: Team
): number {
  const zoneCounts = new Map<string, number>();
  for (const player of tick.players) {
    if (player.team !== team || !player.isAlive) continue;
    const zone = getPrimaryZone(player.position, zones);
    if (!zone) continue;
    zoneCounts.set(zone.id, (zoneCounts.get(zone.id) ?? 0) + 1);
  }
  return Array.from(zoneCounts.values()).filter((count) => count >= CLUSTER_THRESHOLD).length;
}

function getPlayerZoneAtTick(
  round: ParsedRound,
  steamId: string,
  tick: number,
  zones: MapZone[]
): MapZone | null {
  const tickData = round.ticks.find((t) => t.tick >= tick) ?? round.ticks[round.ticks.length - 1];
  const playerState = tickData?.players.find((p) => p.steamId === steamId);
  if (!playerState) return null;
  return getPrimaryZone(playerState.position, zones);
}

function findLurker(
  players: ParsedRound['ticks'][number]['players'],
  centroid: { x: number; y: number } | null
): string | null {
  if (!centroid || players.length < 3) return null;
  for (const player of players) {
    const dist = distance2D(
      { x: player.position.x, y: player.position.y },
      centroid
    );
    if (dist > LURK_DISTANCE_THRESHOLD) {
      return player.steamId;
    }
  }
  return null;
}

function getTeamIdentity(
  parsed: ParsedDemo,
  round: ParsedRound,
  side: Team,
  tick: number
): { teamId: Team; teamName: string } {
  const tickData = round.ticks.find((t) => t.tick >= tick) ?? round.ticks[round.ticks.length - 1];
  const sidePlayer = tickData?.players.find((p) => p.team === side);
  const rosterPlayer = sidePlayer
    ? parsed.players.find((p) => p.steamId === sidePlayer.steamId)
    : undefined;
  const teamId = rosterPlayer?.startTeam ?? side;
  const teamName =
    teamId === 'CT'
      ? parsed.metadata.ctTeamName || 'Team CT'
      : parsed.metadata.tTeamName || 'Team T';
  return { teamId, teamName };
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
function calculateDecisionSummary(
  rounds: RoundDecisionData[],
  parsed: ParsedDemo
): MidRoundAnalysis['summary'] {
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
  const teamCards = {
    CT: allCards.filter((c) => (c.decision.teamId ?? c.decision.team) === 'CT'),
    T: allCards.filter((c) => (c.decision.teamId ?? c.decision.team) === 'T'),
  };

  const teamNames = {
    CT: parsed.metadata.ctTeamName || 'Team CT',
    T: parsed.metadata.tTeamName || 'Team T',
  };

  const teamDecisionQuality = {
    CT: {
      name: teamNames.CT,
      quality: teamCards.CT.length > 0
        ? (teamCards.CT.filter((c) => c.outcome.correctDecision).length / teamCards.CT.length) * 100
        : 50,
      total: teamCards.CT.length,
    },
    T: {
      name: teamNames.T,
      quality: teamCards.T.length > 0
        ? (teamCards.T.filter((c) => c.outcome.correctDecision).length / teamCards.T.length) * 100
        : 50,
      total: teamCards.T.length,
    },
  };

  return {
    totalInflectionPoints: allInflections.length,
    totalDecisionCards: allCards.length,
    byDecisionType,
    byInflectionType,
    teamDecisionQuality,
  };
}
