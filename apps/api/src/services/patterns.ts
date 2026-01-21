import type {
  ParsedDemo,
  ParsedRound,
  Team,
  GrenadeType,
  PatternLibrary,
  RoundPattern,
  RoundArchetype,
  PatternConfidence,
  PatternDetectionDetails,
  PatternSummary,
  ArchetypeStats,
  BombEvent,
  GrenadeDetonateEvent,
} from '@counterstrafe/shared';
import {
  getMapZones,
  getPlayerZones,
  isPointInZone,
} from './mapZones.js';
import type { MapZone } from '@counterstrafe/shared';

// Constants for pattern detection
const TICK_RATE = 64;
const SITE_ENTRY_THRESHOLD = 3; // Minimum players for exec
const EXEC_TIME_WINDOW = 12; // Seconds - max time to site for exec
const FAST_PUSH_TIME_WINDOW = 8; // Seconds - max time for fast push
const DEFAULT_SPREAD_ZONES = 3; // Minimum zones for default classification
const RETAKE_CONVERGENCE_THRESHOLD = 3; // Players converging for retake
const RETAKE_UTILITY_THRESHOLD = 2; // Post-plant utility for retake
const ECO_EQUIPMENT_THRESHOLD = 2000; // Average equipment for eco

/**
 * Analyze a demo and detect tactical patterns for each round
 */
export function detectPatterns(parsed: ParsedDemo, demoId: string): PatternLibrary {
  const zones = getMapZones(parsed.metadata.mapName);

  if (!zones) {
    // Return unclassified patterns if no zone data available
    return createUnclassifiedPatternLibrary(parsed, demoId);
  }

  const patterns: RoundPattern[] = [];

  for (const round of parsed.rounds) {
    const pattern = classifyRound(round, zones, parsed);
    patterns.push(pattern);
  }

  const summary = calculatePatternSummary(patterns);

  return {
    demoId,
    mapName: parsed.metadata.mapName,
    patterns,
    summary,
  };
}

/**
 * Classify a single round's tactical pattern
 */
function classifyRound(
  round: ParsedRound,
  zones: MapZone[],
  _parsed: ParsedDemo
): RoundPattern {
  // Determine attacking side based on round number
  // In CS2, T attacks in first half (rounds 1-12), CT "attacks" in second half
  const isSecondHalf = round.roundNumber > 12;
  const attackingSide: Team = isSecondHalf ? 'CT' : 'T';

  // Track utility usage
  const utilityUsed: GrenadeType[] = [];
  let utilityCount = 0;

  for (const event of round.events) {
    if (event.data.type === 'grenade_detonate') {
      const nade = event.data as GrenadeDetonateEvent;
      utilityUsed.push(nade.grenadeType);
      utilityCount++;
    }
  }

  const uniqueUtilityTypes = new Set(utilityUsed).size;

  // Detect site entry (3+ attackers in site zone)
  const siteEntryResult = detectSiteEntry(round, zones, attackingSide);

  // Find first contact (first kill)
  const firstKill = round.events.find((e) => e.data.type === 'kill');
  const firstContactTick = firstKill?.tick;
  const timeToContact = firstContactTick
    ? (firstContactTick - round.freezeTimeEndTick) / TICK_RATE
    : undefined;

  // Detect zones occupied before contact
  const preContactZones = getPreContactZones(round, zones, attackingSide, firstContactTick);

  // Get economy data
  const avgEquipmentValue = calculateAvgEquipment(round, attackingSide);

  // Check for bomb plant
  const bombPlant = round.events.find((e) => e.data.type === 'bomb_planted');
  const plantSite = bombPlant ? (bombPlant.data as BombEvent).site : undefined;
  const timeToPlant = bombPlant
    ? (bombPlant.tick - round.freezeTimeEndTick) / TICK_RATE
    : undefined;

  // Build detection details
  const detectionDetails: PatternDetectionDetails = {
    siteEntryTick: siteEntryResult?.tick,
    siteEntryTime: siteEntryResult?.time,
    playersInSite: siteEntryResult?.playerCount,
    utilityUsed,
    utilityCount,
    uniqueUtilityTypes,
    utilityBeforeEntry: countUtilityBeforeTick(
      round,
      siteEntryResult?.tick ?? round.endTick
    ),
    zonesOccupied: preContactZones,
    maxZonesOccupied: preContactZones.length,
    firstContactTick,
    timeToContact,
    avgEquipmentValue,
    buyType: classifyBuyType(avgEquipmentValue, round.roundNumber === 1),
  };

  // Determine archetype based on heuristics
  const { archetype, confidence } = determineArchetype({
    siteEntryResult,
    plantSite,
    utilityCount,
    uniqueUtilityTypes,
    preContactZonesCount: preContactZones.length,
    firstContactTick,
    roundStartTick: round.freezeTimeEndTick,
    round,
    attackingSide,
    avgEquipmentValue,
    zones,
  });

  const confidenceLevel: PatternConfidence =
    confidence >= 0.7 ? 'high' : confidence >= 0.4 ? 'medium' : 'low';

  const roundDuration = (round.endTick - round.freezeTimeEndTick) / TICK_RATE;

  return {
    roundNumber: round.roundNumber,
    archetype,
    confidence,
    confidenceLevel,
    attackingSide,
    plantSite,
    detectionDetails,
    winner: round.winner,
    winReason: round.winReason,
    roundDuration,
    timeToPlant,
  };
}

