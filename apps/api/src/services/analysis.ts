import type {
  ParsedDemo,
  DemoAnalysis,
  PlayerStats,
  RoundEconomy,
  KillPosition,
  TeamStats,
  MatchSummary,
  Team,
  BuyType,
  KillEvent,
  PlayerHurtEvent,
  PlayerBlindEvent,
  GrenadeDetonateEvent,
  BombEvent,
  UtilityStats,
  GrenadePosition,
  OpeningDuel,
  SiteStats,
  PlayerLoadout,
  PlayerTickState,
} from '@counterstrafe/shared';

/**
 * Analyze a parsed demo and generate comprehensive statistics
 */
export function analyzeDemo(parsed: ParsedDemo, demoId: string): DemoAnalysis {
  const playerStats = calculatePlayerStats(parsed);
  const roundEconomies = calculateRoundEconomies(parsed);
  const killPositions = extractKillPositions(parsed);
  const teamStats = calculateTeamStats(parsed, playerStats);
  const matchSummary = generateMatchSummary(parsed, playerStats);

  // Phase 2 additions
  const utilityStats = calculateUtilityStats(parsed);
  const grenadePositions = extractGrenadePositions(parsed);
  const openingDuels = extractOpeningDuels(parsed);
  const siteStats = calculateSiteStats(parsed);

  return {
    demoId,
    mapName: parsed.metadata.mapName,
    playerStats,
    roundEconomies,
    killPositions,
    teamStats,
    matchSummary,
    utilityStats,
    grenadePositions,
    openingDuels,
    siteStats,
  };
}

/**
 * Calculate comprehensive stats for each player
 */
