import { formatTime } from '../game/math.js';

export function VictoryOverlay({ stats, onRestart, onMenu }) {
  return (
    <div className="overlay">
      <div className="overlay__inner">
        <div className="eyebrow" style={{ color: 'var(--emerald)' }}>
          Containment restored · timeline stable
        </div>
        <h2 className="overlay__title overlay__title--win">REACTOR STABILISED</h2>
        <p className="overlay__lede">
          Both plates held. The gate opened. You did not stabilise the reactor alone — you did
          it with {stats.echoes} {stats.echoes === 1 ? 'echo' : 'echoes'} of yourself, each one
          repeating a decision you had already made.
        </p>

        <div className="stats">
          <div className="stat">
            <span className="stat__k">Completion</span>
            <span className="stat__v stat__v--emerald">{formatTime(stats.time)}</span>
          </div>
          <div className="stat">
            <span className="stat__k">Echoes</span>
            <span className="stat__v stat__v--violet">{stats.echoes}</span>
          </div>
          <div className="stat">
            <span className="stat__k">Rewinds</span>
            <span className="stat__v stat__v--cyan">{stats.rewinds}</span>
          </div>
          <div className="stat">
            <span className="stat__k">Cores</span>
            <span className="stat__v">{stats.cores}/3</span>
          </div>
        </div>

        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={onRestart}>
            Replay level
          </button>
          <button type="button" className="btn btn--ghost" onClick={onMenu}>
            Main menu
          </button>
          <span className="eyebrow">Sector 01 · containment restored</span>
        </div>
      </div>
    </div>
  );
}

export default VictoryOverlay;
