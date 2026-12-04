import { useCallback, useEffect, useRef, useState } from 'react';

const DIRECTIONS = [
  { action: 'up', label: '▲', slot: 'up' },
  { action: 'left', label: '◀', slot: 'left' },
  { action: 'down', label: '▼', slot: 'down' },
  { action: 'right', label: '▶', slot: 'right' },
];

const ACTIONS = [
  { action: 'rewind', label: 'Rewind', variant: 'violet' },
  { action: 'interact', label: 'Interact', variant: 'amber' },
  { action: 'dash', label: 'Dash', variant: 'cyan' },
];

const NEUTRAL = { up: false, down: false, left: false, right: false };

/**
 * Mobile half of the wireless controller.
 *
 * A bare touch pad: four directions are held while pressed, the three action
 * buttons send one-shot presses. State is POSTed to the relay on every change
 * and on a 150 ms heartbeat; a beacon releases movement when the page hides.
 */
export function PhoneControllerPage() {
  const session = (new URLSearchParams(window.location.search).get('session') || '').toUpperCase();
  const stateRef = useRef({ dirs: { ...NEUTRAL }, presses: { rewind: 0, interact: 0, dash: 0 } });
  const [linked, setLinked] = useState(false);
  const [relayDown, setRelayDown] = useState(false);

  const send = useCallback(() => {
    if (!session) return;
    const payload = { session, dirs: stateRef.current.dirs, presses: stateRef.current.presses };
    fetch('/__phone/input', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('offline'))))
      .then((data) => {
        setLinked(Boolean(data && data.linked));
        setRelayDown(false);
      })
      .catch(() => {
        setLinked(false);
        setRelayDown(true);
      });
  }, [session]);

  useEffect(() => {
    if (!session) return undefined;
    const timer = setInterval(send, 150);

    const release = () => {
      const payload = { session, dirs: { ...NEUTRAL }, presses: stateRef.current.presses };
      const body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/__phone/input', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/__phone/input', { method: 'POST', body, keepalive: true }).catch(() => {});
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') release();
    };

    window.addEventListener('pagehide', release);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', release);
      document.removeEventListener('visibilitychange', onHide);
      release();
    };
  }, [session, send]);

  const hold = (action) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      stateRef.current.dirs[action] = true;
      send();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // capture is a nicety; the pad still works without it
      }
    },
    onPointerUp: (event) => {
      event.preventDefault();
      stateRef.current.dirs[action] = false;
      send();
    },
    onPointerCancel: () => {
      stateRef.current.dirs[action] = false;
      send();
    },
    onLostPointerCapture: () => {
      stateRef.current.dirs[action] = false;
    },
    onContextMenu: (event) => event.preventDefault(),
  });

  const press = (action) => ({
    onPointerDown: (event) => {
      event.preventDefault();
      stateRef.current.presses[action] += 1;
      send();
    },
    onContextMenu: (event) => event.preventDefault(),
  });

  if (!session) {
    return (
      <div className="phone-app phone-app--idle">
        <div className="phone-app__head">
          <span className="eyebrow">PARADOX · wireless controller</span>
          <h1>Session missing</h1>
        </div>
        <p className="phone-app__note">
          Open this page by scanning the QR code from the game&apos;s <b>Connect phone</b> panel.
        </p>
      </div>
    );
  }

  return (
    <div className="phone-app">
      <div className="phone-app__head">
        <span className="eyebrow">PARADOX · wireless controller</span>
        <div className={`phone-app__status${linked ? ' is-live' : ''}`}>
          <span className="phone-app__dot" />
          {relayDown ? 'relay offline' : linked ? 'linked' : 'waiting for game'}
        </div>
        <div className="phone-app__session">session {session}</div>
      </div>

      <div className="phone-app__pad">
        <div className="phone-app__dpad">
          {DIRECTIONS.map((dir) => (
            <button
              key={dir.action}
              type="button"
              className={`phone-app__dir phone-app__dir--${dir.slot}`}
              aria-label={dir.action}
              {...hold(dir.action)}
            >
              {dir.label}
            </button>
          ))}
        </div>

        <div className="phone-app__actions">
          {ACTIONS.map((act) => (
            <button
              key={act.action}
              type="button"
              className={`phone-app__act phone-app__act--${act.variant}`}
              {...press(act.action)}
            >
              {act.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PhoneControllerPage;
