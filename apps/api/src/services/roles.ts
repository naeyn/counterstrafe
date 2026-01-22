import type {
  ParsedDemo,
  ParsedRound,
  Team,
  PlayerTickState,
  RoleAnalysis,
  RoundRoleData,
  RoundRole,
  PlayerRole,
  RoleEvidence,
  SpacingMetrics,
  PlayerRoleSummary,
  TeamRoleAnalysis,
  KillEvent,
  GameEvent,
} from '@counterstrafe/shared';
import {
  getMapZones,
  getPlayerZones,
  isPointInZone,
  getZonesByType,
  distance2D,
  isPlayerIsolated,
} from './mapZones.js';
import type { MapZone } from '@counterstrafe/shared';

// Constants for role detection
const DEFAULT_TICK_RATE = 64;
const LURK_DISTANCE_THRESHOLD = 800; // Game units - lowered for better detection
const EARLY_PHASE_RATIO = 0.3;
const LATE_PHASE_RATIO = 0.3;
const OVER_STACK_THRESHOLD = 3; // Players in same zone
const TRADE_WINDOW_SECONDS = 5;
const ANCHOR_TIME_THRESHOLD = 3; // Lowered from 5 for better anchor detection

/**
 * Analyze player roles and spacing across all rounds
 */
export function analyzeRoles(parsed: ParsedDemo, demoId: string): RoleAnalysis {
  const zones = getMapZones(parsed.metadata.mapName);
  const tickRate = parsed.metadata.tickRate || DEFAULT_TICK_RATE;
  const tradeWindowTicks = TRADE_WINDOW_SECONDS * tickRate;

  console.log(`[ROLES] Map: ${parsed.metadata.mapName}, Zones loaded: ${zones ? zones.length : 'null'}`);

  const roundRoles: RoundRoleData[] = parsed.rounds.map((round) => ({
    roundNumber: round.roundNumber,
    roles: assignRoles(round, zones, parsed),
    spacingMetrics: calculateSpacing(round, zones, parsed, tradeWindowTicks),
  }));

  const playerRoleSummary = aggregatePlayerRoles(roundRoles, parsed, tickRate);
  const teamAnalysis = calculateTeamAnalysis(roundRoles, playerRoleSummary, parsed);

  return {
    demoId,
    mapName: parsed.metadata.mapName,
    roundRoles,
    playerRoleSummary,
    teamAnalysis,
  };
}

/**
 * Assign roles to players for a single round
 */
function assignRoles(
  round: ParsedRound,
  zones: MapZone[] | null,
  parsed: ParsedDemo
): RoundRole[] {
  const roles: RoundRole[] = [];

  const tickRate = parsed.metadata.tickRate || DEFAULT_TICK_RATE;
  const tradeWindowTicks = TRADE_WINDOW_SECONDS * tickRate;

  // Analyze each player
  for (const player of parsed.players) {
    // Get player ticks for this round
    const playerTicks = round.ticks
      .map((t) => t.players.find((p) => p.steamId === player.steamId))
      .filter((p): p is PlayerTickState => p !== undefined && p.isAlive);

    if (playerTicks.length === 0) {
      // Player not in round (likely spectator or disconnected)
      continue;
    }

    // Use the team from tick data for this round (not starting team from parsed.players)
    // This correctly handles halftime side swap
    const roundTeam = playerTicks[0].team;

    const evidence = buildRoleEvidence(
      player.steamId,
      round,
      zones,
      parsed,
      roundTeam,
      tickRate,
      tradeWindowTicks
    );

    const { role, confidence } = determineRole(roundTeam, evidence);

    roles.push({
      roundNumber: round.roundNumber,
      steamId: player.steamId,
      playerName: player.name,
      team: roundTeam,
      role,
      confidence,
      evidence,
    });
  }

  return roles;
}

/**
 * Build evidence for role assignment
 */
