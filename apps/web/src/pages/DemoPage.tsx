import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Maximize2, BarChart3, Play, Flag, MessageSquare } from 'lucide-react';
import { useState, useMemo, useRef, useCallback } from 'react';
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

interface AnalysisViewProps {
  demoId: string | undefined;
  analysis: ReturnType<typeof useAnalysis>['data'];
  isLoading: boolean;
  mapName: string;
  ctTeamName?: string;
  tTeamName?: string;
  parsedRounds?: { roundNumber: number; winner: 'CT' | 'T'; winReason: string }[];
}

function AnalysisView({ demoId, analysis, isLoading, mapName, ctTeamName, tTeamName, parsedRounds }: AnalysisViewProps) {
  const mapConfig = getMapConfig(mapName);

  // Tactical analysis hooks
  const { data: patterns, isLoading: patternsLoading } = usePatterns(demoId);
  const { data: roles, isLoading: rolesLoading } = useRoles(demoId);
  const { data: decisions, isLoading: decisionsLoading } = useDecisions(demoId);

  // Compute round data for comparison
  const roundsData = useMemo(() => {
    if (!analysis) return [];

    return analysis.roundEconomies.map((economy) => {
      // Get winner from parsed rounds data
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

  return (
    <div className="space-y-8">
      {/* Match Summary */}
      <MatchSummary
        summary={analysis.matchSummary}
        teamStats={analysis.teamStats}
        players={analysis.playerStats}
        ctTeamName={ctTeamName}
        tTeamName={tTeamName}
      />

      {/* Player Stats */}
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

      {/* Utility & Flash Effectiveness Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Utility Stats */}
        <div className="card-premium p-6">
          <UtilityStatsPanel
            utilityStats={analysis.utilityStats}
            players={analysis.playerStats}
          />
        </div>

        {/* Flash Effectiveness */}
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

      {/* Opening Duels & Clutch Performance Row */}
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

      {/* Site Stats */}
      <div className="card-premium p-6">
        <SiteStatsPanel siteStats={analysis.siteStats} />
      </div>

      {/* Tactical Analysis Section */}
      <div className="space-y-6">
        <h2 className="text-lg font-semibold text-foreground border-b border-border pb-2">
          Tactical Analysis
        </h2>

        {/* Tactical Patterns */}
        <div className="card-premium p-6">
          {patternsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-sm text-muted-foreground">Loading patterns...</div>
            </div>
          ) : patterns ? (
            <PatternLibraryPanel patterns={patterns} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Pattern analysis not available
            </div>
          )}
        </div>

        {/* Role & Spacing Diagnostics */}
        <div className="card-premium p-6">
          {rolesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-sm text-muted-foreground">Loading role analysis...</div>
            </div>
          ) : roles ? (
            <RoleDiagnosticsPanel roles={roles} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Role analysis not available
            </div>
          )}
        </div>

        {/* Mid-Round Decision Review */}
        <div className="card-premium p-6">
          {decisionsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-sm text-muted-foreground">Loading decision analysis...</div>
            </div>
          ) : decisions ? (
            <DecisionReviewPanel decisions={decisions} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              Decision analysis not available
            </div>
          )}
        </div>
      </div>

      {/* Heatmaps Row */}
      {mapConfig && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Kill Heatmap */}
          <div className="card-premium p-6">
            <KillHeatmap
              positions={analysis.killPositions}
              mapConfig={mapConfig}
              width={500}
              height={500}
            />
          </div>

          {/* Smoke Coverage Map */}
          <div className="card-premium p-6">
            <SmokeCoverageMap
              positions={analysis.grenadePositions}
              mapConfig={mapConfig}
              width={500}
              height={500}
            />
          </div>

          {/* Grenade Heatmap */}
          <div className="card-premium p-6">
            <GrenadeHeatmap
              positions={analysis.grenadePositions}
              mapConfig={mapConfig}
              width={500}
              height={500}
            />
          </div>

          {/* Combat Zones (Territory Control) */}
          <div className="card-premium p-6">
            <KillBasedTerritoryControl
              killPositions={analysis.killPositions}
              mapConfig={mapConfig}
              width={500}
              height={500}
            />
          </div>
        </div>
      )}

      {/* Round Comparison */}
      {roundsData.length > 0 && mapConfig && (
        <div className="card-premium p-6">
          <RoundComparison rounds={roundsData} mapConfig={mapConfig} />
        </div>
      )}
    </div>
  );
}
