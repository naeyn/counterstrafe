import type {
  Vector2,
  Vector3,
  PlayerTickState,
  TickData,
} from '@counterstrafe/shared';
import type {
  MapZone,
  MapZoneConfig,
  ZoneOccupancy,
  ZoneControl,
  ZoneControlState,
  ZoneTransition,
} from '@counterstrafe/shared';
import { mapZoneConfigs } from '../data/mapZones.js';

/**
 * Get zone configuration for a map
 */
export function getMapZones(mapName: string): MapZone[] | null {
  const config = mapZoneConfigs[mapName];
  return config?.zones ?? null;
}

/**
 * Get zone configuration object for a map
 */
export function getMapZoneConfig(mapName: string): MapZoneConfig | null {
  return mapZoneConfigs[mapName] ?? null;
}

/**
 * Point-in-polygon test using ray casting algorithm
 * Returns true if the point is inside the polygon
 */
export function isPointInZone(point: Vector2, zone: MapZone): boolean {
  const { x, y } = point;
  const vertices = zone.vertices;

  if (vertices.length < 3) return false;

  let inside = false;

  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersect) inside = !inside;
  }

  return inside;
}

/**
 * Find which zone(s) a point is in
 * A point can be in multiple zones if zones overlap
 */
export function getZonesAtPoint(point: Vector2, zones: MapZone[]): MapZone[] {
  return zones.filter((zone) => isPointInZone(point, zone));
}

/**
 * Find which zone(s) a player is in based on their position
 */
export function getPlayerZones(
  position: Vector3,
  zones: MapZone[]
): MapZone[] {
  return getZonesAtPoint({ x: position.x, y: position.y }, zones);
}

/**
 * Get the primary zone for a player (first matching zone)
 */
export function getPrimaryZone(
  position: Vector3,
  zones: MapZone[]
): MapZone | null {
  const playerZones = getPlayerZones(position, zones);
  return playerZones[0] ?? null;
}

/**
 * Calculate Euclidean distance between two 2D points
 */
export function distance2D(a: Vector2, b: Vector2): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

/**
 * Calculate Euclidean distance between two 3D points
 */
export function distance3D(a: Vector3, b: Vector3): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
}

/**
 * Get zone by ID
 */
export function getZoneById(
  zoneId: string,
  zones: MapZone[]
): MapZone | undefined {
  return zones.find((z) => z.id === zoneId);
}

/**
 * Get zones by type
 */
export function getZonesByType(
  type: MapZone['type'],
  zones: MapZone[]
): MapZone[] {
  return zones.filter((z) => z.type === type);
}

/**
 * Get site zones (A and B bomb sites)
 */
export function getSiteZones(zones: MapZone[]): MapZone[] {
  return zones.filter((z) => z.type === 'a_site' || z.type === 'b_site');
}

/**
 * Calculate zone occupancy for a tick
 */
export function calculateZoneOccupancy(
  tick: TickData,
  zones: MapZone[]
): ZoneOccupancy[] {
  const occupancy: Map<string, ZoneOccupancy> = new Map();

  // Initialize all zones
  for (const zone of zones) {
    occupancy.set(zone.id, {
      zoneId: zone.id,
      ctCount: 0,
      tCount: 0,
      ctPlayers: [],
      tPlayers: [],
    });
  }

  // Count players in each zone
  for (const player of tick.players) {
    if (!player.isAlive) continue;

    const playerZones = getPlayerZones(player.position, zones);
    for (const zone of playerZones) {
      const zoneOcc = occupancy.get(zone.id);
      if (zoneOcc) {
        if (player.team === 'CT') {
          zoneOcc.ctCount++;
          zoneOcc.ctPlayers.push(player.steamId);
        } else {
          zoneOcc.tCount++;
          zoneOcc.tPlayers.push(player.steamId);
        }
      }
    }
  }

  return Array.from(occupancy.values());
}

/**
 * Determine control state of a zone based on occupancy
 */
export function determineZoneControl(occupancy: ZoneOccupancy): ZoneControl {
  const { ctCount, tCount } = occupancy;

  if (ctCount === 0 && tCount === 0) return 'empty';
  if (ctCount > 0 && tCount === 0) return 'ct_controlled';
  if (tCount > 0 && ctCount === 0) return 't_controlled';
  return 'contested';
}

/**
 * Calculate zone control state for a tick
 */
export function calculateZoneControlState(
  tick: TickData,
  zones: MapZone[]
): ZoneControlState {
  const occupancies = calculateZoneOccupancy(tick, zones);

  return {
    tick: tick.tick,
    zones: occupancies.map((occ) => ({
      zoneId: occ.zoneId,
      control: determineZoneControl(occ),
      ctPresence: occ.ctCount,
      tPresence: occ.tCount,
    })),
  };
}

/**
 * Detect zone transitions between two ticks
 */
