import type { MapZone, MapZoneConfig } from '@counterstrafe/shared';

/**
 * Map zone configurations for all competitive CS2 maps
 * Zone vertices are defined as polygons in game coordinates
 *
 * Coordinate reference:
 * - Positive X = East, Negative X = West
 * - Positive Y = North, Negative Y = South
 * - Coordinates match the in-game coordinate system
 */

// ============================================================================
// DUST II (de_dust2)
// ============================================================================
const dust2Zones: MapZone[] = [
  // A Site
  {
    id: 'd2_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: 900, y: 2100 },
      { x: 1550, y: 2100 },
      { x: 1550, y: 2750 },
      { x: 900, y: 2750 },
    ],
    center: { x: 1225, y: 2425 },
    adjacentZones: ['d2_a_long', 'd2_a_short', 'd2_ct_spawn'],
  },
  // B Site
  {
    id: 'd2_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -1750, y: 2100 },
      { x: -1050, y: 2100 },
      { x: -1050, y: 2850 },
      { x: -1750, y: 2850 },
    ],
    center: { x: -1400, y: 2475 },
    adjacentZones: ['d2_b_tunnels', 'd2_mid', 'd2_ct_spawn'],
  },
  // A Long
  {
    id: 'd2_a_long',
    name: 'A Long',
    type: 'a_long',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: 1100, y: 500 },
      { x: 1550, y: 500 },
      { x: 1550, y: 2100 },
      { x: 1100, y: 2100 },
    ],
    center: { x: 1325, y: 1300 },
    adjacentZones: ['d2_a_site', 'd2_long_doors', 'd2_pit'],
  },
  // A Short (Catwalk)
  {
    id: 'd2_a_short',
    name: 'A Short',
    type: 'a_short',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: 300, y: 1600 },
      { x: 900, y: 1600 },
      { x: 900, y: 2400 },
      { x: 300, y: 2400 },
    ],
    center: { x: 600, y: 2000 },
    adjacentZones: ['d2_a_site', 'd2_mid', 'd2_catwalk'],
  },
  // Mid
  {
    id: 'd2_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: -500, y: 500 },
      { x: 300, y: 500 },
      { x: 300, y: 1800 },
      { x: -500, y: 1800 },
    ],
    center: { x: -100, y: 1150 },
    adjacentZones: ['d2_a_short', 'd2_b_tunnels', 'd2_t_spawn', 'd2_lower_tunnels'],
  },
  // B Tunnels
  {
    id: 'd2_b_tunnels',
    name: 'B Tunnels',
    type: 'b_tunnels',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1750, y: 800 },
      { x: -1050, y: 800 },
      { x: -1050, y: 2100 },
      { x: -1750, y: 2100 },
    ],
    center: { x: -1400, y: 1450 },
    adjacentZones: ['d2_b_site', 'd2_mid', 'd2_upper_tunnels'],
  },
  // T Spawn
  {
    id: 'd2_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -800, y: -400 },
      { x: 200, y: -400 },
      { x: 200, y: 500 },
      { x: -800, y: 500 },
    ],
    center: { x: -300, y: 50 },
    adjacentZones: ['d2_mid', 'd2_long_doors'],
  },
  // CT Spawn
  {
    id: 'd2_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: -500, y: 2400 },
      { x: 500, y: 2400 },
      { x: 500, y: 3200 },
      { x: -500, y: 3200 },
    ],
    center: { x: 0, y: 2800 },
    adjacentZones: ['d2_a_site', 'd2_b_site', 'd2_mid_doors'],
  },
  // Long Doors (A)
  {
    id: 'd2_long_doors',
    name: 'Long Doors',
    type: 'connector',
    team: 'neutral',
    vertices: [
      { x: 700, y: 0 },
      { x: 1100, y: 0 },
      { x: 1100, y: 600 },
      { x: 700, y: 600 },
    ],
    center: { x: 900, y: 300 },
    adjacentZones: ['d2_a_long', 'd2_t_spawn'],
  },
  // Pit
  {
    id: 'd2_pit',
    name: 'Pit',
    type: 'pit',
    team: 'neutral',
    vertices: [
      { x: 1550, y: 1800 },
      { x: 1900, y: 1800 },
      { x: 1900, y: 2400 },
      { x: 1550, y: 2400 },
    ],
    center: { x: 1725, y: 2100 },
    adjacentZones: ['d2_a_long', 'd2_a_site'],
  },
  // Catwalk
  {
    id: 'd2_catwalk',
    name: 'Catwalk',
    type: 'catwalk',
    team: 'neutral',
    vertices: [
      { x: -200, y: 1400 },
      { x: 300, y: 1400 },
      { x: 300, y: 1800 },
      { x: -200, y: 1800 },
    ],
    center: { x: 50, y: 1600 },
    adjacentZones: ['d2_a_short', 'd2_mid'],
  },
];