function calculatePlayerStats(parsed: ParsedDemo): PlayerStats[] {
  const statsMap = new Map<string, PlayerStats>();

  // Initialize stats for all players
  for (const player of parsed.players) {
    statsMap.set(player.steamId, {
      steamId: player.steamId,
      name: player.name,
      team: player.team,
      startTeam: player.startTeam,
      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      headshotPercentage: 0,
      damageDealt: 0,
      adr: 0,
      kast: 0,
      entryKills: 0,
      entryDeaths: 0,
      clutchesWon: 0,
      clutchesLost: 0,
      flashAssists: 0,
      enemiesFlashed: 0,
      teammatesFlashed: 0,
      utilityDamage: 0,
      multiKills: { '2k': 0, '3k': 0, '4k': 0, '5k': 0 },
      wallbangKills: 0,
      smokeKills: 0,
      blindKills: 0,
      noScopeKills: 0,
      totalEquipmentValue: 0,
      avgEquipmentValue: 0,
    });
  }

  const totalRounds = parsed.rounds.length;

  // Track KAST per round for each player
  const kastRounds = new Map<string, Set<number>>();
  for (const player of parsed.players) {
    kastRounds.set(player.steamId, new Set());
  }

  // Process each round
  for (const round of parsed.rounds) {
    const roundKills = new Map<string, number>(); // kills per player this round
    const roundDeaths = new Set<string>(); // players who died this round
    let isFirstKill = true;
    const killOrder: { attacker: string; victim: string; tick: number }[] = [];

    // Process damage events first - exclude friendly fire and track utility damage
    for (const event of round.events) {
      if (event.data.type === 'player_hurt') {
        const hurt = event.data as PlayerHurtEvent;
        const attackerStats = statsMap.get(hurt.attacker);
        if (attackerStats && hurt.attacker !== hurt.victim) {
          // Only count damage to enemies (not teammates)
          if (!areTeammates(hurt.attacker, hurt.victim, round.roundNumber, parsed)) {
            attackerStats.damageDealt += hurt.damage;

            // Track utility damage (HE grenades and molotovs/incendiaries)
            if (hurt.weapon === 'hegrenade' || hurt.weapon === 'inferno' ||
                hurt.weapon === 'molotov' || hurt.weapon === 'incgrenade') {
              attackerStats.utilityDamage += hurt.damage;
            }
          }
        }
      }
    }

    // Process kill events
    for (const event of round.events) {
      if (event.data.type === 'kill') {
        const kill = event.data as KillEvent;
        const attackerStats = statsMap.get(kill.attacker);
        const victimStats = statsMap.get(kill.victim);

        if (attackerStats) {
          attackerStats.kills++;
          roundKills.set(kill.attacker, (roundKills.get(kill.attacker) || 0) + 1);

          if (kill.headshot) {
            attackerStats.headshots++;
          }
          if (kill.penetrated) {
            attackerStats.wallbangKills++;
          }
          if (kill.throughSmoke) {
            attackerStats.smokeKills++;
          }
          if (kill.attackerBlind) {
            attackerStats.blindKills++;
          }
          if (kill.noScope) {
            attackerStats.noScopeKills++;
          }

          // Entry kill
          if (isFirstKill) {
            attackerStats.entryKills++;
            isFirstKill = false;
          }

          // KAST - K (got a kill)
          kastRounds.get(kill.attacker)?.add(round.roundNumber);
        }

        // Handle assists (including flash assists)
        if (kill.assister) {
          const assisterStats = statsMap.get(kill.assister);
          if (assisterStats) {
            assisterStats.assists++;
            if (kill.assistedFlash) {
              assisterStats.flashAssists++;
            }
            // KAST - A (got an assist)
            kastRounds.get(kill.assister)?.add(round.roundNumber);
          }
        }

        if (victimStats) {
          victimStats.deaths++;
          roundDeaths.add(kill.victim);

          // Entry death (first death of round)
          if (killOrder.length === 0) {
            victimStats.entryDeaths++;
          }
        }

        killOrder.push({
          attacker: kill.attacker,
          victim: kill.victim,
          tick: event.tick,
        });
      }
    }

    // Calculate multi-kills
    for (const [steamId, kills] of roundKills) {
      const stats = statsMap.get(steamId);
      if (stats) {
        if (kills === 2) stats.multiKills['2k']++;
        else if (kills === 3) stats.multiKills['3k']++;
        else if (kills === 4) stats.multiKills['4k']++;
        else if (kills >= 5) stats.multiKills['5k']++;
      }
    }

    // Calculate trades (T in KAST) - teammate kills the killer within 5 seconds
    for (let i = 0; i < killOrder.length; i++) {
      const death = killOrder[i];
      // Check if this death was traded (a teammate killed the killer)
      for (let j = i + 1; j < killOrder.length; j++) {
        const nextKill = killOrder[j];
        // Within ~5 seconds (320 ticks at 64 tick)
        if (nextKill.tick - death.tick <= 320) {
          // Trade requires: a teammate of the victim kills the original killer
          const isTraderTeammate = areTeammates(death.victim, nextKill.attacker, round.roundNumber, parsed);
          const tradedTheKiller = nextKill.victim === death.attacker;

          if (isTraderTeammate && tradedTheKiller) {
            // KAST - T (was traded)
            kastRounds.get(death.victim)?.add(round.roundNumber);
            break;
          }
        } else {
          // Past 5 second window, stop looking
          break;
        }
      }
    }

    // KAST - S (survived) - players who didn't die
    for (const player of parsed.players) {
      if (!roundDeaths.has(player.steamId)) {
        kastRounds.get(player.steamId)?.add(round.roundNumber);
      }
    }

    // Detect clutch situations (1vX) and track win/loss - only count once per round
    // A clutch situation is when a player is alone vs 1+ enemies
    let clutchPlayer: string | null = null;
    let clutchEnemyCount = 0;

    for (const event of round.events) {
      if (event.data.type === 'kill') {
        const kill = event.data as KillEvent;

        // Check alive count at this tick using current team (not startTeam)
        const tickData = round.ticks.find(t => t.tick >= event.tick);
        if (tickData && !clutchPlayer) {
          // Get attacker's current team for this round
          const attackerCurrentTeam = getPlayerCurrentTeam(kill.attacker, round.roundNumber, parsed);
          if (attackerCurrentTeam) {
            const teammatesAlive = tickData.players.filter(
              p => p.isAlive && p.team === attackerCurrentTeam
            ).length;
            const enemiesAlive = tickData.players.filter(
              p => p.isAlive && p.team !== attackerCurrentTeam
            ).length;

            // 1vX situation detected - record it (only once per round)
            if (teammatesAlive === 1 && enemiesAlive >= 1) {
              clutchPlayer = kill.attacker;
              clutchEnemyCount = enemiesAlive;
            }
          }
        }
      }
    }

    // If a clutch situation occurred, check if the player won or lost
    if (clutchPlayer && clutchEnemyCount >= 1) {
      const clutcherStats = statsMap.get(clutchPlayer);
      if (clutcherStats) {
        const clutcherCurrentTeam = getPlayerCurrentTeam(clutchPlayer, round.roundNumber, parsed);
        if (clutcherCurrentTeam === round.winner) {
          clutcherStats.clutchesWon++;
        } else {
          clutcherStats.clutchesLost++;
        }
      }
    }

    // Equipment value from first tick of round (after freeze)
    if (round.ticks.length > 0) {
      const firstTick = round.ticks[0];
      for (const player of firstTick.players) {
        const stats = statsMap.get(player.steamId);
        if (stats) {
          stats.totalEquipmentValue += player.money || 0;
        }
      }
    }
  }

  // Finalize stats
  for (const stats of statsMap.values()) {
    // Headshot percentage
    stats.headshotPercentage = stats.kills > 0
      ? Math.round((stats.headshots / stats.kills) * 100)
      : 0;

    // ADR from actual damage events
    stats.adr = totalRounds > 0 ? Math.round(stats.damageDealt / totalRounds) : 0;

    // KAST percentage
    const kastCount = kastRounds.get(stats.steamId)?.size || 0;
    stats.kast = totalRounds > 0 ? Math.round((kastCount / totalRounds) * 100) : 0;

    // Average equipment value
    stats.avgEquipmentValue = totalRounds > 0
      ? Math.round(stats.totalEquipmentValue / totalRounds)
      : 0;
  }

  return Array.from(statsMap.values());
}

