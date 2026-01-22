import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Maximize2, BarChart3, Play, Flag, MessageSquare } from 'lucide-react';
import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { getParsedDemo } from '@/lib/api';
import { useReplayState } from '@/hooks/useReplayState';
import { useAnalysis } from '@/hooks/useAnalysis';
import {
  useReviewFlags,
  useCreateReviewFlag,
  useUpdateReviewFlag,
  useDeleteReviewFlag,
  useCreateReviewReply,
} from '@/hooks/useReviewFlags';
import { getMapDisplayName } from '@/lib/utils';
import { getMapConfig } from '@/lib/maps';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ReplayCanvas, type ReplayCanvasHandle } from '@/components/replay/ReplayCanvas';
import { ExportControls } from '@/components/replay/ExportControls';
import { ReplayControls } from '@/components/replay/ReplayControls';
import { RoundSelector } from '@/components/replay/RoundSelector';
import { PlayerList } from '@/components/replay/PlayerList';
import { EventFeed } from '@/components/replay/EventFeed';
import { EventTimeline } from '@/components/replay/EventTimeline';
import { ReviewQueuePanel, FlagCreatorDialog } from '@/components/review';
import type { ReviewStatus, CreateReviewFlagInput } from '@counterstrafe/shared';
import {
  PlayerStatsTable,
  EconomyGraph,
  KillHeatmap,
  MatchSummary,
  UtilityStatsPanel,
  OpeningDuelsPanel,
  SiteStatsPanel,
  GrenadeHeatmap,
  BuyPatternTimeline,
  FlashEffectivenessPanel,
  SmokeCoverageMap,
  KillBasedTerritoryControl,
  ClutchFinderPanel,
  RoundComparison,
  RoundLoadoutsPanel,
} from '@/components/analysis';
import { PatternLibraryPanel } from '@/components/analysis/PatternLibraryPanel';
import { RoleDiagnosticsPanel } from '@/components/analysis/RoleDiagnosticsPanel';
import { DecisionReviewPanel } from '@/components/analysis/DecisionReviewPanel';
import { usePatterns } from '@/hooks/usePatterns';
import { useRoles } from '@/hooks/useRoles';
import { useDecisions } from '@/hooks/useDecisions';

type ViewTab = 'replay' | 'analysis';

