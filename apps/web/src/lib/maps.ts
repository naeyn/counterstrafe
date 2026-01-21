import type { MapConfig } from '@counterstrafe/shared';

// CS2 map configurations for coordinate transformation
// These values convert in-game coordinates to radar image pixels
// Site coordinates are approximate center points for bomb sites
export const mapConfigs: Record<string, MapConfig> = {
  de_dust2: {
    name: 'de_dust2',
    displayName: 'Dust II',
    radarImage: '/maps/de_dust2_radar_psd.png',
    pos_x: -2476,
    pos_y: 3239,
    scale: 4.4,
    sites: {
      A: { x: 1128, y: 2518 },
      B: { x: -1530, y: 2698 },
    },
  },
  de_mirage: {
    name: 'de_mirage',
    displayName: 'Mirage',
    radarImage: '/maps/de_mirage_radar_psd.png',
    pos_x: -3230,
    pos_y: 1713,
    scale: 5.0,
    sites: {
      A: { x: -286, y: -98 },
      B: { x: -2170, y: -485 },
    },
  },
  de_inferno: {
    name: 'de_inferno',
    displayName: 'Inferno',
    radarImage: '/maps/de_inferno_radar_psd.png',
    pos_x: -2087,
    pos_y: 3870,
    scale: 4.9,
    sites: {
      A: { x: 2030, y: 470 },
      B: { x: 165, y: 2880 },
    },
  },
  de_nuke: {
    name: 'de_nuke',
    displayName: 'Nuke',
    radarImage: '/maps/de_nuke_radar_psd.png',
    pos_x: -3453,
    pos_y: 2887,
    scale: 7.0,
    sites: {
      A: { x: 640, y: -660 },
      B: { x: 520, y: -730 },
    },
  },
  de_overpass: {
    name: 'de_overpass',
    displayName: 'Overpass',
    radarImage: '/maps/de_overpass_radar_psd.png',
    pos_x: -4831,
    pos_y: 1781,
    scale: 5.2,
    sites: {
      A: { x: -1596, y: -550 },
      B: { x: -2150, y: 380 },
    },
  },
  de_ancient: {
    name: 'de_ancient',
    displayName: 'Ancient',
    radarImage: '/maps/de_ancient_radar_psd.png',
    pos_x: -2953,
    pos_y: 2164,
    scale: 5.0,
    sites: {
      A: { x: -518, y: -528 },
      B: { x: 576, y: -988 },
    },
  },
  de_anubis: {
    name: 'de_anubis',
    displayName: 'Anubis',
    radarImage: '/maps/de_anubis_radar_psd.png',
    pos_x: -2796,
    pos_y: 3328,
    scale: 5.22,
    sites: {
      A: { x: -315, y: 940 },
      B: { x: -570, y: 2140 },
    },
  },
  de_vertigo: {
    name: 'de_vertigo',
    displayName: 'Vertigo',
    radarImage: '/maps/de_vertigo_radar_psd.png',
    pos_x: -3168,
    pos_y: 1762,
    scale: 4.0,
    sites: {
      A: { x: -1050, y: 340 },
      B: { x: -2230, y: -190 },
    },
  },
};

export function getMapConfig(mapName: string): MapConfig | undefined {
  return mapConfigs[mapName];
}

// Convert in-game coordinates to canvas pixels
export function worldToCanvas(
  worldX: number,
  worldY: number,
  config: MapConfig,
  canvasWidth: number,
  canvasHeight: number,
  imageWidth: number = 1024,
  imageHeight: number = 1024
): { x: number; y: number } {
  // Convert world coordinates to radar image pixels
  const radarX = (worldX - config.pos_x) / config.scale;
  const radarY = (config.pos_y - worldY) / config.scale;

  // Scale to canvas size
  const scaleX = canvasWidth / imageWidth;
  const scaleY = canvasHeight / imageHeight;

  return {
    x: radarX * scaleX,
    y: radarY * scaleY,
  };
}

// Get default map config for unknown maps
export function getDefaultMapConfig(): MapConfig {
  return {
    name: 'unknown',
    displayName: 'Unknown Map',
    radarImage: '',
    pos_x: 0,
    pos_y: 0,
    scale: 1,
  };
}
