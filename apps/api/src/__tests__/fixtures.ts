import type { ParsedDemo, GameEvent, PlayerTickState } from '@counterstrafe/shared';

const basePlayers: PlayerTickState[] = [
  {
    steamId: 'steam-ct',
    name: 'CT Player',
    team: 'CT',
    position: { x: 100, y: 100, z: 0 },
    viewAngle: 90,
    health: 100,
    armor: 100,
    weapon: 'm4a1',
    isAlive: true,
    isFlashed: 0,
    money: 4200,
    hasDefuser: true,
    hasBomb: false,
    hasHelmet: true,
    inventory: ['m4a1', 'flashbang'],
  },
  {
    steamId: 'steam-t',
    name: 'T Player',
    team: 'T',
    position: { x: 200, y: 200, z: 0 },
    viewAngle: 270,
    health: 100,
    armor: 0,
    weapon: 'ak47',
    isAlive: true,
    isFlashed: 0,
    money: 3700,
    hasDefuser: false,
    hasBomb: true,
    hasHelmet: false,
    inventory: ['ak47', 'hegrenade'],
  },
];

export function createParsedDemoFixture(): ParsedDemo {
  const killEvent: GameEvent = {
    tick: 16,
    type: 'kill',
    data: {
      type: 'kill',
      attacker: 'steam-ct',
      attackerName: 'CT Player',
      victim: 'steam-t',
      victimName: 'T Player',
      weapon: 'm4a1',
      headshot: true,
      penetrated: false,
      attackerBlind: false,
      noScope: false,
      throughSmoke: false,
      position: { x: 150, y: 150, z: 0 },
    },
  };

  const hurtEvent: GameEvent = {
    tick: 12,
    type: 'player_hurt',
    data: {
      type: 'player_hurt',
      attacker: 'steam-ct',
      attackerName: 'CT Player',
      victim: 'steam-t',
      victimName: 'T Player',
      damage: 45,
      damageArmor: 0,
      weapon: 'm4a1',
      hitgroup: 1,
    },
  };

  return {
    metadata: {
      mapName: 'unknown',
      duration: 32,
      tickRate: 64,
      serverName: 'Test Server',
      date: '2024-01-01T00:00:00Z',
    },
    players: [
      { steamId: 'steam-ct', name: 'CT Player', team: 'CT', startTeam: 'CT' },
      { steamId: 'steam-t', name: 'T Player', team: 'T', startTeam: 'T' },
    ],
    rounds: [
      {
        roundNumber: 1,
        startTick: 0,
        endTick: 64,
        freezeTimeEndTick: 0,
        winner: 'CT',
        winReason: 'elimination',
        ctScore: 1,
        tScore: 0,
        ticks: [
          {
            tick: 0,
            players: basePlayers,
            grenades: [],
          },
          {
            tick: 32,
            players: [
              basePlayers[0],
              { ...basePlayers[1], isAlive: false, health: 0 },
            ],
            grenades: [],
          },
        ],
        events: [hurtEvent, killEvent],
      },
    ],
    header: {
      totalTicks: 64,
      tickRate: 64,
    },
  };
}