/**
 * Get a player's starting team
 */
function getPlayerStartTeam(steamId: string, parsed: ParsedDemo): Team | null {
  const player = parsed.players.find(p => p.steamId === steamId);
  return player?.startTeam || null;
}

/**
 * Get a player's current team for a given round (accounts for side swap at halftime)
 */
function getPlayerCurrentTeam(steamId: string, roundNumber: number, parsed: ParsedDemo): Team | null {
  const startTeam = getPlayerStartTeam(steamId, parsed);
  if (!startTeam) return null;

  const isSecondHalf = roundNumber > 12;
  if (isSecondHalf) {
    return startTeam === 'CT' ? 'T' : 'CT';
  }
  return startTeam;
}

/**
 * Check if two players are on the same team in a given round
 */
function areTeammates(steamId1: string, steamId2: string, roundNumber: number, parsed: ParsedDemo): boolean {
  const team1 = getPlayerCurrentTeam(steamId1, roundNumber, parsed);
  const team2 = getPlayerCurrentTeam(steamId2, roundNumber, parsed);
  return team1 !== null && team1 === team2;
}

/**
 * Calculate round-by-round economy data
 */
function calculateRoundEconomies(parsed: ParsedDemo): RoundEconomy[] {
  const economies: RoundEconomy[] = [];
  let ctLossBonus = 1400;
  let tLossBonus = 1400;
  let ctLossStreak = 0;
  let tLossStreak = 0;

  for (const round of parsed.rounds) {
    const players: RoundEconomy['players'] = [];
    let ctTeamValue = 0;
    let tTeamValue = 0;

    // Get equipment values from first tick
    if (round.ticks.length > 0) {
      const firstTick = round.ticks[0];

      for (const player of firstTick.players) {
        const equipValue = player.money || 0;
        const loadout = buildPlayerLoadout(player);

        players.push({
          steamId: player.steamId,
          name: player.name,
          team: player.team,
          equipmentValue: equipValue,
          cashSpent: 0, // Would need buy events
          cashRemaining: 0,
          loadout,
        });

        if (player.team === 'CT') {
          ctTeamValue += equipValue;
        } else {
          tTeamValue += equipValue;
        }
      }
    }

    // Classify buy type based on team equipment value
    const ctBuyType = classifyBuyType(ctTeamValue, round.roundNumber === 1);
    const tBuyType = classifyBuyType(tTeamValue, round.roundNumber === 1);

    economies.push({
      roundNumber: round.roundNumber,
      ctTeamValue,
      tTeamValue,
      ctBuyType,
      tBuyType,
      ctLossBonus,
      tLossBonus,
      players,
    });

    // Update loss bonus for next round
    const isSecondHalf = round.roundNumber > 12;
    const ctWon = isSecondHalf
      ? round.winner === 'T'  // CT starters are now T
      : round.winner === 'CT';

    if (ctWon) {
      ctLossStreak = 0;
      tLossStreak++;
      ctLossBonus = 1400;
      tLossBonus = Math.min(1400 + tLossStreak * 500, 3400);
    } else {
      tLossStreak = 0;
      ctLossStreak++;
      tLossBonus = 1400;
      ctLossBonus = Math.min(1400 + ctLossStreak * 500, 3400);
    }
  }

  return economies;
}

