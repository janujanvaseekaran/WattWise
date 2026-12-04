const ARCHITECTURE = [
  {
    title: 'Simulation core',
    items: [
      'GameEngine — fixed-step loop · orchestration',
      'TimeController — recording archive · echo budget',
      'CollisionSystem — AABB vs tile grid',
      'Pathfinder — A* octile search · LOS smoothing',
      'HintSystem — contextual advisory',
      'DemoDirector — 30s showcase bot',
    ],
  },
  {
    title: 'Entity hierarchy',
    items: [
      'Entity (abstract)',
      '├─ Player — movement · dash · vitals',
      '├─ TemporalClone — replays a frozen timeline',
      '├─ Enemy (abstract) — perception · damage',
      '│   └─ SecurityDrone — PATROL→CHASE→SEARCH→RETURN',
      '└─ InteractiveObject (abstract)',
      '    ├─ PressurePlate — occupancy sensor',
      '    ├─ Door — latched containment gate',
      '    ├─ EnergyCore — reactor boost',
      '    └─ Reactor — sector state meter',
    ],
  },
  {
    title: 'Input & presentation',
    items: [
      'Input — keyboard + virtual actions',
      'GamepadInput — native Gamepad API',
      'Renderer — layered draw pipeline',
      'Camera · Environment · Atmosphere · PostFX',
      'DevVision — this diagnostic overlay',
    ],
  },
];

const STATE_COLOR = {
  patrol: 'var(--amber)',
  chase: 'var(--crimson)',
  search: 'var(--violet-soft)',
  return: 'var(--cyan)',
};

/**
 * Developer Vision side panel: the live OOP architecture plus the state the
 * overlay is drawing in the world.
 */
export function DevVisionPanel({ snapshot }) {
  const { drones, clones, stats, levelName, phase } = snapshot;

  return (
    <aside className="devpanel" aria-label="Developer Vision">
      <div className="devpanel__head">
        <span className="devpanel__tag">DEV VISION</span>
        <span className="devpanel__live">
          <i /> LIVE
        </span>
      </div>
      <div className="devpanel__meta">
        {levelName} · {phase.toUpperCase()} · t+{stats.time.toFixed(1)}s
      </div>

      <div className="devpanel__section">
        <div className="devpanel__title">Drone finite-state machines</div>
        {drones.length === 0 && <div className="devpanel__row devpanel__row--dim">No drones in sector.</div>}
        {drones.map((drone) => (
          <div className="devpanel__row" key={drone.id}>
            <span className="devpanel__key">{drone.id.toUpperCase()}</span>
            <span className="devpanel__state" style={{ color: STATE_COLOR[drone.state] || 'var(--ink)' }}>
              {drone.state.toUpperCase()}
            </span>
            <span className="devpanel__val">{drone.path} nodes · {Math.round(drone.detect)}px</span>
          </div>
        ))}
      </div>

      <div className="devpanel__section">
        <div className="devpanel__title">Temporal state</div>
        <div className="devpanel__row">
          <span className="devpanel__key">ECHOES</span>
          <span className="devpanel__val">
            {clones} / {snapshot.maxClones} replaying · {snapshot.recordingFrames} frames recording
          </span>
        </div>
      </div>

      {ARCHITECTURE.map((group) => (
        <div className="devpanel__section" key={group.title}>
          <div className="devpanel__title">{group.title}</div>
          <pre className="devpanel__tree">{group.items.join('\n')}</pre>
        </div>
      ))}

      <div className="devpanel__foot">Press V to close · routes and states are read from the live simulation</div>
    </aside>
  );
}

export default DevVisionPanel;