/**
 * Detect when attackers enter a bomb site
 */
function detectSiteEntry(
  round: ParsedRound,
  zones: MapZone[],
  attackingSide: Team
): { tick: number; time: number; playerCount: number; site: 'A' | 'B' } | null {
  const aSiteZone = zones.find((z) => z.type === 'a_site');
  const bSiteZone = zones.find((z) => z.type === 'b_site');

  for (const tick of round.ticks) {
    const attackers = tick.players.filter(
      (p) => p.team === attackingSide && p.isAlive
    );

    // Check A site
    if (aSiteZone) {
      const inASite = attackers.filter((p) =>
        isPointInZone({ x: p.position.x, y: p.position.y }, aSiteZone)
      );
      if (inASite.length >= SITE_ENTRY_THRESHOLD) {
        return {
          tick: tick.tick,
          time: (tick.tick - round.freezeTimeEndTick) / TICK_RATE,
          playerCount: inASite.length,
          site: 'A',
        };
      }
    }

    // Check B site
    if (bSiteZone) {
      const inBSite = attackers.filter((p) =>
        isPointInZone({ x: p.position.x, y: p.position.y }, bSiteZone)
      );
      if (inBSite.length >= SITE_ENTRY_THRESHOLD) {
        return {
          tick: tick.tick,
          time: (tick.tick - round.freezeTimeEndTick) / TICK_RATE,
          playerCount: inBSite.length,
          site: 'B',
        };
      }
    }
  }

  return null;
}

/**
 * Get zones occupied by attacking team before first contact
 */
function getPreContactZones(
  round: ParsedRound,
  zones: MapZone[],
  attackingSide: Team,
  firstContactTick?: number
): string[] {
  const occupiedZoneIds = new Set<string>();
  const cutoffTick = firstContactTick ?? round.endTick;

  for (const tick of round.ticks) {
    if (tick.tick >= cutoffTick) break;

    for (const player of tick.players) {
      if (player.team !== attackingSide || !player.isAlive) continue;

      const playerZones = getPlayerZones(player.position, zones);
      for (const zone of playerZones) {
        occupiedZoneIds.add(zone.id);
      }
    }
  }

  return Array.from(occupiedZoneIds);
}

/**
 * Calculate average equipment value for a team at round start
 */
