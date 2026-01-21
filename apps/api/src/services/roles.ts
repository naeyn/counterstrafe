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
const TICK_RATE = 64;
const LURK_DISTANCE_THRESHOLD = 800; // Game units - lowered for better detection
const EARLY_ROUND_TICKS = 15 * TICK_RATE; // First 15 seconds (more time to reach site)
const OVER_STACK_THRESHOLD = 3; // Players in same zone
const TRADE_WINDOW_TICKS = 5 * TICK_RATE; // 5 seconds for trade
const ANCHOR_TIME_THRESHOLD = 3; // Lowered from 5 for better anchor detection

/**
 * Analyze player roles and spacing across all rounds
 */
export function analyzeRoles(parsed: ParsedDemo, demoId: string): RoleAnalysis {
  const zones = getMapZones(parsed.metadata.mapName);

  console.log(`[ROLES] Map: ${parsed.metadata.mapName}, Zones loaded: ${zones ? zones.length : 'null'}`);

  const roundRoles: RoundRoleData[] = parsed.rounds.map((round) => ({
    roundNumber: round.roundNumber,
    roles: assignRoles(round, zones, parsed),
    spacingMetrics: calculateSpacing(round, zones, parsed),
  }));

  const playerRoleSummary = aggregatePlayerRoles(roundRoles, parsed);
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

  // Track first contact/entry
  const firstKill = round.events.find((e) => e.data.type === 'kill');
  const firstContactPlayer = firstKill
    ? (firstKill.data as KillEvent).attacker
    : null;
  const firstDeathPlayer = firstKill
    ? (firstKill.data as KillEvent).victim
    : null;

  // Determine which team is attacking
  const attackingSide: Team = round.roundNumber <= 12 ? 'T' : 'CT';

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
      firstContactPlayer,
      firstDeathPlayer,
      attackingSide
    );

    const { role, confidence } = determineRole(
      player.steamId,
      roundTeam,
      evidence,
      attackingSide
    );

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
  firstContactPlayer: string | null,
  firstDeathPlayer: string | null,
  _attackingSide: Team
): RoleEvidence {
  const evidence: RoleEvidence = {};

  // Entry/First contact indicators
  evidence.firstContact = firstContactPlayer === steamId;
  evidence.firstDeath = firstDeathPlayer === steamId;

  // Check if first kill in round
  const kills = round.events.filter((e) => e.data.type === 'kill');
  const firstKill = kills.find(
    (k) => (k.data as KillEvent).attacker === steamId
  );
  evidence.firstKill = firstKill === kills[0];

  // Calculate average distance from teammates
  let totalDistanceFromTeam = 0;
  let distanceCount = 0;
  let isolatedTicks = 0;

  const player = parsed.players.find((p) => p.steamId === steamId);
  if (!player) return evidence;

  const earlyTicksCount = Math.min(
    round.ticks.length,
    Math.floor(EARLY_ROUND_TICKS / 8) // Tick sampling is every 8 ticks
  );

  for (let i = 0; i < earlyTicksCount; i++) {
    const tick = round.ticks[i];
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
    }
  }

  evidence.avgDistanceFromTeam =
    distanceCount > 0 ? totalDistanceFromTeam / distanceCount : 0;
  evidence.isolatedTime = isolatedTicks;

  // Calculate time in site zone (for anchor detection)
  if (zones) {
    const siteZones = getZonesByType('a_site', zones).concat(
      getZonesByType('b_site', zones)
    );
    let timeInSiteZone = 0;

    for (let i = 0; i < earlyTicksCount; i++) {
      const tick = round.ticks[i];
      const playerState = tick.players.find((p) => p.steamId === steamId);
      if (!playerState || !playerState.isAlive) continue;

      const inSite = siteZones.some((z) =>
        isPointInZone({ x: playerState.position.x, y: playerState.position.y }, z)
      );
      if (inSite) {
        timeInSiteZone++;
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
    }

    evidence.timeInSiteZone = timeInSiteZone;
  }

  // Count trades and utility
  evidence.tradeAttempts = countTradeAttempts(steamId, round, parsed);
  evidence.utilityUsed = countUtilityUsed(steamId, round);

  // Check for AWP
  const firstTick = round.ticks[0];
  if (firstTick) {
    const playerState = firstTick.players.find((p) => p.steamId === steamId);
    if (playerState) {
      evidence.hasAwp =
        playerState.weapon === 'awp' ||
        (playerState.inventory?.includes('awp') ?? false);
    }
  }

  return evidence;
}