// ============================================================================
// MIRAGE (de_mirage)
// ============================================================================
const mirageZones: MapZone[] = [
  // A Site
  {
    id: 'mir_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -700, y: -500 },
      { x: 100, y: -500 },
      { x: 100, y: 300 },
      { x: -700, y: 300 },
    ],
    center: { x: -300, y: -100 },
    adjacentZones: ['mir_a_ramp', 'mir_palace', 'mir_ct_spawn', 'mir_connector'],
  },
  // B Site
  {
    id: 'mir_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -2500, y: -800 },
      { x: -1850, y: -800 },
      { x: -1850, y: -150 },
      { x: -2500, y: -150 },
    ],
    center: { x: -2175, y: -475 },
    adjacentZones: ['mir_b_apps', 'mir_b_short', 'mir_market'],
  },
  // A Ramp
  {
    id: 'mir_a_ramp',
    name: 'A Ramp',
    type: 'a_ramp',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -300, y: -1200 },
      { x: 300, y: -1200 },
      { x: 300, y: -500 },
      { x: -300, y: -500 },
    ],
    center: { x: 0, y: -850 },
    adjacentZones: ['mir_a_site', 'mir_t_spawn'],
  },
  // Palace
  {
    id: 'mir_palace',
    name: 'Palace',
    type: 'palace',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1000, y: -1100 },
      { x: -500, y: -1100 },
      { x: -500, y: -500 },
      { x: -1000, y: -500 },
    ],
    center: { x: -750, y: -800 },
    adjacentZones: ['mir_a_site', 'mir_t_spawn'],
  },
  // Mid
  {
    id: 'mir_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: -1600, y: -1600 },
      { x: -900, y: -1600 },
      { x: -900, y: -200 },
      { x: -1600, y: -200 },
    ],
    center: { x: -1250, y: -900 },
    adjacentZones: ['mir_top_mid', 'mir_window', 'mir_connector', 'mir_b_short'],
  },
  // Top Mid
  {
    id: 'mir_top_mid',
    name: 'Top Mid',
    type: 'mid',
    team: 'T',
    vertices: [
      { x: -1200, y: -2200 },
      { x: -600, y: -2200 },
      { x: -600, y: -1600 },
      { x: -1200, y: -1600 },
    ],
    center: { x: -900, y: -1900 },
    adjacentZones: ['mir_mid', 'mir_t_spawn'],
  },
  // Window
  {
    id: 'mir_window',
    name: 'Window',
    type: 'window',
    team: 'CT',
    vertices: [
      { x: -1200, y: -500 },
      { x: -900, y: -500 },
      { x: -900, y: 0 },
      { x: -1200, y: 0 },
    ],
    center: { x: -1050, y: -250 },
    adjacentZones: ['mir_mid', 'mir_connector'],
  },
  // Connector
  {
    id: 'mir_connector',
    name: 'Connector',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -900, y: -400 },
      { x: -500, y: -400 },
      { x: -500, y: 100 },
      { x: -900, y: 100 },
    ],
    center: { x: -700, y: -150 },
    adjacentZones: ['mir_a_site', 'mir_mid', 'mir_window'],
  },
  // B Apartments
  {
    id: 'mir_b_apps',
    name: 'B Apartments',
    type: 'b_apps',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -2500, y: -1700 },
      { x: -1850, y: -1700 },
      { x: -1850, y: -800 },
      { x: -2500, y: -800 },
    ],
    center: { x: -2175, y: -1250 },
    adjacentZones: ['mir_b_site', 'mir_t_spawn'],
  },
  // B Short (Window side of B)
  {
    id: 'mir_b_short',
    name: 'B Short',
    type: 'connector',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: -1850, y: -800 },
      { x: -1500, y: -800 },
      { x: -1500, y: -200 },
      { x: -1850, y: -200 },
    ],
    center: { x: -1675, y: -500 },
    adjacentZones: ['mir_b_site', 'mir_mid'],
  },
  // Market
  {
    id: 'mir_market',
    name: 'Market',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -2500, y: -150 },
      { x: -2000, y: -150 },
      { x: -2000, y: 400 },
      { x: -2500, y: 400 },
    ],
    center: { x: -2250, y: 125 },
    adjacentZones: ['mir_b_site', 'mir_ct_spawn'],
  },
  // T Spawn
  {
    id: 'mir_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -800, y: -2800 },
      { x: 200, y: -2800 },
      { x: 200, y: -2000 },
      { x: -800, y: -2000 },
    ],
    center: { x: -300, y: -2400 },
    adjacentZones: ['mir_a_ramp', 'mir_palace', 'mir_top_mid', 'mir_b_apps'],
  },
  // CT Spawn
  {
    id: 'mir_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: -1200, y: 200 },
      { x: -400, y: 200 },
      { x: -400, y: 900 },
      { x: -1200, y: 900 },
    ],
    center: { x: -800, y: 550 },
    adjacentZones: ['mir_a_site', 'mir_market'],
  },
];