function calculateAvgEquipment(round: ParsedRound, team: Team): number {
  if (round.ticks.length === 0) return 0;

  const firstTick = round.ticks[0];
  const teamPlayers = firstTick.players.filter((p) => p.team === team);

  if (teamPlayers.length === 0) return 0;

  const totalValue = teamPlayers.reduce((sum, p) => sum + (p.money || 0), 0);
  return totalValue / teamPlayers.length;
}

/**
 * Count utility thrown before a specific tick
 */
function countUtilityBeforeTick(round: ParsedRound, tick: number): number {
  return round.events.filter(
    (e) => e.data.type === 'grenade_detonate' && e.tick < tick
  ).length;
}

/**
 * Classify buy type based on average equipment value
 */
function classifyBuyType(avgValue: number, isPistolRound: boolean): string {
  if (isPistolRound) return 'pistol';
  if (avgValue >= 4000) return 'full';
  if (avgValue >= 2500) return 'half';
  if (avgValue >= 1500) return 'force';
  return 'eco';
}

/**
 * Determine round archetype based on collected data
 */
function determineArchetype(data: {
  siteEntryResult: { tick: number; time: number; playerCount: number; site: 'A' | 'B' } | null;
  plantSite?: 'A' | 'B';
  utilityCount: number;
  uniqueUtilityTypes: number;
  preContactZonesCount: number;
  firstContactTick?: number;
  roundStartTick: number;
  round: ParsedRound;
  attackingSide: Team;
  avgEquipmentValue: number;
  zones: MapZone[];
}): { archetype: RoundArchetype; confidence: number } {
  const {
    siteEntryResult,
    plantSite,
    utilityCount,
    uniqueUtilityTypes,
    preContactZonesCount,
    avgEquipmentValue,
    round,
    attackingSide,
    zones,
  } = data;

  // Check for retake pattern (CT-specific after plant)
  const bombPlant = round.events.find((e) => e.data.type === 'bomb_planted');
  if (bombPlant && attackingSide === 'T') {
    const retakeScore = detectRetakePattern(round, zones, bombPlant.tick);
    if (retakeScore > 0.5) {
      return { archetype: 'retake', confidence: retakeScore };
    }
  }

  // Check for save round
  if (avgEquipmentValue < ECO_EQUIPMENT_THRESHOLD) {
    // Check if minimal engagement
    const kills = round.events.filter((e) => e.data.type === 'kill').length;
    if (kills <= 2 && !plantSite) {
      return { archetype: 'save', confidence: 0.7 };
    }
    // Eco rush - low equipment but aggressive
    if (siteEntryResult && siteEntryResult.time <= FAST_PUSH_TIME_WINDOW) {
      return { archetype: 'eco_rush', confidence: 0.65 };
    }
  }

  // Check for exec (coordinated site take with utility)
  if (siteEntryResult) {
    const timeToEntry = siteEntryResult.time;

    // Exec: Fast entry with utility
    if (timeToEntry <= EXEC_TIME_WINDOW && uniqueUtilityTypes >= 2) {
      const archetype: RoundArchetype =
        siteEntryResult.site === 'A' ? 'a_exec' : 'b_exec';
      const confidence = Math.min(
        0.9,
        0.5 + uniqueUtilityTypes * 0.1 + (utilityCount > 3 ? 0.1 : 0)
      );
      return { archetype, confidence };
    }

    // Fast push: Quick entry with minimal utility
    if (timeToEntry <= FAST_PUSH_TIME_WINDOW && utilityCount < 2) {
      return { archetype: 'fast_push', confidence: 0.6 };
    }

    // Slow play: Late site entry
    if (timeToEntry > EXEC_TIME_WINDOW) {
      return { archetype: 'slow_play', confidence: 0.55 };
    }
  }

  // Check for default (spread out, low early utility)
  if (preContactZonesCount >= DEFAULT_SPREAD_ZONES && utilityCount <= 2) {
    return { archetype: 'default', confidence: 0.6 };
  }

  // Check for mid split (would need more sophisticated detection)
  // For now, check if players were in mid zone before site entry
  const midZone = zones.find((z) => z.type === 'mid');
  if (midZone && siteEntryResult) {
    const playersInMid = countPlayersInZoneBeforeTick(
      round,
      midZone,
      attackingSide,
      siteEntryResult.tick
    );
    if (playersInMid >= 2) {
      return { archetype: 'mid_split', confidence: 0.5 };
    }
  }

  // Default classification if nothing matches
  return { archetype: 'unclassified', confidence: 0.3 };
}

