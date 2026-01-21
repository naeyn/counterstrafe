// Re-export zone types
export * from './zones.js';

// Re-export pattern types
export * from './patterns.js';

// Re-export role types
export * from './roles.js';

// Re-export decision types
export * from './decisions.js';

// Re-export review types
export * from './reviews.js';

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
  // Team names (clan tags) - optional as not all demos have this info
  ctTeamName?: string;
  tTeamName?: string;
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
  hasHelmet: boolean;
  inventory?: string[]; // All weapons in inventory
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
  | 'grenade_detonate'
  | 'player_hurt'
  | 'player_blind';

export interface KillEvent {
  type: 'kill';
  attacker: string; // steamId
  attackerName: string;
  victim: string;
  victimName: string;
  assister?: string; // steamId of assister (if any)
  assisterName?: string;
  assistedFlash?: boolean; // true if this was a flash assist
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
  attackerName: string;
  victim: string;
  victimName: string;
  damage: number;
  damageArmor: number;
  weapon: string;
  hitgroup: number;
}

export interface PlayerBlindEvent {
  type: 'player_blind';
  attacker: string;
  attackerName: string;
  victim: string;
  victimName: string;
  blindDuration: number; // seconds
}

export interface GrenadeDetonateEvent {
  type: 'grenade_detonate';
  grenadeType: 'smoke' | 'flashbang' | 'hegrenade' | 'molotov' | 'incendiary';
  thrower: string;
  throwerName: string;
  position: Vector3;
}

export type GameEventData = KillEvent | BombEvent | PlayerHurtEvent | PlayerBlindEvent | GrenadeDetonateEvent | {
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
  sites?: {
    A: Vector2;
    B: Vector2;
  };
}

// ==================== ANALYSIS TYPES ====================

// Player match statistics
export interface PlayerStats {
  steamId: string;
  name: string;
  team: Team;
  startTeam: Team;
  // Basic stats
  kills: number;
  deaths: number;
  assists: number;
  // Combat stats
  headshots: number;
  headshotPercentage: number;
  damageDealt: number;
  adr: number; // Average Damage per Round
  // Advanced stats
  kast: number; // Kill/Assist/Survived/Traded percentage
  entryKills: number;
  entryDeaths: number;
  clutchesWon: number;
  clutchesLost: number;
  // Utility stats
  flashAssists: number;
  enemiesFlashed: number;
  teammatesFlashed: number;
  utilityDamage: number;
  // Multi-kills
  multiKills: {
    '2k': number;
    '3k': number;
    '4k': number;
    '5k': number;
  };
  // Special kills
  wallbangKills: number;
  smokeKills: number;
  blindKills: number;
  noScopeKills: number;
  // Economy
  totalEquipmentValue: number;
  avgEquipmentValue: number;
}

// Round economy data
export interface RoundEconomy {
  roundNumber: number;
  ctTeamValue: number;
  tTeamValue: number;
  ctBuyType: BuyType;
  tBuyType: BuyType;
  ctLossBonus: number;
  tLossBonus: number;
  players: PlayerRoundEconomy[];
}

export interface PlayerRoundEconomy {
  steamId: string;
  name: string;
  team: Team;
  equipmentValue: number;
  cashSpent: number;
  cashRemaining: number;
  loadout?: PlayerLoadout;
}

export interface PlayerLoadout {
  primary?: string; // Rifle, SMG, shotgun, etc.
  secondary?: string; // Pistol
  melee: string; // Knife
  grenades: string[]; // Smoke, flash, HE, molotov, decoy
  armor: 'none' | 'kevlar' | 'kevlar+helmet';
  hasDefuser: boolean;
  hasBomb: boolean;
}

export type BuyType = 'full' | 'force' | 'half' | 'eco' | 'pistol';

// Kill position for heatmaps
export interface KillPosition {
  x: number;
  y: number;
  z: number;
  isKiller: boolean; // true = killer position, false = victim position
  weapon: string;
  headshot: boolean;
  round: number;
  tick: number;
  killerTeam: Team;
  victimTeam: Team;
}

// Utility analysis
export interface UtilityStats {
  flashesThrown: number;
  enemiesFlashed: number;
  teammatesFlashed: number;
  totalEnemyBlindTime: number; // seconds
  totalTeammateBlindTime: number;
  smokesThrown: number;
  molliesThrown: number;
  heGrenadesThrown: number;
  heDamage: number;
  mollyDamage: number;
}

export interface GrenadePosition {
  x: number;
  y: number;
  z: number;
  grenadeType: 'smoke' | 'flashbang' | 'hegrenade' | 'molotov' | 'incendiary';
  thrower: string;
  throwerName: string;
  throwerTeam: Team;
  round: number;
  tick: number;
  playersBlinded?: number; // for flashbangs
  enemiesBlinded?: number;
}

export interface OpeningDuel {
  round: number;
  tick: number;
  winner: string;
  winnerName: string;
  winnerTeam: Team;
  loser: string;
  loserName: string;
  loserTeam: Team;
  weapon: string;
  headshot: boolean;
  winnerPosition: Vector3;
  loserPosition: Vector3;
}

export interface SiteStats {
  site: 'A' | 'B';
  plants: number;
  defuses: number;
  explosions: number;
  attackWins: number;
  defenseWins: number;
}

// Full analysis data
export interface DemoAnalysis {
  demoId: string;
  mapName: string;
  playerStats: PlayerStats[];
  roundEconomies: RoundEconomy[];
  killPositions: KillPosition[];
  teamStats: {
    ct: TeamStats;
    t: TeamStats;
  };
  matchSummary: MatchSummary;
  // Phase 2 additions
  utilityStats: Record<string, UtilityStats>; // keyed by steamId
  grenadePositions: GrenadePosition[];
  openingDuels: OpeningDuel[];
  siteStats: {
    A: SiteStats;
    B: SiteStats;
  };
}

export interface TeamStats {
  roundsWon: number;
  roundsLost: number;
  kills: number;
  deaths: number;
  bombPlants: number;
  bombDefuses: number;
  avgEquipmentValue: number;
}

export interface MatchSummary {
  totalRounds: number;
  finalScoreCT: number;
  finalScoreT: number;
  duration: number;
  overtimeRounds: number;
  mvp?: {
    steamId: string;
    name: string;
    reason: string;
  };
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
