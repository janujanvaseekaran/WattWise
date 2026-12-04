import TimelineBar from './TimelineBar.jsx';
import ConnectPhone from './ConnectPhone.jsx';
import { formatTime } from '../game/math.js';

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
        <span className="meter__ticks" aria-hidden="true" />
      </div>
    </div>
  );
}

/**
 * In-game HUD: objectives, integrity, echoes, timeline and controls.
 * Pure presentation — it never mutates the engine, only reads the snapshot.
 */
export function Hud({ snapshot, visible, engineRef, onToggleDevVision }) {
  const {
    sector,
    levelName,
    levelIndex,
    levelTotal,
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
    platesTotal,
    coresCollected,
    coresTotal,
    dashCharge,
    stats,
    advisory,
    devVision,
    gamepad,
  } = snapshot;

  const platesHeld = plates.filter((p) => p.pressed).length;
  const critical = stability < 45;

  return (
    <div className="hud" style={{ opacity: visible ? 1 : 0, transition: 'opacity 240ms ease' }}>
      <div className="hud__top">
        <span className="hud__top-tag">
          <i className="hud__led" /> {sector}
        </span>
        <span className="hud__top-title">
          {levelName}
          <em>// TEMPORAL HARNESS ONLINE</em>
        </span>
        <span className="hud__top-right">
          <span className="hud__top-tag hud__top-tag--dim">
            LVL {levelIndex + 1}/{levelTotal}
          </span>
          <span className={`hud__chip${gamepad.connected ? ' hud__chip--live' : ''}`}>
            <span className="hud__chip-dot" />
            {gamepad.connected ? gamepad.label : 'NO PAD'}
          </span>
          <ConnectPhone engineRef={engineRef} />
          <button
            type="button"
            className={`hud__chip hud__chip--btn${devVision ? ' is-on' : ''}`}
            onClick={onToggleDevVision}
            title="Developer Vision — paths, collision, states, architecture (V)"
          >
            DEV VISION {devVision ? 'ON' : 'OFF'}
          </button>
          <span className="hud__top-clock">T+{formatTime(stats.time)}</span>
        </span>
      </div>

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
            <div className={`objective ${doorOpen ? 'objective--done' : 'objective--active'}`}>
              <span className="objective__dot" />
              Energise all plates · {platesHeld}/{platesTotal}
            </div>
            <div className={`objective ${doorOpen ? 'objective--active' : ''}`}>
              <span className="objective__dot" />
              Reach the exit bay
            </div>
            <div className={`objective ${coresCollected === coresTotal ? 'objective--done' : ''}`}>
              <span className="objective__dot" />
              Auxiliary cores · {coresCollected}/{coresTotal}
            </div>
          </div>
        </div>

        {advisory && (
          <div className={`panel panel--tight advisory advisory--${advisory.tone}`}>
            <div className="eyebrow">Advisory</div>
            <p className="advisory__text">{advisory.text}</p>
          </div>
        )}
      </div>

      <div className="hud__corner hud__corner--tr">
        <div className={`panel${critical ? ' panel--alert' : ''}`}>
          <Meter label="Reactor" value={`${stability}%`} pct={stability} variant="reactor" low={critical} />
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
                <span key={index} className={`pip${index < clones ? ' pip--live' : ''}`} />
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
            <b>V</b>
            <span>Dev Vision</span>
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
