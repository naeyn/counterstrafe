import type { Vector2 } from './index.js';

// Zone type classification for map areas
export type ZoneType =
  | 'a_site'
  | 'b_site'
  | 'mid'
  | 't_spawn'
  | 'ct_spawn'
  | 'a_main'
  | 'a_long'
  | 'a_short'
  | 'a_ramp'
  | 'b_main'
  | 'b_tunnels'
  | 'b_apps'
  | 'b_halls'
  | 'connector'
  | 'catwalk'
  | 'window'
  | 'lower'
  | 'upper'
  | 'palace'
  | 'apartments'
  | 'banana'
  | 'ivy'
  | 'pit'
  | 'library'
  | 'arch'
  | 'ct_arch'
  | 'squeaky'
  | 'main'
  | 'lobby'
  | 'secret'
  | 'ramp'
  | 'heaven'
  | 'hell'
  | 'vent'
  | 'outside'
  | 'water'
  | 'bridge'
  | 'canal'
  | 'ruins';

// Map zone definition with polygon boundaries
export interface MapZone {
  id: string; // Unique identifier (e.g., 'd2_a_site')
  name: string; // Display name (e.g., 'A Site')
  type: ZoneType; // Zone classification
  team: 'CT' | 'T' | 'neutral'; // Which team typically controls initially
  vertices: Vector2[]; // Polygon vertices in game coordinates
  center: Vector2; // Center point for quick calculations
  isPlantSite?: boolean; // Can bomb be planted here
  isSiteEntrance?: boolean; // Is this an entry point to a site
  adjacentZones: string[]; // IDs of connected zones for pathing
}

// Map zone configuration for a specific map
export interface MapZoneConfig {
  mapName: string;
  zones: MapZone[];
}

// Zone occupancy state at a given tick
export interface ZoneOccupancy {
  zoneId: string;
  ctCount: number;
  tCount: number;
  ctPlayers: string[]; // Steam IDs
  tPlayers: string[]; // Steam IDs
}

// Team control state for a zone
export type ZoneControl = 'ct_controlled' | 't_controlled' | 'contested' | 'empty';

// Zone control snapshot at a specific tick
export interface ZoneControlState {
  tick: number;
  zones: {
    zoneId: string;
    control: ZoneControl;
    ctPresence: number; // Number of CT players
    tPresence: number; // Number of T players
  }[];
}

// Zone transition event (player entering/leaving a zone)
export interface ZoneTransition {
  tick: number;
  steamId: string;
  playerName: string;
  team: 'CT' | 'T';
  fromZone: string | null;
  toZone: string | null;
  zoneType: ZoneType | null;
}
