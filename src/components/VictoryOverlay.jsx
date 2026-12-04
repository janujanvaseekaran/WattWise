import { formatTime } from '../game/math.js';

const SPARKS = Array.from({ length: 18 }, (_, i) => i);

export function VictoryOverlay({ stats, onRestart, onMenu }) {
  return (
    <div className="overlay overlay--victory">
      <div className="victory-fx" aria-hidden="true">
        <div className="victory-fx__rays" />
        <div className="victory-fx__ring victory-fx__ring--a" />
        <div className="victory-fx__ring victory-fx__ring--b" />
        <div className="victory-fx__ring victory-fx__ring--c" />
        <div className="victory-fx__sparks">
          {SPARKS.map((i) => (
            <span
              key={i}
              style={{
                left: `${6 + i * 5.1}%`,
                animationDelay: `${(i % 9) * 0.35}s`,
                animationDuration: `${2.6 + (i % 4) * 0.7}s`,
              }}
            />
          ))}
        </div>
      </div>

      <div className="overlay__inner overlay__inner--victory">
        <div className="eyebrow" style={{ color: 'var(--emerald)' }}>
          Containment restored · timeline stable
        </div>
        <h2 className="overlay__title overlay__title--win" data-text="REACTOR STABILISED">
          REACTOR STABILISED
        </h2>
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
