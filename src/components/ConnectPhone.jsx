import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newSession() {
  const bytes = new Uint8Array(5);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
}

/**
 * "Connect phone" trigger + pairing panel.
 *
 * Opens a session on the dev-server relay, renders the phone URL as a real QR
 * code and mirrors the handshake status. The link lives on the engine, so the
 * panel can be closed while the phone keeps driving the game; "Disconnect"
 * ends it and releases every phone-held direction.
 */
export function ConnectPhone({ engineRef, variant = 'chip' }) {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState('');
  const [relay, setRelay] = useState('checking');
  const [linked, setLinked] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setLinked(Boolean(engineRef.current?.phone?.status().linked));
    }, 300);
    return () => clearInterval(timer);
  }, [engineRef]);

  const openPanel = () => {
    const phone = engineRef.current?.phone;
    const existing = phone?.status().session;
    if (existing) {
      setSession(existing);
      setOpen(true);
      return;
    }
    const id = newSession();
    setSession(id);
    setOpen(true);
    setRelay('checking');
    fetch('/__phone/ping')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('offline'))))
      .then(() => {
        setRelay('online');
        phone?.connect(id);
      })
      .catch(() => setRelay('offline'));
  };

  const disconnect = () => {
    engineRef.current?.phone?.disconnect();
    setSession('');
    setLinked(false);
    setRelay('checking');
  };

  const url = session ? `${window.location.origin}/phone?session=${session}` : '';

  const qr = useMemo(() => {
    if (!url) return '';
    try {
      const code = qrcode(0, 'M');
      code.addData(url);
      code.make();
      return code.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch {
      return '';
    }
  }, [url]);

  const status =
    relay === 'offline'
      ? 'Relay offline — the phone link needs the live dev server.'
      : linked
        ? 'Phone linked — controls are live.'
        : 'Waiting for the phone to connect…';

  return (
    <>
      <button
        type="button"
        className={`phone-link__trigger${variant === 'ghost' ? ' btn btn--ghost' : ' hud__chip hud__chip--btn'}`}
        onClick={openPanel}
        title="Play with a phone as a wireless controller"
      >
        {variant === 'ghost' ? null : <span className="hud__chip-dot" />}
        {linked ? 'Phone linked' : 'Connect phone'}
      </button>

      {open && (
        <div className="phone-link" role="dialog" aria-modal="true" aria-label="Connect a phone controller">
          <button
            type="button"
            className="phone-link__backdrop"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div className="panel phone-link__card">
            <div className="phone-link__head">
              <span className="eyebrow">Wireless controller</span>
              <button type="button" className="phone-link__close" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>

            {relay === 'offline' ? (
              <p className="phone-link__status phone-link__status--bad">{status}</p>
            ) : (
              <>
                <div className="phone-link__qr" dangerouslySetInnerHTML={{ __html: qr }} />
                <div className="phone-link__code">{session}</div>
                <p className="phone-link__hint">
                  Scan with your phone camera · session <b>{session}</b>
                </p>
                <code className="phone-link__url">{url}</code>
                <p className={`phone-link__status${linked ? ' phone-link__status--live' : ''}`}>
                  <span className="phone-link__dot" />
                  {status}
                </p>
                <button type="button" className="btn btn--ghost phone-link__drop" onClick={disconnect}>
                  Disconnect phone
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default ConnectPhone;