/**
 * Build player loadout from tick state
 */
function buildPlayerLoadout(player: PlayerTickState): PlayerLoadout {
  // Weapon categories for classification
  const rifles = ['ak47', 'awp', 'm4a1', 'm4a1_silencer', 'sg556', 'aug', 'ssg08', 'scar20', 'g3sg1', 'famas', 'galilar'];
  const smgs = ['mac10', 'mp9', 'mp7', 'mp5sd', 'ump45', 'p90', 'bizon'];
  const shotguns = ['nova', 'xm1014', 'mag7', 'sawedoff'];
  const machineGuns = ['negev', 'm249'];
  const pistols = ['glock', 'usp_silencer', 'hkp2000', 'p250', 'tec9', 'fiveseven', 'cz75a', 'deagle', 'revolver', 'elite'];
  const grenades = ['flashbang', 'smokegrenade', 'hegrenade', 'molotov', 'incgrenade', 'decoy'];

  let primary: string | undefined;
  let secondary: string | undefined;
  const playerGrenades: string[] = [];

  // Use inventory if available, otherwise infer from active weapon
  const weapons = player.inventory || [player.weapon];

  for (const weapon of weapons) {
    const w = weapon.toLowerCase();

    // Check primary weapons
    if (rifles.includes(w) || smgs.includes(w) || shotguns.includes(w) || machineGuns.includes(w)) {
      if (!primary) primary = weapon;
    }
    // Check secondary (pistols)
    else if (pistols.includes(w)) {
      if (!secondary) secondary = weapon;
    }
    // Check grenades
    else if (grenades.includes(w) || w.includes('flash') || w.includes('smoke') || w.includes('grenade') || w.includes('molotov')) {
      const grenadeName = normalizeGrenadeName(weapon);
      if (!playerGrenades.includes(grenadeName)) {
        playerGrenades.push(grenadeName);
      }
    }
  }

  // Determine armor status
  let armor: 'none' | 'kevlar' | 'kevlar+helmet' = 'none';
  if (player.armor > 0) {
    armor = player.hasHelmet ? 'kevlar+helmet' : 'kevlar';
  }

  return {
    primary,
    secondary,
    melee: 'knife',
    grenades: playerGrenades,
    armor,
    hasDefuser: player.hasDefuser,
    hasBomb: player.hasBomb,
  };
}

/**
 * Normalize grenade names to display format
 */
function normalizeGrenadeName(weapon: string): string {
  const w = weapon.toLowerCase();
  if (w.includes('flash')) return 'Flash';
  if (w.includes('smoke')) return 'Smoke';
  if (w.includes('hegrenade') || w === 'he') return 'HE';
  if (w.includes('molotov') || w.includes('incgrenade')) return 'Molotov';
  if (w.includes('decoy')) return 'Decoy';
  return weapon;
}

/**
 * Classify buy type based on team equipment value
 */
function classifyBuyType(teamValue: number, isPistolRound: boolean): BuyType {
  if (isPistolRound) return 'pistol';

  // 5 players, so divide by 5 for per-player average
  const avgValue = teamValue / 5;

  if (avgValue >= 4000) return 'full';
  if (avgValue >= 2500) return 'half';
  if (avgValue >= 1500) return 'force';
  return 'eco';
}

/**
 * Extract all kill positions for heatmap visualization
 */
