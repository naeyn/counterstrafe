import { useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Text } from '@react-three/drei';
import type { TickData, MapConfig, Team } from '@counterstrafe/shared';
import * as THREE from 'three';

interface Replay3DCanvasProps {
  mapConfig: MapConfig;
  tickData: TickData | undefined;
  width?: number;
  height?: number;
  followedPlayer?: string | null;
}

const TEAM_COLORS: Record<Team, string> = {
  CT: '#4A90D9',
  T: '#D9A441',
};

export function Replay3DCanvas({
  mapConfig,
  tickData,
  width = 600,
  height = 600,
  followedPlayer,
}: Replay3DCanvasProps) {
  return (
    <div style={{ width, height }} className="rounded-lg overflow-hidden bg-neutral-900">
      <Canvas shadows>
        <Suspense fallback={<LoadingIndicator />}>
          <Scene
            mapConfig={mapConfig}
            tickData={tickData}
            followedPlayer={followedPlayer}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

interface SceneProps {
  mapConfig: MapConfig;
  tickData: TickData | undefined;
  followedPlayer?: string | null;
}

function Scene({ mapConfig, tickData, followedPlayer }: SceneProps) {
  // Convert game coordinates to 3D scene coordinates
  const toSceneCoords = (x: number, y: number, z: number = 0) => {
    // Scale down and center
    const scale = 0.01;
    const centerX = mapConfig.pos_x;
    const centerY = mapConfig.pos_y;

    return {
      x: (x - centerX) * scale,
      y: z * scale, // Use z as height in 3D
      z: -(y - centerY) * scale, // Flip Y for 3D coordinate system
    };
  };

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 20, 10]} intensity={1} castShadow />

      {/* Camera */}
      <PerspectiveCamera makeDefault position={[0, 30, 30]} fov={50} />
      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        maxPolarAngle={Math.PI / 2.1}
        minDistance={10}
        maxDistance={100}
      />

      {/* Ground plane (map floor) */}
      <MapFloor mapConfig={mapConfig} />

      {/* Site markers */}
      {mapConfig.sites && (
        <>
          <SiteMarker
            position={toSceneCoords(mapConfig.sites.A.x, mapConfig.sites.A.y)}
            label="A"
          />
          <SiteMarker
            position={toSceneCoords(mapConfig.sites.B.x, mapConfig.sites.B.y)}
            label="B"
          />
        </>
      )}

      {/* Players */}
      {tickData?.players.map((player) => {
        const pos = toSceneCoords(player.position.x, player.position.y, player.position.z);
        const isFollowed = followedPlayer === player.steamId;

        return (
          <PlayerMesh
            key={player.steamId}
            position={[pos.x, pos.y + 1, pos.z]}
            team={player.team}
            name={player.name}
            health={player.health}
            isAlive={player.isAlive}
            yaw={player.viewAngle ?? 0}
            isFollowed={isFollowed}
          />
        );
      })}

      {/* Active grenades from tick data */}
      {tickData?.grenades?.map((grenade, i) => {
        const pos = toSceneCoords(grenade.position.x, grenade.position.y, grenade.position.z);

        return (
          <GrenadeMesh
            key={`${grenade.type}-${i}`}
            position={[pos.x, pos.y + 0.5, pos.z]}
            type={grenade.type}
          />
        );
      })}
    </>
  );
}

function MapFloor({ mapConfig }: { mapConfig: MapConfig }) {
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(mapConfig.radarImage);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }, [mapConfig.radarImage]);

  // Map size in scene units
  const mapSize = 1024 * 0.01 / Math.abs(mapConfig.scale);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
      <planeGeometry args={[mapSize * 50, mapSize * 50]} />
      <meshStandardMaterial
        map={texture}
        transparent
        opacity={0.8}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

interface PlayerMeshProps {
  position: [number, number, number];
  team: Team;
  name: string;
  health: number;
  isAlive: boolean;
  yaw: number;
  isFollowed: boolean;
}

