// Demo types
export interface Demo {
  id: string;
  filename: string;
  mapName: string;
  durationSeconds: number;
  tickRate: number;
  playedAt: string;
  uploadedAt: string;
  status: DemoStatus;
  filePath: string;
  parsedPath: string | null;
  errorMessage: string | null;
}

export type DemoStatus = 'uploaded' | 'parsing' | 'ready' | 'error';

// Player types
export interface DemoPlayer {
  id: string;
  demoId: string;
  steamId: string;
  name: string;
  team: Team;
  kills: number;
  deaths: number;
  assists: number;
  adr: number;
  hltvRating: number;
}

export type Team = 'CT' | 'T';

// Round types
export interface Round {
  id: string;
  demoId: string;
  roundNumber: number;
  winner: Team;
  winReason: WinReason;
  ctScore: number;
  tScore: number;
  startTick: number;
  endTick: number;
  freezeTimeEndTick: number;
}

export type WinReason =
  | 'elimination'
  | 'bomb_defused'
  | 'bomb_exploded'
  | 'time_ran_out'
  | 'target_saved';

// Parsed demo data for replay
export interface ParsedDemo {
  metadata: DemoMetadata;
  players: ParsedPlayer[];
  rounds: ParsedRound[];
  header: DemoHeader;
}

export interface DemoMetadata {
  mapName: string;
  duration: number;
  tickRate: number;
  serverName: string;
  date: string;
}

export interface DemoHeader {
  totalTicks: number;
  tickRate: number;
}

export interface ParsedPlayer {
  steamId: string;
  name: string;
  team: Team;
  startTeam: Team;
}

export interface ParsedRound {
  roundNumber: number;
  startTick: number;
  endTick: number;
  freezeTimeEndTick: number;
  winner: Team;
  winReason: WinReason;
  ctScore: number;
  tScore: number;
  ticks: TickData[];
  events: GameEvent[];
}

// Tick data (sampled every 8 ticks for performance)
export interface TickData {
  tick: number;
  players: PlayerTickState[];
  grenades: GrenadeState[];
}

export interface PlayerTickState {
  steamId: string;
  name: string;
  team: Team;
  position: Vector3;
  viewAngle: number; // yaw in degrees
  health: number;
  armor: number;
  weapon: string;
  isAlive: boolean;
  isFlashed: number; // 0-255, flash intensity
  money: number;
  hasDefuser: boolean;
  hasBomb: boolean;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Vector2 {
  x: number;
  y: number;
}

// Grenade types
export interface GrenadeState {
  id: string;
  type: GrenadeType;
  position: Vector3;
  thrower: string; // steamId
  team: Team;
  isActive: boolean;
  startTick: number;
  endTick?: number;
}

export type GrenadeType =
  | 'smoke'
  | 'flashbang'
  | 'molotov'
  | 'incendiary'
  | 'hegrenade'
  | 'decoy';

// Game events
export interface GameEvent {
  tick: number;
  type: GameEventType;
  data: GameEventData;
}

export type GameEventType =
  | 'kill'
  | 'bomb_planted'
  | 'bomb_defused'
  | 'bomb_exploded'
  | 'round_start'
  | 'round_end'
  | 'grenade_thrown'
  | 'player_hurt';

export interface KillEvent {
  type: 'kill';
  attacker: string; // steamId
  attackerName: string;
  victim: string;
  victimName: string;
  weapon: string;
  headshot: boolean;
  penetrated: boolean;
  attackerBlind: boolean;
  noScope: boolean;
  throughSmoke: boolean;
  position: Vector3;
}

export interface BombEvent {
  type: 'bomb_planted' | 'bomb_defused' | 'bomb_exploded';
  player?: string;
  playerName?: string;
  site: 'A' | 'B';
  position: Vector3;
}

export interface PlayerHurtEvent {
  type: 'player_hurt';
  attacker: string;
  victim: string;
  damage: number;
  damageArmor: number;
  weapon: string;
  hitgroup: number;
}

export type GameEventData = KillEvent | BombEvent | PlayerHurtEvent | {
  type: 'round_start' | 'round_end' | 'grenade_thrown';
  [key: string]: unknown;
};

// Map configuration for 2D rendering
export interface MapConfig {
  name: string;
  displayName: string;
  radarImage: string;
  pos_x: number;  // top-left X coordinate
  pos_y: number;  // top-left Y coordinate
  scale: number;  // units per pixel
  rotate?: number;
  zoom?: number;
}

// API response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface DemoListResponse {
  demos: Demo[];
  total: number;
}

export interface UploadResponse {
  id: string;
  status: DemoStatus;
}

export interface ParsedDemoResponse {
  demo: Demo;
  parsed: ParsedDemo;
}