// ============================================================================
// INFERNO (de_inferno)
// ============================================================================
const infernoZones: MapZone[] = [
  // A Site
  {
    id: 'inf_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: 1700, y: 100 },
      { x: 2350, y: 100 },
      { x: 2350, y: 850 },
      { x: 1700, y: 850 },
    ],
    center: { x: 2025, y: 475 },
    adjacentZones: ['inf_apartments', 'inf_arch', 'inf_pit', 'inf_library'],
  },
  // B Site
  {
    id: 'inf_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -200, y: 2500 },
      { x: 550, y: 2500 },
      { x: 550, y: 3200 },
      { x: -200, y: 3200 },
    ],
    center: { x: 175, y: 2850 },
    adjacentZones: ['inf_banana', 'inf_ct_spawn', 'inf_construction'],
  },
  // Banana
  {
    id: 'inf_banana',
    name: 'Banana',
    type: 'banana',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: -400, y: 1200 },
      { x: 200, y: 1200 },
      { x: 200, y: 2500 },
      { x: -400, y: 2500 },
    ],
    center: { x: -100, y: 1850 },
    adjacentZones: ['inf_b_site', 'inf_t_ramp', 'inf_car'],
  },
  // Apartments
  {
    id: 'inf_apartments',
    name: 'Apartments',
    type: 'apartments',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: 500, y: -600 },
      { x: 1200, y: -600 },
      { x: 1200, y: 300 },
      { x: 500, y: 300 },
    ],
    center: { x: 850, y: -150 },
    adjacentZones: ['inf_a_site', 'inf_mid', 'inf_t_spawn'],
  },
  // Mid
  {
    id: 'inf_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: 500, y: 300 },
      { x: 1200, y: 300 },
      { x: 1200, y: 1100 },
      { x: 500, y: 1100 },
    ],
    center: { x: 850, y: 700 },
    adjacentZones: ['inf_apartments', 'inf_arch', 'inf_t_ramp'],
  },
  // Arch
  {
    id: 'inf_arch',
    name: 'Arch',
    type: 'arch',
    team: 'CT',
    vertices: [
      { x: 1200, y: 400 },
      { x: 1700, y: 400 },
      { x: 1700, y: 900 },
      { x: 1200, y: 900 },
    ],
    center: { x: 1450, y: 650 },
    adjacentZones: ['inf_a_site', 'inf_mid', 'inf_library'],
  },
  // Library
  {
    id: 'inf_library',
    name: 'Library',
    type: 'library',
    team: 'CT',
    vertices: [
      { x: 2000, y: 800 },
      { x: 2400, y: 800 },
      { x: 2400, y: 1300 },
      { x: 2000, y: 1300 },
    ],
    center: { x: 2200, y: 1050 },
    adjacentZones: ['inf_a_site', 'inf_arch'],
  },
  // Pit
  {
    id: 'inf_pit',
    name: 'Pit',
    type: 'pit',
    team: 'neutral',
    vertices: [
      { x: 2350, y: 100 },
      { x: 2700, y: 100 },
      { x: 2700, y: 600 },
      { x: 2350, y: 600 },
    ],
    center: { x: 2525, y: 350 },
    adjacentZones: ['inf_a_site'],
  },
  // T Spawn
  {
    id: 'inf_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -200, y: -800 },
      { x: 600, y: -800 },
      { x: 600, y: 0 },
      { x: -200, y: 0 },
    ],
    center: { x: 200, y: -400 },
    adjacentZones: ['inf_apartments', 'inf_t_ramp'],
  },
  // CT Spawn
  {
    id: 'inf_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: 600, y: 2000 },
      { x: 1400, y: 2000 },
      { x: 1400, y: 2800 },
      { x: 600, y: 2800 },
    ],
    center: { x: 1000, y: 2400 },
    adjacentZones: ['inf_b_site', 'inf_library'],
  },
  // T Ramp (Second Mid)
  {
    id: 'inf_t_ramp',
    name: 'T Ramp',
    type: 'connector',
    team: 'T',
    vertices: [
      { x: -200, y: 0 },
      { x: 500, y: 0 },
      { x: 500, y: 800 },
      { x: -200, y: 800 },
    ],
    center: { x: 150, y: 400 },
    adjacentZones: ['inf_mid', 'inf_banana', 'inf_t_spawn'],
  },
];

