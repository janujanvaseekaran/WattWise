import { MAX_CLONES, MIN_RECORD_FRAMES } from './constants.js';
import { round2 } from './math.js';

/**
 * Owns the temporal mechanic's bookkeeping:
 *  - the live recording of the current timeline
 *  - the immutable archive of past recordings
 *  - clone limits and rewind eligibility
 *
 * It deliberately knows nothing about rendering or world resets; the engine
 * orchestrates the rewind sequence around it.
 */
export class TimeController {
  constructor({ maxClones = MAX_CLONES } = {}) {
    this.maxClones = maxClones;
    this.recording = [];
    this.recordings = [];
  }

  get cloneCount() {
    return this.recordings.length;
  }

  get recordingSeconds() {
    return this.recording.length / 60;
  }

  get hasCapacity() {
    return this.recordings.length < this.maxClones;
  }

  get isLongEnough() {
    return this.recording.length >= MIN_RECORD_FRAMES;
  }

  get canRewind() {
    return this.hasCapacity && this.isLongEnough;
  }

  /** Human-readable reason when a rewind is refused. */
  get blockReason() {
    if (!this.hasCapacity) return 'Temporal buffer saturated — 3 echoes maximum.';
    if (!this.isLongEnough) return 'Hold a little longer before rewinding.';
    return '';
  }

  reset() {
    this.recording = [];
    this.recordings = [];
  }

  /** Capture one frame of the player's timeline. */
  record(player) {
    if (!player) return;
    this.recording.push({
      x: round2(player.x),
      y: round2(player.y),
      fx: round2(player.facing.x),
      fy: round2(player.facing.y),
      d: player.isDashing ? 1 : 0,
    });
  }

  /**
   * Freeze the live recording into the archive.
   * @returns {Array<Array>|null} the immutable snapshot list after the commit.
   */
  commit() {
    if (!this.canRewind) return null;
    this.recordings.push(Object.freeze(this.recording.slice()));
    this.recording = [];
    return this.recordings;
  }

  /** Restart every echo's playback from frame zero. */
  rewindClocks(clones) {
    for (const clone of clones) clone.reset();
  }
}

export default TimeController;
