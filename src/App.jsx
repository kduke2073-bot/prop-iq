import React, { useState, useMemo, useEffect } from "react";

// ---------------------------------------------------------------------------
// MOCK DATA — NFL & NBA still use sample data for now. Shape stays the same:
// each player has a `stats` object whose keys are stat names and whose
// values are arrays of the player's results in their last N games.
// MLB below is wired to the live MLB Stats API (statsapi.mlb.com).
// ---------------------------------------------------------------------------

const PLAYERS = {
  NFL: [
    {
      id: "nfl-1",
      name: "J. Carter",
      team: "DAL",
      pos: "QB",
      stats: {
        "Passing Yards": [248, 312, 191, 276, 334, 205, 289, 261, 298, 230],
        "Passing TDs": [1, 3, 0, 2, 3, 1, 2, 1, 2, 1],
        "Rushing Yards": [12, 28, 4, 19, 31, 8, 22, 15, 11, 6],
      },
    },
    {
      id: "nfl-2",
      name: "D. Mitchell",
      team: "SF",
      pos: "RB",
      stats: {
        "Rushing Yards": [88, 102, 64, 121, 77, 95, 58, 110, 73, 90],
        "Receptions": [3, 5, 2, 4, 6, 3, 2, 4, 5, 3],
        "Receiving Yards": [21, 38, 14, 29, 47, 18, 12, 33, 26, 19],
      },
    },
  ],
  NBA: [
    {
      id: "nba-1",
      name: "T. Brooks",
      team: "BOS",
      pos: "SG",
      stats: {
        Points: [24, 31, 18, 27, 22, 35, 19, 28, 24, 30],
        Rebounds: [4, 6, 3, 5, 7, 4, 2, 6, 5, 4],
        Assists: [5, 7, 4, 6, 8, 5, 3, 6, 7, 5],
        "3-Pointers Made": [3, 5, 1, 4, 2, 6, 2, 4, 3, 5],
      },
    },
    {
      id: "nba-2",
      name: "K. Reyes",
      team: "PHX",
      pos: "PF",
      stats: {
        Points: [16, 12, 19, 14, 22, 11, 17, 15, 20, 13],
        Rebounds: [10, 8, 11, 9, 13, 7, 10, 9, 12, 8],
        Assists: [2, 1, 3, 2, 1, 2, 3, 1, 2, 2],
      },
    },
  ],
};

const SPORTS = ["NFL", "NBA", "MLB"];

// Bucket thresholds — easy to tune later.
const BUCKETS = [
  { label: "High", min: 75, color: "var(--zone-high)" },
  { label: "Mid-High", min: 60, color: "var(--zone-midhigh)" },
  { label: "Mid", min: 45, color: "var(--zone-mid)" },
  { label: "Mid-Low", min: 30, color: "var(--zone-midlow)" },
  { label: "Low", min: 0, color: "var(--zone-low)" },
];

function getBucket(pct) {
  return BUCKETS.find((b) => pct >= b.min) || BUCKETS[BUCKETS.length - 1];
}

// MLB Stats API — live data, no API key required.
const MLB_SEASON = 2026;

const MLB_HITTING_STATS = {
  Hits: "hits",
  "Total Bases": "totalBases",
  "Home Runs": "homeRuns",
  RBI: "rbi",
  Walks: "baseOnBalls",
  Strikeouts: "strikeOuts",
};

const MLB_PITCHING_STATS = {
  Strikeouts: "strikeOuts",
  "Earned Runs": "earnedRuns",
  "Hits Allowed": "hits",
  Walks: "baseOnBalls",
};