// ============================================================================
// NUKE (de_nuke) - Two-level map
// ============================================================================
const nukeZones: MapZone[] = [
  // A Site (Upper)
  {
    id: 'nuke_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: 300, y: -1100 },
      { x: 1000, y: -1100 },
      { x: 1000, y: -400 },
      { x: 300, y: -400 },
    ],
    center: { x: 650, y: -750 },
    adjacentZones: ['nuke_lobby', 'nuke_hut', 'nuke_heaven', 'nuke_squeaky'],
  },
  // B Site (Lower)
  {
    id: 'nuke_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: 200, y: -1100 },
      { x: 900, y: -1100 },
      { x: 900, y: -400 },
      { x: 200, y: -400 },
    ],
    center: { x: 550, y: -750 },
    adjacentZones: ['nuke_ramp', 'nuke_secret', 'nuke_vent'],
  },
  // Lobby
  {
    id: 'nuke_lobby',
    name: 'Lobby',
    type: 'lobby',
    team: 'neutral',
    vertices: [
      { x: -500, y: -800 },
      { x: 300, y: -800 },
      { x: 300, y: 0 },
      { x: -500, y: 0 },
    ],
    center: { x: -100, y: -400 },
    adjacentZones: ['nuke_a_site', 'nuke_ramp', 'nuke_squeaky'],
  },
  // Ramp
  {
    id: 'nuke_ramp',
    name: 'Ramp',
    type: 'ramp',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: -800, y: -1400 },
      { x: -200, y: -1400 },
      { x: -200, y: -800 },
      { x: -800, y: -800 },
    ],
    center: { x: -500, y: -1100 },
    adjacentZones: ['nuke_b_site', 'nuke_lobby', 'nuke_t_spawn'],
  },
  // Outside
  {
    id: 'nuke_outside',
    name: 'Outside',
    type: 'outside',
    team: 'T',
    vertices: [
      { x: -1600, y: -400 },
      { x: -800, y: -400 },
      { x: -800, y: 600 },
      { x: -1600, y: 600 },
    ],
    center: { x: -1200, y: 100 },
    adjacentZones: ['nuke_secret', 'nuke_t_spawn', 'nuke_silo'],
  },
  // Secret
  {
    id: 'nuke_secret',
    name: 'Secret',
    type: 'secret',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -400, y: -1400 },
      { x: 200, y: -1400 },
      { x: 200, y: -1100 },
      { x: -400, y: -1100 },
    ],
    center: { x: -100, y: -1250 },
    adjacentZones: ['nuke_b_site', 'nuke_outside'],
  },
  // T Spawn
  {
    id: 'nuke_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -1800, y: 200 },
      { x: -1000, y: 200 },
      { x: -1000, y: 1000 },
      { x: -1800, y: 1000 },
    ],
    center: { x: -1400, y: 600 },
    adjacentZones: ['nuke_outside', 'nuke_ramp'],
  },
  // CT Spawn
  {
    id: 'nuke_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: 1000, y: -600 },
      { x: 1600, y: -600 },
      { x: 1600, y: 200 },
      { x: 1000, y: 200 },
    ],
    center: { x: 1300, y: -200 },
    adjacentZones: ['nuke_a_site', 'nuke_heaven'],
  },
  // Heaven
  {
    id: 'nuke_heaven',
    name: 'Heaven',
    type: 'heaven',
    team: 'CT',
    vertices: [
      { x: 600, y: -400 },
      { x: 1000, y: -400 },
      { x: 1000, y: 0 },
      { x: 600, y: 0 },
    ],
    center: { x: 800, y: -200 },
    adjacentZones: ['nuke_a_site', 'nuke_ct_spawn'],
  },
  // Squeaky
  {
    id: 'nuke_squeaky',
    name: 'Squeaky',
    type: 'squeaky',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: 300, y: -400 },
      { x: 600, y: -400 },
      { x: 600, y: 0 },
      { x: 300, y: 0 },
    ],
    center: { x: 450, y: -200 },
    adjacentZones: ['nuke_a_site', 'nuke_lobby'],
  },
];