function extractKillPositions(parsed: ParsedDemo): KillPosition[] {
  const positions: KillPosition[] = [];

  for (const round of parsed.rounds) {
    for (const event of round.events) {
      if (event.data.type === 'kill') {
        const kill = event.data as KillEvent;

        // Find killer position at this tick
        const tickData = round.ticks.find(t => t.tick >= event.tick);
        if (tickData) {
          const killerState = tickData.players.find(p => p.steamId === kill.attacker);
          const victimState = tickData.players.find(p => p.steamId === kill.victim);

          // Killer position
          if (killerState) {
            positions.push({
              x: killerState.position.x,
              y: killerState.position.y,
              z: killerState.position.z,
              isKiller: true,
              weapon: kill.weapon,
              headshot: kill.headshot,
              round: round.roundNumber,
              tick: event.tick,
              killerTeam: killerState.team,
              victimTeam: victimState?.team || 'T',
            });
          }

          // Victim position (death location) - get from tick data, not kill event
          if (victimState) {
            positions.push({
              x: victimState.position.x,
              y: victimState.position.y,
              z: victimState.position.z,
              isKiller: false,
              weapon: kill.weapon,
              headshot: kill.headshot,
              round: round.roundNumber,
              tick: event.tick,
              killerTeam: killerState?.team || 'CT',
              victimTeam: victimState.team,
            });
          }
        }
      }
    }
  }

  return positions;
}

/**
 * Calculate team-level statistics
 */
function calculateTeamStats(parsed: ParsedDemo, playerStats: PlayerStats[]): {
  ct: TeamStats;
  t: TeamStats;
} {
  const ctPlayers = playerStats.filter(p => p.startTeam === 'CT');
  const tPlayers = playerStats.filter(p => p.startTeam === 'T');

  // Count rounds won by each starting team
  let ctRoundsWon = 0;
  let tRoundsWon = 0;

  // Count bomb plants and defuses by starting team
  let ctStarterPlants = 0;
  let ctStarterDefuses = 0;
  let tStarterPlants = 0;
  let tStarterDefuses = 0;

  for (const round of parsed.rounds) {
    const isSecondHalf = round.roundNumber > 12;
    if (isSecondHalf) {
      // Sides swapped: CT side now = T starters, T side now = CT starters
      if (round.winner === 'CT') tRoundsWon++;
      else ctRoundsWon++;
    } else {
      if (round.winner === 'CT') ctRoundsWon++;
      else tRoundsWon++;
    }

    // Count bomb events
    for (const event of round.events) {
      if (event.data.type === 'bomb_planted') {
        const bomb = event.data as BombEvent;
        if (bomb.player) {
          const planterStartTeam = getPlayerStartTeam(bomb.player, parsed);
          if (planterStartTeam === 'CT') ctStarterPlants++;
          else if (planterStartTeam === 'T') tStarterPlants++;
        }
      } else if (event.data.type === 'bomb_defused') {
        const bomb = event.data as BombEvent;
        if (bomb.player) {
          const defuserStartTeam = getPlayerStartTeam(bomb.player, parsed);
          if (defuserStartTeam === 'CT') ctStarterDefuses++;
          else if (defuserStartTeam === 'T') tStarterDefuses++;
        }
      }
    }
  }

  const ctKills = ctPlayers.reduce((sum, p) => sum + p.kills, 0);
  const ctDeaths = ctPlayers.reduce((sum, p) => sum + p.deaths, 0);
  const tKills = tPlayers.reduce((sum, p) => sum + p.kills, 0);
  const tDeaths = tPlayers.reduce((sum, p) => sum + p.deaths, 0);

  const ctAvgEquip = ctPlayers.reduce((sum, p) => sum + p.avgEquipmentValue, 0) / Math.max(ctPlayers.length, 1);
  const tAvgEquip = tPlayers.reduce((sum, p) => sum + p.avgEquipmentValue, 0) / Math.max(tPlayers.length, 1);

  return {
    ct: {
      roundsWon: ctRoundsWon,
      roundsLost: tRoundsWon,
      kills: ctKills,
      deaths: ctDeaths,
      bombPlants: ctStarterPlants,
      bombDefuses: ctStarterDefuses,
      avgEquipmentValue: Math.round(ctAvgEquip),
    },
    t: {
      roundsWon: tRoundsWon,
      roundsLost: ctRoundsWon,
      kills: tKills,
      deaths: tDeaths,
      bombPlants: tStarterPlants,
      bombDefuses: tStarterDefuses,
      avgEquipmentValue: Math.round(tAvgEquip),
    },
  };
}

/**
 * Generate match summary with MVP
 */