function buildRoleEvidence(
  steamId: string,
  round: ParsedRound,
  zones: MapZone[] | null,
  parsed: ParsedDemo,
  roundTeam: Team,
  tickRate: number,
  tradeWindowTicks: number
): RoleEvidence {
  const evidence: RoleEvidence = {};

  const activeTicks = round.ticks.filter(
    (t) => t.tick >= round.freezeTimeEndTick
  );
  const ticks = activeTicks.length > 0 ? activeTicks : round.ticks;
  const earlyPhaseEnd = Math.max(1, Math.floor(ticks.length * EARLY_PHASE_RATIO));
  const latePhaseStart = Math.max(
    0,
    Math.floor(ticks.length * (1 - LATE_PHASE_RATIO))
  );
  evidence.totalPhaseTicks = ticks.length;
  evidence.earlyPhaseTicks = earlyPhaseEnd;
  evidence.latePhaseTicks = Math.max(1, ticks.length - latePhaseStart);

  // Entry/First contact indicators
  const contactEvents = round.events.filter(
    (e) => e.data.type === 'kill' || e.data.type === 'player_hurt'
  );
  const firstContactEvent = contactEvents.reduce<GameEvent | null>((earliest, e) => {
    if (!earliest || e.tick < earliest.tick) return e;
    return earliest;
  }, null);
  const firstKillEvent = round.events.find((e) => e.data.type === 'kill') ?? null;

  evidence.firstContact =
    firstContactEvent?.data &&
    (firstContactEvent.data as any).attacker === steamId;
  evidence.firstDeath =
    firstKillEvent?.data &&
    (firstKillEvent.data as KillEvent).victim === steamId;

  // Check if first kill in round
  const kills = round.events.filter((e) => e.data.type === 'kill');
  const firstKill = kills.find(
    (k) => (k.data as KillEvent).attacker === steamId
  );
  evidence.firstKill = kills.length > 0 && firstKill === kills[0];

  // Calculate average distance from teammates
  let totalDistanceFromTeam = 0;
  let distanceCount = 0;
  let isolatedTicks = 0;
  let isolatedTicksEarly = 0;
  let isolatedTicksLate = 0;

  const player = parsed.players.find((p) => p.steamId === steamId);
  if (!player) return evidence;

  for (let i = 0; i < ticks.length; i++) {
    const tick = ticks[i];
    const playerState = tick.players.find((p) => p.steamId === steamId);
    if (!playerState || !playerState.isAlive) continue;

    const teammates = tick.players.filter(
      (p) =>
        p.team === playerState.team &&
        p.steamId !== steamId &&
        p.isAlive
    );

    for (const teammate of teammates) {
      const dist = distance2D(
        { x: playerState.position.x, y: playerState.position.y },
        { x: teammate.position.x, y: teammate.position.y }
      );
      totalDistanceFromTeam += dist;
      distanceCount++;
    }

    // Check if isolated
    if (isPlayerIsolated(playerState, tick, LURK_DISTANCE_THRESHOLD)) {
      isolatedTicks++;
      if (i < earlyPhaseEnd) {
        isolatedTicksEarly++;
      }
      if (i >= latePhaseStart) {
        isolatedTicksLate++;
      }
    }
  }

  evidence.avgDistanceFromTeam =
    distanceCount > 0 ? totalDistanceFromTeam / distanceCount : 0;
  evidence.isolatedTime = isolatedTicks;
  evidence.isolatedTimeEarly = isolatedTicksEarly;
  evidence.isolatedTimeLate = isolatedTicksLate;

  // Calculate time in site zone (for anchor detection)
  if (zones) {
    const siteZones = getZonesByType('a_site', zones).concat(
      getZonesByType('b_site', zones)
    );
    let timeInSiteZone = 0;
    let timeInSiteZoneEarly = 0;
    let timeInSiteZoneLate = 0;
    let earliestPlayerSiteTick: number | null = null;
    let earliestTeamSiteTick: number | null = null;

    for (let i = 0; i < ticks.length; i++) {
      const tick = ticks[i];
      const playerState = tick.players.find((p) => p.steamId === steamId);
      if (!playerState || !playerState.isAlive) continue;

      const inSite = siteZones.some((z) =>
        isPointInZone({ x: playerState.position.x, y: playerState.position.y }, z)
      );
      if (inSite) {
        timeInSiteZone++;
        if (earliestPlayerSiteTick === null) {
          earliestPlayerSiteTick = tick.tick;
        }
        if (i < earlyPhaseEnd) {
          timeInSiteZoneEarly++;
        }
        if (i >= latePhaseStart) {
          timeInSiteZoneLate++;
        }
        if (!evidence.siteZoneId) {
          const zone = siteZones.find((z) =>
            isPointInZone(
              { x: playerState.position.x, y: playerState.position.y },
              z
            )
          );
          evidence.siteZoneId = zone?.id;
        }
      }

      if (earliestTeamSiteTick === null) {
        const teammateInSite = tick.players.some(
          (p) =>
            p.team === roundTeam &&
            p.isAlive &&
            siteZones.some((z) =>
              isPointInZone({ x: p.position.x, y: p.position.y }, z)
            )
        );
        if (teammateInSite) {
          earliestTeamSiteTick = tick.tick;
        }
      }
    }

    evidence.timeInSiteZone = timeInSiteZone;
    evidence.timeInSiteZoneEarly = timeInSiteZoneEarly;
    evidence.timeInSiteZoneLate = timeInSiteZoneLate;
    evidence.firstIntoSite =
      earliestPlayerSiteTick !== null &&
      earliestTeamSiteTick !== null &&
      earliestPlayerSiteTick === earliestTeamSiteTick;
  }

  // Count trades and utility
  const tradeStats = countTradeStats(steamId, round, roundTeam, tradeWindowTicks);
  evidence.tradeAttempts = tradeStats.attempts;
  evidence.successfulTrades = tradeStats.successes;
  evidence.utilityUsed = countUtilityUsed(steamId, round);
  evidence.flashAssists = countFlashAssists(steamId, round);

  // Entry attempts
  evidence.entryAttempts =
    (evidence.firstContact ? 1 : 0) +
    (evidence.firstKill ? 1 : 0) +
    (evidence.firstDeath ? 1 : 0);

  // Check for AWP
  evidence.hasAwp = hasAwpInRound(steamId, ticks);
  evidence.awpKills = countWeaponKills(steamId, round, 'awp');

  // Phase-aware kill impact
  evidence.earlyRoundKills = countRoundKills(steamId, round, ticks, 0, earlyPhaseEnd);
  evidence.lateRoundKills = countRoundKills(
    steamId,
    round,
    ticks,
    latePhaseStart,
    ticks.length
  );

  return evidence;
}