// ============================================================================
// OVERPASS (de_overpass)
// ============================================================================
const overpassZones: MapZone[] = [
  // A Site
  {
    id: 'ovp_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -2000, y: -900 },
      { x: -1200, y: -900 },
      { x: -1200, y: -200 },
      { x: -2000, y: -200 },
    ],
    center: { x: -1600, y: -550 },
    adjacentZones: ['ovp_a_long', 'ovp_bathroom', 'ovp_ct_spawn'],
  },
  // B Site
  {
    id: 'ovp_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -2600, y: 0 },
      { x: -1800, y: 0 },
      { x: -1800, y: 800 },
      { x: -2600, y: 800 },
    ],
    center: { x: -2200, y: 400 },
    adjacentZones: ['ovp_b_short', 'ovp_connector', 'ovp_monster'],
  },
  // A Long
  {
    id: 'ovp_a_long',
    name: 'A Long',
    type: 'a_long',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: -2000, y: -1700 },
      { x: -1200, y: -1700 },
      { x: -1200, y: -900 },
      { x: -2000, y: -900 },
    ],
    center: { x: -1600, y: -1300 },
    adjacentZones: ['ovp_a_site', 'ovp_t_spawn'],
  },
  // B Short
  {
    id: 'ovp_b_short',
    name: 'B Short',
    type: 'connector',
    team: 'neutral',
    isSiteEntrance: true,
    vertices: [
      { x: -2200, y: -600 },
      { x: -1600, y: -600 },
      { x: -1600, y: 0 },
      { x: -2200, y: 0 },
    ],
    center: { x: -1900, y: -300 },
    adjacentZones: ['ovp_b_site', 'ovp_connector'],
  },
  // Connector
  {
    id: 'ovp_connector',
    name: 'Connector',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -1600, y: -400 },
      { x: -1000, y: -400 },
      { x: -1000, y: 200 },
      { x: -1600, y: 200 },
    ],
    center: { x: -1300, y: -100 },
    adjacentZones: ['ovp_b_site', 'ovp_b_short', 'ovp_bathroom'],
  },
  // Bathroom
  {
    id: 'ovp_bathroom',
    name: 'Bathroom',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -1200, y: -600 },
      { x: -800, y: -600 },
      { x: -800, y: -200 },
      { x: -1200, y: -200 },
    ],
    center: { x: -1000, y: -400 },
    adjacentZones: ['ovp_a_site', 'ovp_connector'],
  },
  // Monster (Tunnels)
  {
    id: 'ovp_monster',
    name: 'Monster',
    type: 'b_tunnels',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -2600, y: -800 },
      { x: -2000, y: -800 },
      { x: -2000, y: 0 },
      { x: -2600, y: 0 },
    ],
    center: { x: -2300, y: -400 },
    adjacentZones: ['ovp_b_site', 'ovp_t_spawn'],
  },
  // T Spawn
  {
    id: 'ovp_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -2400, y: -2000 },
      { x: -1600, y: -2000 },
      { x: -1600, y: -1300 },
      { x: -2400, y: -1300 },
    ],
    center: { x: -2000, y: -1650 },
    adjacentZones: ['ovp_a_long', 'ovp_monster'],
  },
  // CT Spawn
  {
    id: 'ovp_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: -1000, y: -200 },
      { x: -400, y: -200 },
      { x: -400, y: 400 },
      { x: -1000, y: 400 },
    ],
    center: { x: -700, y: 100 },
    adjacentZones: ['ovp_a_site', 'ovp_connector'],
  },
];