function generateMatchSummary(parsed: ParsedDemo, playerStats: PlayerStats[]): MatchSummary {
  const totalRounds = parsed.rounds.length;
  const lastRound = parsed.rounds[parsed.rounds.length - 1];

  // Calculate duration from ticks if not in metadata
  let duration = parsed.metadata.duration;
  if (!duration && lastRound) {
    // Calculate from ticks: endTick / tickRate = seconds
    const tickRate = parsed.header.tickRate || 64;
    duration = lastRound.endTick / tickRate;
  }

  // Calculate MVP based on impact (kills + assists + clutches)
  let mvp = playerStats[0];
  let maxImpact = 0;

  for (const stats of playerStats) {
    const impact = stats.kills * 2 + stats.assists + stats.clutchesWon * 5 - stats.deaths;
    if (impact > maxImpact) {
      maxImpact = impact;
      mvp = stats;
    }
  }

  return {
    totalRounds,
    finalScoreCT: lastRound?.ctScore || 0,
    finalScoreT: lastRound?.tScore || 0,
    duration: duration || 0,
    overtimeRounds: Math.max(0, totalRounds - 24),
    mvp: {
      steamId: mvp.steamId,
      name: mvp.name,
      reason: `${mvp.kills} kills, ${mvp.adr} ADR`,
    },
  };
}

/**
 * Calculate utility statistics for each player
 */
function calculateUtilityStats(parsed: ParsedDemo): Record<string, UtilityStats> {
  const stats: Record<string, UtilityStats> = {};

  // Initialize stats for all players
  for (const player of parsed.players) {
    stats[player.steamId] = {
      flashesThrown: 0,
      enemiesFlashed: 0,
      teammatesFlashed: 0,
      totalEnemyBlindTime: 0,
      totalTeammateBlindTime: 0,
      smokesThrown: 0,
      molliesThrown: 0,
      heGrenadesThrown: 0,
      heDamage: 0,
      mollyDamage: 0,
    };
  }

  // Process each round's events
  for (const round of parsed.rounds) {
    for (const event of round.events) {
      // Track grenade throws
      if (event.data.type === 'grenade_detonate') {
        const nade = event.data as GrenadeDetonateEvent;
        const playerStats = stats[nade.thrower];
        if (playerStats) {
          switch (nade.grenadeType) {
            case 'smoke':
              playerStats.smokesThrown++;
              break;
            case 'flashbang':
              playerStats.flashesThrown++;
              break;
            case 'hegrenade':
              playerStats.heGrenadesThrown++;
              break;
            case 'molotov':
            case 'incendiary':
              playerStats.molliesThrown++;
              break;
          }
        }
      }

      // Track flash blinds
      if (event.data.type === 'player_blind') {
        const blind = event.data as PlayerBlindEvent;
        const attackerStats = stats[blind.attacker];
        if (attackerStats) {
          // Use areTeammates helper which handles side swap correctly
          const sameTeam = areTeammates(blind.attacker, blind.victim, round.roundNumber, parsed);

          if (sameTeam) {
            attackerStats.teammatesFlashed++;
            attackerStats.totalTeammateBlindTime += blind.blindDuration;
          } else {
            attackerStats.enemiesFlashed++;
            attackerStats.totalEnemyBlindTime += blind.blindDuration;
          }
        }
      }

      // Track utility damage (HE and molotov)
      if (event.data.type === 'player_hurt') {
        const hurt = event.data as PlayerHurtEvent;
        const attackerStats = stats[hurt.attacker];
        if (attackerStats) {
          if (hurt.weapon === 'hegrenade') {
            attackerStats.heDamage += hurt.damage;
          } else if (hurt.weapon === 'inferno' || hurt.weapon === 'molotov' || hurt.weapon === 'incgrenade') {
            attackerStats.mollyDamage += hurt.damage;
          }
        }
      }
    }
  }

  return stats;
}

/**
 * Extract grenade positions for heatmap visualization
 */
