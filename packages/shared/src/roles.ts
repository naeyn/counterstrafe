import type { Team } from './index.js';

// Player role classification
export type PlayerRole =
  | 'entry' // First player into contested zones
  | 'support' // Follows entry, provides utility and trades
  | 'lurk' // Plays isolated, opposite side of team
  | 'anchor' // Holds site position (CT)
  | 'awper' // Primary AWP player
  | 'igl'; // In-game leader (detected by positioning patterns)

// Role evidence for assignment justification
export interface RoleEvidence {
  // Entry indicators
  firstIntoSite?: boolean;
  firstContact?: boolean;
  firstKill?: boolean;
  firstDeath?: boolean;
  entryAttempts?: number;

  // Support indicators
  tradeAttempts?: number;
  successfulTrades?: number;
  utilityUsed?: number;
  flashAssists?: number;
  followDistance?: number; // Avg distance behind entry

  // Lurk indicators
  avgDistanceFromTeam?: number;
  isolatedTime?: number; // Ticks spent isolated
  isolatedTimeEarly?: number;
  isolatedTimeLate?: number;
  oppositeZoneTime?: number; // Time in zones opposite to team

  // Anchor indicators
  timeInSiteZone?: number;
  timeInSiteZoneEarly?: number;
  timeInSiteZoneLate?: number;
  siteZoneId?: string;
  repositions?: number; // Number of position changes

  // AWP indicators
  hasAwp?: boolean;
  awpKills?: number;
  holdingAngles?: number;

  // Phase-aware context
  totalPhaseTicks?: number;
  earlyPhaseTicks?: number;
  latePhaseTicks?: number;
  earlyRoundKills?: number;
  lateRoundKills?: number;
}

// Role assignment for a player in a single round
export interface RoundRole {
  roundNumber: number;
  steamId: string;
  playerName: string;
  team: Team;
  role: PlayerRole;
  confidence: number; // 0-1 score
  evidence: RoleEvidence;
}

// Spacing metrics for team coordination analysis
export interface SpacingMetrics {
  roundNumber: number;
  team: Team;

  // Distance metrics
  avgTeamSpread: number; // Average distance from centroid
  maxSpread: number; // Maximum pairwise distance
  minSpread: number; // Minimum pairwise distance (clustering indicator)

  // Clustering/stacking
  overStackIncidents: number; // Times 3+ players in same zone
  overStackZones: string[]; // Zone IDs where over-stacking occurred

  // Trade potential
  tradeDistances: number[]; // Distances at which trades occurred
  avgTradeDistance: number;
  refragLags: number[]; // Ticks between death and refrag
  avgRefragLag: number; // Average in ticks

  // Coverage
  uniqueZonesOccupied: number;
  zonesCovered: string[]; // Zone IDs team had presence in
}

// Per-round role and spacing data
export interface RoundRoleData {
  roundNumber: number;
  roles: RoundRole[];
  spacingMetrics: SpacingMetrics[];
}

// Player-level role summary across entire demo
export interface PlayerRoleSummary {
  steamId: string;
  name: string;
  team: Team;

  // Role distribution
  dominantRole: PlayerRole;
  roleDistribution: Record<PlayerRole, number>; // Count per role
  rolePercentage: Record<PlayerRole, number>; // Percentage per role
  roleConsistency: number; // How often they play their dominant role

  // Spacing/trade metrics
  avgTradeDistance: number;
  avgRefragLag: number; // In seconds
  successfulTradeRate: number; // Trades made when teammate died nearby
  overStackRate: number; // % of rounds with over-stack incidents

  // Entry specific (if applicable)
  entrySuccessRate?: number; // Entry kills / entry attempts
  avgTimeToFirstContact?: number;

  // Support specific (if applicable)
  avgFlashAssists?: number;
  avgUtilityPerRound?: number;

  // Lurk specific (if applicable)
  avgIsolationDistance?: number;
  lateRoundImpact?: number; // Kills in last 30% of round
}

// Team-level role analysis
export interface TeamRoleAnalysis {
  team: Team;
  teamName?: string;

  // Role distribution across team
  roleAssignments: {
    entry: string[]; // Steam IDs of players who often entry
    support: string[];
    lurk: string[];
    anchor: string[];
    awper: string[];
  };

  // Team spacing metrics
  avgTeamSpread: number;
  avgTradeDistance: number;
  avgRefragLag: number;
  overStackRate: number;

  // Coordination score
  coordinationScore: number; // Composite metric 0-100
}

// Full role analysis for a demo
export interface RoleAnalysis {
  demoId: string;
  mapName: string;

  // Per-round data
  roundRoles: RoundRoleData[];

  // Player summaries
  playerRoleSummary: PlayerRoleSummary[];

  // Team analysis
  teamAnalysis: {
    ct: TeamRoleAnalysis;
    t: TeamRoleAnalysis;
  };
}

// Filter options for role analysis UI
export interface RoleFilter {
  roles?: PlayerRole[];
  players?: string[]; // Steam IDs
  team?: Team;
  roundRange?: { start: number; end: number };
  minConfidence?: number;
}
