import { formatTime } from '../game/math.js';

const MIN_SCALE_FRAMES = 300; // six seconds of recording fills the bar

/**
 * Visible recording timeline: one segment per archived echo plus the live
 * recording growing on the right.
 */
export function TimelineBar({ segments, recordingFrames, recordingSeconds, clones, maxClones }) {
  const archived = segments.reduce((sum, s) => sum + s.frames, 0);
  const total = archived + recordingFrames;
  const denom = Math.max(total, MIN_SCALE_FRAMES);

  return (
    <div className="timeline">
      <div className="timeline__head">
        <span>Timeline</span>
        <span className="timeline__rec">
          <span className="timeline__rec-dot" />
          Rec {formatTime(recordingSeconds)}
        </span>
      </div>
      <div className="timeline__track">
        {segments.map((segment, index) => (
          <div
            key={`seg-${index}`}
            className="timeline__seg"
            style={{
              width: `${(segment.frames / denom) * 100}%`,
              background: `linear-gradient(90deg, ${segment.color}55, ${segment.color})`,
              boxShadow: `0 0 10px ${segment.color}88`,
            }}
            title={`Echo ${index + 1} · ${(segment.frames / 60).toFixed(1)}s`}
          />
        ))}
        <div
          className="timeline__seg timeline__seg--current"
          style={{ width: `${(recordingFrames / denom) * 100}%` }}
        />
      </div>
      <div className="timeline__foot">
        <span>
          Echoes {clones}/{maxClones}
        </span>
        <span>{clones === 0 ? 'Recording armed' : 'Replay synced'}</span>
      </div>
    </div>
  );
}

export default TimelineBar;