function extractGrenadePositions(parsed: ParsedDemo): GrenadePosition[] {
  const positions: GrenadePosition[] = [];

  for (const round of parsed.rounds) {
    // Track flash blinds by tick for counting players blinded
    const flashBlindsByTick = new Map<number, { enemies: number; teammates: number }>();

    // First pass: count blinds per flash
    for (const event of round.events) {
      if (event.data.type === 'player_blind') {
        const blind = event.data as PlayerBlindEvent;
        // Use areTeammates helper which handles side swap correctly
        const sameTeam = areTeammates(blind.attacker, blind.victim, round.roundNumber, parsed);

        // Group blinds within 8 ticks (same flash)
        const nearbyTick = Array.from(flashBlindsByTick.keys()).find(
          (t) => Math.abs(t - event.tick) < 8
        );
        const tickKey = nearbyTick || event.tick;

        if (!flashBlindsByTick.has(tickKey)) {
          flashBlindsByTick.set(tickKey, { enemies: 0, teammates: 0 });
        }

        const counts = flashBlindsByTick.get(tickKey)!;
        if (sameTeam) {
          counts.teammates++;
        } else {
          counts.enemies++;
        }
      }
    }

    // Second pass: extract grenade positions
    for (const event of round.events) {
      if (event.data.type === 'grenade_detonate') {
        const nade = event.data as GrenadeDetonateEvent;
        // Use current team for this round (accounts for side swap)
        const throwerTeam = getPlayerCurrentTeam(nade.thrower, round.roundNumber, parsed);

        const position: GrenadePosition = {
          x: nade.position.x,
          y: nade.position.y,
          z: nade.position.z,
          grenadeType: nade.grenadeType,
          thrower: nade.thrower,
          throwerName: nade.throwerName,
          throwerTeam: throwerTeam || 'T',
          round: round.roundNumber,
          tick: event.tick,
        };

        // Add flash-specific data
        if (nade.grenadeType === 'flashbang') {
          const nearbyTick = Array.from(flashBlindsByTick.keys()).find(
            (t) => Math.abs(t - event.tick) < 8
          );
          if (nearbyTick) {
            const counts = flashBlindsByTick.get(nearbyTick)!;
            position.playersBlinded = counts.enemies + counts.teammates;
            position.enemiesBlinded = counts.enemies;
          }
        }

        positions.push(position);
      }
    }
  }

  return positions;
}

/**
 * Extract opening duels (first kill of each round)
 */
function extractOpeningDuels(parsed: ParsedDemo): OpeningDuel[] {
  const duels: OpeningDuel[] = [];

  for (const round of parsed.rounds) {
    // Find first kill event
    const firstKill = round.events.find((e) => e.data.type === 'kill');
    if (!firstKill || firstKill.data.type !== 'kill') continue;

    const kill = firstKill.data as KillEvent;

    // Get positions from tick data
    const tickData = round.ticks.find((t) => t.tick >= firstKill.tick);
    const killerState = tickData?.players.find((p) => p.steamId === kill.attacker);
    const victimState = tickData?.players.find((p) => p.steamId === kill.victim);

    // Use current team for this round (accounts for side swap)
    const killerTeam = getPlayerCurrentTeam(kill.attacker, round.roundNumber, parsed);
    const victimTeam = getPlayerCurrentTeam(kill.victim, round.roundNumber, parsed);

    duels.push({
      round: round.roundNumber,
      tick: firstKill.tick,
      winner: kill.attacker,
      winnerName: kill.attackerName,
      winnerTeam: killerTeam || 'T',
      loser: kill.victim,
      loserName: kill.victimName,
      loserTeam: victimTeam || 'CT',
      weapon: kill.weapon,
      headshot: kill.headshot,
      winnerPosition: killerState?.position || { x: 0, y: 0, z: 0 },
      loserPosition: victimState?.position || { x: 0, y: 0, z: 0 },
    });
  }

  return duels;
}

/**
 * Calculate bomb site statistics
 */
function calculateSiteStats(parsed: ParsedDemo): { A: SiteStats; B: SiteStats } {
  const stats = {
    A: { site: 'A' as const, plants: 0, defuses: 0, explosions: 0, attackWins: 0, defenseWins: 0 },
    B: { site: 'B' as const, plants: 0, defuses: 0, explosions: 0, attackWins: 0, defenseWins: 0 },
  };

  for (const round of parsed.rounds) {
    let plantSite: 'A' | 'B' | null = null;

    for (const event of round.events) {
      if (event.data.type === 'bomb_planted') {
        const bomb = event.data as BombEvent;
        plantSite = bomb.site;
        stats[bomb.site].plants++;
      } else if (event.data.type === 'bomb_defused') {
        const bomb = event.data as BombEvent;
        stats[bomb.site].defuses++;
      } else if (event.data.type === 'bomb_exploded') {
        const bomb = event.data as BombEvent;
        stats[bomb.site].explosions++;
      }
    }

    // Track attack/defense wins for the planted site
    if (plantSite) {
      if (round.winner === 'T') {
        stats[plantSite].attackWins++;
      } else {
        stats[plantSite].defenseWins++;
      }
    }
  }

  return stats;
}
