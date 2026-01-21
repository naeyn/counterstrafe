import { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import type { TickData, MapConfig, GrenadeState, PlayerTickState } from '@counterstrafe/shared';
import { worldToCanvas, getMapConfig, getDefaultMapConfig } from '@/lib/maps';

interface ReplayCanvasProps {
  mapName: string;
  tickData: TickData | undefined;
  nextTickData?: TickData | undefined;
  isPlaying: boolean;
  playbackSpeed: number;
  smoothingEnabled: boolean;
  width?: number;
  height?: number;
  showNames?: boolean;
  showHealth?: boolean;
  showWeapons?: boolean;
  followedPlayer?: string | null;
  zoomLevel?: number;
}

export interface ReplayCanvasHandle {
  getCanvas: () => HTMLCanvasElement | null;
}

const PLAYER_RADIUS = 12;
const VIEW_CONE_LENGTH = 25;
const VIEW_CONE_ANGLE = 30; // degrees

// Team colors with better contrast
const TEAM_COLORS = {
  CT: { fill: '#4A90D9', stroke: '#2B5B8A', light: 'rgba(74, 144, 217, 0.3)' },
  T: { fill: '#D9A441', stroke: '#8A6B2B', light: 'rgba(217, 164, 65, 0.3)' },
};

export const ReplayCanvas = forwardRef<ReplayCanvasHandle, ReplayCanvasProps>(function ReplayCanvas({
  mapName,
  tickData,
  nextTickData,
  isPlaying,
  playbackSpeed,
  smoothingEnabled,
  width = 800,
  height = 800,
  showNames = true,
  showHealth = true,
  showWeapons = false,
  followedPlayer = null,
  zoomLevel = 1.0,
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Expose canvas ref to parent
  useImperativeHandle(ref, () => ({
    getCanvas: () => canvasRef.current,
  }));
  const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
  const mapConfig = getMapConfig(mapName) || getDefaultMapConfig();
  const animationFrameRef = useRef<number>();
  const tickStartTimeRef = useRef<number>(0);

  const tickDataRef = useRef<TickData | undefined>(tickData);
  const nextTickDataRef = useRef<TickData | undefined>(nextTickData);
  const isPlayingRef = useRef(isPlaying);
  const playbackSpeedRef = useRef(playbackSpeed);
  const smoothingEnabledRef = useRef(smoothingEnabled);
  const mapConfigRef = useRef(mapConfig);
  const mapImageRef = useRef<HTMLImageElement | null>(mapImage);
  const showNamesRef = useRef(showNames);
  const showHealthRef = useRef(showHealth);
  const showWeaponsRef = useRef(showWeapons);
  const widthRef = useRef(width);
  const heightRef = useRef(height);
  const renderFrameRef = useRef<(() => void) | null>(null);
  const followedPlayerRef = useRef(followedPlayer);
  const zoomLevelRef = useRef(zoomLevel);

  // Load map image
  useEffect(() => {
    if (!mapConfig.radarImage) return;

    const img = new Image();
    img.onload = () => setMapImage(img);
    img.onerror = () => {
      console.warn(`Failed to load map image: ${mapConfig.radarImage}`);
      setMapImage(null);
    };
    img.src = mapConfig.radarImage;
  }, [mapConfig.radarImage]);

  useEffect(() => {
    tickDataRef.current = tickData;
    nextTickDataRef.current = nextTickData;
    isPlayingRef.current = isPlaying;
    playbackSpeedRef.current = playbackSpeed;
    smoothingEnabledRef.current = smoothingEnabled;
    mapConfigRef.current = mapConfig;
    mapImageRef.current = mapImage;
    showNamesRef.current = showNames;
    showHealthRef.current = showHealth;
    showWeaponsRef.current = showWeapons;
    widthRef.current = width;
    heightRef.current = height;
    followedPlayerRef.current = followedPlayer;
    zoomLevelRef.current = zoomLevel;
  }, [tickData, nextTickData, isPlaying, playbackSpeed, smoothingEnabled, mapConfig, mapImage, showNames, showHealth, showWeapons, width, height, followedPlayer, zoomLevel]);

  useEffect(() => {
    if (!tickData) return;
    tickStartTimeRef.current = performance.now();
  }, [tickData]);

  // Render canvas with interpolation between sampled ticks.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const currentTick = tickDataRef.current;
      const nextTick = nextTickDataRef.current;
      const currentMapConfig = mapConfigRef.current;
      const currentMapImage = mapImageRef.current;
      const canvasWidth = widthRef.current;
      const canvasHeight = heightRef.current;
      const currentFollowedPlayer = followedPlayerRef.current;
      const currentZoom = zoomLevelRef.current;
      const shouldAnimate = isPlayingRef.current && !!nextTick && smoothingEnabledRef.current;
      const tickDurationMs = 1000 / 8 / Math.max(0.1, playbackSpeedRef.current);

      // Clear canvas with new design system background
      ctx.fillStyle = '#131316';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Calculate camera offset if following a player
      let cameraOffsetX = 0;
      let cameraOffsetY = 0;
      const isFollowing = currentFollowedPlayer && currentTick && currentZoom > 1;

      if (isFollowing) {
        const followedPlayerData = currentTick.players.find(
          (p) => p.steamId === currentFollowedPlayer
        );
        if (followedPlayerData && followedPlayerData.isAlive) {
          const playerCanvasPos = worldToCanvas(
            followedPlayerData.position.x,
            followedPlayerData.position.y,
            currentMapConfig,
            canvasWidth,
            canvasHeight
          );
          // Center the player on screen
          cameraOffsetX = canvasWidth / 2 - playerCanvasPos.x * currentZoom;
          cameraOffsetY = canvasHeight / 2 - playerCanvasPos.y * currentZoom;
        }
      }

      // Save context state before transformations
      ctx.save();

      // Apply camera transformations if following
      if (isFollowing) {
        ctx.translate(cameraOffsetX, cameraOffsetY);
        ctx.scale(currentZoom, currentZoom);
      }

      // Draw map image
      if (currentMapImage) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(currentMapImage, 0, 0, canvasWidth, canvasHeight);
        ctx.globalAlpha = 1;
      } else {
        // Draw grid if no map
        ctx.strokeStyle = '#222225';
        ctx.lineWidth = 1;
        for (let i = 0; i <= canvasWidth; i += 40) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, canvasHeight);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(canvasWidth, i);
          ctx.stroke();
        }
      }

      // Draw bomb site indicators
      drawSiteMarkers(ctx, currentMapConfig, canvasWidth, canvasHeight);

      if (currentTick) {
        const progress = shouldAnimate
          ? Math.min(1, (performance.now() - tickStartTimeRef.current) / tickDurationMs)
          : 0;
        const drawTick =
          nextTick && smoothingEnabledRef.current
            ? interpolateTickData(currentTick, nextTick, progress)
            : currentTick;

        renderTickData(
          ctx,
          drawTick,
          currentMapConfig,
          canvasWidth,
          canvasHeight,
          showNamesRef.current,
          showHealthRef.current,
          showWeaponsRef.current
        );
      }

      // Restore context state
      ctx.restore();

      // Draw zoom indicator when following
      if (isFollowing) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(8, 8, 80, 24);
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`Zoom: ${currentZoom.toFixed(1)}x`, 16, 24);
      }
    };

    renderFrameRef.current = render;
    render();
  }, []);

  useEffect(() => {
    if (!isPlaying || !smoothingEnabled) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = undefined;
      }
      renderFrameRef.current?.();
      return;
    }

    const animate = () => {
      renderFrameRef.current?.();
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying, smoothingEnabled]);

  useEffect(() => {
    if (!isPlaying || !smoothingEnabled) {
      renderFrameRef.current?.();
    }
  }, [tickData, nextTickData, mapImage, mapConfig, width, height, showNames, showHealth, showWeapons, isPlaying, smoothingEnabled, followedPlayer, zoomLevel]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded-lg"
      style={{ width, height }}
    />
  );
});

