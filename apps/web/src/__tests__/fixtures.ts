import type { ParsedDemo, TickData } from '@counterstrafe/shared';

export function createParsedDemoFixture(): ParsedDemo {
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
        ticks: [createTickFixture()],
        events: [],
      },
    ],
    header: {
      totalTicks: 64,
      tickRate: 64,
    },
  };
}

export function createTickFixture(): TickData {
  return {
    tick: 0,
    grenades: [],
    players: [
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
    ],
  };
}
