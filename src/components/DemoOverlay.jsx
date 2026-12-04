/**
 * Quick Demo banner: progress through the 30-second showcase and the current
 * beat of the scripted run.
 */
export function DemoOverlay({ demo, onSkip }) {
  if (!demo || !demo.active) return null;
  const seconds = Math.min(demo.total, Math.floor(demo.elapsed));

  return (
    <div className="demo-banner" role="status">
      <div className="demo-banner__head">
        <span className="demo-banner__tag">
          <i /> QUICK DEMO
        </span>
        <span className="demo-banner__time">
          {seconds}s / {demo.total}s
        </span>
        <button type="button" className="demo-banner__skip" onClick={onSkip}>
          Skip
        </button>
      </div>
      <div className="demo-banner__caption">{demo.caption}</div>
      <div className="demo-banner__track">
        <span style={{ width: `${Math.round(demo.progress * 100)}%` }} />
      </div>
    </div>
  );
}

export default DemoOverlay;