/**
 * Count trade attempts by a player
 */
function countTradeStats(
  steamId: string,
  round: ParsedRound,
  team: Team,
  tradeWindowTicks: number
): { attempts: number; successes: number } {
  let attempts = 0;
  let successes = 0;
  const kills = round.events.filter((e) => e.data.type === 'kill');

  for (let i = 0; i < kills.length; i++) {
    const death = kills[i];
    const victim = (death.data as KillEvent).victim;
    const victimState = round.ticks
      .find((t) => t.tick >= death.tick - 8 && t.tick <= death.tick + 8)
      ?.players.find((p) => p.steamId === victim);

    // Check if victim was teammate (use round team state)
    if (!victimState || victimState.team !== team) continue;

    // Check if this player got a kill within trade window
    attempts++;
    for (let j = i + 1; j < kills.length; j++) {
      const nextKill = kills[j];
      if (nextKill.tick - death.tick > tradeWindowTicks) break;

      if ((nextKill.data as KillEvent).attacker === steamId) {
        successes++;
        break;
      }
    }
  }

  return { attempts, successes };
}

/**
 * Count utility used by a player
 */
function countUtilityUsed(steamId: string, round: ParsedRound): number {
  return round.events.filter(
    (e) =>
      e.data.type === 'grenade_detonate' &&
      (e.data as any).thrower === steamId
  ).length;
}

