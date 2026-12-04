import { useState } from 'react';
import ConnectPhone from './ConnectPhone.jsx';

const ENGINE_CLASSES = [
  ['GameEngine', 'fixed-step loop · orchestration'],
  ['Entity', 'abstract world object'],
  ['Player', 'movement · dash · vitals'],
  ['TemporalClone', 'replays a frozen timeline'],
  ['Enemy', 'shared perception + damage'],
  ['SecurityDrone', 'patrol · detect · chase'],
  ['InteractiveObject', 'activation contract'],
  ['PressurePlate', 'occupancy sensor'],
  ['Door', 'latched containment gate'],
  ['EnergyCore', 'optional reactor boost'],
  ['Reactor', 'level state meter'],
  ['TimeController', 'recording archive + budget'],
  ['CollisionSystem', 'AABB vs tile grid'],
  ['Pathfinder', 'A* grid search + smoothing'],
  ['HintSystem', 'contextual advisory'],
  ['DemoDirector', '30-second showcase bot'],
  ['GamepadInput', 'native controller bridge'],
  ['DevVision', 'live diagnostics overlay'],
  ['LevelManager', 'world composition'],
  ['ParticleSystem', 'pooled additive effects'],
];

const CONTROLS = [
  ['WASD', 'Move'],
  ['Q', 'Rewind'],
  ['E', 'Interact'],
  ['Shift', 'Dash'],
  ['V', 'Dev Vision'],
  ['Esc', 'Pause'],
  ['🎮', 'PS5 / Xbox'],
];

const EMBERS = Array.from({ length: 16 }, (_, i) => i);

export function TitleScreen({ onStart, onDemo, engineRef }) {
  const [showEngine, setShowEngine] = useState(false);

  return (
    <div className="overlay overlay--title">
      <div className="cinema" aria-hidden="true">
        <div className="cinema__grid" />
        <div className="cinema__halo" />
        <div className="cinema__core">
          <span className="ring ring--a" />
          <span className="ring ring--b" />
          <span className="ring ring--c" />
          <span className="cinema__spark" />
        </div>
        <div className="cinema__beams" />
        <div className="cinema__embers">
          {EMBERS.map((i) => (
            <span
              key={i}
              style={{
                left: `${4 + i * 6}%`,
                animationDelay: `${(i % 8) * 0.6}s`,
                animationDuration: `${5 + (i % 5)}s`,
              }}
            />
          ))}
        </div>
        <div className="cinema__scan" />
      </div>

      <div className="overlay__inner overlay__inner--title">
        <div className="title-head">
          <div className="title-badge">
            <span className="title-badge__dot" />
            Temporal Division · Facility R-01
          </div>
          <div className="title-sub">Temporal Containment Protocol</div>
          <h1 className="title-mark" data-text="PARADOX">
            PARA<span>DOX</span>
          </h1>
          <div className="title-sub title-sub--strong">The Last Timeline</div>
          <p className="title-tagline">
            <b>One player. Multiple timelines. One chance to save humanity.</b>
          </p>
        </div>

        <p className="tagline">
          The reactor is failing and the containment gate is sealed. Rewind time, leave echoes
          of yourself behind, and hold every plate at once.
        </p>

        <div className="rules">
          <div className="rule">
            <span className="rule__n">01 / REWIND</span>
            <span className="rule__t">Fold the timeline</span>
            <span className="rule__d">
              Press Q to restore the chamber and return to the start. The run you just made
              is archived.
            </span>
          </div>
          <div className="rule">
            <span className="rule__n">02 / ECHO</span>
            <span className="rule__t">Clone yourself</span>
            <span className="rule__d">
              Every archive replays as a violet hologram that repeats your exact path, then
              holds its final position.
            </span>
          </div>
          <div className="rule">
            <span className="rule__n">03 / COOPERATE</span>
            <span className="rule__t">Solve as a crew</span>
            <span className="rule__d">
              Every plate must be active at the same instant. One of you can only ever be in
              one place — unless there are two of you.
            </span>
          </div>
        </div>

        <div className="control-grid">
          {CONTROLS.map(([key, label]) => (
            <div className="control" key={key}>
              <kbd>{key}</kbd>
              <span>{label}</span>
            </div>
          ))}
        </div>

        <div className="actions">
          <button type="button" className="btn btn--primary btn--launch" onClick={onStart}>
            Initiate sequence
          </button>
          <button type="button" className="btn btn--ghost" onClick={onDemo}>
            Watch 30s demo
          </button>
          <ConnectPhone engineRef={engineRef} variant="ghost" />
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setShowEngine((value) => !value)}
            aria-expanded={showEngine}
          >
            {showEngine ? 'Hide engine' : 'Engine architecture'}
          </button>
          <span className="eyebrow">Levels 01–02 · Reactor Chamber → Coolant Spine</span>
        </div>
        <div className="title-hint">
          <kbd>Enter</kbd> to begin · PS5 and Xbox controllers supported · headphones recommended
        </div>

        {showEngine && (
          <div className="panel">
            <div className="eyebrow" style={{ marginBottom: '0.6em' }}>
              {ENGINE_CLASSES.length} object-oriented classes · inheritance · composition · polymorphism
            </div>
            <div className="sheet">
              {ENGINE_CLASSES.map(([name, role]) => (
                <div className="sheet__row" key={name}>
                  <span className="sheet__name">{name}</span>
                  <span className="sheet__role">{role}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TitleScreen;
