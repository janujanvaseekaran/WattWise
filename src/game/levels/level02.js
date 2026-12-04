/**
 * Level 02 — Coolant Spine.
 *
 * A wider, meaner facility: three pressure plates must read "pressed" in the
 * same tick, so the run needs two rewinds and two cooperating echoes while
 * three pathfinding drones sweep the halls.
 *
 * Critical path:
 *   spawn -> PLATE A (hall) -> rewind -> PLATE B (north chamber) -> rewind
 *         -> PLATE C (east link) -> gate opens -> exit bay.
 *
 * The reactor housing sits in the middle of the hall, so every route is a
 * decision: around the left spine, or across the drone-patrolled south floor.
 */
export const LEVEL_02 = {
  id: 'coolant-02',
  name: 'COOLANT SPINE 02',
  sector: 'SECTOR 02 · THERMAL CONTROL',
  cols: 32,
  rows: 18,
  tile: 40,

  spawn: { x: 150, y: 600 },

  rooms: [
    { x: 1, y: 13, w: 6, h: 4, name: 'SPAWN' },
    { x: 6, y: 14, w: 4, h: 2, name: 'LINK' },
    { x: 9, y: 7, w: 11, h: 9, name: 'MAIN HALL' },
    { x: 9, y: 3, w: 2, h: 4, name: 'WEST RISER' },
    { x: 5, y: 2, w: 6, h: 4, name: 'COOLANT LAB' },
    { x: 11, y: 1, w: 8, h: 5, name: 'NORTH CHAMBER' },
    { x: 20, y: 9, w: 3, h: 3, name: 'EAST LINK' },
    { x: 23, y: 5, w: 8, h: 10, name: 'EXIT BAY' },
  ],

  plates: [
    { id: 'A', label: 'PLATE A', x: 430, y: 540 },
    { id: 'B', label: 'PLATE B', x: 600, y: 150 },
    { id: 'C', label: 'PLATE C', x: 860, y: 420 },
  ],

  door: { id: 'gate-02', x: 940, y: 420, w: 40, h: 80, label: 'COOLANT GATE' },

  exit: { x: 1060, y: 300, w: 150, h: 140 },

  reactor: { x: 600, y: 360, w: 180, h: 140, initialStability: 26 },

  cores: [
    { id: 'c1', x: 250, y: 140 },
    { id: 'c2', x: 700, y: 110 },
    { id: 'c3', x: 1150, y: 520 },
  ],

  drones: [
    {
      id: 'd1',
      waypoints: [
        { x: 420, y: 600 },
        { x: 780, y: 600 },
      ],
      speed: 76,
      detect: 112,
      damage: 16,
      leash: 320,
    },
    {
      id: 'd2',
      waypoints: [
        { x: 480, y: 180 },
        { x: 720, y: 180 },
      ],
      speed: 70,
      detect: 108,
      damage: 14,
      leash: 220,
    },
    {
      id: 'd3',
      waypoints: [
        { x: 400, y: 160 },
        { x: 400, y: 320 },
      ],
      speed: 72,
      detect: 92,
      damage: 14,
      leash: 180,
    },
  ],

  conduits: [
    { points: [[360, 288], [800, 288]] },
    { points: [[440, 96], [760, 96]] },
    { points: [[200, 248], [200, 96]] },
    { points: [[904, 376], [904, 476]] },
    { points: [[920, 520], [1236, 520]] },
  ],

  markings: [
    { type: 'ring', x: 600, y: 360, r: 132 },
    { type: 'label', x: 92, y: 636, text: 'BAY 02' },
    { type: 'label', x: 1072, y: 620, text: 'EXIT' },
  ],
};

export default LEVEL_02;