export function DemoPage() {
  const { id } = useParams<{ id: string }>();
  const [showNames, setShowNames] = useState(true);
  const [showHealth, setShowHealth] = useState(true);
  const [smoothingEnabled, setSmoothingEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<ViewTab>('replay');
  const [showReviewPanel, setShowReviewPanel] = useState(false);
  const [showFlagCreator, setShowFlagCreator] = useState(false);
  const canvasRef = useRef<ReplayCanvasHandle>(null);

  // Scroll to top when page loads
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['demo', id, 'parsed'],
    queryFn: () => getParsedDemo(id!),
    enabled: !!id,
  });

  const replay = useReplayState(data?.parsed ?? null);
  const { data: analysis, isLoading: analysisLoading } = useAnalysis(id);

  // Review flags hooks
  const { data: reviewFlagsData, isLoading: reviewFlagsLoading } = useReviewFlags(id);
  const createFlagMutation = useCreateReviewFlag(id!);
  const updateFlagMutation = useUpdateReviewFlag(id!);
  const deleteFlagMutation = useDeleteReviewFlag(id!);
  const createReplyMutation = useCreateReviewReply(id!);

  const reviewFlags = reviewFlagsData?.flags ?? [];

  // Review callbacks
  const handleCreateFlag = useCallback(async (input: CreateReviewFlagInput) => {
    await createFlagMutation.mutateAsync(input);
    setShowFlagCreator(false);
  }, [createFlagMutation]);

  const handleUpdateStatus = useCallback(async (flagId: string, status: ReviewStatus) => {
    await updateFlagMutation.mutateAsync({ flagId, input: { status } });
  }, [updateFlagMutation]);

  const handleDeleteFlag = useCallback(async (flagId: string) => {
    await deleteFlagMutation.mutateAsync(flagId);
  }, [deleteFlagMutation]);

  const handleAddReply = useCallback(async (flagId: string, body: string) => {
    await createReplyMutation.mutateAsync({ flagId, input: { body } });
  }, [createReplyMutation]);

  const handleSeekToTick = useCallback((tick: number) => {
    // Find the closest tick index in the current round
    const roundData = replay.currentRoundData;
    if (!roundData) return;

    let closestIndex = 0;
    let minDiff = Infinity;
    for (let i = 0; i < roundData.ticks.length; i++) {
      const diff = Math.abs(roundData.ticks[i].tick - tick);
      if (diff < minDiff) {
        minDiff = diff;
        closestIndex = i;
      }
    }
    replay.setTickIndex(closestIndex);
  }, [replay]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <div className="text-center">
          <div className="relative w-12 h-12 mx-auto mb-6">
            <div className="absolute inset-0 border-2 border-primary/30 rounded-full" />
            <div className="absolute inset-0 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-muted-foreground font-medium">Loading demo...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center mx-auto mb-6">
            <Maximize2 className="h-7 w-7 text-destructive" />
          </div>
          <h2 className="text-xl font-semibold mb-2 text-foreground">Failed to load demo</h2>
          <p className="text-muted-foreground mb-6">
            {error instanceof Error ? error.message : 'The demo could not be loaded'}
          </p>
          <Button asChild variant="outline">
            <Link to="/demos">Back to demos</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { demo, parsed } = data;

  return (
    <div className="min-h-screen bg-background">
      {/* Premium Header */}
      <div className="border-b border-border-subtle bg-card/30 backdrop-blur-sm sticky top-20 z-40">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button asChild variant="ghost" size="icon" className="h-9 w-9">
                <Link to="/demos">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <div className="flex items-center gap-3">
                <h1 className="text-base font-semibold truncate max-w-[200px] sm:max-w-none text-foreground">
                  {demo.filename}
                </h1>
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  {getMapDisplayName(parsed.metadata.mapName)}
                </Badge>
              </div>
            </div>

            {/* Tab buttons + View toggles */}
            <div className="flex items-center gap-4">
              {/* Premium Tab Switcher */}
              <div className="flex bg-secondary rounded-xl p-1">
                <button
                  onClick={() => setActiveTab('replay')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    activeTab === 'replay'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Play className="h-4 w-4" />
                  Replay
                </button>
                <button
                  onClick={() => setActiveTab('analysis')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    activeTab === 'analysis'
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <BarChart3 className="h-4 w-4" />
                  Analysis
                </button>
              </div>

              {/* View toggles - only show for replay tab */}
              {activeTab === 'replay' && (
                <div className="hidden sm:flex items-center gap-2">
                  <Button
                    variant={showNames ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowNames(!showNames)}
                    className="h-9"
                  >
                    {showNames ? <Eye className="h-4 w-4 mr-2" /> : <EyeOff className="h-4 w-4 mr-2" />}
                    Names
                  </Button>
                  <Button
                    variant={showHealth ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowHealth(!showHealth)}
                    className="h-9"
                  >
                    {showHealth ? <Eye className="h-4 w-4 mr-2" /> : <EyeOff className="h-4 w-4 mr-2" />}
                    Health
                  </Button>
                  <Button
                    variant={smoothingEnabled ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setSmoothingEnabled(!smoothingEnabled)}
                    className="h-9"
                  >
                    Smooth
                  </Button>
                  <div className="w-px h-6 bg-border mx-1" />
                  <Button
                    variant={showReviewPanel ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setShowReviewPanel(!showReviewPanel)}
                    className="h-9"
                  >
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Review
                    {reviewFlags.length > 0 && (
                      <Badge variant="secondary" className="ml-2 h-5 px-1.5">
                        {reviewFlags.length}
                      </Badge>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFlagCreator(true)}
                    className="h-9"
                  >
                    <Flag className="h-4 w-4 mr-2" />
                    Flag
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container py-8">
        {activeTab === 'replay' ? (
          <>
            {/* Round Selector */}
            <RoundSelector
              rounds={parsed.rounds}
              currentRound={replay.state.currentRound}
              onRoundChange={replay.setRound}
              onSeekToTick={replay.setTickIndex}
            />

            {/* Player/Canvas/Events Grid */}
            <div className="mt-8 grid grid-cols-1 xl:grid-cols-[300px,1fr,300px] gap-6">
              {/* Left Sidebar - Players */}
              <div className="hidden xl:block space-y-4">
                <PlayerList
                  tickData={replay.currentTick}
                  side="left"
                  followedPlayer={replay.state.followedPlayer}
                  onPlayerClick={replay.toggleFollowPlayer}
                />
              </div>

              {/* Center - Canvas + Controls */}
              <div className="space-y-6">
                <div className="relative aspect-square max-w-[700px] mx-auto w-full rounded-2xl overflow-hidden border border-border bg-card shadow-xl shadow-black/20">
                  <ReplayCanvas
                    ref={canvasRef}
                    mapName={parsed.metadata.mapName}
                    tickData={replay.currentTick}
                    nextTickData={replay.nextTick}
                    isPlaying={replay.state.isPlaying}
                    playbackSpeed={replay.state.playbackSpeed}
                    smoothingEnabled={smoothingEnabled}
                    width={700}
                    height={700}
                    showNames={showNames}
                    showHealth={showHealth}
                    followedPlayer={replay.state.followedPlayer}
                    zoomLevel={replay.state.zoomLevel}
                  />
                </div>

                {/* Event Timeline */}
                <EventTimeline
                  round={replay.currentRoundData}
                  currentTickIndex={replay.state.currentTickIndex}
                  totalTicks={replay.totalTicks}
                  onSeek={replay.setTickIndex}
                  reviewFlags={reviewFlags}
                />

                <ReplayControls
                  isPlaying={replay.state.isPlaying}
                  progress={replay.progress}
                  currentTime={replay.currentTime}
                  totalTime={replay.totalTime}
                  playbackSpeed={replay.state.playbackSpeed}
                  onTogglePlay={replay.togglePlay}
                  onSeek={(pct) => {
                    const tickIndex = Math.floor((pct / 100) * (replay.totalTicks - 1));
                    replay.setTickIndex(tickIndex);
                  }}
                  onSpeedChange={replay.setPlaybackSpeed}
                  onSkipBackward={replay.skipBackward}
                  onSkipForward={replay.skipForward}
                  onSeekToStart={replay.seekToStart}
                  onSeekToEnd={replay.seekToEnd}
                />

                {/* Export Controls */}
                <ExportControls
                  canvasRef={{ current: canvasRef.current?.getCanvas() ?? null }}
                  demoFilename={demo.filename.replace('.dem', '')}
                  currentRound={replay.state.currentRound}
                  className="justify-center"
                />
              </div>

              {/* Right Sidebar - Events */}
              <div className="hidden xl:block">
                <EventFeed
                  round={replay.currentRoundData}
                  currentTick={replay.currentTick?.tick ?? 0}
                />
              </div>
            </div>

            {/* Mobile: Players and Events below canvas */}
            <div className="xl:hidden mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PlayerList
                tickData={replay.currentTick}
                followedPlayer={replay.state.followedPlayer}
                onPlayerClick={replay.toggleFollowPlayer}
              />
              <EventFeed
                round={replay.currentRoundData}
                currentTick={replay.currentTick?.tick ?? 0}
              />
            </div>

            {/* Review Queue Panel */}
            {showReviewPanel && (
              <div className="fixed right-0 top-[140px] bottom-0 w-96 bg-card border-l border-border shadow-xl overflow-y-auto z-30">
                <div className="p-4">
                  <ReviewQueuePanel
                    flags={reviewFlags}
                    onSeekToTick={handleSeekToTick}
                    onUpdateStatus={handleUpdateStatus}
                    onDeleteFlag={handleDeleteFlag}
                    onAddReply={handleAddReply}
                    isLoading={reviewFlagsLoading}
                  />
                </div>
              </div>
            )}

            {/* Flag Creator Dialog */}
            <FlagCreatorDialog
              isOpen={showFlagCreator}
              onClose={() => setShowFlagCreator(false)}
              onSubmit={handleCreateFlag}
              currentTick={replay.currentTick?.tick ?? 0}
              currentRound={replay.state.currentRound}
              isSubmitting={createFlagMutation.isPending}
            />
          </>
        ) : (
          /* Analysis Tab Content */
          <AnalysisView
            demoId={id}
            analysis={analysis}
            isLoading={analysisLoading}
            mapName={parsed.metadata.mapName}
            ctTeamName={parsed.metadata.ctTeamName}
            tTeamName={parsed.metadata.tTeamName}
            parsedRounds={parsed.rounds}
          />
        )}
      </div>
    </div>
  );
}

type AnalysisTab = 'overview' | 'players' | 'economy' | 'combat' | 'maps' | 'rounds';

interface AnalysisViewProps {
  demoId: string | undefined;
  analysis: ReturnType<typeof useAnalysis>['data'];
  isLoading: boolean;
  mapName: string;
  ctTeamName?: string;
  tTeamName?: string;
  parsedRounds?: { roundNumber: number; winner: 'CT' | 'T'; winReason: string }[];
}

const ANALYSIS_TABS: { id: AnalysisTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <BarChart3 className="h-4 w-4" /> },
  { id: 'players', label: 'Players', icon: <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="7" r="4"/><path d="M5.5 21a8.5 8.5 0 0 1 13 0"/></svg> },
  { id: 'economy', label: 'Economy', icon: <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg> },
  { id: 'combat', label: 'Combat', icon: <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m2 22 10-10M16 8l-1.5 1.5M22 2 12 12M22 2l-4.5 4.5M22 2l-10 10"/><path d="m2 22 4-4"/></svg> },
  { id: 'maps', label: 'Maps', icon: <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg> },
  { id: 'rounds', label: 'Rounds', icon: <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> },
];

function AnalysisView({ demoId, analysis, isLoading, mapName, ctTeamName, tTeamName, parsedRounds }: AnalysisViewProps) {
  const [activeTab, setActiveTab] = useState<AnalysisTab>('overview');
  const mapConfig = getMapConfig(mapName);

  // Tactical analysis hooks
  const { data: patterns, isLoading: patternsLoading } = usePatterns(demoId);
  const { data: roles, isLoading: rolesLoading } = useRoles(demoId);
  const { data: decisions, isLoading: decisionsLoading } = useDecisions(demoId);

  // Compute round data for comparison
  const roundsData = useMemo(() => {
    if (!analysis) return [];

    return analysis.roundEconomies.map((economy) => {
      const parsedRound = parsedRounds?.find((r) => r.roundNumber === economy.roundNumber);

      return {
        roundNumber: economy.roundNumber,
        economy,
        kills: analysis.killPositions.filter((k) => k.round === economy.roundNumber),
        winner: parsedRound?.winner,
      };
    });
  }, [analysis, parsedRounds]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="text-center">
          <div className="relative w-12 h-12 mx-auto mb-6">
            <div className="absolute inset-0 border-2 border-primary/30 rounded-full" />
            <div className="absolute inset-0 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-muted-foreground font-medium">Loading analysis...</p>
        </div>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="text-center py-32 text-muted-foreground">
        Analysis data not available
      </div>
    );
  }

  const ctPlayers = analysis.playerStats.filter(p => p.startTeam === 'CT');
  const tPlayers = analysis.playerStats.filter(p => p.startTeam === 'T');

  return (
    <div className="space-y-6">
      {/* Compact Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-card/80">
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-30">
          <div className="absolute top-0 left-0 w-1/3 h-full bg-gradient-to-r from-ct/20 to-transparent" />
          <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-t/20 to-transparent" />
        </div>

        <div className="relative px-8 py-6">
          <div className="flex items-center justify-between">
            {/* CT Side */}
            <div className="flex items-center gap-6">
              <div className="text-right">
                <div className="text-xs font-medium text-ct/80 uppercase tracking-wider mb-1">
                  {ctTeamName || 'Team 1'}
                </div>
                <div className="text-5xl font-bold text-ct tabular-nums">
                  {analysis.matchSummary.finalScoreCT}
                </div>
              </div>
              <div className="hidden sm:flex flex-col gap-1 text-right">
                <StatPill label="Kills" value={ctPlayers.reduce((s, p) => s + p.kills, 0)} color="ct" />
                <StatPill label="ADR" value={Math.round(ctPlayers.reduce((s, p) => s + p.adr, 0) / ctPlayers.length)} color="ct" />
              </div>
            </div>

            {/* Center - Match Info */}
            <div className="flex flex-col items-center gap-1">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
                {getMapDisplayName(mapName)}
              </div>
              <div className="flex items-center gap-3 text-muted-foreground">
                <span className="text-2xl font-light">vs</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>{analysis.matchSummary.totalRounds} rounds</span>
                <span className="w-1 h-1 rounded-full bg-border" />
                <span>{formatMatchDuration(analysis.matchSummary.duration)}</span>
              </div>
              {/* MVP Badge */}
              {analysis.matchSummary.mvp && (
                <div className="flex items-center gap-2 px-3 py-1 mt-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                  <span className="text-amber-400 text-sm">★</span>
                  <span className="text-xs font-medium text-amber-400/90">MVP: {analysis.matchSummary.mvp.name}</span>
                </div>
              )}
            </div>

            {/* T Side */}
            <div className="flex items-center gap-6">
              <div className="hidden sm:flex flex-col gap-1 text-left">
                <StatPill label="Kills" value={tPlayers.reduce((s, p) => s + p.kills, 0)} color="t" />
                <StatPill label="ADR" value={Math.round(tPlayers.reduce((s, p) => s + p.adr, 0) / tPlayers.length)} color="t" />
              </div>
              <div className="text-left">
                <div className="text-xs font-medium text-t/80 uppercase tracking-wider mb-1">
                  {tTeamName || 'Team 2'}
                </div>
                <div className="text-5xl font-bold text-t tabular-nums">
                  {analysis.matchSummary.finalScoreT}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="sticky top-[152px] z-30 -mx-4 px-4 py-3 bg-background border-b border-border">
        <nav className="flex gap-1 overflow-x-auto scrollbar-none">
          {ANALYSIS_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap
                transition-all duration-200
                ${activeTab === tab.id
                  ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }
              `}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="min-h-[500px]">
        {activeTab === 'overview' && (
          <OverviewTab
            analysis={analysis}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        )}

        {activeTab === 'players' && (
          <PlayersTab
            analysis={analysis}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        )}

        {activeTab === 'economy' && (
          <EconomyTab
            analysis={analysis}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        )}

        {activeTab === 'combat' && (
          <CombatTab
            analysis={analysis}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        )}

        {activeTab === 'maps' && mapConfig && (
          <MapsTab
            analysis={analysis}
            mapConfig={mapConfig}
          />
        )}

        {activeTab === 'rounds' && (
          <RoundsTab
            roundsData={roundsData}
            mapConfig={mapConfig}
            patterns={patterns}
            patternsLoading={patternsLoading}
            roles={roles}
            rolesLoading={rolesLoading}
            decisions={decisions}
            decisionsLoading={decisionsLoading}
          />
        )}
      </div>
    </div>
  );
}

// Helper Components

function StatPill({ label, value, color }: { label: string; value: number; color: 'ct' | 't' }) {
  const colorClass = color === 'ct' ? 'text-ct/70 bg-ct/10' : 'text-t/70 bg-t/10';
  return (
    <div className={`flex items-center gap-2 px-2 py-0.5 rounded text-xs ${colorClass}`}>
      <span className="opacity-70">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function formatMatchDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Tab Content Components

function OverviewTab({ analysis, ctTeamName, tTeamName }: {
  analysis: NonNullable<ReturnType<typeof useAnalysis>['data']>;
  ctTeamName?: string;
  tTeamName?: string;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Team Comparison */}
      <div className="card-premium p-6">
        <h3 className="text-sm font-semibold text-foreground mb-6 flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          Team Comparison
        </h3>
        <MatchSummary
          summary={analysis.matchSummary}
          teamStats={analysis.teamStats}
          players={analysis.playerStats}
          ctTeamName={ctTeamName}
          tTeamName={tTeamName}
        />
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickStatCard
          label="Total Kills"
          value={analysis.playerStats.reduce((s, p) => s + p.kills, 0)}
          icon={<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>}
        />
        <QuickStatCard
          label="Headshot %"
          value={`${Math.round((analysis.playerStats.reduce((s, p) => s + p.headshots, 0) / Math.max(1, analysis.playerStats.reduce((s, p) => s + p.kills, 0))) * 100)}%`}
          icon={<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>}
        />
        <QuickStatCard
          label="Utility Used"
          value={Object.values(analysis.utilityStats).reduce((s, u) => s + u.flashesThrown + u.smokesThrown + u.heGrenadesThrown + u.molliesThrown, 0)}
          icon={<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20"/></svg>}
        />
        <QuickStatCard
          label="Bomb Plants"
          value={(analysis.siteStats.A?.plants || 0) + (analysis.siteStats.B?.plants || 0)}
          icon={<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>}
        />
      </div>
    </div>
  );
}

function QuickStatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="card-premium p-4 flex items-center gap-4">
      <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <div className="text-2xl font-bold text-foreground">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

function PlayersTab({ analysis, ctTeamName, tTeamName }: {
  analysis: NonNullable<ReturnType<typeof useAnalysis>['data']>;
  ctTeamName?: string;
  tTeamName?: string;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Player Stats Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CT Team */}
        <div className="card-premium p-6">
          <h3 className="text-sm font-semibold text-ct mb-4 flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-ct rounded-full" />
            {ctTeamName || 'Team 1'}
            <span className="text-xs text-muted-foreground font-normal">(CT start)</span>
          </h3>
          <PlayerStatsTable players={analysis.playerStats} team="CT" />
        </div>

        {/* T Team */}
        <div className="card-premium p-6">
          <h3 className="text-sm font-semibold text-t mb-4 flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-t rounded-full" />
            {tTeamName || 'Team 2'}
            <span className="text-xs text-muted-foreground font-normal">(T start)</span>
          </h3>
          <PlayerStatsTable players={analysis.playerStats} team="T" />
        </div>
      </div>

      {/* Opening Duels & Clutches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-premium p-6">
          <OpeningDuelsPanel
            openingDuels={analysis.openingDuels}
            players={analysis.playerStats}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        </div>

        <div className="card-premium p-6">
          <ClutchFinderPanel
            players={analysis.playerStats}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        </div>
      </div>
    </div>
  );
}

function EconomyTab({ analysis, ctTeamName, tTeamName }: {
  analysis: NonNullable<ReturnType<typeof useAnalysis>['data']>;
  ctTeamName?: string;
  tTeamName?: string;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Economy Graph */}
      <div className="card-premium p-6">
        <EconomyGraph
          economies={analysis.roundEconomies}
          ctTeamName={ctTeamName}
          tTeamName={tTeamName}
        />
      </div>

      {/* Buy Pattern Timeline */}
      <div className="card-premium p-6">
        <BuyPatternTimeline
          economies={analysis.roundEconomies}
          ctTeamName={ctTeamName}
          tTeamName={tTeamName}
        />
      </div>

      {/* Round Loadouts */}
      <div className="card-premium p-6">
        <RoundLoadoutsPanel
          economies={analysis.roundEconomies}
          ctTeamName={ctTeamName}
          tTeamName={tTeamName}
        />
      </div>
    </div>
  );
}

function CombatTab({ analysis, ctTeamName, tTeamName }: {
  analysis: NonNullable<ReturnType<typeof useAnalysis>['data']>;
  ctTeamName?: string;
  tTeamName?: string;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Utility & Flash Effectiveness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-premium p-6">
          <UtilityStatsPanel
            utilityStats={analysis.utilityStats}
            players={analysis.playerStats}
          />
        </div>

        <div className="card-premium p-6">
          <FlashEffectivenessPanel
            grenadePositions={analysis.grenadePositions}
            utilityStats={analysis.utilityStats}
            players={analysis.playerStats}
            ctTeamName={ctTeamName}
            tTeamName={tTeamName}
          />
        </div>
      </div>

      {/* Site Stats */}
      <div className="card-premium p-6">
        <SiteStatsPanel siteStats={analysis.siteStats} />
      </div>
    </div>
  );
}

function MapsTab({ analysis, mapConfig }: {
  analysis: NonNullable<ReturnType<typeof useAnalysis>['data']>;
  mapConfig: NonNullable<ReturnType<typeof getMapConfig>>;
}) {
  const [selectedMap, setSelectedMap] = useState<'kills' | 'smoke' | 'grenades' | 'territory'>('kills');

  const maps = [
    { id: 'kills' as const, label: 'Kill Zones', description: 'Where deaths occur' },
    { id: 'smoke' as const, label: 'Smoke Coverage', description: 'Smoke grenade positions' },
    { id: 'grenades' as const, label: 'Utility Usage', description: 'All grenade types' },
    { id: 'territory' as const, label: 'Territory Control', description: 'Combat zones by team' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Map Type Selector */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {maps.map((map) => (
          <button
            key={map.id}
            onClick={() => setSelectedMap(map.id)}
            className={`
              flex-shrink-0 px-4 py-3 rounded-xl border text-left transition-all duration-200
              ${selectedMap === map.id
                ? 'border-primary bg-primary/10 text-foreground'
                : 'border-border bg-card hover:border-border-bright text-muted-foreground hover:text-foreground'
              }
            `}
          >
            <div className="text-sm font-medium">{map.label}</div>
            <div className="text-xs opacity-70">{map.description}</div>
          </button>
        ))}
      </div>

      {/* Selected Map */}
      <div className="card-premium p-6">
        <div className="max-w-[600px] mx-auto">
          {selectedMap === 'kills' && (
            <KillHeatmap
              positions={analysis.killPositions}
              mapConfig={mapConfig}
              width={600}
              height={600}
            />
          )}
          {selectedMap === 'smoke' && (
            <SmokeCoverageMap
              positions={analysis.grenadePositions}
              mapConfig={mapConfig}
              width={600}
              height={600}
            />
          )}
          {selectedMap === 'grenades' && (
            <GrenadeHeatmap
              positions={analysis.grenadePositions}
              mapConfig={mapConfig}
              width={600}
              height={600}
            />
          )}
          {selectedMap === 'territory' && (
            <KillBasedTerritoryControl
              killPositions={analysis.killPositions}
              mapConfig={mapConfig}
              width={600}
              height={600}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function RoundsTab({ roundsData, mapConfig, patterns, patternsLoading, roles, rolesLoading, decisions, decisionsLoading }: {
  roundsData: {
    roundNumber: number;
    economy: NonNullable<ReturnType<typeof useAnalysis>['data']>['roundEconomies'][0];
    kills: NonNullable<ReturnType<typeof useAnalysis>['data']>['killPositions'];
    winner?: 'CT' | 'T';
  }[];
  mapConfig: ReturnType<typeof getMapConfig>;
  patterns: ReturnType<typeof usePatterns>['data'];
  patternsLoading: boolean;
  roles: ReturnType<typeof useRoles>['data'];
  rolesLoading: boolean;
  decisions: ReturnType<typeof useDecisions>['data'];
  decisionsLoading: boolean;
}) {
  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Tactical Analysis Section */}
      <div className="space-y-6">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
          </svg>
          Tactical Analysis
        </h3>

        {/* Tactical Patterns */}
        <div className="card-premium p-6">
          {patternsLoading ? (
            <LoadingPlaceholder text="Loading patterns..." />
          ) : patterns ? (
            <PatternLibraryPanel patterns={patterns} />
          ) : (
            <EmptyPlaceholder text="Pattern analysis not available" />
          )}
        </div>

        {/* Role & Spacing Diagnostics */}
        <div className="card-premium p-6">
          {rolesLoading ? (
            <LoadingPlaceholder text="Loading role analysis..." />
          ) : roles ? (
            <RoleDiagnosticsPanel roles={roles} />
          ) : (
            <EmptyPlaceholder text="Role analysis not available" />
          )}
        </div>

        {/* Mid-Round Decision Review */}
        <div className="card-premium p-6">
          {decisionsLoading ? (
            <LoadingPlaceholder text="Loading decision analysis..." />
          ) : decisions ? (
            <DecisionReviewPanel decisions={decisions} />
          ) : (
            <EmptyPlaceholder text="Decision analysis not available" />
          )}
        </div>
      </div>

      {/* Round Comparison */}
      {roundsData.length > 0 && mapConfig && (
        <div className="card-premium p-6">
          <RoundComparison rounds={roundsData} mapConfig={mapConfig} />
        </div>
      )}
    </div>
  );
}

function LoadingPlaceholder({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        {text}
      </div>
    </div>
  );
}

function EmptyPlaceholder({ text }: { text: string }) {
  return (
    <div className="text-center py-12 text-muted-foreground text-sm">
      {text}
    </div>
  );
}