// ============================================================================
// ANCIENT (de_ancient)
// ============================================================================
const ancientZones: MapZone[] = [
  // A Site
  {
    id: 'anc_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -900, y: -900 },
      { x: -150, y: -900 },
      { x: -150, y: -150 },
      { x: -900, y: -150 },
    ],
    center: { x: -525, y: -525 },
    adjacentZones: ['anc_a_main', 'anc_donut', 'anc_ct_spawn'],
  },
  // B Site
  {
    id: 'anc_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: 200, y: -1350 },
      { x: 950, y: -1350 },
      { x: 950, y: -600 },
      { x: 200, y: -600 },
    ],
    center: { x: 575, y: -975 },
    adjacentZones: ['anc_b_main', 'anc_ramp', 'anc_ct_spawn'],
  },
  // A Main
  {
    id: 'anc_a_main',
    name: 'A Main',
    type: 'a_main',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1500, y: -900 },
      { x: -900, y: -900 },
      { x: -900, y: -300 },
      { x: -1500, y: -300 },
    ],
    center: { x: -1200, y: -600 },
    adjacentZones: ['anc_a_site', 'anc_mid', 'anc_t_spawn'],
  },
  // B Main
  {
    id: 'anc_b_main',
    name: 'B Main',
    type: 'b_main',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -200, y: -1800 },
      { x: 500, y: -1800 },
      { x: 500, y: -1350 },
      { x: -200, y: -1350 },
    ],
    center: { x: 150, y: -1575 },
    adjacentZones: ['anc_b_site', 'anc_mid', 'anc_t_spawn'],
  },
  // Mid
  {
    id: 'anc_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: -900, y: -1500 },
      { x: -200, y: -1500 },
      { x: -200, y: -900 },
      { x: -900, y: -900 },
    ],
    center: { x: -550, y: -1200 },
    adjacentZones: ['anc_a_main', 'anc_b_main', 'anc_donut'],
  },
  // Donut
  {
    id: 'anc_donut',
    name: 'Donut',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -500, y: -600 },
      { x: 0, y: -600 },
      { x: 0, y: -150 },
      { x: -500, y: -150 },
    ],
    center: { x: -250, y: -375 },
    adjacentZones: ['anc_a_site', 'anc_mid', 'anc_ct_spawn'],
  },
  // T Spawn
  {
    id: 'anc_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -1800, y: -1800 },
      { x: -1100, y: -1800 },
      { x: -1100, y: -1200 },
      { x: -1800, y: -1200 },
    ],
    center: { x: -1450, y: -1500 },
    adjacentZones: ['anc_a_main', 'anc_b_main'],
  },
  // CT Spawn
  {
    id: 'anc_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: 0, y: -600 },
      { x: 600, y: -600 },
      { x: 600, y: 0 },
      { x: 0, y: 0 },
    ],
    center: { x: 300, y: -300 },
    adjacentZones: ['anc_a_site', 'anc_b_site', 'anc_donut'],
  },
];