function countFlashAssists(steamId: string, round: ParsedRound): number {
  return round.events.filter(
    (e) =>
      e.data.type === 'kill' &&
      (e.data as KillEvent).assister === steamId &&
      (e.data as KillEvent).assistedFlash
  ).length;
}

function hasAwpInRound(steamId: string, ticks: ParsedRound['ticks']): boolean {
  for (const tick of ticks) {
    const playerState = tick.players.find((p) => p.steamId === steamId);
    if (!playerState) continue;
    if (playerState.weapon === 'awp') return true;
    if (playerState.inventory?.includes('awp')) return true;
  }
  return false;
}

function countWeaponKills(
  steamId: string,
  round: ParsedRound,
  weapon: string
): number {
  return round.events.filter(
    (e) =>
      e.data.type === 'kill' &&
      (e.data as KillEvent).attacker === steamId &&
      (e.data as KillEvent).weapon === weapon
  ).length;
}

function countRoundKills(
  steamId: string,
  round: ParsedRound,
  ticks: ParsedRound['ticks'],
  startIndex: number,
  endIndex: number
): number {
  if (ticks.length === 0) return 0;
  const startTick = ticks[Math.max(0, startIndex)]?.tick ?? round.startTick;
  const endTick = ticks[Math.min(endIndex, ticks.length - 1)]?.tick ?? round.endTick;
  return round.events.filter(
    (e) =>
      e.data.type === 'kill' &&
      (e.data as KillEvent).attacker === steamId &&
      e.tick >= startTick &&
      e.tick <= endTick
  ).length;
}

/**
 * Determine player role based on evidence
 */
