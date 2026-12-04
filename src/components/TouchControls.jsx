import { useEffect, useState } from 'react';

const DIRECTIONS = [
  { action: 'up', label: '▲', slot: 'up' },
  { action: 'left', label: '◀', slot: 'left' },
  { action: 'down', label: '▼', slot: 'down' },
  { action: 'right', label: '▶', slot: 'right' },
];

const ACTIONS = [
  { action: 'rewind', label: 'Q', caption: 'Rewind', variant: 'violet' },
  { action: 'interact', label: 'E', caption: 'Use', variant: 'amber' },
  { action: 'dash', label: '⇢', caption: 'Dash', variant: 'cyan' },
];

/**
 * On-screen controls for touch devices. They feed the same Input state machine
 * the keyboard uses, so gameplay logic is untouched.
 */
export function TouchControls({ engineRef }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const query = window.matchMedia('(pointer: coarse)');
    const update = () => setVisible(query.matches);
    update();
    if (query.addEventListener) query.addEventListener('change', update);
    else if (query.addListener) query.addListener(update);
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', update);
      else if (query.removeListener) query.removeListener(update);
    };
  }, []);

  if (!visible) return null;

  const hold = (action) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      engineRef.current?.input.setVirtual(action, true);
    },
    onPointerUp: (event) => {
      event.preventDefault();
      engineRef.current?.input.setVirtual(action, false);
    },
    onPointerCancel: () => engineRef.current?.input.setVirtual(action, false),
    onPointerLeave: () => engineRef.current?.input.setVirtual(action, false),
    onContextMenu: (event) => event.preventDefault(),
  });

  const press = (action) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      engineRef.current?.input.tap(action);
    },
    onContextMenu: (event) => event.preventDefault(),
  });

  return (
    <div className="touch" aria-hidden="true">
      <div className="touch__pad">
        {DIRECTIONS.map((dir) => (
          <button
            key={dir.action}
            type="button"
            className={`touch__key touch__key--${dir.slot}`}
            {...hold(dir.action)}
          >
            {dir.label}
          </button>
        ))}
      </div>
      <div className="touch__actions">
        {ACTIONS.map((act) => (
          <button
            key={act.action}
            type="button"
            className={`touch__act touch__act--${act.variant}`}
            {...press(act.action)}
          >
            <b>{act.label}</b>
            <span>{act.caption}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default TouchControls;
