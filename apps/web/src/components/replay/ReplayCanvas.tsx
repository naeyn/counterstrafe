import { useRef, useEffect, useState } from 'react';
import type { TickData, MapConfig, GrenadeState } from '@cs2-analyzer/shared';
import { worldToCanvas, getMapConfig, getDefaultMapConfig } from '@/lib/maps';

interface ReplayCanvasProps {
  mapName: string;
  tickData: TickData | undefined;
  width?: number;
  height?: number;
  showNames?: boolean;
  showHealth?: boolean;
  showWeapons?: boolean;
}

const PLAYER_RADIUS = 12;
const VIEW_CONE_LENGTH = 25;
const VIEW_CONE_ANGLE = 30; // degrees

export function ReplayCanvas({
  mapName,
  tickData,
  width = 800,
  height = 800,
  showNames = true,
  showHealth = true,
  showWeapons = false,
}: ReplayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mapImage, setMapImage] = useState<HTMLImageElement | null>(null);
  const mapConfig = getMapConfig(mapName) || getDefaultMapConfig();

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

  // Render canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas with new design system background
    ctx.fillStyle = '#131316';
    ctx.fillRect(0, 0, width, height);

    // Draw map image
    if (mapImage) {
      ctx.globalAlpha = 0.8;
      ctx.drawImage(mapImage, 0, 0, width, height);
      ctx.globalAlpha = 1;
    } else {
      // Draw grid if no map - using new design system colors
      ctx.strokeStyle = '#222225';
      ctx.lineWidth = 1;
      for (let i = 0; i <= width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(width, i);
        ctx.stroke();
      }
    }

    if (!tickData) return;

    // Draw grenades first (under players)
    for (const grenade of tickData.grenades) {
      drawGrenade(ctx, grenade, mapConfig, width, height);
    }

    // Draw players
    for (const player of tickData.players) {
      if (!player.isAlive) continue;

      const pos = worldToCanvas(
        player.position.x,
        player.position.y,
        mapConfig,
        width,
        height
      );

      // Skip if outside canvas
      if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) continue;

      // Draw view cone
      drawViewCone(ctx, pos.x, pos.y, player.viewAngle, player.team);

      // Draw player circle
      const teamColor = player.team === 'CT' ? '#5D79AE' : '#DE9B35';
      const flashIntensity = player.isFlashed / 255;

      // Outer ring
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, PLAYER_RADIUS + 2, 0, Math.PI * 2);
      ctx.strokeStyle = teamColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fill with team color
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = teamColor;
      ctx.fill();

      // Overlay flash effect (white with varying opacity)
      if (flashIntensity > 0.05) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.9, flashIntensity)})`;
        ctx.fill();
      }

      // Health bar (if not full)
      if (showHealth && player.health < 100) {
        const healthPercent = player.health / 100;
        const barWidth = PLAYER_RADIUS * 2;
        const barHeight = 3;
        const barY = pos.y + PLAYER_RADIUS + 4;

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(pos.x - barWidth / 2, barY, barWidth, barHeight);

        // Health
        ctx.fillStyle = healthPercent > 0.5 ? '#22c55e' : healthPercent > 0.25 ? '#eab308' : '#ef4444';
        ctx.fillRect(pos.x - barWidth / 2, barY, barWidth * healthPercent, barHeight);
      }

      // Player name
      if (showNames) {
        ctx.font = '500 10px Outfit, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'white';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.lineWidth = 3;
        const nameY = pos.y - PLAYER_RADIUS - 6;
        ctx.strokeText(player.name, pos.x, nameY);
        ctx.fillText(player.name, pos.x, nameY);
      }

      // Weapon indicator
      if (showWeapons) {
        ctx.font = '8px Outfit, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillText(player.weapon, pos.x, pos.y + PLAYER_RADIUS + 16);
      }

      // Bomb carrier indicator
      if (player.hasBomb) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Defuser indicator
      if (player.hasDefuser) {
        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.arc(pos.x + PLAYER_RADIUS - 2, pos.y - PLAYER_RADIUS + 2, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw dead players (X marks)
    for (const player of tickData.players) {
      if (player.isAlive) continue;

      const pos = worldToCanvas(
        player.position.x,
        player.position.y,
        mapConfig,
        width,
        height
      );

      if (pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height) continue;

      const teamColor = player.team === 'CT' ? '#5D79AE' : '#DE9B35';
      ctx.strokeStyle = teamColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;

      const size = 6;
      ctx.beginPath();
      ctx.moveTo(pos.x - size, pos.y - size);
      ctx.lineTo(pos.x + size, pos.y + size);
      ctx.moveTo(pos.x + size, pos.y - size);
      ctx.lineTo(pos.x - size, pos.y + size);
      ctx.stroke();

      ctx.globalAlpha = 1;
    }
  }, [tickData, mapImage, mapConfig, width, height, showNames, showHealth, showWeapons]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="rounded-lg"
      style={{ width, height }}
    />
  );
}

function drawViewCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  team: string
) {
  const teamColor = team === 'CT' ? 'rgba(93, 121, 174, 0.3)' : 'rgba(222, 155, 53, 0.3)';

  // Convert yaw to radians (CS2 uses degrees, 0 = east, counterclockwise)
  const rad = (-angle * Math.PI) / 180;
  const halfCone = (VIEW_CONE_ANGLE * Math.PI) / 180;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, VIEW_CONE_LENGTH, rad - halfCone, rad + halfCone);
  ctx.closePath();
  ctx.fillStyle = teamColor;
  ctx.fill();
}

function drawGrenade(
  ctx: CanvasRenderingContext2D,
  grenade: GrenadeState,
  mapConfig: MapConfig,
  width: number,
  height: number
) {
  if (!grenade.isActive) return;

  const pos = worldToCanvas(
    grenade.position.x,
    grenade.position.y,
    mapConfig,
    width,
    height
  );

  switch (grenade.type) {
    case 'smoke':
      // Draw smoke circle
      const gradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 60);
      gradient.addColorStop(0, 'rgba(128, 128, 128, 0.8)');
      gradient.addColorStop(1, 'rgba(128, 128, 128, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 60, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'molotov':
    case 'incendiary':
      // Draw fire
      const fireGradient = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 45);
      fireGradient.addColorStop(0, 'rgba(255, 100, 0, 0.6)');
      fireGradient.addColorStop(0.5, 'rgba(255, 50, 0, 0.4)');
      fireGradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
      ctx.fillStyle = fireGradient;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 45, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'flashbang':
      // Draw flash indicator
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
      ctx.fill();
      break;

    case 'hegrenade':
      // Draw HE indicator
      ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
      ctx.fill();
      break;

    default:
      // Generic grenade
      ctx.fillStyle = 'rgba(255, 255, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
      ctx.fill();
  }
}