function determineRole(
  team: Team,
  evidence: RoleEvidence
): { role: PlayerRole; confidence: number } {
  const isAttacking = team === 'T';
  const totalTicks = Math.max(1, evidence.totalPhaseTicks ?? 1);
  const earlyTicks = Math.max(1, evidence.earlyPhaseTicks ?? 1);
  const lateTicks = Math.max(1, evidence.latePhaseTicks ?? 1);
  const isolatedRatio = (evidence.isolatedTime ?? 0) / totalTicks;
  const earlyIsolatedRatio = (evidence.isolatedTimeEarly ?? 0) / earlyTicks;
  const lateIsolatedRatio = (evidence.isolatedTimeLate ?? 0) / lateTicks;
  const timeInSiteRatio = (evidence.timeInSiteZone ?? 0) / totalTicks;
  const earlySiteRatio = (evidence.timeInSiteZoneEarly ?? 0) / earlyTicks;
  const lateSiteRatio = (evidence.timeInSiteZoneLate ?? 0) / lateTicks;
  const tradeAttempts = evidence.tradeAttempts ?? 0;
  const tradeSuccessRate =
    tradeAttempts > 0 ? (evidence.successfulTrades ?? 0) / tradeAttempts : 0;
  const entrySignals =
    (evidence.firstContact ? 1 : 0) +
    (evidence.firstKill ? 1 : 0) +
    (evidence.firstDeath ? 1 : 0) +
    (evidence.firstIntoSite ? 1 : 0);

  const scores: Record<PlayerRole, number> = {
    entry: 0,
    support: 0,
    lurk: 0,
    anchor: 0,
    awper: 0,
    igl: 0,
  };

  const clamp = (value: number, min = 0, max = 1) =>
    Math.max(min, Math.min(max, value));
  const normalizedDistance = clamp(
    (evidence.avgDistanceFromTeam ?? 0) / LURK_DISTANCE_THRESHOLD
  );

  // AWPer
  if (evidence.hasAwp) scores.awper += 0.6;
  if ((evidence.awpKills ?? 0) > 0) scores.awper += 0.3;

  // Entry (attacking)
  if (isAttacking) {
    scores.entry += 0.15 * entrySignals;
    if (evidence.firstContact) scores.entry += 0.25;
    if (evidence.firstKill) scores.entry += 0.2;
    if (evidence.firstDeath && !evidence.firstKill) scores.entry += 0.15;
    if (earlySiteRatio > 0.15) scores.entry += 0.2;
    if ((evidence.earlyRoundKills ?? 0) > 0) scores.entry += 0.1;
    if (timeInSiteRatio > 0.2) scores.entry += 0.1;
  }

  // Support
  scores.support += clamp((evidence.utilityUsed ?? 0) / 3) * 0.3;
  scores.support += clamp((evidence.flashAssists ?? 0) / 2) * 0.25;
  scores.support += clamp(tradeSuccessRate) * 0.3;
  if (isolatedRatio < 0.12) scores.support += 0.1;

  // Lurk
  if (isolatedRatio > 0.18) {
    scores.lurk += normalizedDistance * 0.3;
    scores.lurk += clamp(isolatedRatio / 0.45) * 0.3;
    scores.lurk += clamp(lateIsolatedRatio / 0.35) * 0.15;
    if ((evidence.lateRoundKills ?? 0) > 0) scores.lurk += 0.15;
    if (timeInSiteRatio > 0.18 || earlySiteRatio > 0.2) scores.lurk *= 0.4;
    if (!isAttacking) scores.lurk *= 0.6;
  }

  // Anchor (defending)
  if (!isAttacking) {
    if (timeInSiteRatio > 0.15) scores.anchor += 0.35;
    if (earlySiteRatio > 0.18) scores.anchor += 0.25;
    if (lateSiteRatio > 0.12) scores.anchor += 0.15;
    if (evidence.siteZoneId) scores.anchor += 0.2;
    if (isolatedRatio < 0.15) scores.anchor += 0.05;
  }

  // Prefer AWP if strong evidence
  if (scores.awper >= 0.6) {
    return { role: 'awper', confidence: clamp(0.7 + scores.awper * 0.2, 0, 0.95) };
  }

  const sorted = Object.entries(scores)
    .sort((a, b) => b[1] - a[1]);
  const [topRole, topScore] = sorted[0];
  const secondScore = sorted[1]?.[1] ?? 0;

  if (topScore < 0.2) {
    return { role: 'support', confidence: 0.35 };
  }

  const confidence = clamp(0.4 + (topScore - secondScore), 0.35, 0.9);
  return { role: topRole as PlayerRole, confidence };
}

/**
 * Calculate spacing metrics for a round
 */
