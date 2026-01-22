import { describe, expect, it } from 'vitest';
import {
  isPointInZone,
  getZonesAtPoint,
  getPrimaryZone,
  distance2D,
  distance3D,
  getZoneById,
  getZonesByType,
  getSiteZones,
  calculateZoneOccupancy,
  determineZoneControl,
  getTeamCentroid,
  getTeamSpread,
  isPlayerIsolated,
  getNearestTeammate,
} from '../services/mapZones.js';
import type { MapZone, TickData } from '@counterstrafe/shared';

const squareZone: MapZone = {
  id: 'test-zone',
  label: 'Test Zone',
  type: 'mid',
  vertices: [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
};

const triangleZone: MapZone = {
  id: 'triangle-zone',
  label: 'Triangle Zone',
  type: 'connector',
  vertices: [
    { x: 50, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
};

const aSiteZone: MapZone = {
  id: 'a-site',
  label: 'A Site',
  type: 'a_site',
  vertices: [
    { x: 200, y: 200 },
    { x: 300, y: 200 },
    { x: 300, y: 300 },
    { x: 200, y: 300 },
  ],
};

const bSiteZone: MapZone = {
  id: 'b-site',
  label: 'B Site',
  type: 'b_site',
  vertices: [
    { x: 400, y: 400 },
    { x: 500, y: 400 },
    { x: 500, y: 500 },
    { x: 400, y: 500 },
  ],
};

const testZones: MapZone[] = [squareZone, triangleZone, aSiteZone, bSiteZone];

function createTestTick(players: Partial<TickData['players'][number]>[]): TickData {
  return {
    tick: 100,
    grenades: [],
    players: players.map((p, i) => ({
      steamId: p.steamId ?? `player-${i}`,
      name: p.name ?? `Player ${i}`,
      team: p.team ?? 'CT',
      position: p.position ?? { x: 50, y: 50, z: 0 },
      viewAngle: p.viewAngle ?? 0,
      health: p.health ?? 100,
      armor: p.armor ?? 100,
      weapon: p.weapon ?? 'ak47',
      isAlive: p.isAlive ?? true,
      isFlashed: p.isFlashed ?? 0,
      money: p.money ?? 4000,
      hasDefuser: p.hasDefuser ?? false,
      hasBomb: p.hasBomb ?? false,
      hasHelmet: p.hasHelmet ?? true,
      inventory: p.inventory ?? [],
    })),
  };
}

describe('isPointInZone', () => {
  it('returns true for point inside square zone', () => {
    expect(isPointInZone({ x: 50, y: 50 }, squareZone)).toBe(true);
  });

  it('returns false for point outside square zone', () => {
    expect(isPointInZone({ x: 150, y: 50 }, squareZone)).toBe(false);
  });

  it('returns true for point inside triangle zone', () => {
    expect(isPointInZone({ x: 50, y: 80 }, triangleZone)).toBe(true);
  });

  it('returns false for point outside triangle zone', () => {
    expect(isPointInZone({ x: 10, y: 10 }, triangleZone)).toBe(false);
  });

  it('handles edge case of zone with less than 3 vertices', () => {
    const invalidZone: MapZone = {
      id: 'invalid',
      label: 'Invalid',
      type: 'mid',
      vertices: [{ x: 0, y: 0 }, { x: 100, y: 100 }],
    };
    expect(isPointInZone({ x: 50, y: 50 }, invalidZone)).toBe(false);
  });
});

describe('getZonesAtPoint', () => {
  it('returns empty array when point is in no zones', () => {
    const zones = getZonesAtPoint({ x: 1000, y: 1000 }, testZones);
    expect(zones).toHaveLength(0);
  });

  it('returns single zone when point is in one zone', () => {
    const zones = getZonesAtPoint({ x: 250, y: 250 }, testZones);
    expect(zones).toHaveLength(1);
    expect(zones[0].id).toBe('a-site');
  });
});

describe('getPrimaryZone', () => {
  it('returns first matching zone', () => {
    const zone = getPrimaryZone({ x: 250, y: 250, z: 0 }, testZones);
    expect(zone).not.toBeNull();
    expect(zone?.id).toBe('a-site');
  });

  it('returns null when no zone matches', () => {
    const zone = getPrimaryZone({ x: 1000, y: 1000, z: 0 }, testZones);
    expect(zone).toBeNull();
  });
});

describe('distance2D', () => {
  it('calculates correct distance for horizontal line', () => {
    expect(distance2D({ x: 0, y: 0 }, { x: 100, y: 0 })).toBe(100);
  });

  it('calculates correct distance for vertical line', () => {
    expect(distance2D({ x: 0, y: 0 }, { x: 0, y: 100 })).toBe(100);
  });

  it('calculates correct distance for diagonal (3-4-5 triangle)', () => {
    expect(distance2D({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it('returns 0 for same point', () => {
    expect(distance2D({ x: 50, y: 50 }, { x: 50, y: 50 })).toBe(0);
  });
});

describe('distance3D', () => {
  it('calculates correct 3D distance', () => {
    // 3-4-0 in xy, 12 in z = sqrt(9+16+144) = sqrt(169) = 13
    const dist = distance3D({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 12 });
    expect(dist).toBeCloseTo(13, 5);
  });
});

describe('getZoneById', () => {
  it('finds zone by id', () => {
    const zone = getZoneById('a-site', testZones);
    expect(zone).toBeDefined();
    expect(zone?.label).toBe('A Site');
  });

  it('returns undefined for non-existent id', () => {
    const zone = getZoneById('non-existent', testZones);
    expect(zone).toBeUndefined();
  });
});

describe('getZonesByType', () => {
  it('filters zones by type', () => {
    const midZones = getZonesByType('mid', testZones);
    expect(midZones).toHaveLength(1);
    expect(midZones[0].id).toBe('test-zone');
  });

  it('returns empty array for non-existent type', () => {
    const zones = getZonesByType('ct_spawn', testZones);
    expect(zones).toHaveLength(0);
  });
});

describe('getSiteZones', () => {
  it('returns A and B site zones', () => {
    const sites = getSiteZones(testZones);
    expect(sites).toHaveLength(2);
    expect(sites.map((z) => z.id)).toContain('a-site');
    expect(sites.map((z) => z.id)).toContain('b-site');
  });
});

describe('calculateZoneOccupancy', () => {
  it('counts players in each zone', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 250, y: 250, z: 0 } },
      { steamId: 'ct-2', team: 'CT', position: { x: 255, y: 255, z: 0 } },
      { steamId: 't-1', team: 'T', position: { x: 450, y: 450, z: 0 } },
    ]);

    const occupancy = calculateZoneOccupancy(tick, testZones);
    const aSiteOcc = occupancy.find((o) => o.zoneId === 'a-site');
    const bSiteOcc = occupancy.find((o) => o.zoneId === 'b-site');

    expect(aSiteOcc?.ctCount).toBe(2);
    expect(aSiteOcc?.tCount).toBe(0);
    expect(bSiteOcc?.ctCount).toBe(0);
    expect(bSiteOcc?.tCount).toBe(1);
  });

  it('excludes dead players', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 250, y: 250, z: 0 }, isAlive: false },
    ]);

    const occupancy = calculateZoneOccupancy(tick, testZones);
    const aSiteOcc = occupancy.find((o) => o.zoneId === 'a-site');

    expect(aSiteOcc?.ctCount).toBe(0);
  });
});

