import { parseEvent, parseHeader, parseTicks, parseGrenades } from '@laihoe/demoparser2';
import type {
  ParsedDemo,
  ParsedRound,
  TickData,
  PlayerTickState,
  GameEvent,
  Team,
  WinReason,
  GrenadeState,
  GrenadeType,
} from '@counterstrafe/shared';

// Tick sample rate - parse every N ticks for performance
const TICK_SAMPLE_RATE = 8;

export async function parseDemo(filePath: string): Promise<ParsedDemo> {
  console.log('Parsing demo:', filePath);

  // Parse header to get basic info
  const header = parseHeader(filePath);
  const tickRate = 64; // CS2 default

  console.log('Header:', JSON.stringify(header, null, 2));

  // Parse events to get round information
  const roundStartEvents = parseEvent(filePath, 'round_start');
  const roundEndEvents = parseEvent(filePath, 'round_end');
  const roundFreezeEndEvents = parseEvent(filePath, 'round_freeze_end');

  console.log(`Found ${roundStartEvents.length} round_start events`);
  console.log(`Found ${roundEndEvents.length} round_end events`);

  // Parse player death events
  const playerDeathEvents = parseEvent(filePath, 'player_death');

  // Parse player hurt events for damage tracking
  const playerHurtEvents = parseEvent(filePath, 'player_hurt');
  console.log(`Found ${playerHurtEvents.length} player_hurt events`);

  // Parse bomb events
  const bombPlantEvents = parseEvent(filePath, 'bomb_planted');
  const bombDefuseEvents = parseEvent(filePath, 'bomb_defused');
  const bombExplodeEvents = parseEvent(filePath, 'bomb_exploded');
  console.log(`Found ${bombPlantEvents.length} bomb plants, ${bombDefuseEvents.length} defuses, ${bombExplodeEvents.length} explosions`);

  // Parse grenade events for utility analysis
  const smokeDetonateEvents = parseEvent(filePath, 'smokegrenade_detonate');
  const smokeExpiredEvents = parseEvent(filePath, 'smokegrenade_expired');
  const flashEvents = parseEvent(filePath, 'flashbang_detonate');
  const heEvents = parseEvent(filePath, 'hegrenade_detonate');
  const infernoStartEvents = parseEvent(filePath, 'inferno_startburn');
  const infernoExpireEvents = parseEvent(filePath, 'inferno_expire');
  const playerBlindEvents = parseEvent(filePath, 'player_blind');
  console.log(`Found ${smokeDetonateEvents.length} smokes, ${flashEvents.length} flashes, ${heEvents.length} HEs, ${infernoStartEvents.length} molotovs, ${playerBlindEvents.length} player blinds`);

  // Build active effects map (smokes and fires that persist over time)
  interface ActiveEffect {
    type: 'smoke' | 'molotov';
    x: number;
    y: number;
    z: number;
    thrower: string;
    startTick: number;
    endTick: number;
    entityId: number;
  }

  const activeEffects: ActiveEffect[] = [];

  // Track smokes (last ~18 seconds = ~1152 ticks at 64 tick)
  for (const smoke of smokeDetonateEvents) {
    const startTick = smoke.tick as number;
    const entityId = smoke.entityid as number;
    // Find matching expire event
    const expireEvent = smokeExpiredEvents.find((e: Record<string, unknown>) =>
      (e.entityid as number) === entityId && (e.tick as number) > startTick
    );
    const endTick = expireEvent ? (expireEvent.tick as number) : startTick + 1152; // ~18 seconds default

    activeEffects.push({
      type: 'smoke',
      x: smoke.x as number || 0,
      y: smoke.y as number || 0,
      z: smoke.z as number || 0,
      thrower: smoke.user_steamid as string || '',
      startTick,
      endTick,
      entityId,
    });
  }

  // Track infernos/fires (last ~7 seconds = ~448 ticks at 64 tick)
  for (const inferno of infernoStartEvents) {
    const startTick = inferno.tick as number;
    const entityId = inferno.entityid as number;
    // Find matching expire event
    const expireEvent = infernoExpireEvents.find((e: Record<string, unknown>) =>
      (e.entityid as number) === entityId && (e.tick as number) > startTick
    );
    const endTick = expireEvent ? (expireEvent.tick as number) : startTick + 448; // ~7 seconds default

    activeEffects.push({
      type: 'molotov',
      x: inferno.x as number || 0,
      y: inferno.y as number || 0,
      z: inferno.z as number || 0,
      thrower: inferno.user_steamid as string || '',
      startTick,
      endTick,
      entityId,
    });
  }

  console.log(`Built ${activeEffects.length} active effects (smokes + fires)`);

  // Build map of grenade entity ID -> detonation tick
  // This lets us stop showing flying grenades after they detonate
  const grenadeDetonationTicks = new Map<number, number>();

  for (const e of smokeDetonateEvents) {
    grenadeDetonationTicks.set(e.entityid as number, e.tick as number);
  }
  for (const e of flashEvents) {
    grenadeDetonationTicks.set(e.entityid as number, e.tick as number);
  }
  for (const e of heEvents) {
    grenadeDetonationTicks.set(e.entityid as number, e.tick as number);
  }
  for (const e of infernoStartEvents) {
    grenadeDetonationTicks.set(e.entityid as number, e.tick as number);
  }

  console.log(`Tracked ${grenadeDetonationTicks.size} grenade detonations`);

  // Get all ticks for player data
  const allTicks = parseTicks(filePath, [
    'X', 'Y', 'Z',
    'pitch', 'yaw',
    'health', 'armor_value',
    'active_weapon_name',
    'is_alive',
    'flash_duration',
    'current_equip_value',
    'has_defuser',
    'has_helmet',
    'team_num',
    'player_name',
    'player_steamid',
    // Weapon inventory fields
    'inventory',
  ]);

  console.log(`Parsed ${allTicks.length} tick records`);

  // Parse grenade projectile data
  const allGrenades = parseGrenades(filePath);
  const grenadesWithPositions = allGrenades.filter((g: Record<string, unknown>) => g.x !== null);
  console.log(`Parsed ${grenadesWithPositions.length} grenade positions`);

  // Maximum flight time in ticks for each grenade type (at 64 tick rate)
  // These are fallbacks when we can't match entity IDs to detonation events
  // Smoke has no limit - it will show until ground effect appears
  const MAX_FLIGHT_TICKS: Record<string, number> = {
    smoke: Infinity, // No limit - transitions to ground effect on detonation
    flashbang: 192,  // ~3 seconds
    hegrenade: 192,  // ~3 seconds
    molotov: 192,    // ~3 seconds
    decoy: 256,      // ~4 seconds
  };

  // Track first tick each grenade entity appears (for flight time calculation)
  const grenadeFirstTick = new Map<number, number>();

  // Group grenades by tick for efficient lookup
  const grenadesByTick = new Map<number, Array<{
    entityId: number;
    type: GrenadeType;
    thrower: string;
    throwerName: string;
    x: number;
    y: number;
    z: number;
  }>>();

  for (const g of grenadesWithPositions) {
    const tick = g.tick as number;
    const entityId = g.grenade_entity_id as number;

    // Track first appearance
    if (!grenadeFirstTick.has(entityId)) {
      grenadeFirstTick.set(entityId, tick);
    }

    if (!grenadesByTick.has(tick)) {
      grenadesByTick.set(tick, []);
    }

    // Map grenade type from demoparser2 format
    let grenadeType: GrenadeType = 'decoy';
    const rawType = g.grenade_type as string;
    if (rawType.includes('Smoke')) grenadeType = 'smoke';
    else if (rawType.includes('Flash')) grenadeType = 'flashbang';
    else if (rawType.includes('HE')) grenadeType = 'hegrenade';
    else if (rawType.includes('Molotov') || rawType.includes('Incendiary')) grenadeType = 'molotov';
    else if (rawType.includes('Decoy')) grenadeType = 'decoy';

    grenadesByTick.get(tick)!.push({
      entityId,
      type: grenadeType,
      thrower: g.steamid as string || '',
      throwerName: g.name as string || '',
      x: g.x as number,
      y: g.y as number,
      z: g.z as number,
    });
  }

  // Parse kill events for game events
  const killEvents: GameEvent[] = playerDeathEvents.map((event: Record<string, unknown>) => ({
    tick: event.tick as number,
    type: 'kill' as const,
    data: {
      type: 'kill' as const,
      attacker: event.attacker_steamid as string,
      attackerName: event.attacker_name as string,
      victim: event.user_steamid as string,
      victimName: event.user_name as string,
      assister: event.assister_steamid as string || undefined,
      assisterName: event.assister_name as string || undefined,
      assistedFlash: event.assistedflash as boolean || false,
      weapon: event.weapon as string,
      headshot: event.headshot as boolean,
      penetrated: event.penetrated as boolean,
      attackerBlind: event.attackerblind as boolean,
      noScope: event.noscope as boolean,
      throughSmoke: event.thrusmoke as boolean,
      position: {
        x: event.user_X as number || 0,
        y: event.user_Y as number || 0,
        z: event.user_Z as number || 0,
      },
    },
  }));

  // Parse damage events
  const damageEvents: GameEvent[] = playerHurtEvents.map((event: Record<string, unknown>) => ({
    tick: event.tick as number,
    type: 'player_hurt' as const,
    data: {
      type: 'player_hurt' as const,
      attacker: event.attacker_steamid as string || '',
      attackerName: event.attacker_name as string || '',
      victim: event.user_steamid as string || '',
      victimName: event.user_name as string || '',
      damage: event.dmg_health as number || 0,
      damageArmor: event.dmg_armor as number || 0,
      weapon: event.weapon as string || '',
      hitgroup: event.hitgroup as number || 0,
    },
  }));

  // Parse flash blind events
  const blindEvents: GameEvent[] = playerBlindEvents.map((event: Record<string, unknown>) => ({
    tick: event.tick as number,
    type: 'player_blind' as const,
    data: {
      type: 'player_blind' as const,
      attacker: event.attacker_steamid as string || '',
      attackerName: event.attacker_name as string || '',
      victim: event.user_steamid as string || '',
      victimName: event.user_name as string || '',
      blindDuration: event.blind_duration as number || 0,
    },
  }));

  // Parse grenade detonation events
  const grenadeEvents: GameEvent[] = [
    ...smokeDetonateEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'grenade_detonate' as const,
      data: {
        type: 'grenade_detonate' as const,
        grenadeType: 'smoke' as const,
        thrower: event.user_steamid as string || '',
        throwerName: event.user_name as string || '',
        position: {
          x: event.x as number || 0,
          y: event.y as number || 0,
          z: event.z as number || 0,
        },
      },
    })),
    ...flashEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'grenade_detonate' as const,
      data: {
        type: 'grenade_detonate' as const,
        grenadeType: 'flashbang' as const,
        thrower: event.user_steamid as string || '',
        throwerName: event.user_name as string || '',
        position: {
          x: event.x as number || 0,
          y: event.y as number || 0,
          z: event.z as number || 0,
        },
      },
    })),
    ...heEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'grenade_detonate' as const,
      data: {
        type: 'grenade_detonate' as const,
        grenadeType: 'hegrenade' as const,
        thrower: event.user_steamid as string || '',
        throwerName: event.user_name as string || '',
        position: {
          x: event.x as number || 0,
          y: event.y as number || 0,
          z: event.z as number || 0,
        },
      },
    })),
    ...infernoStartEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'grenade_detonate' as const,
      data: {
        type: 'grenade_detonate' as const,
        grenadeType: 'molotov' as const,
        thrower: event.user_steamid as string || '',
        throwerName: event.user_name as string || '',
        position: {
          x: event.x as number || 0,
          y: event.y as number || 0,
          z: event.z as number || 0,
        },
      },
    })),
  ];

  // Parse bomb plant events with site detection
  const bombEvents: GameEvent[] = [
    ...bombPlantEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'bomb_planted' as const,
      data: {
        type: 'bomb_planted' as const,
        player: event.user_steamid as string || '',
        playerName: event.user_name as string || '',
        site: (event.site as number) === 0 ? 'A' as const : 'B' as const,
        position: {
          x: event.user_X as number || 0,
          y: event.user_Y as number || 0,
          z: event.user_Z as number || 0,
        },
      },
    })),
    ...bombDefuseEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'bomb_defused' as const,
      data: {
        type: 'bomb_defused' as const,
        player: event.user_steamid as string || '',
        playerName: event.user_name as string || '',
        site: (event.site as number) === 0 ? 'A' as const : 'B' as const,
        position: {
          x: event.user_X as number || 0,
          y: event.user_Y as number || 0,
          z: event.user_Z as number || 0,
        },
      },
    })),
    ...bombExplodeEvents.map((event: Record<string, unknown>) => ({
      tick: event.tick as number,
      type: 'bomb_exploded' as const,
      data: {
        type: 'bomb_exploded' as const,
        site: (event.site as number) === 0 ? 'A' as const : 'B' as const,
        position: {
          x: event.user_X as number || 0,
          y: event.user_Y as number || 0,
          z: event.user_Z as number || 0,
        },
      },
    })),
  ];

  // Combine all events
  const allGameEvents: GameEvent[] = [...killEvents, ...damageEvents, ...blindEvents, ...grenadeEvents, ...bombEvents].sort((a, b) => a.tick - b.tick);

  // Sort events by tick
  const sortedRoundStarts = [...roundStartEvents].sort((a, b) => (a.tick as number) - (b.tick as number));
  const sortedRoundEnds = [...roundEndEvents].sort((a, b) => (a.tick as number) - (b.tick as number));
  const sortedFreezeEnds = [...roundFreezeEndEvents].sort((a, b) => (a.tick as number) - (b.tick as number));

  // Detect knife round by checking for team swap after first round
  // In FACEIT matches, knife round winner chooses side, then teams swap
  let knifeRoundEndTick = 0;
  let firstCompetitiveRoundStartTick = 0;

  // Find the first two valid rounds
  const validRounds: { startTick: number; endTick: number; freezeEndTick: number }[] = [];
  const tempRoundEnds = [...sortedRoundEnds];

  for (let i = 0; i < sortedRoundStarts.length && validRounds.length < 2; i++) {
    const roundStart = sortedRoundStarts[i];
    const startTick = roundStart.tick as number;
    const roundEnd = tempRoundEnds.find((e) => (e.tick as number) > startTick);
    if (roundEnd) {
      const endTick = roundEnd.tick as number;
      if (endTick - startTick >= 100) {
        const freezeEnd = sortedFreezeEnds.find(
          (e) => (e.tick as number) > startTick && (e.tick as number) < endTick
        );
        validRounds.push({
          startTick,
          endTick,
          freezeEndTick: freezeEnd?.tick as number || startTick + (15 * tickRate),
        });
        // Remove this round_end so we find the next one
        const endIndex = tempRoundEnds.indexOf(roundEnd);
        if (endIndex > -1) tempRoundEnds.splice(endIndex, 1);
      }
    }
  }

  // Check if teams swap between round 1 and round 2 (knife round detection)
  let hasKnifeRound = false;
  if (validRounds.length >= 2) {
    // Sample a player's team at end of round 1 and start of round 2
    const round1EndTick = validRounds[0].endTick;
    const round2StartTick = validRounds[1].freezeEndTick;

    // Find a player at both ticks and check if team changed
    const playersAtRound1End = new Map<string, number>();
    const playersAtRound2Start = new Map<string, number>();

    for (const tick of allTicks) {
      const tickNum = tick.tick as number;
      const steamId = tick.player_steamid as string;
      const teamNum = tick.team_num as number;

      if (!steamId || (teamNum !== 2 && teamNum !== 3)) continue;

      // Check within 200 ticks of round 1 end
      if (Math.abs(tickNum - round1EndTick) < 200 && !playersAtRound1End.has(steamId)) {
        playersAtRound1End.set(steamId, teamNum);
      }
      // Check within 200 ticks of round 2 start
      if (Math.abs(tickNum - round2StartTick) < 200 && !playersAtRound2Start.has(steamId)) {
        playersAtRound2Start.set(steamId, teamNum);
      }
    }

    // Check if any player's team changed (indicating knife round side swap)
    for (const [steamId, team1] of playersAtRound1End) {
      const team2 = playersAtRound2Start.get(steamId);
      if (team2 && team1 !== team2) {
        hasKnifeRound = true;
        console.log(`Knife round detected: player ${steamId} changed from team ${team1} to ${team2}`);
        break;
      }
    }
  }

  if (hasKnifeRound && validRounds.length >= 2) {
    knifeRoundEndTick = validRounds[0].endTick;
    firstCompetitiveRoundStartTick = validRounds[1].freezeEndTick;
    console.log(`Skipping knife round (ended at tick ${knifeRoundEndTick}), first competitive round at tick ${firstCompetitiveRoundStartTick}`);
  } else if (validRounds.length >= 1) {
    firstCompetitiveRoundStartTick = validRounds[0].freezeEndTick;
    console.log(`No knife round detected, first competitive round at tick ${firstCompetitiveRoundStartTick}`);
  }

  // Build player list from tick data AFTER first competitive round starts (not from knife round)
  // This ensures we get correct starting team assignments
  const players: Map<string, { steamId: string; name: string; team: Team; startTeam: Team }> = new Map();

  for (const tick of allTicks) {
    const tickNum = tick.tick as number;
    // Only use ticks from the first competitive round to determine starting teams
    if (tickNum < firstCompetitiveRoundStartTick) continue;
    // Stop looking after a reasonable window (first 5 seconds of round)
    if (tickNum > firstCompetitiveRoundStartTick + (5 * tickRate)) break;

    const steamId = tick.player_steamid as string;
    const name = tick.player_name as string;
    const teamNum = tick.team_num as number;

    if (steamId && name && !players.has(steamId) && (teamNum === 2 || teamNum === 3)) {
      const team: Team = teamNum === 3 ? 'CT' : 'T';
      players.set(steamId, {
        steamId,
        name,
        team,
        startTeam: team,
      });
      console.log(`Player ${name} (${steamId}) starting team: ${team} (from tick ${tickNum})`);
    }
  }

  console.log(`Found ${players.size} players from first competitive round ticks`);

  // Build rounds by matching round_start with the next round_end
  const rounds: ParsedRound[] = [];

  // Track team scores (not side scores)
  // Team 1 starts on CT side, Team 2 starts on T side
  // After round 12 (halftime in MR12), teams swap sides
  let team1Score = 0; // Team that started CT
  let team2Score = 0; // Team that started T
  let lastProcessedEndTick = 0; // Track last round's end to skip overlapping starts

  for (let i = 0; i < sortedRoundStarts.length; i++) {
    const roundStart = sortedRoundStarts[i];
    const startTick = roundStart.tick as number;

    // Skip round_starts that fall within a previously processed round
    if (startTick < lastProcessedEndTick) {
      console.log(`Skipping overlapping round_start at tick ${startTick} (previous round ended at ${lastProcessedEndTick})`);
      continue;
    }

    // Find the matching round_end (the first one after this round_start)
    const roundEnd = sortedRoundEnds.find((e) => (e.tick as number) > startTick);
    if (!roundEnd) {
      console.log(`No round_end found for round starting at tick ${startTick}`);
      continue;
    }

    const endTick = roundEnd.tick as number;

    // Skip warmup rounds (very short or no meaningful end)
    if (endTick - startTick < 100) {
      console.log(`Skipping warmup round ${i + 1}: too short (${endTick - startTick} ticks)`);
      continue;
    }

    // Skip knife round if detected
    if (hasKnifeRound && endTick === knifeRoundEndTick) {
      console.log(`Skipping knife round (ticks ${startTick}-${endTick})`);
      // Remove this round_end so it doesn't match again
      const endIndex = sortedRoundEnds.indexOf(roundEnd);
      if (endIndex > -1) {
        sortedRoundEnds.splice(endIndex, 1);
      }
      lastProcessedEndTick = endTick;
      continue;
    }

    // Find freeze time end
    const freezeEnd = sortedFreezeEnds.find(
      (e) => (e.tick as number) > startTick && (e.tick as number) < endTick
    );
    const freezeTimeEndTick = freezeEnd?.tick as number || startTick + (15 * tickRate);

    // Determine winner from round_end event
    // winner can be a string ("CT", "T") or a number (2=T, 3=CT)
    const winnerRaw = roundEnd.winner;
    let winner: Team;
    if (typeof winnerRaw === 'string') {
      winner = winnerRaw === 'CT' ? 'CT' : 'T';
    } else {
      winner = winnerRaw === 3 ? 'CT' : 'T';
    }

    // Update team scores (accounting for halftime swap at round 12)
    // In MR12 format: rounds 1-12 are first half, 13+ are second half
    const currentRoundNum = rounds.length + 1;
    const isSecondHalf = currentRoundNum > 12;

    // First half: CT side = Team 1, T side = Team 2
    // Second half: CT side = Team 2, T side = Team 1 (swapped)
    if (!isSecondHalf) {
      // First half
      if (winner === 'CT') {
        team1Score++;
      } else {
        team2Score++;
      }
    } else {
      // Second half (sides swapped)
      if (winner === 'CT') {
        team2Score++; // CT is now Team 2
      } else {
        team1Score++; // T is now Team 1
      }
    }

    // Check if match should end (first to 13 in regulation)
    const maxScore = Math.max(team1Score, team2Score);
    if (maxScore >= 13) {
      console.log(`Match ended: Team1 ${team1Score} - Team2 ${team2Score}`);
    }

    // Parse win reason - can be string or number
    const reasonRaw = roundEnd.reason;
    let winReason: WinReason;
    if (typeof reasonRaw === 'string') {
      switch (reasonRaw) {
        case 'bomb_defused': winReason = 'bomb_defused'; break;
        case 'bomb_exploded': winReason = 'bomb_exploded'; break;
        case 'time_ran_out':
        case 'target_saved': winReason = 'time_ran_out'; break;
        case 't_killed':
        case 'ct_killed':
        default: winReason = 'elimination'; break;
      }
    } else {
      switch (reasonRaw) {
        case 7: winReason = 'bomb_defused'; break;
        case 8: winReason = 'time_ran_out'; break;
        case 1: winReason = 'bomb_exploded'; break;
        default: winReason = 'elimination'; break;
      }
    }

    // Filter ticks for this round
    const roundTicks = allTicks.filter(
      (t: Record<string, unknown>) => {
        const tickNum = t.tick as number;
        return tickNum >= freezeTimeEndTick && tickNum <= endTick;
      }
    );

    // Group ticks by tick number
    const ticksByNumber = new Map<number, Record<string, unknown>[]>();
    for (const t of roundTicks) {
      const tickNum = t.tick as number;
      if (!ticksByNumber.has(tickNum)) {
        ticksByNumber.set(tickNum, []);
      }
      ticksByNumber.get(tickNum)!.push(t);
    }

    // Sample every TICK_SAMPLE_RATE ticks
    const sampledTicks: TickData[] = [];
    const sortedTickNumbers = Array.from(ticksByNumber.keys()).sort((a, b) => a - b);

    for (let j = 0; j < sortedTickNumbers.length; j += TICK_SAMPLE_RATE) {
      const tickNum = sortedTickNumbers[j];
      const tickPlayers = ticksByNumber.get(tickNum) || [];

      const playerStates: PlayerTickState[] = tickPlayers
        .filter((p: Record<string, unknown>) => {
          const teamNum = p.team_num as number;
          return teamNum === 2 || teamNum === 3; // Only T (2) and CT (3)
        })
        .map((p: Record<string, unknown>) => {
          // Parse inventory if available (can be array or null)
          // Inventory returns display names like "AK-47", "USP-S", "High Explosive Grenade"
          let inventory: string[] | undefined;
          const rawInventory = p.inventory;
          if (Array.isArray(rawInventory) && rawInventory.length > 0) {
            inventory = rawInventory
              .map((w: unknown) => normalizeWeaponName(String(w)))
              .filter((w: string) => w && w !== 'null' && w !== '');
          }

          return {
            steamId: p.player_steamid as string,
            name: p.player_name as string,
            team: (p.team_num as number) === 3 ? 'CT' as Team : 'T' as Team,
            position: {
              x: p.X as number,
              y: p.Y as number,
              z: p.Z as number,
            },
            viewAngle: p.yaw as number,
            health: p.health as number,
            armor: p.armor_value as number,
            weapon: (p.active_weapon_name as string)?.replace('weapon_', '') || 'knife',
            isAlive: p.is_alive as boolean,
            // flash_duration is in seconds (0-5+). Scale so 2+ seconds = fully flashed (255)
            isFlashed: Math.min(255, Math.round((p.flash_duration as number || 0) * 127.5)),
            money: p.current_equip_value as number || 0,
            hasDefuser: p.has_defuser as boolean || false,
            hasBomb: false,
            hasHelmet: p.has_helmet as boolean || false,
            inventory,
          };
        });

      // Get grenades for this tick (check nearby ticks due to sampling)
      // Only show flying grenades BEFORE they detonate or exceed max flight time
      const tickGrenades: GrenadeState[] = [];
      for (let gTick = tickNum - TICK_SAMPLE_RATE; gTick <= tickNum + TICK_SAMPLE_RATE; gTick++) {
        const grenadesAtTick = grenadesByTick.get(gTick);
        if (grenadesAtTick) {
          for (const g of grenadesAtTick) {
            // Get when this grenade was first seen (thrown)
            const firstTick = grenadeFirstTick.get(g.entityId);

            // Check if grenade has already detonated (by entity ID match)
            // Only trust detonation if it's AFTER the grenade was thrown
            const detonationTick = grenadeDetonationTicks.get(g.entityId);
            if (detonationTick !== undefined && firstTick !== undefined &&
                detonationTick > firstTick && tickNum >= detonationTick) {
              // Grenade has detonated - don't show as flying
              continue;
            }

            // Fallback: check if grenade has exceeded max flight time
            const maxFlight = MAX_FLIGHT_TICKS[g.type] || 192;
            if (firstTick !== undefined && tickNum > firstTick + maxFlight) {
              // Grenade has exceeded max flight time - assume it landed
              continue;
            }

            // Avoid duplicates by entity ID
            if (!tickGrenades.some(tg => tg.id === String(g.entityId))) {
              // Find thrower's team from players
              const throwerTeam = players.get(g.thrower)?.team || 'T';
              tickGrenades.push({
                id: String(g.entityId),
                type: g.type,
                position: { x: g.x, y: g.y, z: g.z },
                thrower: g.thrower,
                team: throwerTeam,
                isActive: true,
                startTick: gTick,
              });
            }
          }
        }
      }

      // Add active effects (deployed smokes and fires) for this tick
      for (const effect of activeEffects) {
        if (tickNum >= effect.startTick && tickNum <= effect.endTick) {
          // Use a unique ID for effects (prefix with 'effect_')
          const effectId = `effect_${effect.entityId}`;
          if (!tickGrenades.some(tg => tg.id === effectId)) {
            const throwerTeam = players.get(effect.thrower)?.team || 'T';
            tickGrenades.push({
              id: effectId,
              type: effect.type,
              position: { x: effect.x, y: effect.y, z: effect.z },
              thrower: effect.thrower,
              team: throwerTeam,
              isActive: true,
              startTick: effect.startTick,
              endTick: effect.endTick,
            });
          }
        }
      }

      if (playerStates.length > 0) {
        sampledTicks.push({
          tick: tickNum,
          players: playerStates,
          grenades: tickGrenades,
        });
      }
    }

    // Filter events for this round
    const roundEvents = allGameEvents.filter(
      (e) => e.tick >= startTick && e.tick <= endTick
    );

    const roundNumber = rounds.length + 1;
    console.log(`Round ${roundNumber}: ticks ${startTick}-${endTick}, ${sampledTicks.length} sampled ticks, winner: ${winner}, score: ${team1Score}-${team2Score}`);

    rounds.push({
      roundNumber,
      startTick,
      endTick,
      freezeTimeEndTick,
      winner,
      winReason,
      // Store team scores (team1 = started CT, team2 = started T)
      ctScore: team1Score,
      tScore: team2Score,
      ticks: sampledTicks,
      events: roundEvents,
    });

    // Remove this round_end from the list so it doesn't match again
    const endIndex = sortedRoundEnds.indexOf(roundEnd);
    if (endIndex > -1) {
      sortedRoundEnds.splice(endIndex, 1);
    }

    // Update last processed end tick to skip overlapping round_starts
    lastProcessedEndTick = endTick;

    // Stop parsing if match is over (first to 13 wins, or 12-12 goes to OT)
    if (team1Score >= 13 || team2Score >= 13) {
      console.log(`Match complete: ${team1Score}-${team2Score}`);
      break;
    }
  }

  // Get map name from header or file path
  let mapName = header.map_name || '';
  if (!mapName || mapName === '') {
    const mapNameMatch = filePath.match(/de_\w+/);
    mapName = mapNameMatch ? mapNameMatch[0] : 'unknown';
  }

  console.log(`Parsed ${rounds.length} rounds, map: ${mapName}`);

  return {
    metadata: {
      mapName,
      duration: header.playback_time,
      tickRate,
      serverName: header.server_name || 'Unknown Server',
      date: new Date().toISOString(),
      // Try to extract team names from player names
      ctTeamName: extractTeamName(Array.from(players.values()).filter(p => p.startTeam === 'CT').map(p => p.name)),
      tTeamName: extractTeamName(Array.from(players.values()).filter(p => p.startTeam === 'T').map(p => p.name)),
    },
    players: Array.from(players.values()),
    rounds,
    header: {
      totalTicks: header.playback_ticks,
      tickRate,
    },
  };
}

