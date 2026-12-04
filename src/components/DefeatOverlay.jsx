export function DefeatOverlay({ onRestart, onMenu }) {
  return (
    <div className="overlay">
      <div className="overlay__inner" style={{ maxWidth: '34em' }}>
        <div className="eyebrow" style={{ color: 'var(--crimson)' }}>
          Vitals flatlined · echo buffer purged
        </div>
        <h2 className="overlay__title overlay__title--lose">TIMELINE COLLAPSED</h2>
        <p className="overlay__lede">
          The drones reached you before the plates did. Rewind earlier next time, dash through
          their sweep, and let your echoes take the risks.
        </p>
        <div className="actions">
          <button type="button" className="btn btn--primary" onClick={onRestart}>
            Retry timeline
          </button>
          <button type="button" className="btn btn--ghost" onClick={onMenu}>
            Main menu
          </button>
          <span className="eyebrow">Tip: Shift dashes through drones unharmed</span>
        </div>
      </div>
    </div>
  );
}

export default DefeatOverlay;
