/**
 * Global simulation constants.
 * The world is a fixed 1280x720 logical space; the renderer letterboxes it
 * into the stage so gameplay coordinates never depend on window size.
 */
export const WORLD = Object.freeze({
  width: 1280,
  height: 720,
  tile: 40,
  cols: 32,
  rows: 18,
});

/** Deterministic simulation step (60 Hz). */
export const FIXED_DT = 1 / 60;

/** Maximum simultaneous temporal echoes. */
export const MAX_CLONES = 3;

/** A timeline shorter than this is not worth recording. */
export const MIN_RECORD_FRAMES = 24;

export const TILE_WALL = 1;
export const TILE_FLOOR = 0;

export const PALETTE = Object.freeze({
  bg: '#04060b',
  floor: '#0a0f18',
  floorAlt: '#0c131d',
  floorLine: '#16202e',
  wall: '#1b2432',
  wallDark: '#0e141d',
  wallEdge: '#36506d',
  cyan: '#26e5ff',
  cyanSoft: '#9df3ff',
  violet: '#a06bff',
  violetSoft: '#dcc2ff',
  crimson: '#ff3355',
  crimsonSoft: '#ff7d92',
  amber: '#ffb427',
  emerald: '#25ffa0',
  white: '#eaf7ff',
  ink: '#c9dbe9',
});

export const CLONE_COLORS = Object.freeze(['#a06bff', '#7f8cff', '#ff6bd6']);

export const PHASE = Object.freeze({
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
});