describe('determineZoneControl', () => {
  it('returns empty when no players', () => {
    const control = determineZoneControl({
      zoneId: 'test',
      ctCount: 0,
      tCount: 0,
      ctPlayers: [],
      tPlayers: [],
    });
    expect(control).toBe('empty');
  });

  it('returns ct_controlled when only CT present', () => {
    const control = determineZoneControl({
      zoneId: 'test',
      ctCount: 2,
      tCount: 0,
      ctPlayers: ['ct-1', 'ct-2'],
      tPlayers: [],
    });
    expect(control).toBe('ct_controlled');
  });

  it('returns t_controlled when only T present', () => {
    const control = determineZoneControl({
      zoneId: 'test',
      ctCount: 0,
      tCount: 1,
      ctPlayers: [],
      tPlayers: ['t-1'],
    });
    expect(control).toBe('t_controlled');
  });

  it('returns contested when both teams present', () => {
    const control = determineZoneControl({
      zoneId: 'test',
      ctCount: 1,
      tCount: 1,
      ctPlayers: ['ct-1'],
      tPlayers: ['t-1'],
    });
    expect(control).toBe('contested');
  });
});

describe('getTeamCentroid', () => {
  it('calculates centroid of team positions', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 'ct-2', team: 'CT', position: { x: 100, y: 100, z: 0 } },
    ]);

    const centroid = getTeamCentroid(tick, 'CT');
    expect(centroid).toEqual({ x: 50, y: 50 });
  });

  it('returns null when no alive players on team', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', isAlive: false },
    ]);

    const centroid = getTeamCentroid(tick, 'CT');
    expect(centroid).toBeNull();
  });
});

describe('getTeamSpread', () => {
  it('returns 0 for single player', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 50, y: 50, z: 0 } },
    ]);

    const spread = getTeamSpread(tick, 'CT');
    expect(spread).toBe(0);
  });

  it('calculates average distance from centroid', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 'ct-2', team: 'CT', position: { x: 100, y: 0, z: 0 } },
    ]);

    const spread = getTeamSpread(tick, 'CT');
    // Centroid is (50, 0), each player is 50 units away
    expect(spread).toBe(50);
  });
});

describe('isPlayerIsolated', () => {
  it('returns true when player is far from all teammates', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 'ct-2', team: 'CT', position: { x: 2000, y: 2000, z: 0 } },
    ]);

    const player = tick.players[0];
    expect(isPlayerIsolated(player, tick, 1500)).toBe(true);
  });

  it('returns false when player has nearby teammate', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 'ct-2', team: 'CT', position: { x: 100, y: 0, z: 0 } },
    ]);

    const player = tick.players[0];
    expect(isPlayerIsolated(player, tick, 1500)).toBe(false);
  });

  it('returns false when no other teammates', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
    ]);

    const player = tick.players[0];
    expect(isPlayerIsolated(player, tick)).toBe(false);
  });
});

describe('getNearestTeammate', () => {
  it('finds nearest teammate', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', name: 'Player 1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 'ct-2', name: 'Player 2', team: 'CT', position: { x: 100, y: 0, z: 0 } },
      { steamId: 'ct-3', name: 'Player 3', team: 'CT', position: { x: 500, y: 0, z: 0 } },
    ]);

    const player = tick.players[0];
    const nearest = getNearestTeammate(player, tick);

    expect(nearest).not.toBeNull();
    expect(nearest?.player.steamId).toBe('ct-2');
    expect(nearest?.distance).toBe(100);
  });

  it('returns null when no teammates', () => {
    const tick = createTestTick([
      { steamId: 'ct-1', team: 'CT', position: { x: 0, y: 0, z: 0 } },
      { steamId: 't-1', team: 'T', position: { x: 100, y: 0, z: 0 } },
    ]);

    const player = tick.players[0];
    const nearest = getNearestTeammate(player, tick);

    expect(nearest).toBeNull();
  });
});