// ============================================================================
// ANUBIS (de_anubis)
// ============================================================================
const anubisZones: MapZone[] = [
  // A Site
  {
    id: 'anu_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -700, y: 600 },
      { x: 100, y: 600 },
      { x: 100, y: 1300 },
      { x: -700, y: 1300 },
    ],
    center: { x: -300, y: 950 },
    adjacentZones: ['anu_a_main', 'anu_palace', 'anu_ct_spawn'],
  },
  // B Site
  {
    id: 'anu_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -950, y: 1800 },
      { x: -200, y: 1800 },
      { x: -200, y: 2500 },
      { x: -950, y: 2500 },
    ],
    center: { x: -575, y: 2150 },
    adjacentZones: ['anu_b_main', 'anu_canal', 'anu_ct_spawn'],
  },
  // A Main
  {
    id: 'anu_a_main',
    name: 'A Main',
    type: 'a_main',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1200, y: 0 },
      { x: -500, y: 0 },
      { x: -500, y: 600 },
      { x: -1200, y: 600 },
    ],
    center: { x: -850, y: 300 },
    adjacentZones: ['anu_a_site', 'anu_mid', 'anu_t_spawn'],
  },
  // B Main
  {
    id: 'anu_b_main',
    name: 'B Main',
    type: 'b_main',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1500, y: 1500 },
      { x: -950, y: 1500 },
      { x: -950, y: 2200 },
      { x: -1500, y: 2200 },
    ],
    center: { x: -1225, y: 1850 },
    adjacentZones: ['anu_b_site', 'anu_t_spawn'],
  },
  // Mid
  {
    id: 'anu_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: -700, y: 800 },
      { x: -100, y: 800 },
      { x: -100, y: 1500 },
      { x: -700, y: 1500 },
    ],
    center: { x: -400, y: 1150 },
    adjacentZones: ['anu_a_main', 'anu_canal', 'anu_connector'],
  },
  // Canal
  {
    id: 'anu_canal',
    name: 'Canal',
    type: 'canal',
    team: 'neutral',
    vertices: [
      { x: -500, y: 1500 },
      { x: 100, y: 1500 },
      { x: 100, y: 2000 },
      { x: -500, y: 2000 },
    ],
    center: { x: -200, y: 1750 },
    adjacentZones: ['anu_b_site', 'anu_mid', 'anu_water'],
  },
  // T Spawn
  {
    id: 'anu_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -1800, y: 600 },
      { x: -1200, y: 600 },
      { x: -1200, y: 1300 },
      { x: -1800, y: 1300 },
    ],
    center: { x: -1500, y: 950 },
    adjacentZones: ['anu_a_main', 'anu_b_main'],
  },
  // CT Spawn
  {
    id: 'anu_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: 100, y: 1100 },
      { x: 700, y: 1100 },
      { x: 700, y: 1800 },
      { x: 100, y: 1800 },
    ],
    center: { x: 400, y: 1450 },
    adjacentZones: ['anu_a_site', 'anu_b_site'],
  },
];

