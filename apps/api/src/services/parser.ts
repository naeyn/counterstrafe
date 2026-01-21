import { parseEvent, parseHeader, parseTicks } from '@laihoe/demoparser2';
import type {
  ParsedDemo,
  ParsedRound,
  TickData,
  PlayerTickState,
  GameEvent,
  Team,
  WinReason,
} from '@cs2-analyzer/shared';

// Tick sample rate - parse every N ticks for performance
const TICK_SAMPLE_RATE = 8;

export async function parseDemo(filePath: string): Promise<ParsedDemo> {
  // Parse header to get basic info
  const header = parseHeader(filePath);
  const tickRate = 64; // CS2 default

  // Parse events to get round information
  const roundStartEvents = parseEvent(filePath, 'round_start');
  const roundEndEvents = parseEvent(filePath, 'round_end');
  const roundFreezeEndEvents = parseEvent(filePath, 'round_freeze_end');

  // Parse player info
  const playerDeathEvents = parseEvent(filePath, 'player_death');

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
    'team_num',
    'player_name',
    'player_steamid',
  ]);

  // Build player list from tick data
  const players: Map<string, { steamId: string; name: string; team: Team; startTeam: Team }> = new Map();

  // Process tick data to extract unique players
  for (const tick of allTicks) {
    const steamId = tick.player_steamid as string;
    const name = tick.player_name as string;
    const teamNum = tick.team_num as number;

    if (steamId && name && !players.has(steamId)) {
      const team: Team = teamNum === 3 ? 'CT' : 'T';
      players.set(steamId, {
        steamId,
        name,
        team,
        startTeam: team,
      });
    }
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

  // Build rounds from events
  const rounds: ParsedRound[] = [];

  for (let i = 0; i < roundStartEvents.length; i++) {
    const roundStart = roundStartEvents[i];
    const roundEnd = roundEndEvents[i];
    const freezeEnd = roundFreezeEndEvents[i];

    if (!roundStart || !roundEnd) continue;

    const startTick = roundStart.tick as number;
    const endTick = roundEnd.tick as number;
    const freezeTimeEndTick = freezeEnd?.tick as number || startTick + (15 * tickRate);

    // Determine winner from round_end event
    const winner: Team = (roundEnd.winner as number) === 3 ? 'CT' : 'T';
    const reason = roundEnd.reason as number;

    let winReason: WinReason;
    switch (reason) {
      case 7: winReason = 'bomb_defused'; break;
      case 8: winReason = 'time_ran_out'; break;
      case 1: winReason = 'bomb_exploded'; break;
      default: winReason = 'elimination'; break;
    }

    // Filter ticks for this round and sample them
    const roundTicks = allTicks.filter(
      (t: Record<string, unknown>) =>
        (t.tick as number) >= startTick &&
        (t.tick as number) <= endTick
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

      const playerStates: PlayerTickState[] = tickPlayers.map((p: Record<string, unknown>) => ({
        steamId: p.player_steamid as string,
        name: p.player_name as string,
        team: (p.team_num as number) === 3 ? 'CT' : 'T',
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
        isFlashed: Math.min(255, Math.round((p.flash_duration as number || 0) * 255)),
        money: p.current_equip_value as number || 0,
        hasDefuser: p.has_defuser as boolean || false,
        hasBomb: false, // Will need to track from events
      }));

      sampledTicks.push({
        tick: tickNum,
        players: playerStates,
        grenades: [], // Will add grenade parsing later
      });
    }

    // Filter events for this round
    const roundEvents = killEvents.filter(
      (e) => e.tick >= startTick && e.tick <= endTick
    );

    rounds.push({
      roundNumber: i + 1,
      startTick,
      endTick,
      freezeTimeEndTick,
      winner,
      winReason,
      ctScore: i + 1 <= roundEndEvents.length ?
        (roundEndEvents.slice(0, i + 1).filter((e: Record<string, unknown>) => e.winner === 3).length) : 0,
      tScore: i + 1 <= roundEndEvents.length ?
        (roundEndEvents.slice(0, i + 1).filter((e: Record<string, unknown>) => e.winner === 2).length) : 0,
      ticks: sampledTicks,
      events: roundEvents,
    });
  }

  // Extract map name from file path or events
  const mapNameMatch = filePath.match(/de_\w+/);
  const mapName = mapNameMatch ? mapNameMatch[0] : 'unknown';

  return {
    metadata: {
      mapName,
      duration: header.playback_time,
      tickRate,
      serverName: header.server_name || 'Unknown Server',
      date: new Date().toISOString(),
    },
    players: Array.from(players.values()),
    rounds,
    header: {
      totalTicks: header.playback_ticks,
      tickRate,
    },
  };
}
