import type { Team, WinReason, GrenadeType } from './index.js';

// Round archetype classification
export type RoundArchetype =
  | 'a_exec' // Coordinated A site execute with utility
  | 'b_exec' // Coordinated B site execute with utility
  | 'mid_split' // Split attack through mid
  | 'default' // Spread out, gather info, react
  | 'fast_push' // Quick site entry without much utility
  | 'slow_play' // Methodical slow approach
  | 'retake' // CT retake after bomb plant
  | 'eco_rush' // Low-buy rush
  | 'save' // Saving weapons/money
  | 'unclassified'; // Could not determine pattern

// Confidence levels for pattern detection
export type PatternConfidence = 'high' | 'medium' | 'low';

// Detection details for pattern classification
export interface PatternDetectionDetails {
  // Site entry information
  siteEntryTick?: number;
  siteEntryTime?: number; // Seconds from freeze end
  playersInSite?: number;

  // Utility usage
  utilityUsed: GrenadeType[];
  utilityCount: number;
  uniqueUtilityTypes: number;
  utilityBeforeEntry: number;

  // Zone information
  zonesOccupied: string[]; // Zone IDs occupied before contact
  maxZonesOccupied: number;

  // Contact information
  firstContactTick?: number;
  timeToContact?: number; // Seconds from freeze end

  // Team positioning
  convergePoint?: string; // Zone ID where team grouped
  teamSpreadAtEntry?: number; // Distance spread when entering site

  // Economy context
  avgEquipmentValue?: number;
  buyType?: string;
}

// Round pattern classification result
export interface RoundPattern {
  roundNumber: number;
  archetype: RoundArchetype;
  confidence: number; // 0-1 score
  confidenceLevel: PatternConfidence;
  attackingSide: Team;
  plantSite?: 'A' | 'B';

  // Detection details
  detectionDetails: PatternDetectionDetails;

  // Round outcome
  winner: Team;
  winReason: WinReason;

  // Timing
  roundDuration: number; // Total round time in seconds
  timeToPlant?: number; // Time from freeze end to plant
}

// Archetype statistics
export interface ArchetypeStats {
  count: number;
  wins: number;
  losses: number;
  winRate: number;
  avgTimeToSite: number;
  avgUtilityUsed: number;
}

// Site-specific statistics
export interface SitePatternStats {
  executes: number;
  wins: number;
  losses: number;
  winRate: number;
  avgTimeToPlant: number;
}

// Summary of patterns for filtering and overview
export interface PatternSummary {
  // By archetype
  byArchetype: Record<RoundArchetype, ArchetypeStats>;

  // By site
  bySite: {
    A: SitePatternStats;
    B: SitePatternStats;
  };

  // By side (first half vs second half)
  bySide: {
    tSide: {
      total: number;
      executes: number;
      defaults: number;
    };
    ctSide: {
      total: number;
      retakes: number;
      holds: number;
    };
  };

  // Overall stats
  totalRounds: number;
  classifiedRounds: number;
  unclassifiedRounds: number;
}

// Full pattern library for a demo
export interface PatternLibrary {
  demoId: string;
  mapName: string;
  patterns: RoundPattern[];
  summary: PatternSummary;
}

// Filter options for pattern library UI
export interface PatternFilter {
  archetypes?: RoundArchetype[];
  sides?: ('T' | 'CT')[];
  sites?: ('A' | 'B')[];
  outcome?: 'win' | 'loss' | 'all';
  confidenceLevel?: PatternConfidence[];
  roundRange?: { start: number; end: number };
}

// Pattern comparison between two teams/halves
export interface PatternComparison {
  team1: {
    name: string;
    patterns: Record<RoundArchetype, number>;
    favoredArchetype: RoundArchetype;
    avgUtilityPerRound: number;
  };
  team2: {
    name: string;
    patterns: Record<RoundArchetype, number>;
    favoredArchetype: RoundArchetype;
    avgUtilityPerRound: number;
  };
}