export function detectZoneTransitions(
  prevTick: TickData,
  currentTick: TickData,
  zones: MapZone[]
): ZoneTransition[] {
  const transitions: ZoneTransition[] = [];

  // Build previous zone map
  const prevZones = new Map<string, string | null>();
  for (const player of prevTick.players) {
    if (!player.isAlive) {
      prevZones.set(player.steamId, null);
      continue;
    }
    const zone = getPrimaryZone(player.position, zones);
    prevZones.set(player.steamId, zone?.id ?? null);
  }

  // Check current positions against previous
  for (const player of currentTick.players) {
    if (!player.isAlive) continue;

    const currentZone = getPrimaryZone(player.position, zones);
    const prevZone = prevZones.get(player.steamId);

    // Player entered/left zone
    if ((prevZone ?? null) !== (currentZone?.id ?? null)) {
      transitions.push({
        tick: currentTick.tick,
        steamId: player.steamId,
        playerName: player.name,
        team: player.team,
        fromZone: prevZone ?? null,
        toZone: currentZone?.id ?? null,
        zoneType: currentZone?.type ?? null,
      });
    }
  }

  return transitions;
}

/**
 * Get zones occupied by a specific team
 */
export function getTeamOccupiedZones(
  tick: TickData,
  zones: MapZone[],
  team: 'CT' | 'T'
): MapZone[] {
  const occupiedZoneIds = new Set<string>();

  for (const player of tick.players) {
    if (!player.isAlive || player.team !== team) continue;

    const playerZones = getPlayerZones(player.position, zones);
    for (const zone of playerZones) {
      occupiedZoneIds.add(zone.id);
    }
  }

  return zones.filter((z) => occupiedZoneIds.has(z.id));
}

/**
 * Calculate average position of a team
 */
export function getTeamCentroid(
  tick: TickData,
  team: 'CT' | 'T'
): Vector2 | null {
  const players = tick.players.filter(
    (p) => p.isAlive && p.team === team
  );

  if (players.length === 0) return null;

  const sumX = players.reduce((sum, p) => sum + p.position.x, 0);
  const sumY = players.reduce((sum, p) => sum + p.position.y, 0);

  return {
    x: sumX / players.length,
    y: sumY / players.length,
  };
}

/**
 * Calculate team spread (average distance from centroid)
 */
export function getTeamSpread(tick: TickData, team: 'CT' | 'T'): number {
  const players = tick.players.filter(
    (p) => p.isAlive && p.team === team
  );

  if (players.length < 2) return 0;

  const centroid = getTeamCentroid(tick, team);
  if (!centroid) return 0;

  const totalDistance = players.reduce((sum, p) => {
    return sum + distance2D(centroid, { x: p.position.x, y: p.position.y });
  }, 0);

  return totalDistance / players.length;
}

/**
 * Calculate maximum pairwise distance in a team
 */
export function getTeamMaxSpread(tick: TickData, team: 'CT' | 'T'): number {
  const players = tick.players.filter(
    (p) => p.isAlive && p.team === team
  );

  if (players.length < 2) return 0;

  let maxDist = 0;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const dist = distance2D(
        { x: players[i].position.x, y: players[i].position.y },
        { x: players[j].position.x, y: players[j].position.y }
      );
      maxDist = Math.max(maxDist, dist);
    }
  }

  return maxDist;
}

/**
 * Check if a player is isolated (far from teammates)
 */
export function isPlayerIsolated(
  player: PlayerTickState,
  tick: TickData,
  threshold: number = 1500
): boolean {
  const teammates = tick.players.filter(
    (p) =>
      p.isAlive &&
      p.team === player.team &&
      p.steamId !== player.steamId
  );

  if (teammates.length === 0) return false;

  // Check if all teammates are beyond threshold distance
  return teammates.every((t) => {
    const dist = distance2D(
      { x: player.position.x, y: player.position.y },
      { x: t.position.x, y: t.position.y }
    );
    return dist > threshold;
  });
}

/**
 * Get the nearest teammate to a player
 */
export function getNearestTeammate(
  player: PlayerTickState,
  tick: TickData
): { player: PlayerTickState; distance: number } | null {
  const teammates = tick.players.filter(
    (p) =>
      p.isAlive &&
      p.team === player.team &&
      p.steamId !== player.steamId
  );

  if (teammates.length === 0) return null;

  let nearest: PlayerTickState | null = null;
  let minDist = Infinity;

  for (const teammate of teammates) {
    const dist = distance2D(
      { x: player.position.x, y: player.position.y },
      { x: teammate.position.x, y: teammate.position.y }
    );
    if (dist < minDist) {
      minDist = dist;
      nearest = teammate;
    }
  }

  return nearest ? { player: nearest, distance: minDist } : null;
}

/**
 * Count players in a specific zone type
 */
export function countPlayersInZoneType(
  tick: TickData,
  zones: MapZone[],
  zoneType: MapZone['type'],
  team?: 'CT' | 'T'
): number {
  const targetZones = getZonesByType(zoneType, zones);
  let count = 0;

  for (const player of tick.players) {
    if (!player.isAlive) continue;
    if (team && player.team !== team) continue;

    const playerZones = getPlayerZones(player.position, zones);
    if (playerZones.some((z) => targetZones.includes(z))) {
      count++;
    }
  }

  return count;
}