/**
 * Detect retake pattern based on CT movement after plant
 */
function detectRetakePattern(
  round: ParsedRound,
  zones: MapZone[],
  plantTick: number
): number {
  let score = 0;

  // Find ticks after plant
  const postPlantTicks = round.ticks.filter((t) => t.tick > plantTick);
  if (postPlantTicks.length === 0) return 0;

  // Count utility used after plant
  const postPlantUtility = round.events.filter(
    (e) => e.data.type === 'grenade_detonate' && e.tick > plantTick
  ).length;

  if (postPlantUtility >= RETAKE_UTILITY_THRESHOLD) {
    score += 0.3;
  }

  // Check CT convergence on planted site
  const bombEvent = round.events.find((e) => e.data.type === 'bomb_planted');
  if (!bombEvent) return score;

  const plantedSite = (bombEvent.data as BombEvent).site;
  const targetZone = zones.find(
    (z) => z.type === (plantedSite === 'A' ? 'a_site' : 'b_site')
  );

  if (targetZone) {
    for (const tick of postPlantTicks.slice(-5)) {
      // Check last few ticks
      const ctsInSite = tick.players.filter(
        (p) =>
          p.team === 'CT' &&
          p.isAlive &&
          isPointInZone({ x: p.position.x, y: p.position.y }, targetZone)
      ).length;

      if (ctsInSite >= RETAKE_CONVERGENCE_THRESHOLD) {
        score += 0.4;
        break;
      }
    }
  }

  return Math.min(score, 0.9);
}

/**
 * Count players in a zone before a specific tick
 */
function countPlayersInZoneBeforeTick(
  round: ParsedRound,
  zone: MapZone,
  team: Team,
  beforeTick: number
): number {
  let maxCount = 0;

  for (const tick of round.ticks) {
    if (tick.tick >= beforeTick) break;

    const playersInZone = tick.players.filter(
      (p) =>
        p.team === team &&
        p.isAlive &&
        isPointInZone({ x: p.position.x, y: p.position.y }, zone)
    ).length;

    maxCount = Math.max(maxCount, playersInZone);
  }

  return maxCount;
}

/**
 * Calculate pattern summary statistics
 */
