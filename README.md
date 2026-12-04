# PARADOX: The Last Timeline

> One player. Multiple timelines. One chance to save humanity.

A playable browser puzzle game built on a lightweight, hand-written object-oriented canvas
engine (no game framework, no external assets, no backend).

You are an engineer inside a failing energy facility. Your temporal harness records every
move you make. Press **Q** and time folds back: the chamber resets, you return to the start,
and the run you just made returns as a violet holographic echo that repeats it exactly.
Two pressure plates must be active at the same instant — which is impossible alone, and
trivial with a second version of yourself.

## Play

```bash
npm install
npm run dev     # http://localhost:3000
```

**WASD / arrows** move · **Q** rewind & echo · **E** interact · **Shift** dash ·
**R** restart · **Esc** pause

### Level 01 — Reactor Chamber

1. Walk onto **Plate A**.
2. Press **Q**. The chamber resets and your echo walks back onto Plate A, then stays there.
3. Walk onto **Plate B**. Both plates are now held at once.
4. The containment gate latches open — reach the exit bay.

Optional: recover the three auxiliary energy cores with **E** to raise reactor integrity.
Security drones patrol the chamber and the exit bay; their detection field is drawn on the
floor. A dash grants a moment of invulnerability if you get caught.

## Engine architecture

The simulation is a genuine object-oriented engine, not a single update function:

| Class | Role |
| --- | --- |
| `GameEngine` | single fixed-timestep loop, orchestration, snapshots |
| `Entity` | abstract base: identity, AABB, update/draw contract |
| `Player` | movement, dash, vitals, interaction |
| `TemporalClone` | replays an immutable recorded timeline, then holds position |
| `Enemy` | shared perception + damage pipeline |
| `SecurityDrone` | patrol → detect → chase, leashed to its sector |
| `InteractiveObject` | activation state + interaction contract |
| `PressurePlate` | reports occupancy from any temporal actor |
| `Door` | latched containment gate |
| `EnergyCore` | optional reactor boost |
| `Reactor` | level state meter and centrepiece |
| `TimeController` | recording buffer, archive, clone budget |
| `CollisionSystem` | substepped AABB vs tile grid |
| `LevelManager` | tile carving + entity composition |
| `ParticleSystem` | pooled additive effects |

Inheritance (`SecurityDrone → Enemy → Entity`), polymorphism (every entity draws and updates
through the same contract), encapsulation (the HUD only sees a snapshot) and composition
(the engine owns systems, the level owns entities) are all load-bearing.

The simulation runs at a fixed 60 Hz with clamped delta time, so recorded timelines replay
identically no matter the display refresh rate.

---

⚡ WattWise — Smart DC Power & Energy Monitor

An ESP32-based embedded system that measures DC voltage, current, power, and accumulated energy consumption in real time.

The Challenge: Many electronic devices don't provide accessible real-time power and energy consumption information.

The Solution: WattWise combines an INA219 sensor, ESP32 microcontroller, and SSD1306 OLED to provide live electrical measurements.

Technologies: ESP32 · C++ · I²C · INA219 · SSD1306 · Arduino IDE · Altium Designer

Project Status: Working breadboard prototype validated; PCB design in progress.

We'll also include photos, your circuit connections, and an explanation of your energy calculation:

$$ E_{\mathrm{Wh}}=\sum P_{\mathrm{W}}\Delta t_{\mathrm{hours}} $$

This demonstrates that you understand the engineering behind your project.
