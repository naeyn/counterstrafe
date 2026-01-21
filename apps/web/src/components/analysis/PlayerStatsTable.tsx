import type { PlayerStats, Team } from '@counterstrafe/shared';

interface PlayerStatsTableProps {
  players: PlayerStats[];
  team?: Team; // Filter by team
}

export function PlayerStatsTable({ players, team }: PlayerStatsTableProps) {
  const filteredPlayers = team
    ? players.filter(p => p.startTeam === team)
    : players;

  // Sort by kills descending
  const sortedPlayers = [...filteredPlayers].sort((a, b) => b.kills - a.kills);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-700 text-neutral-400">
            <th className="text-left py-2 px-3">Player</th>
            <th className="text-center px-2">K</th>
            <th className="text-center px-2">D</th>
            <th className="text-center px-2">A</th>
            <th className="text-center px-2">+/-</th>
            <th className="text-center px-2">ADR</th>
            <th className="text-center px-2">HS%</th>
            <th className="text-center px-2">KAST</th>
            <th className="text-center px-2">Entry</th>
            <th className="text-center px-2">2K+</th>
          </tr>
        </thead>
        <tbody>
          {sortedPlayers.map((player) => (
            <PlayerStatsRow key={player.steamId} player={player} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlayerStatsRow({ player }: { player: PlayerStats }) {
  const kdDiff = player.kills - player.deaths;
  const multiKillTotal =
    player.multiKills['2k'] +
    player.multiKills['3k'] +
    player.multiKills['4k'] +
    player.multiKills['5k'];

  return (
    <tr className="border-b border-neutral-800 hover:bg-neutral-800/50">
      <td className="py-2 px-3">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              player.startTeam === 'CT' ? 'bg-blue-500' : 'bg-yellow-500'
            }`}
          />
          <span className="font-medium">{player.name}</span>
        </div>
      </td>
      <td className="text-center px-2 font-mono text-green-400">{player.kills}</td>
      <td className="text-center px-2 font-mono text-red-400">{player.deaths}</td>
      <td className="text-center px-2 font-mono text-yellow-400">{player.assists}</td>
      <td
        className={`text-center px-2 font-mono ${
          kdDiff > 0 ? 'text-green-400' : kdDiff < 0 ? 'text-red-400' : 'text-neutral-400'
        }`}
      >
        {kdDiff > 0 ? '+' : ''}{kdDiff}
      </td>
      <td className="text-center px-2 font-mono">{player.adr}</td>
      <td className="text-center px-2 font-mono">{player.headshotPercentage}%</td>
      <td className="text-center px-2 font-mono">{player.kast}%</td>
      <td className="text-center px-2 font-mono">
        <span className="text-green-400">{player.entryKills}</span>
        <span className="text-neutral-600">/</span>
        <span className="text-red-400">{player.entryDeaths}</span>
      </td>
      <td className="text-center px-2 font-mono">{multiKillTotal}</td>
    </tr>
  );
}

// Detailed stats panel for a single player
interface PlayerDetailedStatsProps {
  player: PlayerStats;
}

export function PlayerDetailedStats({ player }: PlayerDetailedStatsProps) {
  return (
    <div className="bg-neutral-900 rounded-lg p-4 space-y-4">
      <div className="flex items-center gap-3">
        <span
          className={`w-3 h-3 rounded-full ${
            player.startTeam === 'CT' ? 'bg-blue-500' : 'bg-yellow-500'
          }`}
        />
        <h3 className="text-lg font-semibold">{player.name}</h3>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatBox label="Kills" value={player.kills} color="green" />
        <StatBox label="Deaths" value={player.deaths} color="red" />
        <StatBox label="Assists" value={player.assists} color="yellow" />
        <StatBox label="ADR" value={player.adr} />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatBox label="HS%" value={`${player.headshotPercentage}%`} />
        <StatBox label="KAST" value={`${player.kast}%`} />
        <StatBox label="Damage" value={player.damageDealt.toLocaleString()} />
      </div>

      <div className="border-t border-neutral-700 pt-4">
        <h4 className="text-sm font-medium text-neutral-400 mb-2">Multi-kills</h4>
        <div className="flex gap-4">
          <span className="text-sm">2K: {player.multiKills['2k']}</span>
          <span className="text-sm">3K: {player.multiKills['3k']}</span>
          <span className="text-sm">4K: {player.multiKills['4k']}</span>
          <span className="text-sm">5K: {player.multiKills['5k']}</span>
        </div>
      </div>

      <div className="border-t border-neutral-700 pt-4">
        <h4 className="text-sm font-medium text-neutral-400 mb-2">Special Kills</h4>
        <div className="flex flex-wrap gap-4 text-sm">
          {player.wallbangKills > 0 && (
            <span>Wallbang: {player.wallbangKills}</span>
          )}
          {player.smokeKills > 0 && (
            <span>Through Smoke: {player.smokeKills}</span>
          )}
          {player.blindKills > 0 && (
            <span>While Blind: {player.blindKills}</span>
          )}
          {player.noScopeKills > 0 && (
            <span>No-scope: {player.noScopeKills}</span>
          )}
          {player.clutchesWon > 0 && (
            <span className="text-green-400">Clutches Won: {player.clutchesWon}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color?: 'green' | 'red' | 'yellow';
}) {
  const colorClass =
    color === 'green'
      ? 'text-green-400'
      : color === 'red'
      ? 'text-red-400'
      : color === 'yellow'
      ? 'text-yellow-400'
      : 'text-white';

  return (
    <div className="bg-neutral-800 rounded p-2 text-center">
      <div className={`text-xl font-bold font-mono ${colorClass}`}>{value}</div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}