function calculatePatternSummary(patterns: RoundPattern[]): PatternSummary {
  const archetypes: RoundArchetype[] = [
    'a_exec',
    'b_exec',
    'mid_split',
    'default',
    'fast_push',
    'slow_play',
    'retake',
    'eco_rush',
    'save',
    'unclassified',
  ];

  const byArchetype: Record<RoundArchetype, ArchetypeStats> = {} as Record<
    RoundArchetype,
    ArchetypeStats
  >;

  // Initialize archetype stats
  for (const archetype of archetypes) {
    const matchingPatterns = patterns.filter((p) => p.archetype === archetype);
    const wins = matchingPatterns.filter(
      (p) => p.winner === p.attackingSide
    ).length;
    const losses = matchingPatterns.length - wins;

    const avgTimeToSite =
      matchingPatterns.reduce(
        (sum, p) => sum + (p.detectionDetails.siteEntryTime ?? 0),
        0
      ) / Math.max(matchingPatterns.length, 1);

    const avgUtilityUsed =
      matchingPatterns.reduce(
        (sum, p) => sum + p.detectionDetails.utilityCount,
        0
      ) / Math.max(matchingPatterns.length, 1);

    byArchetype[archetype] = {
      count: matchingPatterns.length,
      wins,
      losses,
      winRate: matchingPatterns.length > 0 ? wins / matchingPatterns.length : 0,
      avgTimeToSite,
      avgUtilityUsed,
    };
  }

  // Calculate site stats
  const aPatterns = patterns.filter((p) => p.plantSite === 'A');
  const bPatterns = patterns.filter((p) => p.plantSite === 'B');

  const bySite = {
    A: {
      executes: aPatterns.filter((p) => p.archetype === 'a_exec').length,
      wins: aPatterns.filter((p) => p.winner === p.attackingSide).length,
      losses: aPatterns.filter((p) => p.winner !== p.attackingSide).length,
      winRate:
        aPatterns.length > 0
          ? aPatterns.filter((p) => p.winner === p.attackingSide).length /
            aPatterns.length
          : 0,
      avgTimeToPlant:
        aPatterns.reduce((sum, p) => sum + (p.timeToPlant ?? 0), 0) /
        Math.max(aPatterns.length, 1),
    },
    B: {
      executes: bPatterns.filter((p) => p.archetype === 'b_exec').length,
      wins: bPatterns.filter((p) => p.winner === p.attackingSide).length,
      losses: bPatterns.filter((p) => p.winner !== p.attackingSide).length,
      winRate:
        bPatterns.length > 0
          ? bPatterns.filter((p) => p.winner === p.attackingSide).length /
            bPatterns.length
          : 0,
      avgTimeToPlant:
        bPatterns.reduce((sum, p) => sum + (p.timeToPlant ?? 0), 0) /
        Math.max(bPatterns.length, 1),
    },
  };

  // Calculate side stats
  const firstHalfPatterns = patterns.filter((p) => p.roundNumber <= 12);
  const secondHalfPatterns = patterns.filter((p) => p.roundNumber > 12);

  const bySide = {
    tSide: {
      total: firstHalfPatterns.length,
      executes: firstHalfPatterns.filter((p) =>
        ['a_exec', 'b_exec'].includes(p.archetype)
      ).length,
      defaults: firstHalfPatterns.filter((p) => p.archetype === 'default')
        .length,
    },
    ctSide: {
      total: secondHalfPatterns.length,
      retakes: patterns.filter((p) => p.archetype === 'retake').length,
      holds: secondHalfPatterns.filter((p) =>
        ['default', 'slow_play'].includes(p.archetype)
      ).length,
    },
  };

  const classifiedRounds = patterns.filter(
    (p) => p.archetype !== 'unclassified'
  ).length;

  return {
    byArchetype,
    bySite,
    bySide,
    totalRounds: patterns.length,
    classifiedRounds,
    unclassifiedRounds: patterns.length - classifiedRounds,
  };
}

/**
 * Create an unclassified pattern library when no zone data is available
 */
function createUnclassifiedPatternLibrary(
  parsed: ParsedDemo,
  demoId: string
): PatternLibrary {
  const patterns: RoundPattern[] = parsed.rounds.map((round) => ({
    roundNumber: round.roundNumber,
    archetype: 'unclassified' as RoundArchetype,
    confidence: 0,
    confidenceLevel: 'low' as PatternConfidence,
    attackingSide: (round.roundNumber <= 12 ? 'T' : 'CT') as Team,
    plantSite: undefined,
    detectionDetails: {
      utilityUsed: [],
      utilityCount: 0,
      uniqueUtilityTypes: 0,
      utilityBeforeEntry: 0,
      zonesOccupied: [],
      maxZonesOccupied: 0,
    },
    winner: round.winner,
    winReason: round.winReason,
    roundDuration: (round.endTick - round.freezeTimeEndTick) / TICK_RATE,
  }));

  return {
    demoId,
    mapName: parsed.metadata.mapName,
    patterns,
    summary: calculatePatternSummary(patterns),
  };
}