function calculateSpacing(
  round: ParsedRound,
  zones: MapZone[] | null,
  parsed: ParsedDemo,
  tradeWindowTicks: number
): SpacingMetrics[] {
  const metrics: SpacingMetrics[] = [];

  for (const team of ['CT', 'T'] as Team[]) {
    let totalSpread = 0;
    let maxSpread = 0;
    let minSpread = Infinity;
    let spreadCount = 0;
    let overStackIncidents = 0;
    const overStackZones: string[] = [];
    const tradeDistances: number[] = [];
    const refragLags: number[] = [];

    for (const tick of round.ticks) {
      const teamPlayers = tick.players.filter(
        (p) => p.team === team && p.isAlive
      );
      if (teamPlayers.length < 2) continue;

      // Calculate pairwise distances
      for (let i = 0; i < teamPlayers.length; i++) {
        for (let j = i + 1; j < teamPlayers.length; j++) {
          const dist = distance2D(
            { x: teamPlayers[i].position.x, y: teamPlayers[i].position.y },
            { x: teamPlayers[j].position.x, y: teamPlayers[j].position.y }
          );
          totalSpread += dist;
          maxSpread = Math.max(maxSpread, dist);
          minSpread = Math.min(minSpread, dist);
          spreadCount++;
        }
      }

      // Check for over-stacking
      if (zones) {
        const zoneOccupancy = new Map<string, number>();
        for (const player of teamPlayers) {
          const playerZones = getPlayerZones(player.position, zones);
          for (const zone of playerZones) {
            zoneOccupancy.set(zone.id, (zoneOccupancy.get(zone.id) || 0) + 1);
          }
        }
        for (const [zoneId, count] of zoneOccupancy) {
          if (count >= OVER_STACK_THRESHOLD) {
            overStackIncidents++;
            if (!overStackZones.includes(zoneId)) {
              overStackZones.push(zoneId);
            }
            break;
          }
        }
      }
    }

    // Calculate trade distances and refrag lags from kill events
    const kills = round.events.filter((e) => e.data.type === 'kill');
    for (let i = 0; i < kills.length - 1; i++) {
      const death = kills[i];
      const nextKill = kills[i + 1];

      const victim = (death.data as KillEvent).victim;
      const victimPlayer = parsed.players.find((p) => p.steamId === victim);
      if (!victimPlayer || victimPlayer.team !== team) continue;

      const nextKiller = (nextKill.data as KillEvent).attacker;
      const nextKillerPlayer = parsed.players.find((p) => p.steamId === nextKiller);

      // Check if this is a trade
      if (
        nextKillerPlayer &&
        nextKillerPlayer.team === team &&
        nextKill.tick - death.tick < tradeWindowTicks
      ) {
        refragLags.push(nextKill.tick - death.tick);

        // Calculate distance
        const deathPos = (death.data as KillEvent).position;
        const tradePos = (nextKill.data as KillEvent).position;
        if (deathPos && tradePos) {
          tradeDistances.push(
            distance2D(
              { x: deathPos.x, y: deathPos.y },
              { x: tradePos.x, y: tradePos.y }
            )
          );
        }
      }
    }

    const avgTradeDistance =
      tradeDistances.length > 0
        ? tradeDistances.reduce((a, b) => a + b, 0) / tradeDistances.length
        : 0;
    const avgRefragLag =
      refragLags.length > 0
        ? refragLags.reduce((a, b) => a + b, 0) / refragLags.length
        : 0;

    // Get unique zones occupied
    const uniqueZones = new Set<string>();
    if (zones) {
      for (const tick of round.ticks) {
        for (const player of tick.players) {
          if (player.team !== team || !player.isAlive) continue;
          const playerZones = getPlayerZones(player.position, zones);
          playerZones.forEach((z) => uniqueZones.add(z.id));
        }
      }
    }

    metrics.push({
      roundNumber: round.roundNumber,
      team,
      avgTeamSpread: spreadCount > 0 ? totalSpread / spreadCount : 0,
      maxSpread,
      minSpread: minSpread === Infinity ? 0 : minSpread,
      overStackIncidents,
      overStackZones,
      tradeDistances,
      avgTradeDistance,
      refragLags,
      avgRefragLag,
      uniqueZonesOccupied: uniqueZones.size,
      zonesCovered: Array.from(uniqueZones),
    });
  }

  return metrics;
}

/**
 * Calculate per-player trade and spacing metrics from round data
 */