export default function PropEdge() {
  const [sport, setSport] = useState("MLB");

  // --- NFL / NBA mock state ---
  const [playerId, setPlayerId] = useState(PLAYERS.NFL[0].id);
  const [statKey, setStatKey] = useState(Object.keys(PLAYERS.NFL[0].stats)[0]);

  // --- MLB live state ---
  const [mlbQuery, setMlbQuery] = useState("Aaron Judge");
  const [mlbPlayer, setMlbPlayer] = useState(null); // { id, fullName, posType }
  const [mlbSplits, setMlbSplits] = useState(null); // raw gameLog splits
  const [mlbStatKey, setMlbStatKey] = useState("Hits");
  const [mlbLoading, setMlbLoading] = useState(false);
  const [mlbError, setMlbError] = useState(null);

  const [line, setLine] = useState("1.5");

  // ---- NFL/NBA derived values ----
  const players = sport === "MLB" ? [] : PLAYERS[sport];
  const player = sport === "MLB" ? null : players.find((p) => p.id === playerId) || players[0];
  const statKeys = sport === "MLB" ? [] : Object.keys(player.stats);
  const activeStatKey = sport === "MLB" ? mlbStatKey : (statKeys.includes(statKey) ? statKey : statKeys[0]);

  // ---- MLB derived values ----
  const mlbStatMap = mlbPlayer && mlbPlayer.posType === "Pitcher" ? MLB_PITCHING_STATS : MLB_HITTING_STATS;
  const mlbStatKeys = Object.keys(mlbStatMap);
  const activeMlbStatKey = mlbStatKeys.includes(mlbStatKey) ? mlbStatKey : mlbStatKeys[0];

  const mlbGames = useMemo(() => {
    if (!mlbSplits) return null;
    const field = mlbStatMap[activeMlbStatKey];
    return mlbSplits
      .slice(-10)
      .map((s) => Number(s.stat?.[field] ?? 0));
  }, [mlbSplits, activeMlbStatKey, mlbStatMap]);

  const games = sport === "MLB" ? mlbGames : player.stats[activeStatKey];

  const lineNum = parseFloat(line);
  const result = useMemo(() => {
    if (!games || isNaN(lineNum)) return null;
    const overCount = games.filter((g) => g > lineNum).length;
    const pct = Math.round((overCount / games.length) * 100);
    return { pct, overCount, total: games.length };
  }, [games, lineNum]);

  const bucket = result ? getBucket(result.pct) : null;

  function handleSportChange(s) {
    setSport(s);
    if (s !== "MLB") {
      const firstPlayer = PLAYERS[s][0];
      setPlayerId(firstPlayer.id);
      setStatKey(Object.keys(firstPlayer.stats)[0]);
    }
  }

  function handlePlayerChange(id) {
    setPlayerId(id);
    const p = PLAYERS[sport].find((pl) => pl.id === id);
    setStatKey(Object.keys(p.stats)[0]);
  }

  async function searchMlbPlayer() {
    if (!mlbQuery.trim()) return;
    setMlbLoading(true);
    setMlbError(null);
    setMlbSplits(null);
    setMlbPlayer(null);
    try {
      const searchRes = await fetch(
        `https://statsapi.mlb.com/api/v1/people/search?names=${encodeURIComponent(mlbQuery.trim())}`
      );
      if (!searchRes.ok) throw new Error(`Search failed (${searchRes.status})`);
      const searchData = await searchRes.json();
      const person = searchData.people?.[0];
      if (!person) throw new Error("No player found with that name.");

      const posType = person.primaryPosition?.type === "Pitcher" ? "Pitcher" : "Hitter";
      const group = posType === "Pitcher" ? "pitching" : "hitting";

      const logRes = await fetch(
        `https://statsapi.mlb.com/api/v1/people/${person.id}/stats?stats=gameLog&group=${group}&season=${MLB_SEASON}&sportId=1`
      );
      if (!logRes.ok) throw new Error(`Game log fetch failed (${logRes.status})`);
      const logData = await logRes.json();
      const splits = logData.stats?.[0]?.splits || [];

      if (splits.length === 0) {
        throw new Error(`No ${MLB_SEASON} game log found for ${person.fullName} yet.`);
      }

      setMlbPlayer({ id: person.id, fullName: person.fullName, posType, team: person.currentTeam?.name });
      setMlbSplits(splits);
      const defaultStat = posType === "Pitcher" ? Object.keys(MLB_PITCHING_STATS)[0] : Object.keys(MLB_HITTING_STATS)[0];
      setMlbStatKey(defaultStat);
    } catch (err) {
      setMlbError(
        err.message?.includes("fetch") || err.name === "TypeError"
          ? "Couldn't reach the MLB Stats API from the browser (likely a CORS restriction). We may need to route this through a small proxy server."
          : err.message
      );
    } finally {
      setMlbLoading(false);
    }
  }

  useEffect(() => {
    if (sport === "MLB" && !mlbSplits && !mlbLoading) {
      searchMlbPlayer();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sport]);

  return (
    <div className="pe-root">
      <style>{`
        .pe-root {
          --bg: #0a0d12;
          --surface: #131922;
          --surface-2: #1c2530;
          --border: #2a3441;
          --text: #e8eef4;
          --text-dim: #7e8da0;
          --text-faint: #4d5b6d;
          --zone-high: #3ddc84;
          --zone-midhigh: #a3e635;
          --zone-mid: #f5c542;
          --zone-midlow: #fb923c;
          --zone-low: #f15f5f;

          font-family: 'JetBrains Mono', 'Courier New', monospace;
          background: var(--bg);
          color: var(--text);
          min-height: 100%;
          padding: 28px 16px 60px;
          box-sizing: border-box;
        }
        .pe-root * { box-sizing: border-box; }

        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');

        .pe-header {
          max-width: 720px;
          margin: 0 auto 28px;
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          border-bottom: 2px solid var(--border);
          padding-bottom: 14px;
        }
        .pe-title {
          font-family: 'Oswald', sans-serif;
          font-weight: 700;
          letter-spacing: 0.06em;
          font-size: 26px;
          text-transform: uppercase;
          color: var(--text);
        }
        .pe-title span { color: var(--zone-high); }
        .pe-subtitle {
          font-size: 11px;
          color: var(--text-dim);
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .pe-card {
          max-width: 720px;
          margin: 0 auto;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 6px;
          padding: 22px;
        }

        .pe-controls {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
          margin-bottom: 22px;
        }
        @media (max-width: 520px) {
          .pe-controls { grid-template-columns: 1fr; }
        }

        .pe-field label {
          display: block;
          font-family: 'Oswald', sans-serif;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--text-dim);
          margin-bottom: 6px;
        }

        .pe-select, .pe-input {
          width: 100%;
          background: var(--surface-2);
          border: 1px solid var(--border);
          color: var(--text);
          font-family: 'JetBrains Mono', monospace;
          font-size: 15px;
          padding: 10px 12px;
          border-radius: 4px;
          outline: none;
        }
        .pe-select:focus, .pe-input:focus {
          border-color: var(--zone-high);
        }

        .pe-search-row {
          display: flex;
          gap: 10px;
        }
        .pe-search-row .pe-input { flex: 1; }
        .pe-search-btn {
          font-family: 'Oswald', sans-serif;
          font-weight: 600;
          letter-spacing: 0.08em;
          font-size: 13px;
          text-transform: uppercase;
          padding: 0 18px;
          border-radius: 4px;
          border: 1px solid var(--zone-high);
          background: var(--zone-high);
          color: #0a0d12;
          cursor: pointer;
        }
        .pe-search-btn:disabled {
          opacity: 0.5;
          cursor: default;
        }
        .pe-search-btn:focus-visible {
          outline: 2px solid var(--zone-high);
          outline-offset: 2px;
        }

        .pe-sport-row {
          display: flex;
          gap: 8px;
          margin-bottom: 22px;
        }
        .pe-sport-btn {
          flex: 1;
          font-family: 'Oswald', sans-serif;
          font-weight: 600;
          letter-spacing: 0.08em;
          font-size: 13px;
          text-transform: uppercase;
          padding: 10px 0;
          border-radius: 4px;
          border: 1px solid var(--border);
          background: var(--surface-2);
          color: var(--text-dim);
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .pe-sport-btn:hover { color: var(--text); }
        .pe-sport-btn.active {
          background: var(--zone-high);
          color: #0a0d12;
          border-color: var(--zone-high);
        }
        .pe-sport-btn:focus-visible {
          outline: 2px solid var(--zone-high);
          outline-offset: 2px;
        }

        .pe-player-banner {
          font-size: 13px;
          color: var(--text-dim);
          margin: -6px 0 18px;
        }
        .pe-player-banner b { color: var(--text); }

        .pe-status {
          font-size: 13px;
          color: var(--text-dim);
          margin: -6px 0 18px;
        }
        .pe-status.error { color: var(--zone-low); }

        .pe-result {
          border-top: 1px solid var(--border);
          padding-top: 22px;
          margin-top: 4px;
        }

        .pe-pct-row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          margin-bottom: 14px;
        }
        .pe-pct {
          font-family: 'Oswald', sans-serif;
          font-weight: 700;
          font-size: 56px;
          line-height: 1;
          letter-spacing: -0.01em;
        }
        .pe-pct-meta {
          text-align: right;
          font-size: 12px;
          color: var(--text-dim);
        }
        .pe-bucket-label {
          font-family: 'Oswald', sans-serif;
          font-weight: 600;
          font-size: 16px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-top: 4px;
        }

        /* Signature element: segmented probability gauge */
        .pe-gauge {
          position: relative;
          height: 28px;
          border-radius: 4px;
          overflow: visible;
          display: flex;
          margin-bottom: 28px;
        }
        .pe-gauge-zone {
          height: 100%;
          position: relative;
        }
        .pe-gauge-zone:first-child { border-radius: 4px 0 0 4px; }
        .pe-gauge-zone:last-child { border-radius: 0 4px 4px 0; }
        .pe-gauge-marker {
          position: absolute;
          top: -6px;
          width: 3px;
          height: 40px;
          background: var(--text);
          transform: translateX(-50%);
        }
        .pe-gauge-marker::after {
          content: attr(data-pct);
          position: absolute;
          top: -22px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 11px;
          font-weight: 700;
          color: var(--text);
          white-space: nowrap;
        }
        .pe-gauge-labels {
          display: flex;
          justify-content: space-between;
          font-size: 10px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-faint);
          margin-bottom: 28px;
          margin-top: -22px;
        }

        .pe-games-title {
          font-family: 'Oswald', sans-serif;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--text-dim);
          margin-bottom: 10px;
        }
        .pe-games-strip {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .pe-game {
          flex: 1;
          min-width: 36px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          border-radius: 4px;
          padding: 8px 4px;
          text-align: center;
        }
        .pe-game.over { border-color: var(--zone-high); }
        .pe-game.under { border-color: var(--zone-low); opacity: 0.7; }
        .pe-game-val {
          font-weight: 700;
          font-size: 14px;
        }
        .pe-game.over .pe-game-val { color: var(--zone-high); }
        .pe-game.under .pe-game-val { color: var(--zone-low); }
        .pe-game-idx {
          font-size: 9px;
          color: var(--text-faint);
          margin-top: 2px;
          letter-spacing: 0.05em;
        }

        .pe-footnote {
          margin-top: 22px;
          font-size: 11px;
          color: var(--text-faint);
          line-height: 1.6;
        }
      `}</style>

      <div className="pe-header">
        <div>
          <div className="pe-title">
            PROP-<span>IQ</span>
          </div>
          <div className="pe-subtitle">Player Prop Probability Checker</div>
        </div>
      </div>

      <div className="pe-card">
        <div className="pe-sport-row">
          {SPORTS.map((s) => (
            <button
              key={s}
              className={`pe-sport-btn ${sport === s ? "active" : ""}`}
              onClick={() => handleSportChange(s)}
            >
              {s}
            </button>
          ))}
        </div>

        {sport === "MLB" ? (
          <>
            <div className="pe-controls" style={{ gridTemplateColumns: "1fr" }}>
              <div className="pe-field">
                <label htmlFor="pe-mlb-search">Player (MLB Stats API — live {MLB_SEASON} data)</label>
                <div className="pe-search-row">
                  <input
                    id="pe-mlb-search"
                    className="pe-input"
                    type="text"
                    value={mlbQuery}
                    onChange={(e) => setMlbQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && searchMlbPlayer()}
                    placeholder="e.g. Aaron Judge"
                  />
                  <button
                    className="pe-search-btn"
                    onClick={searchMlbPlayer}
                    disabled={mlbLoading}
                  >
                    {mlbLoading ? "..." : "Search"}
                  </button>
                </div>
              </div>
            </div>

            {mlbError && <div className="pe-status error">{mlbError}</div>}
            {!mlbError && mlbPlayer && (
              <div className="pe-player-banner">
                <b>{mlbPlayer.fullName}</b> — {mlbPlayer.team || ""} ({mlbPlayer.posType}) · {mlbSplits?.length || 0} games logged in {MLB_SEASON}
              </div>
            )}

            {mlbPlayer && (
              <div className="pe-controls">
                <div className="pe-field">
                  <label htmlFor="pe-mlb-stat">Stat</label>
                  <select
                    id="pe-mlb-stat"
                    className="pe-select"
                    value={activeMlbStatKey}
                    onChange={(e) => setMlbStatKey(e.target.value)}
                  >
                    {mlbStatKeys.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pe-field">
                  <label htmlFor="pe-line">Prop Line (Over)</label>
                  <input
                    id="pe-line"
                    className="pe-input"
                    type="number"
                    step="0.5"
                    value={line}
                    onChange={(e) => setLine(e.target.value)}
                    placeholder="e.g. 1.5"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="pe-controls">
            <div className="pe-field">
              <label htmlFor="pe-player">Player</label>
              <select
                id="pe-player"
                className="pe-select"
                value={player.id}
                onChange={(e) => handlePlayerChange(e.target.value)}
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.team} {p.pos}
                  </option>
                ))}
              </select>
            </div>

            <div className="pe-field">
              <label htmlFor="pe-stat">Stat</label>
              <select
                id="pe-stat"
                className="pe-select"
                value={activeStatKey}
                onChange={(e) => setStatKey(e.target.value)}
              >
                {statKeys.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="pe-field">
              <label htmlFor="pe-line-mock">Prop Line (Over)</label>
              <input
                id="pe-line-mock"
                className="pe-input"
                type="number"
                step="0.5"
                value={line}
                onChange={(e) => setLine(e.target.value)}
                placeholder="e.g. 24.5"
              />
            </div>
          </div>
        )}

        {result && games && (
          <div className="pe-result">
            <div className="pe-pct-row">
              <div>
                <div className="pe-pct" style={{ color: bucket.color }}>
                  {result.pct}%
                </div>
                <div className="pe-bucket-label" style={{ color: bucket.color }}>
                  {bucket.label}
                </div>
              </div>
              <div className="pe-pct-meta">
                Hit {result.overCount} of {result.total} games
                <br />
                Last {result.total} games · {activeStatKey} over{" "}
                {isNaN(lineNum) ? "—" : lineNum}
              </div>
            </div>

            <div className="pe-gauge">
              {BUCKETS.slice()
                .reverse()
                .map((b, i, arr) => {
                  const upper = i === arr.length - 1 ? 100 : arr[i + 1].min;
                  const w = upper - b.min;
                  return (
                    <div
                      key={b.label}
                      className="pe-gauge-zone"
                      style={{
                        width: `${w}%`,
                        background: b.color,
                        opacity: 0.35,
                      }}
                    />
                  );
                })}
              <div
                className="pe-gauge-marker"
                data-pct={`${result.pct}%`}
                style={{ left: `${result.pct}%` }}
              />
            </div>
            <div className="pe-gauge-labels">
              <span>Low</span>
              <span>Mid-Low</span>
              <span>Mid</span>
              <span>Mid-High</span>
              <span>High</span>
            </div>

            <div className="pe-games-title">
              Last {games.length} Games — {activeStatKey}
            </div>
            <div className="pe-games-strip">
              {games.map((g, i) => (
                <div
                  key={i}
                  className={`pe-game ${
                    isNaN(lineNum) ? "" : g > lineNum ? "over" : "under"
                  }`}
                >
                  <div className="pe-game-val">{g}</div>
                  <div className="pe-game-idx">G{i + 1}</div>
                </div>
              ))}
            </div>

            <div className="pe-footnote">
              Probability = % of recent games where the stat exceeded the
              entered line. Buckets: High 75%+, Mid-High 60–74%, Mid 45–59%,
              Mid-Low 30–44%, Low under 30%.{" "}
              {sport === "MLB"
                ? `MLB data is live from the official MLB Stats API (${MLB_SEASON} season game log, no key required).`
                : "NFL/NBA shown here is sample data — same engine, ready to swap in a live source."}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