function PlayerMesh({
  position,
  team,
  name,
  health,
  isAlive,
  yaw,
  isFollowed,
}: PlayerMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const color = TEAM_COLORS[team];

  // Convert yaw to radians (yaw is in degrees, 0 = east, counter-clockwise)
  const rotation = -((yaw - 90) * Math.PI) / 180;

  // Pulse effect for followed player
  useFrame(({ clock }) => {
    if (meshRef.current && isFollowed) {
      const scale = 1 + Math.sin(clock.elapsedTime * 4) * 0.1;
      meshRef.current.scale.setScalar(scale);
    }
  });

  if (!isAlive) {
    // Dead player marker
    return (
      <group position={position}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.5, 32]} />
          <meshStandardMaterial color={color} opacity={0.3} transparent />
        </mesh>
      </group>
    );
  }

  return (
    <group position={position}>
      {/* Player cylinder */}
      <mesh ref={meshRef} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 2, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={isFollowed ? color : '#000000'}
          emissiveIntensity={isFollowed ? 0.3 : 0}
        />
      </mesh>

      {/* View direction indicator */}
      <mesh position={[0, 0.5, 0]} rotation={[0, rotation, 0]}>
        <coneGeometry args={[0.3, 0.8, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>

      {/* Health bar */}
      <mesh position={[0, 2.2, 0]}>
        <boxGeometry args={[1 * (health / 100), 0.15, 0.1]} />
        <meshStandardMaterial color={health > 50 ? '#22c55e' : health > 25 ? '#eab308' : '#ef4444'} />
      </mesh>

      {/* Name label */}
      <Text
        position={[0, 2.5, 0]}
        fontSize={0.4}
        color="white"
        anchorX="center"
        anchorY="bottom"
        outlineWidth={0.02}
        outlineColor="black"
      >
        {name}
      </Text>

      {/* Followed player ring */}
      {isFollowed && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
          <ringGeometry args={[0.8, 1, 32]} />
          <meshStandardMaterial color="#ffffff" opacity={0.5} transparent />
        </mesh>
      )}
    </group>
  );
}

interface SiteMarkerProps {
  position: { x: number; y: number; z: number };
  label: string;
}

function SiteMarker({ position, label }: SiteMarkerProps) {
  return (
    <group position={[position.x, 0.1, position.z]}>
      {/* Site circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2, 2.5, 32]} />
        <meshStandardMaterial color="#ffffff" opacity={0.3} transparent side={THREE.DoubleSide} />
      </mesh>

      {/* Site label */}
      <Text
        position={[0, 0.5, 0]}
        fontSize={2}
        color="white"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor="black"
      >
        {label}
      </Text>
    </group>
  );
}

interface GrenadeMeshProps {
  position: [number, number, number];
  type: string;
}

function GrenadeMesh({ position, type }: GrenadeMeshProps) {
  const color = useMemo(() => {
    switch (type) {
      case 'smoke':
        return '#888888';
      case 'molotov':
      case 'incendiary':
        return '#ff6b00';
      case 'flashbang':
        return '#ffffff';
      case 'hegrenade':
        return '#22c55e';
      default:
        return '#888888';
    }
  }, [type]);

  const radius = type === 'smoke' ? 2 : type === 'molotov' || type === 'incendiary' ? 1.5 : 0.5;

  if (type === 'smoke') {
    return (
      <mesh position={position}>
        <sphereGeometry args={[radius, 16, 16]} />
        <meshStandardMaterial color={color} opacity={0.4} transparent />
      </mesh>
    );
  }

  if (type === 'molotov' || type === 'incendiary') {
    return (
      <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 32]} />
        <meshStandardMaterial color={color} opacity={0.6} transparent emissive={color} emissiveIntensity={0.5} />
      </mesh>
    );
  }

  return (
    <mesh position={position}>
      <sphereGeometry args={[0.2, 8, 8]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
    </mesh>
  );
}

function LoadingIndicator() {
  return (
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#666" />
    </mesh>
  );
}