function renderTickData(
  ctx: CanvasRenderingContext2D,
  tickData: TickData,
  mapConfig: MapConfig,
  width: number,
  height: number,
  showNames: boolean,
  showHealth: boolean,
  showWeapons: boolean
) {
  // Separate ground effects (deployed smokes, fires) from flying grenades
  const groundEffects: GrenadeState[] = [];
  const flyingGrenades: GrenadeState[] = [];

  for (const grenade of tickData.grenades) {
    if (!grenade.isActive) continue;
    // Deployed effects have IDs starting with "effect_"
    if (grenade.id.startsWith('effect_')) {
      groundEffects.push(grenade);
    } else {
      flyingGrenades.push(grenade);
    }
  }

  // Draw ground effects first (under everything)
  for (const grenade of groundEffects) {
    drawGroundEffect(ctx, grenade, mapConfig, width, height);
  }

  // Collect all renderable entities with Z for sorting
  type RenderEntity =
    | { type: 'player'; data: PlayerTickState; z: number }
    | { type: 'grenade'; data: GrenadeState; z: number }
    | { type: 'dead'; data: PlayerTickState; z: number };

  const entities: RenderEntity[] = [];

  // Add alive players
  for (const player of tickData.players) {
    if (player.isAlive) {
      entities.push({ type: 'player', data: player, z: player.position.z });
    } else {
      entities.push({ type: 'dead', data: player, z: player.position.z });
    }
  }

  // Add flying grenades
  for (const grenade of flyingGrenades) {
    entities.push({ type: 'grenade', data: grenade, z: grenade.position.z });
  }

  // Sort by Z (lower Z = drawn first = appears behind)
  entities.sort((a, b) => a.z - b.z);

  // Render entities in Z order
  for (const entity of entities) {
    if (entity.type === 'dead') {
      drawDeadPlayer(ctx, entity.data, mapConfig, width, height);
    } else if (entity.type === 'player') {
      drawPlayer(ctx, entity.data, mapConfig, width, height, showNames, showHealth, showWeapons);
    } else if (entity.type === 'grenade') {
      drawFlyingGrenade(ctx, entity.data, mapConfig, width, height);
    }
  }
}