function calculatePlayerMetrics(
  steamId: string,
  team: Team,
  rounds: ParsedRound[],
  parsed: ParsedDemo,
  zones: MapZone[] | null,
  tickRate: number
): {
  avgTradeDistance: number;
  avgRefragLag: number;
  successfulTradeRate: number;
  overStackRate: number;
} {
  const tradeDistances: number[] = [];
  const refragLags: number[] = [];
  const tradeWindowTicks = TRADE_WINDOW_SECONDS * tickRate;
  let tradeOpportunities = 0;
  let successfulTrades = 0;
  let roundsWithOverStack = 0;

  for (const round of rounds) {
    const kills = round.events.filter((e) => e.data.type === 'kill');

    // Track trade opportunities and successful trades for this player
    for (let i = 0; i < kills.length - 1; i++) {
      const death = kills[i];
      const victim = (death.data as KillEvent).victim;
      const victimPlayer = parsed.players.find((p) => p.steamId === victim);

      // If a teammate died, this player had a trade opportunity
      if (victimPlayer && victimPlayer.team === team && victim !== steamId) {
        tradeOpportunities++;

        // Check if THIS player got the trade
        for (let j = i + 1; j < kills.length; j++) {
          const nextKill = kills[j];
          if (nextKill.tick - death.tick > tradeWindowTicks) break;

          if ((nextKill.data as KillEvent).attacker === steamId) {
            successfulTrades++;
            refragLags.push(nextKill.tick - death.tick);

            // Calculate trade distance from tick data
            // Find the positions at the time of death and trade from tick data
            const deathTick = round.ticks.find((t) =>
              t.tick >= death.tick - 8 && t.tick <= death.tick + 8
            );
            const tradeTick = round.ticks.find((t) =>
              t.tick >= nextKill.tick - 8 && t.tick <= nextKill.tick + 8
            );

            if (deathTick && tradeTick) {
              // Get victim position at death
              const victimState = deathTick.players.find(
                (p) => p.steamId === victim
              );
              // Get trade killer position at trade time
              const killerNextVictim = (nextKill.data as KillEvent).victim;
              const tradeVictimState = tradeTick.players.find(
                (p) => p.steamId === killerNextVictim
              );

              if (victimState && tradeVictimState) {
                tradeDistances.push(
                  distance2D(
                    { x: victimState.position.x, y: victimState.position.y },
                    { x: tradeVictimState.position.x, y: tradeVictimState.position.y }
                  )
                );
              }
            }
            break;
          }
        }
      }
    }

    // Check over-stacking for this player specifically
    if (zones) {
      let playerOverStacked = false;
      for (const tick of round.ticks) {
        const playerState = tick.players.find((p) => p.steamId === steamId);
        if (!playerState || !playerState.isAlive) continue;

        const playerZones = getPlayerZones(playerState.position, zones);
        for (const zone of playerZones) {
          const playersInZone = tick.players.filter((p) =>
            p.team === team &&
            p.isAlive &&
            getPlayerZones(p.position, zones).some((z) => z.id === zone.id)
          ).length;

          if (playersInZone >= OVER_STACK_THRESHOLD) {
            playerOverStacked = true;
            break;
          }
        }
        if (playerOverStacked) break;
      }
      if (playerOverStacked) roundsWithOverStack++;
    }
  }

  return {
    avgTradeDistance: tradeDistances.length > 0
      ? tradeDistances.reduce((a, b) => a + b, 0) / tradeDistances.length
      : 0,
    avgRefragLag: refragLags.length > 0
      ? (refragLags.reduce((a, b) => a + b, 0) / refragLags.length) / tickRate
      : 0,
    successfulTradeRate: tradeOpportunities > 0
      ? successfulTrades / tradeOpportunities
      : 0,
    overStackRate: rounds.length > 0
      ? roundsWithOverStack / rounds.length
      : 0,
  };
}

/**
 * Aggregate player roles across all rounds
 */