// ============================================================================
// VERTIGO (de_vertigo)
// ============================================================================
const vertigoZones: MapZone[] = [
  // A Site
  {
    id: 'ver_a_site',
    name: 'A Site',
    type: 'a_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -1400, y: 0 },
      { x: -700, y: 0 },
      { x: -700, y: 700 },
      { x: -1400, y: 700 },
    ],
    center: { x: -1050, y: 350 },
    adjacentZones: ['ver_a_ramp', 'ver_elevator', 'ver_ct_spawn'],
  },
  // B Site
  {
    id: 'ver_b_site',
    name: 'B Site',
    type: 'b_site',
    team: 'neutral',
    isPlantSite: true,
    vertices: [
      { x: -2600, y: -500 },
      { x: -1900, y: -500 },
      { x: -1900, y: 200 },
      { x: -2600, y: 200 },
    ],
    center: { x: -2250, y: -150 },
    adjacentZones: ['ver_b_stairs', 'ver_ct_spawn'],
  },
  // A Ramp
  {
    id: 'ver_a_ramp',
    name: 'A Ramp',
    type: 'a_ramp',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -1400, y: -700 },
      { x: -700, y: -700 },
      { x: -700, y: 0 },
      { x: -1400, y: 0 },
    ],
    center: { x: -1050, y: -350 },
    adjacentZones: ['ver_a_site', 'ver_t_spawn'],
  },
  // B Stairs
  {
    id: 'ver_b_stairs',
    name: 'B Stairs',
    type: 'connector',
    team: 'T',
    isSiteEntrance: true,
    vertices: [
      { x: -2200, y: -1000 },
      { x: -1600, y: -1000 },
      { x: -1600, y: -500 },
      { x: -2200, y: -500 },
    ],
    center: { x: -1900, y: -750 },
    adjacentZones: ['ver_b_site', 'ver_mid'],
  },
  // Mid
  {
    id: 'ver_mid',
    name: 'Mid',
    type: 'mid',
    team: 'neutral',
    vertices: [
      { x: -1900, y: -700 },
      { x: -1400, y: -700 },
      { x: -1400, y: 0 },
      { x: -1900, y: 0 },
    ],
    center: { x: -1650, y: -350 },
    adjacentZones: ['ver_a_ramp', 'ver_b_stairs', 'ver_elevator'],
  },
  // Elevator
  {
    id: 'ver_elevator',
    name: 'Elevator',
    type: 'connector',
    team: 'CT',
    vertices: [
      { x: -1200, y: 400 },
      { x: -700, y: 400 },
      { x: -700, y: 900 },
      { x: -1200, y: 900 },
    ],
    center: { x: -950, y: 650 },
    adjacentZones: ['ver_a_site', 'ver_mid'],
  },
  // T Spawn
  {
    id: 'ver_t_spawn',
    name: 'T Spawn',
    type: 't_spawn',
    team: 'T',
    vertices: [
      { x: -1600, y: -1400 },
      { x: -900, y: -1400 },
      { x: -900, y: -700 },
      { x: -1600, y: -700 },
    ],
    center: { x: -1250, y: -1050 },
    adjacentZones: ['ver_a_ramp', 'ver_mid'],
  },
  // CT Spawn
  {
    id: 'ver_ct_spawn',
    name: 'CT Spawn',
    type: 'ct_spawn',
    team: 'CT',
    vertices: [
      { x: -2000, y: 200 },
      { x: -1400, y: 200 },
      { x: -1400, y: 800 },
      { x: -2000, y: 800 },
    ],
    center: { x: -1700, y: 500 },
    adjacentZones: ['ver_a_site', 'ver_b_site'],
  },
];

// ============================================================================
// EXPORT ALL MAP ZONE CONFIGURATIONS
// ============================================================================
export const mapZoneConfigs: Record<string, MapZoneConfig> = {
  de_dust2: {
    mapName: 'de_dust2',
    zones: dust2Zones,
  },
  de_mirage: {
    mapName: 'de_mirage',
    zones: mirageZones,
  },
  de_inferno: {
    mapName: 'de_inferno',
    zones: infernoZones,
  },
  de_nuke: {
    mapName: 'de_nuke',
    zones: nukeZones,
  },
  de_overpass: {
    mapName: 'de_overpass',
    zones: overpassZones,
  },
  de_ancient: {
    mapName: 'de_ancient',
    zones: ancientZones,
  },
  de_anubis: {
    mapName: 'de_anubis',
    zones: anubisZones,
  },
  de_vertigo: {
    mapName: 'de_vertigo',
    zones: vertigoZones,
  },
};

/**
 * Get all supported map names
 */
export function getSupportedMaps(): string[] {
  return Object.keys(mapZoneConfigs);
}

/**
 * Check if a map has zone data
 */
export function hasMapZones(mapName: string): boolean {
  return mapName in mapZoneConfigs;
}