function interpolateTickData(current: TickData, next: TickData, alpha: number): TickData {
  const nextPlayers = new Map(next.players.map((player) => [player.steamId, player]));
  const nextGrenades = new Map(next.grenades.map((grenade) => [grenade.id, grenade]));

  return {
    tick: current.tick,
    players: current.players.map((player) =>
      interpolatePlayer(player, nextPlayers.get(player.steamId), alpha)
    ),
    grenades: current.grenades.map((grenade) =>
      interpolateGrenade(grenade, nextGrenades.get(grenade.id), alpha)
    ),
  };
}

function interpolatePlayer(
  current: PlayerTickState,
  next: PlayerTickState | undefined,
  alpha: number
): PlayerTickState {
  if (!next || current.isAlive !== next.isAlive) {
    return current;
  }

  return {
    ...current,
    position: {
      x: lerp(current.position.x, next.position.x, alpha),
      y: lerp(current.position.y, next.position.y, alpha),
      z: lerp(current.position.z, next.position.z, alpha),
    },
    viewAngle: lerpAngle(current.viewAngle, next.viewAngle, alpha),
  };
}

function interpolateGrenade(
  current: GrenadeState,
  next: GrenadeState | undefined,
  alpha: number
): GrenadeState {
  if (!next || !current.isActive || !next.isActive) {
    return current;
  }

  return {
    ...current,
    position: {
      x: lerp(current.position.x, next.position.x, alpha),
      y: lerp(current.position.y, next.position.y, alpha),
      z: lerp(current.position.z, next.position.z, alpha),
    },
  };
}

function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

