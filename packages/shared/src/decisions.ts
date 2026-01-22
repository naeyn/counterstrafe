import type { Team } from './index.js';

// Types of inflection points that trigger decisions
export type InflectionType =
  | 'first_contact' // First kill/engagement of round
  | 'first_kill' // First kill (attacker perspective)
  | 'first_death' // First death (team perspective)
  | 'bomb_pickup' // Bomb picked up after drop
  | 'bomb_plant' // Bomb successfully planted
  | 'bomb_defuse_start' // Defuse attempt started
  | 'rotation_trigger' // Information that could trigger rotation
  | 'man_advantage_swing' // Significant change in player count
  | 'utility_spike' // Heavy utility usage indicating push
  | 'site_take' // Site control achieved
  | 'post_plant'; // Round entered post-plant phase

// Decision types that teams can make at inflection points
export type DecisionType =
  | 'rotate' // Move to different area
  | 'hold' // Maintain current position
  | 'push' // Aggressive forward movement
  | 'retake' // CT retake of planted site
  | 'save' // Preserve weapons/economy
  | 'stack' // Multiple players to same area
  | 'lurk' // Stay behind while team advances
  | 'execute' // Coordinated site take
  | 'fake' // Feint to draw rotation
  | 'trade' // Move to trade teammate
  | 'unknown'; // Could not determine decision

// State snapshot at an inflection point
export interface InflectionState {
  // Player counts
  ctAlive: number;
  tAlive: number;
  advantage: 'CT' | 'T' | 'even';
  advantageSize: number; // e.g., +2 for 5v3

  // Bomb status
  bombStatus: 'carried' | 'dropped' | 'planted' | 'defused' | null;
  bombSite?: 'A' | 'B';
  bombHolder?: string; // Steam ID
  plantTime?: number; // Time since plant if planted

  // Timing
  timeInRound: number; // Seconds since freeze end
  timeRemaining?: number; // Estimated round time remaining

  // Positioning
  ctZones: string[]; // Zone IDs occupied by CT
  tZones: string[]; // Zone IDs occupied by T
  ctPositions: { steamId: string; zone: string }[];
  tPositions: { steamId: string; zone: string }[];

  // Economy context (if available)
  ctEquipmentValue?: number;
  tEquipmentValue?: number;
}

// An inflection point in a round
export interface InflectionPoint {
  tick: number;
  roundNumber: number;
  type: InflectionType;
  description: string;
  state: InflectionState;

  // For kill/death events
  involvedPlayers?: {
    attacker?: string;
    attackerName?: string;
    victim?: string;
    victimName?: string;
    weapon?: string;
  };

  // Importance score (0-1)
  importance: number;
}

// A decision made in response to an inflection point
export interface Decision {
  type: DecisionType;
  description: string;
  team: Team;
  teamId?: Team;
  teamName?: string;

  // Players involved in the decision
  playersInvolved: string[]; // Steam IDs
  playerNames: string[];

  // Movement data
  fromZone?: string;
  toZone?: string;
  movementDistance?: number;

  // Timing
  responseTime?: number; // Seconds from inflection to action
  executionDuration?: number; // How long the action took
}

// Outcome assessment of a decision
export interface DecisionOutcome {
  roundWinner: Team;
  decisionTeamWon: boolean;

  // Quality assessment (heuristic)
  correctDecision: boolean;
  assessmentReason: string;
  winProbBefore?: number;
  winProbAfter?: number;
  winProbDelta?: number;

  // Impact metrics
  killsGained?: number;
  killsLost?: number;
  objectiveProgress?: 'plant' | 'defuse' | 'elimination' | null;

  // Alternative assessment
  suggestedAlternative?: DecisionType;
  alternativeReason?: string;
}

// Complete decision card
export interface DecisionCard {
  id: string; // Unique ID for the card
  inflectionPoint: InflectionPoint;
  decision: Decision;
  outcome: DecisionOutcome;

  // Timestamp for display
  displayTime: string; // e.g., "1:23" (mm:ss)

  // Tags for filtering
  tags: string[]; // e.g., ['clutch', 'retake', 'eco']
}

// Per-round decision analysis
export interface RoundDecisionData {
  roundNumber: number;
  inflectionPoints: InflectionPoint[];
  decisionCards: DecisionCard[];

  // Round summary
  keyDecision?: DecisionCard; // Most impactful decision
  decisionQuality: number; // 0-100 score
}

// Full mid-round decision analysis
export interface MidRoundAnalysis {
  demoId: string;
  mapName: string;
  rounds: RoundDecisionData[];

  // Summary statistics
  summary: {
    totalInflectionPoints: number;
    totalDecisionCards: number;

    // Decision quality by type
    byDecisionType: Record<
      DecisionType,
      {
        count: number;
        successRate: number;
        avgResponseTime: number;
      }
    >;

    // By inflection type
    byInflectionType: Record<
      InflectionType,
      {
        count: number;
        avgImportance: number;
      }
    >;

    // Team comparison
    teamDecisionQuality: Record<
      Team,
      {
        name: string;
        quality: number;
        total: number;
      }
    >;
  };
}

// Filter options for decision review UI
export interface DecisionFilter {
  inflectionTypes?: InflectionType[];
  decisionTypes?: DecisionType[];
  team?: Team;
  outcome?: 'win' | 'loss' | 'all';
  minImportance?: number;
  roundRange?: { start: number; end: number };
  tags?: string[];
}

// Timeline entry for visualization
export interface DecisionTimelineEntry {
  tick: number;
  time: number; // Seconds from round start
  displayTime: string;
  type: 'inflection' | 'decision';
  inflectionType?: InflectionType;
  decisionType?: DecisionType;
  team?: Team;
  description: string;
  importance: number;
}