/**
 * Normalize weapon display names to internal names
 * Converts "High Explosive Grenade" -> "hegrenade", "AK-47" -> "ak47", etc.
 */
function normalizeWeaponName(displayName: string): string {
  const nameMap: Record<string, string> = {
    // Rifles
    'AK-47': 'ak47',
    'M4A4': 'm4a1',
    'M4A1-S': 'm4a1_silencer',
    'AWP': 'awp',
    'SG 553': 'sg556',
    'AUG': 'aug',
    'SSG 08': 'ssg08',
    'SCAR-20': 'scar20',
    'G3SG1': 'g3sg1',
    'FAMAS': 'famas',
    'Galil AR': 'galilar',
    // SMGs
    'MAC-10': 'mac10',
    'MP9': 'mp9',
    'MP7': 'mp7',
    'MP5-SD': 'mp5sd',
    'UMP-45': 'ump45',
    'P90': 'p90',
    'PP-Bizon': 'bizon',
    // Shotguns
    'Nova': 'nova',
    'XM1014': 'xm1014',
    'MAG-7': 'mag7',
    'Sawed-Off': 'sawedoff',
    // Machine guns
    'Negev': 'negev',
    'M249': 'm249',
    // Pistols
    'Glock-18': 'glock',
    'USP-S': 'usp_silencer',
    'P2000': 'hkp2000',
    'P250': 'p250',
    'Tec-9': 'tec9',
    'Five-SeveN': 'fiveseven',
    'CZ75-Auto': 'cz75a',
    'Desert Eagle': 'deagle',
    'R8 Revolver': 'revolver',
    'Dual Berettas': 'elite',
    // Grenades
    'Smoke Grenade': 'smokegrenade',
    'Flashbang': 'flashbang',
    'High Explosive Grenade': 'hegrenade',
    'HE Grenade': 'hegrenade',
    'Incendiary Grenade': 'incgrenade',
    'Molotov': 'molotov',
    'Decoy Grenade': 'decoy',
    'Decoy': 'decoy',
    // Equipment
    'C4 Explosive': 'c4',
    'Zeus x27': 'taser',
    // Knives (keep display name but lowercase)
    'Knife': 'knife',
  };

  // Check for exact match first
  if (nameMap[displayName]) {
    return nameMap[displayName];
  }

  // Handle knife variants (Butterfly Knife, Karambit, etc.)
  if (displayName.toLowerCase().includes('knife') ||
      displayName.toLowerCase().includes('karambit') ||
      displayName.toLowerCase().includes('bayonet') ||
      displayName.toLowerCase().includes('bowie') ||
      displayName.toLowerCase().includes('falchion') ||
      displayName.toLowerCase().includes('gut') ||
      displayName.toLowerCase().includes('huntsman') ||
      displayName.toLowerCase().includes('navaja') ||
      displayName.toLowerCase().includes('paracord') ||
      displayName.toLowerCase().includes('skeleton') ||
      displayName.toLowerCase().includes('stiletto') ||
      displayName.toLowerCase().includes('survival') ||
      displayName.toLowerCase().includes('talon') ||
      displayName.toLowerCase().includes('ursus') ||
      displayName.toLowerCase().includes('nomad') ||
      displayName.toLowerCase().includes('classic') ||
      displayName.toLowerCase().includes('kukri') ||
      displayName.toLowerCase().includes('flip') ||
      displayName.toLowerCase().includes('daggers')) {
    return 'knife';
  }

  // Fallback: convert to lowercase and replace spaces/hyphens
  return displayName.toLowerCase().replace(/[\s-]+/g, '_').replace('weapon_', '');
}

/**
 * Extract team name from player names.
 * Uses the first player's name as fallback: "team_PlayerName"
 */
function extractTeamName(playerNames: string[]): string | undefined {
  if (playerNames.length === 0) return undefined;

  // Use first player's name as the team identifier
  const firstPlayer = playerNames[0];
  return `team_${firstPlayer}`;
}