function lerpAngle(from: number, to: number, alpha: number): number {
  const delta = ((to - from + 540) % 360) - 180;
  return from + delta * alpha;
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerTickState,
  mapConfig: MapConfig,
  width: number,
  height: number,
  showNames: boolean,
  showHealth: boolean,
  showWeapons: boolean
) {
  const pos = worldToCanvas(player.position.x, player.position.y, mapConfig, width, height);

  // Skip if outside canvas
  if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) return;

  const colors = player.team === 'CT' ? TEAM_COLORS.CT : TEAM_COLORS.T;
  const flashIntensity = player.isFlashed / 255;

  // Draw view cone
  drawViewCone(ctx, pos.x, pos.y, player.viewAngle, colors.light);

  // Draw player shadow for depth
  ctx.beginPath();
  ctx.arc(pos.x + 2, pos.y + 2, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fill();

  // Outer ring (darker stroke for contrast)
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, PLAYER_RADIUS + 2, 0, Math.PI * 2);
  ctx.strokeStyle = colors.stroke;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Fill with team color
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = colors.fill;
  ctx.fill();

  // Inner highlight for 3D effect
  ctx.beginPath();
  ctx.arc(pos.x - 3, pos.y - 3, PLAYER_RADIUS * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fill();

  // Overlay flash effect (white with varying opacity)
  if (flashIntensity > 0.05) {
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.85, flashIntensity)})`;
    ctx.fill();
  }

  // Health bar (if not full)
  if (showHealth && player.health < 100) {
    const healthPercent = player.health / 100;
    const barWidth = PLAYER_RADIUS * 2;
    const barHeight = 4;
    const barY = pos.y + PLAYER_RADIUS + 5;

    // Background with border
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(pos.x - barWidth / 2 - 1, barY - 1, barWidth + 2, barHeight + 2);

    // Health gradient
    const healthColor = healthPercent > 0.5 ? '#22c55e' : healthPercent > 0.25 ? '#eab308' : '#ef4444';
    ctx.fillStyle = healthColor;
    ctx.fillRect(pos.x - barWidth / 2, barY, barWidth * healthPercent, barHeight);
  }

  // Player name with better shadow
  if (showNames) {
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const nameY = pos.y - PLAYER_RADIUS - 8;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillText(player.name, pos.x + 1, nameY + 1);

    // Text
    ctx.fillStyle = '#ffffff';
    ctx.fillText(player.name, pos.x, nameY);
  }

  // Weapon indicator
  if (showWeapons) {
    ctx.font = '9px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.fillText(player.weapon, pos.x, pos.y + PLAYER_RADIUS + 18);
  }

  // Bomb carrier indicator
  if (player.hasBomb) {
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bomb icon
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(pos.x + PLAYER_RADIUS, pos.y - PLAYER_RADIUS, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = 'bold 7px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('C4', pos.x + PLAYER_RADIUS, pos.y - PLAYER_RADIUS + 3);
  }

  // Defuser indicator
  if (player.hasDefuser) {
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.arc(pos.x + PLAYER_RADIUS - 2, pos.y - PLAYER_RADIUS + 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e40af';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawDeadPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerTickState,
  mapConfig: MapConfig,
  width: number,
  height: number
) {
  const pos = worldToCanvas(player.position.x, player.position.y, mapConfig, width, height);

  if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) return;

  const colors = player.team === 'CT' ? TEAM_COLORS.CT : TEAM_COLORS.T;
  ctx.strokeStyle = colors.fill;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.4;

  const size = 7;
  ctx.beginPath();
  ctx.moveTo(pos.x - size, pos.y - size);
  ctx.lineTo(pos.x + size, pos.y + size);
  ctx.moveTo(pos.x + size, pos.y - size);
  ctx.lineTo(pos.x - size, pos.y + size);
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function drawViewCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string
) {
  // Convert yaw to radians (CS2 uses degrees, 0 = east, counterclockwise)
  const rad = (-angle * Math.PI) / 180;
  const halfCone = (VIEW_CONE_ANGLE * Math.PI) / 180;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, VIEW_CONE_LENGTH, rad - halfCone, rad + halfCone);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawGroundEffect(
  ctx: CanvasRenderingContext2D,
  grenade: GrenadeState,
  mapConfig: MapConfig,
  width: number,
  height: number
) {
  const pos = worldToCanvas(grenade.position.x, grenade.position.y, mapConfig, width, height);

  // Skip if outside canvas
  if (pos.x < -60 || pos.x > width + 60 || pos.y < -60 || pos.y > height + 60) return;

  if (grenade.type === 'smoke') {
    // Deployed smoke - large cloud with better visibility
    const radius = 50;

    // Outer glow
    const outerGradient = ctx.createRadialGradient(pos.x, pos.y, radius * 0.7, pos.x, pos.y, radius * 1.2);
    outerGradient.addColorStop(0, 'rgba(200, 200, 200, 0.3)');
    outerGradient.addColorStop(1, 'rgba(150, 150, 150, 0)');
    ctx.fillStyle = outerGradient;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Main smoke body
    const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius);
    gradient.addColorStop(0, 'rgba(220, 220, 220, 0.9)');
    gradient.addColorStop(0.5, 'rgba(180, 180, 180, 0.75)');
    gradient.addColorStop(0.8, 'rgba(150, 150, 150, 0.5)');
    gradient.addColorStop(1, 'rgba(120, 120, 120, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Inner cloud texture
    ctx.beginPath();
    ctx.arc(pos.x - 12, pos.y - 8, 22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(230, 230, 230, 0.4)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + 10, pos.y + 10, 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200, 200, 200, 0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + 5, pos.y - 12, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240, 240, 240, 0.3)';
    ctx.fill();

    // Edge outline for better visibility
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(100, 100, 100, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

  } else if (grenade.type === 'molotov' || grenade.type === 'incendiary') {
    // Fire effect - more vibrant
    const radius = 38;

    // Outer heat glow
    const heatGlow = ctx.createRadialGradient(pos.x, pos.y, radius * 0.5, pos.x, pos.y, radius * 1.3);
    heatGlow.addColorStop(0, 'rgba(255, 100, 0, 0.2)');
    heatGlow.addColorStop(1, 'rgba(255, 50, 0, 0)');
    ctx.fillStyle = heatGlow;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius * 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Main fire
    const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, radius);
    gradient.addColorStop(0, 'rgba(255, 230, 100, 0.9)');
    gradient.addColorStop(0.3, 'rgba(255, 150, 0, 0.8)');
    gradient.addColorStop(0.6, 'rgba(255, 80, 0, 0.6)');
    gradient.addColorStop(0.85, 'rgba(180, 30, 0, 0.4)');
    gradient.addColorStop(1, 'rgba(100, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Flame tongues
    const flameCount = 8;
    for (let i = 0; i < flameCount; i++) {
      const baseAngle = (i / flameCount) * Math.PI * 2;
      const flameX = pos.x + Math.cos(baseAngle) * (radius * 0.6);
      const flameY = pos.y + Math.sin(baseAngle) * (radius * 0.6);

      ctx.beginPath();
      ctx.arc(flameX, flameY, 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 200, 50, 0.6)';
      ctx.fill();
    }

    // Center hot spot
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 200, 0.7)';
    ctx.fill();

    // Pulsing edge
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius - 3, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 100, 0, 0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawFlyingGrenade(
  ctx: CanvasRenderingContext2D,
  grenade: GrenadeState,
  mapConfig: MapConfig,
  width: number,
  height: number
) {
  const pos = worldToCanvas(grenade.position.x, grenade.position.y, mapConfig, width, height);

  // Skip if outside canvas
  if (pos.x < -20 || pos.x > width + 20 || pos.y < -20 || pos.y > height + 20) return;

  // Base grenade appearance - larger and more distinct
  let color: string;
  let strokeColor: string;
  let glowColor: string;
  let radius = 8;
  let icon = '';

  switch (grenade.type) {
    case 'smoke':
      color = '#9CA3AF';
      strokeColor = '#6B7280';
      glowColor = 'rgba(156, 163, 175, 0.6)';
      icon = 'S';
      break;
    case 'flashbang':
      color = '#FEFCE8';
      strokeColor = '#FDE047';
      glowColor = 'rgba(253, 224, 71, 0.7)';
      radius = 7;
      icon = 'F';
      break;
    case 'hegrenade':
      color = '#4ADE80';
      strokeColor = '#16A34A';
      glowColor = 'rgba(74, 222, 128, 0.6)';
      icon = 'H';
      break;
    case 'molotov':
    case 'incendiary':
      color = '#FB923C';
      strokeColor = '#EA580C';
      glowColor = 'rgba(251, 146, 60, 0.6)';
      icon = 'M';
      break;
    case 'decoy':
      color = '#C084FC';
      strokeColor = '#9333EA';
      glowColor = 'rgba(192, 132, 252, 0.5)';
      radius = 6;
      icon = 'D';
      break;
    default:
      color = '#FCD34D';
      strokeColor = '#F59E0B';
      glowColor = 'rgba(252, 211, 77, 0.5)';
      icon = '?';
  }

  // Outer glow
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = glowColor;
  ctx.fill();

  // Drop shadow
  ctx.beginPath();
  ctx.arc(pos.x + 1, pos.y + 1, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fill();

  // Grenade body with stroke
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Icon/letter inside
  ctx.font = 'bold 9px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = strokeColor;
  ctx.fillText(icon, pos.x, pos.y + 1);

  // Team indicator - small dot
  const teamColor = grenade.team === 'CT' ? TEAM_COLORS.CT.fill : TEAM_COLORS.T.fill;
  ctx.beginPath();
  ctx.arc(pos.x + radius - 2, pos.y - radius + 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = teamColor;
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawSiteMarkers(
  ctx: CanvasRenderingContext2D,
  mapConfig: MapConfig,
  width: number,
  height: number
) {
  if (!mapConfig.sites) return;

  const sites = [
    { label: 'A', coords: mapConfig.sites.A },
    { label: 'B', coords: mapConfig.sites.B },
  ];

  for (const site of sites) {
    const pos = worldToCanvas(site.coords.x, site.coords.y, mapConfig, width, height);

    // Skip if outside canvas
    if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) continue;

    // Draw site circle background
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fill();

    // Draw dashed circle border
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw site label
    ctx.font = 'bold 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Text shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillText(site.label, pos.x + 1, pos.y + 1);

    // Main text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText(site.label, pos.x, pos.y);
  }
}
