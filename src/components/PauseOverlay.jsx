export function PauseOverlay({ onResume, onRestart, onMenu, stats }) {
  return (
    <div className="overlay">
      <div className="overlay__inner" style={{ maxWidth: '34em' }}>
        <div className="eyebrow">Simulation halted</div>
        <h2 className="overlay__title">SYSTEM PAUSED</h2>
        <p className="overlay__lede">
          The timeline is frozen. Resume when you are ready — echoes stay exactly where they
          were.
        </p>

        <div className="stats">
          <div className="stat">
            <span className="stat__k">Elapsed</span>
            <span className="stat__v stat__v--cyan">
              {String(Math.floor(stats.time / 60)).padStart(2, '0')}:
              {String(Math.floor(stats.time % 60)).padStart(2, '0')}
            </span>
          </div>
          <div className="stat">
            <span className="stat__k">Echoes</span>
            <span className="stat__v stat__v--violet">{stats.echoes}</span>
          </div>
          <div className="stat">
            <span className="stat__k">Rewinds</span>
            <span className="stat__v">{stats.rewinds}</span>
          </div>
          <div className="stat">
            <span className="stat__k">Cores</span>
            <span className="stat__v stat__v--emerald">{stats.cores}</span>
          </div>
        </div>

        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={onResume}>
            Resume
          </button>
          <button type="button" className="btn btn--ghost" onClick={onRestart}>
            Restart
          </button>
          <button type="button" className="btn btn--ghost" onClick={onMenu}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

export default PauseOverlay;
