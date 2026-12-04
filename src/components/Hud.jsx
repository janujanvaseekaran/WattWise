import TimelineBar from './TimelineBar.jsx';

function Meter({ label, value, pct, variant, low }) {
  return (
    <div className="meter">
      <div className="meter__head">
        <span>{label}</span>
        <span className="meter__value">{value}</span>
      </div>
      <div className="meter__track">
        <div
          className={`meter__fill meter__fill--${variant}${low ? ' meter__fill--low' : ''}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

/**
 * In-game HUD: objectives, integrity, echoes, timeline and controls.
 * Pure presentation — it never mutates the engine, only reads the snapshot.
 */
export function Hud({ snapshot, visible }) {
  const {
    sector,
    health,
    maxHealth,
    clones,
    maxClones,
    segments,
    recordingFrames,
    recordingSeconds,
    stability,
    doorOpen,
    plates,
    coresCollected,
    coresTotal,
    dashCharge,
  } = snapshot;

  const platesHeld = plates.filter((p) => p.pressed).length;

  return (
    <div className="hud" style={{ opacity: visible ? 1 : 0, transition: 'opacity 240ms ease' }}>
      <div className="hud__corner hud__corner--tl">
        <div className="panel">
          <div className="brand">
            <span className="brand__mark">PARADOX</span>
            <span className="brand__sub">The Last Timeline</span>
          </div>
          <div className="eyebrow" style={{ marginTop: '0.45em' }}>
            {sector}
          </div>
        </div>

        <div className="panel panel--tight">
          <div className="eyebrow" style={{ marginBottom: '0.45em' }}>
            Objectives
          </div>
          <div className="objectives">
            <div
              className={`objective ${doorOpen ? 'objective--done' : 'objective--active'}`}
            >
              <span className="objective__dot" />
              Energise both plates · {platesHeld}/2
            </div>
            <div className={`objective ${doorOpen ? 'objective--active' : ''}`}>
              <span className="objective__dot" />
              Reach the exit bay
            </div>
            <div
              className={`objective ${coresCollected === coresTotal ? 'objective--done' : ''}`}
            >
              <span className="objective__dot" />
              Auxiliary cores · {coresCollected}/{coresTotal}
            </div>
          </div>
        </div>
      </div>

      <div className="hud__corner hud__corner--tr">
        <div className="panel">
          <Meter
            label="Reactor"
            value={`${stability}%`}
            pct={stability}
            variant="reactor"
          />
          <div style={{ height: '0.5em' }} />
          <Meter
            label="Vitals"
            value={`${health}`}
            pct={(health / maxHealth) * 100}
            variant="health"
            low={health <= 30}
          />
          <div style={{ height: '0.5em' }} />
          <Meter
            label="Dash"
            value={dashCharge >= 1 ? 'READY' : 'CHARGING'}
            pct={dashCharge * 100}
            variant="dash"
          />
          <div style={{ height: '0.6em' }} />
          <div className="echoes">
            <span>Echoes</span>
            <span className="echoes__pips">
              {Array.from({ length: maxClones }).map((_, index) => (
                <span
                  key={index}
                  className={`pip${index < clones ? ' pip--live' : ''}`}
                />
              ))}
            </span>
          </div>
        </div>
      </div>

      <div className="hud__corner hud__corner--bl">
        <div className="panel panel--tight">
          <TimelineBar
            segments={segments}
            recordingFrames={recordingFrames}
            recordingSeconds={recordingSeconds}
            clones={clones}
            maxClones={maxClones}
          />
        </div>
      </div>

      <div className="hud__corner hud__corner--br">
        <div className="panel panel--tight">
          <div className="keys">
            <b>WASD</b>
            <span>Move</span>
            <b>Q</b>
            <span>Rewind</span>
            <b>E</b>
            <span>Interact</span>
            <b>Shift</b>
            <span>Dash</span>
            <b>R</b>
            <span>Restart</span>
            <b>Esc</b>
            <span>Pause</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Hud;