/**
 * Count trade attempts by a player
 */
function countTradeAttempts(
  steamId: string,
  round: ParsedRound,
  parsed: ParsedDemo
): number {
  let trades = 0;
  const kills = round.events.filter((e) => e.data.type === 'kill');

  const player = parsed.players.find((p) => p.steamId === steamId);
  if (!player) return 0;

  for (let i = 0; i < kills.length; i++) {
    const death = kills[i];
    const victim = (death.data as KillEvent).victim;

    // Check if victim was teammate
    const victimPlayer = parsed.players.find((p) => p.steamId === victim);
    if (!victimPlayer || victimPlayer.team !== player.team) continue;

    // Check if this player got a kill within trade window
    for (let j = i + 1; j < kills.length; j++) {
      const nextKill = kills[j];
      if (nextKill.tick - death.tick > TRADE_WINDOW_TICKS) break;

      if ((nextKill.data as KillEvent).attacker === steamId) {
        trades++;
        break;
      }
    }
  }

  return trades;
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

/**
 * Determine player role based on evidence
 */
function determineRole(
  steamId: string,
  team: Team,
  evidence: RoleEvidence,
  attackingSide: Team
): { role: PlayerRole; confidence: number } {
  const isAttacking = team === attackingSide;

  // Debug logging for first few calls
  if (Math.random() < 0.05) { // Log ~5% of calls to avoid spam
    console.log(`[ROLES] Player ${steamId.slice(-6)}: team=${team}, attacking=${isAttacking}, ` +
      `hasAwp=${evidence.hasAwp}, firstContact=${evidence.firstContact}, firstKill=${evidence.firstKill}, ` +
      `firstDeath=${evidence.firstDeath}, timeInSite=${evidence.timeInSiteZone}, ` +
      `avgDist=${evidence.avgDistanceFromTeam?.toFixed(0)}, isolated=${evidence.isolatedTime}`);
  }

  // AWPer detection (highest priority if has AWP)
  if (evidence.hasAwp) {
    return { role: 'awper', confidence: 0.85 };
  }

  // Entry detection (for attackers)
  if (isAttacking) {
    if (evidence.firstContact || evidence.firstKill) {
      return { role: 'entry', confidence: 0.8 };
    }
    if (evidence.firstDeath && !evidence.firstKill) {
      return { role: 'entry', confidence: 0.7 }; // Attempted entry but died
    }
  }

  // Anchor detection (for defenders)
  if (!isAttacking && (evidence.timeInSiteZone ?? 0) > ANCHOR_TIME_THRESHOLD) {
    return { role: 'anchor', confidence: 0.75 };
  }

  // Lurk detection - player far from team or isolated
  if (
    (evidence.avgDistanceFromTeam ?? 0) > LURK_DISTANCE_THRESHOLD ||
    (evidence.isolatedTime ?? 0) > 3
  ) {
    return { role: 'lurk', confidence: 0.7 };
  }

  // Secondary entry detection - high trade attempts means aggressive play
  if (isAttacking && (evidence.tradeAttempts ?? 0) >= 1) {
    return { role: 'entry', confidence: 0.6 };
  }

  // Support detection - high utility usage indicates support role
  if ((evidence.utilityUsed ?? 0) >= 2) {
    return { role: 'support', confidence: 0.65 };
  }

  // Support is the default (but with lower confidence)
  return { role: 'support', confidence: 0.4 };
}

/**
 * Calculate spacing metrics for a round
 */
function calculateSpacing(
  round: ParsedRound,
  zones: MapZone[] | null,
  parsed: ParsedDemo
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
        nextKill.tick - death.tick < TRADE_WINDOW_TICKS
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
  zones: MapZone[] | null
): {
  avgTradeDistance: number;
  avgRefragLag: number;
  successfulTradeRate: number;
  overStackRate: number;
} {
  const tradeDistances: number[] = [];
  const refragLags: number[] = [];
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
          if (nextKill.tick - death.tick > TRADE_WINDOW_TICKS) break;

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
      ? (refragLags.reduce((a, b) => a + b, 0) / refragLags.length) / TICK_RATE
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
  parsed: ParsedDemo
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
      zones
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