function aggregatePlayerRoles(
  roundRoles: RoundRoleData[],
  parsed: ParsedDemo,
  tickRate: number
): PlayerRoleSummary[] {
  const summaries: PlayerRoleSummary[] = [];
  const zones = getMapZones(parsed.metadata.mapName);

  for (const player of parsed.players) {
    const playerRoles = roundRoles.flatMap((r) =>
      r.roles.filter((role) => role.steamId === player.steamId)
    );

    if (playerRoles.length === 0) continue;

    // Count roles
    const roleDistribution: Record<PlayerRole, number> = {
      entry: 0,
      support: 0,
      lurk: 0,
      anchor: 0,
      awper: 0,
      igl: 0,
    };

    for (const role of playerRoles) {
      roleDistribution[role.role]++;
    }

    // Find dominant role
    let dominantRole: PlayerRole = 'support';
    let maxCount = 0;
    for (const [role, count] of Object.entries(roleDistribution)) {
      if (count > maxCount) {
        maxCount = count;
        dominantRole = role as PlayerRole;
      }
    }

    // Calculate role percentages
    const rolePercentage: Record<PlayerRole, number> = {
      entry: 0,
      support: 0,
      lurk: 0,
      anchor: 0,
      awper: 0,
      igl: 0,
    };
    for (const [role, count] of Object.entries(roleDistribution)) {
      rolePercentage[role as PlayerRole] =
        (count / playerRoles.length) * 100;
    }

    // Role consistency
    const roleConsistency = maxCount / playerRoles.length;

    // Calculate per-player metrics
    const playerMetrics = calculatePlayerMetrics(
      player.steamId,
      player.team,
      parsed.rounds,
      parsed,
      zones,
      tickRate
    );

    summaries.push({
      steamId: player.steamId,
      name: player.name,
      team: player.team,
      dominantRole,
      roleDistribution,
      rolePercentage,
      roleConsistency,
      avgTradeDistance: playerMetrics.avgTradeDistance,
      avgRefragLag: playerMetrics.avgRefragLag,
      successfulTradeRate: playerMetrics.successfulTradeRate,
      overStackRate: playerMetrics.overStackRate,
    });
  }

  return summaries;
}

/**
 * Calculate team-level role analysis
 */
function calculateTeamAnalysis(
  roundRoles: RoundRoleData[],
  playerSummaries: PlayerRoleSummary[],
  _parsed: ParsedDemo
): { ct: TeamRoleAnalysis; t: TeamRoleAnalysis } {
  const createTeamAnalysis = (team: Team): TeamRoleAnalysis => {
    const teamPlayers = playerSummaries.filter((p) => p.team === team);
    const teamSpacing = roundRoles.flatMap((r) =>
      r.spacingMetrics.filter((s) => s.team === team)
    );

    const roleAssignments: TeamRoleAnalysis['roleAssignments'] = {
      entry: [],
      support: [],
      lurk: [],
      anchor: [],
      awper: [],
    };

    // Assign players to roles based on dominant role
    for (const player of teamPlayers) {
      if (player.dominantRole in roleAssignments) {
        roleAssignments[player.dominantRole as keyof typeof roleAssignments].push(
          player.steamId
        );
      }
    }

    const avgTeamSpread =
      teamSpacing.reduce((sum, s) => sum + s.avgTeamSpread, 0) /
      Math.max(teamSpacing.length, 1);

    const avgTradeDistance =
      teamSpacing.reduce((sum, s) => sum + s.avgTradeDistance, 0) /
      Math.max(teamSpacing.length, 1);

    const avgRefragLag =
      teamSpacing.reduce((sum, s) => sum + s.avgRefragLag, 0) /
      Math.max(teamSpacing.length, 1);

    const overStackCount = teamSpacing.filter(
      (s) => s.overStackIncidents > 0
    ).length;
    const overStackRate = overStackCount / Math.max(teamSpacing.length, 1);

    // Calculate coordination score (0-100)
    // Based on: low overstacking, good trade distance, fast refrags
    const overStackPenalty = overStackRate * 30;
    const tradeBonus = Math.min(avgTradeDistance / 100, 20);
    const refragBonus = Math.max(0, 20 - avgRefragLag * 5);
    const coordinationScore = Math.max(
      0,
      Math.min(100, 50 + tradeBonus + refragBonus - overStackPenalty)
    );

    return {
      team,
      roleAssignments,
      avgTeamSpread,
      avgTradeDistance,
      avgRefragLag,
      overStackRate,
      coordinationScore,
    };
  };

  return {
    ct: createTeamAnalysis('CT'),
    t: createTeamAnalysis('T'),
  };
}
