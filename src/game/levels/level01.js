/**
 * Level 01 — Reactor Chamber.
 *
 * Layout (32 x 18 tiles, 40px each):
 *   - spawn room bottom-left, connected by a short corridor
 *   - the main chamber with the reactor at the top
 *   - a sealed gate on the right leading to the exit bay
 *   - an optional data lab top-left holding an auxiliary core
 *
 * The critical path is deliberately short: plate A -> rewind -> plate B -> gate.
 */
export const LEVEL_01 = {
  id: 'reactor-01',
  name: 'REACTOR CHAMBER 01',
  sector: 'SECTOR 01 · CONTAINMENT WING',
  cols: 32,
  rows: 18,
  tile: 40,

  spawn: { x: 180, y: 580 },

  rooms: [
    { x: 1, y: 12, w: 7, h: 5, name: 'SPAWN' },
    { x: 8, y: 13, w: 4, h: 2, name: 'CORRIDOR' },
    { x: 12, y: 2, w: 11, h: 14, name: 'CHAMBER' },
    { x: 23, y: 11, w: 1, h: 2, name: 'GATE' },
    { x: 24, y: 9, w: 7, h: 7, name: 'EXIT BAY' },
    { x: 2, y: 2, w: 6, h: 5, name: 'DATA LAB' },
    { x: 8, y: 4, w: 4, h: 2, name: 'LAB LINK' },
  ],

  plates: [
    { id: 'A', label: 'PLATE A', x: 580, y: 500 },
    { id: 'B', label: 'PLATE B', x: 820, y: 500 },
  ],

  door: { id: 'gate', x: 940, y: 480, w: 40, h: 80 },

  exit: { x: 1040, y: 440, w: 160, h: 130 },

  reactor: { x: 700, y: 190, w: 200, h: 160, initialStability: 34 },

  cores: [
    { id: 'c1', x: 528, y: 210 },
    { id: 'c2', x: 150, y: 150 },
    { id: 'c3', x: 1000, y: 600 },
  ],

  drones: [
    {
      id: 'd1',
      waypoints: [
        { x: 560, y: 372 },
        { x: 880, y: 372 },
      ],
      speed: 78,
      detect: 112,
      damage: 18,
      leash: 250,
    },
    {
      id: 'd2',
      waypoints: [
        { x: 1000, y: 390 },
        { x: 1190, y: 390 },
      ],
      speed: 68,
      detect: 88,
      damage: 18,
      leash: 230,
    },
  ],

  conduits: [
    { points: [[484, 88], [484, 632]] },
    { points: [[488, 84], [912, 84]] },
    { points: [[964, 516], [1236, 516]] },
    { points: [[44, 484], [316, 484]] },
    { points: [[324, 88], [324, 276]] },
  ],

  markings: [
    { type: 'ring', x: 700, y: 190, r: 126 },
    { type: 'hazard', x: 858, y: 440, w: 56, h: 88 },
    { type: 'label', x: 96, y: 636, text: 'BAY 01' },
    { type: 'label', x: 1052, y: 628, text: 'EXIT' },
  ],
};

export default LEVEL_01;
