import {
  CLONE_COLORS,
  FIXED_DT,
  MAX_CLONES,
  PALETTE,
  PHASE,
  WORLD,
} from './constants.js';
import { Input } from './input/Input.js';
import { GamepadInput } from './input/GamepadInput.js';
import { PhoneController } from './input/PhoneController.js';
import { CollisionSystem } from './CollisionSystem.js';
import { LevelManager } from './LevelManager.js';
import { TimeController } from './TimeController.js';
import { ParticleSystem } from './ParticleSystem.js';
import { Renderer } from './Renderer.js';
import { Pathfinder } from './ai/Pathfinder.js';
import { HintSystem } from './HintSystem.js';
import { DemoDirector } from './DemoDirector.js';
import { TemporalClone } from './entities/TemporalClone.js';
import { LEVELS } from './levels/index.js';
import { clamp } from './math.js';

export const EMPTY_SNAPSHOT = {
  phase: PHASE.TITLE,
  levelName: LEVELS[0].name,
  levelIndex: 0,
  levelTotal: LEVELS.length,
  hasNextLevel: LEVELS.length > 1,
  sector: LEVELS[0].sector,
  health: 100,
  maxHealth: 100,
  clones: 0,
  maxClones: MAX_CLONES,
  segments: [],
  recordingFrames: 0,
  recordingSeconds: 0,
  stability: LEVELS[0].reactor.initialStability,
  doorOpen: false,
  plates: [],
  platesTotal: LEVELS[0].plates.length,
  coresCollected: 0,
  coresTotal: LEVELS[0].cores.length,
  toast: null,
  stats: { time: 0, rewinds: 0, echoes: 0, cores: 0 },
  dashCharge: 1,
  canRewind: false,
  blockReason: '',
  advisory: null,
  devVision: false,
  demo: { active: false, caption: '', elapsed: 0, total: 30, progress: 0 },
  demoComplete: false,
  gamepad: { connected: false, label: '', kind: '' },
  phone: { linked: false, session: '' },
  drones: [],
};

/**
 * The one and only game loop and the composition root of the simulation.
 *
 * Responsibilities:
 *  - own the fixed-timestep accumulator (deterministic 60 Hz simulation)
 *  - translate raw input into engine commands (rewind, interact, pause)
 *  - run the rewind sequence in the exact order the design requires
 *  - publish a light snapshot for the React HUD
 *  - clean up every listener and animation frame on destroy
 */
export class GameEngine {
  constructor({ canvas, onSnapshot }) {
    this.canvas = canvas;
    this.onSnapshot = typeof onSnapshot === 'function' ? onSnapshot : () => {};

    this.levelIndex = 0;
    this.level = new LevelManager(LEVELS[0]);
    this.time = new TimeController({ maxClones: MAX_CLONES });
    this.particles = new ParticleSystem();
    this.collision = new CollisionSystem(this.level);
    this.pathfinder = new Pathfinder(this.level);
    this.hints = new HintSystem();
    this.input = new Input();
    this.gamepad = new GamepadInput();
    this.phone = new PhoneController();
    this.demo = new DemoDirector(this);
    this.renderer = new Renderer(canvas, this.level);

    this.phase = PHASE.TITLE;
    this.accumulator = 0;
    this.lastTime = 0;
    this.elapsed = 0;
    this.runTime = 0;
    this.tick = 0;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#eaf7ff';
    this.rewindWave = 0;
    this.victoryWave = 0;
    this.rewindOrigin = { x: WORLD.width / 2, y: WORLD.height / 2 };
    this.cinematic = 0;
    this.snapshotTimer = 0;
    this.frameId = null;
    this.destroyed = false;
    this.hint = null;
    this.advisory = null;
    this.idleTime = 0;
    this.devVision = false;
    this.demoComplete = false;

    this.toast = { text: '', tone: 'info', until: 0 };
    this.stats = { rewinds: 0, echoes: 0, cores: 0 };
    this.flags = { plateSeen: false, alertSeen: false, dashSeen: false, waitingHint: false };

    this.ctx = {
      input: this.input,
      collision: this.collision,
      particles: this.particles,
      level: this.level,
      pathfinder: this.pathfinder,
      engine: this,
      emit: (type, payload) => this.emit(type, payload),
    };

    this.loop = this.loop.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(canvas);
    }
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
    this.publish();
  }

  get demoActive() {
    return this.demo.active;
  }

  get hasNextLevel() {
    return this.levelIndex < LEVELS.length - 1;
  }

  /* --------------------------------------------------------------- loop */

  start() {
    if (this.frameId !== null) return;
    this.input.attach(window);
    this.lastTime = 0;
    this.frameId = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.destroyed = true;
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.demo.cancel();
    this.phone.disconnect();
    this.input.detach();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    this.particles.clear();
  }

  handleResize() {
    if (this.destroyed) return;
    this.renderer.resize();
  }

  loop(now) {
    if (this.destroyed) return;
    this.frameId = requestAnimationFrame(this.loop);

    const seconds = now / 1000;
    let dt = this.lastTime ? seconds - this.lastTime : FIXED_DT;
    this.lastTime = seconds;
    if (!Number.isFinite(dt) || dt <= 0) dt = FIXED_DT;
    dt = Math.min(dt, 0.1); // clamp: tab switches must never teleport the player

    this.elapsed += dt;
    this.gamepad.poll(this.input);
    this.phone.poll(this.input);
    this.update(dt);
    this.renderer.render(this);
    this.input.endFrame();
  }

  update(dt) {
    if (this.input.consume('devvision')) this.toggleDevVision();

    if (this.demo.active) {
      // The demo owns the controls; ESC hands the game back to the player.
      if (this.input.consume('pause')) {
        this.abortDemo();
        return;
      }
      this.demo.update(dt);
    } else {
      if (this.input.consume('pause')) this.togglePause();
      if (this.input.consume('restart') && this.phase !== PHASE.TITLE) this.startLevel();

      if (this.phase === PHASE.TITLE && this.input.consume('confirm')) this.startLevel();
      else if (this.phase === PHASE.VICTORY && this.input.consume('confirm')) this.startLevel();

      if (this.phase === PHASE.PLAYING && this.input.consume('rewind')) this.rewind();
    }

    if (this.phase === PHASE.PLAYING) {
      this.accumulator += dt;
      let guard = 0;
      while (this.accumulator >= FIXED_DT && guard < 5) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
        guard += 1;
        if (this.phase !== PHASE.PLAYING) break;
      }
      if (guard >= 5) this.accumulator = 0;
    } else {
      // keep the world breathing behind overlays
      this.level.reactor.update(dt, this.ctx);
      this.level.door.update(dt, this.ctx);
    }

    this.particles.update(dt);
    this.shake = Math.max(0, this.shake - dt * 34);
    this.flash = Math.max(0, this.flash - dt * 1.9);
    this.rewindWave = Math.max(0, this.rewindWave - dt * 0.95);
    this.victoryWave = Math.max(0, this.victoryWave - dt * 0.7);
    this.cinematic = Math.max(0, this.cinematic - dt * 0.8);
    if (this.toast.text && this.elapsed > this.toast.until) this.toast.text = '';

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.08) {
      this.snapshotTimer = 0;
      this.publish();
    }
  }

  /* --------------------------------------------------------- simulation */

  step(dt) {
    const ctx = this.ctx;
    const level = this.level;
    this.runTime += dt;
    this.tick += 1;

    level.player.update(dt, ctx);
    for (const clone of level.clones) clone.update(dt, ctx);
    for (const plate of level.plates) plate.update(dt, ctx);
    level.door.update(dt, ctx);
    for (const core of level.cores) core.update(dt, ctx);
    for (const drone of level.drones) drone.update(dt, ctx);
    level.reactor.update(dt, ctx);

    // the live timeline is recorded one frame per fixed step
    this.time.record(level.player);

    if (!this.demoActive && this.input.consume('interact')) this.tryInteract();

    this.idleTime = level.player.moving ? 0 : this.idleTime + dt;

    this.evaluatePuzzle();
    this.hints.update(dt, this);
    this.checkExit();

    if (level.player.health <= 0) this.defeat();
  }

  evaluatePuzzle() {
    const level = this.level;
    if (!level.door.open && level.allPlatesPressed) {
      level.door.unlock(this.ctx);
      this.showToast('Every plate energised — containment gate unlocked.', 'success', 4.2);
    }

    if (!level.door.open && level.clones.length > 0 && !this.flags.waitingHint) {
      const holding = level.plates.some((p) => p.pressed);
      if (holding) {
        this.flags.waitingHint = true;
        this.showToast('Hold position — your echo is still replaying.', 'echo', 3.2);
      }
    }
  }

  checkExit() {
    if (this.phase !== PHASE.PLAYING) return;
    if (!this.level.door.open) return;
    if (this.level.playerInExit()) this.victory();
  }

  tryInteract() {
    const core = this.level.coreInRange();
    if (core) core.interact(this.ctx);
  }

  /* ------------------------------------------------------------ rewind */

  /**
   * Signature mechanic. Order matters:
   *   1. freeze the live recording as an immutable timeline
   *   2. restore the initial world state
   *   3. return the player to the spawn point
   *   4. spawn an echo that replays the frozen timeline
   *   5. restart every echo from time zero
   *   6. begin recording the new timeline
   */
  rewind() {
    if (this.phase !== PHASE.PLAYING) return;

    const { time, level } = this;
    if (!time.canRewind) {
      this.showToast(time.blockReason, 'warn', 2.6);
      this.emit('rewind:denied');
      return;
    }

    const originX = level.player.x;
    const originY = level.player.y;

    const recordings = time.commit(); // 1
    if (!recordings) return;

    level.resetWorld(); // 2 + 3

    this.rewindOrigin = { x: originX, y: originY };
    this.rewindWave = 1;
    this.cinematic = Math.max(this.cinematic, 0.7);

    level.clones = recordings.map(
      (frames, index) =>
        new TemporalClone({
          frames,
          color: CLONE_COLORS[index % CLONE_COLORS.length],
          index,
          label: String(index + 1),
        }),
    );
    time.rewindClocks(level.clones); // 5 (recordings begin at frame zero)

    this.flags.waitingHint = false;
    this.stats.rewinds += 1;
    this.stats.echoes = Math.max(this.stats.echoes, level.clones.length);

    const p = level.player;
    this.particles.burst(p.x, p.y, 48, {
      color: PALETTE.violet,
      speed: 250,
      life: 0.85,
      size: 3.4,
      drag: 2.4,
    });
    this.particles.burst(originX, originY, 64, {
      color: PALETTE.violetSoft,
      speed: 420,
      life: 0.75,
      size: 2.6,
      drag: 1.5,
    });
    this.particles.burst(originX, originY, 26, {
      color: PALETTE.cyanSoft,
      speed: 620,
      life: 0.5,
      size: 1.8,
      drag: 0.8,
    });
    this.flash = 0.32;
    this.flashColor = '#c9b6ff';
    this.shake = 13;
    this.hints.timer = 0;
    this.hints.update(0, this);
    this.showToast('Echo deployed — your past self replays the recording.', 'echo', 4);
    this.emit('rewind:success');
    this.publish();
  }

  /* ------------------------------------------------------ level control */

  loadLevel(index) {
    const safe = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.levelIndex = safe;
    this.level = new LevelManager(LEVELS[safe]);
    this.collision = new CollisionSystem(this.level);
    this.pathfinder = new Pathfinder(this.level);
    this.renderer.setLevel(this.level);
    this.ctx.level = this.level;
    this.ctx.collision = this.collision;
    this.ctx.pathfinder = this.pathfinder;
  }

  startLevel(index = this.levelIndex) {
    this.demo.cancel();
    this.demoComplete = false;
    this.loadLevel(index);
    this.time.reset();
    this.level.resetWorld();
    this.level.clones = [];
    this.particles.clear();
    this.accumulator = 0;
    this.runTime = 0;
    this.tick = 0;
    this.shake = 0;
    this.flash = 0;
    this.stats = { rewinds: 0, echoes: 0, cores: 0 };
    this.flags = { plateSeen: false, alertSeen: false, dashSeen: false, waitingHint: false };
    this.rewindWave = 0;
    this.victoryWave = 0;
    this.cinematic = 1;
    this.idleTime = 0;
    this.hint = null;
    this.advisory = null;
    this.hints.reset();
    this.phase = PHASE.PLAYING;
    this.showToast(
      this.level.plates.length > 2
        ? 'Three plates this time — expect to rewind twice.'
        : 'Move with WASD or the arrow keys — reach PLATE A.',
      'info',
      5,
    );
    this.publish();
  }

  nextLevel() {
    if (!this.hasNextLevel) {
      this.toTitle();
      return;
    }
    this.startLevel(this.levelIndex + 1);
  }

  startDemo() {
    this.startLevel(0);
    this.demoComplete = false;
    this.demo.begin();
    this.showToast('QUICK DEMO · 30 seconds of temporal cooperation.', 'echo', 4);
    this.publish();
  }

  abortDemo() {
    this.demo.cancel();
    this.demoComplete = false;
    this.toTitle();
  }

  restart() {
    this.startLevel();
  }

  toggleDevVision() {
    this.devVision = !this.devVision;
    this.publish();
  }

  togglePause() {
    if (this.phase === PHASE.PLAYING) {
      this.phase = PHASE.PAUSED;
      this.input.releaseAll();
      this.publish();
    } else if (this.phase === PHASE.PAUSED) {
      this.resume();
    }
  }

  resume() {
    if (this.phase !== PHASE.PAUSED) return;
    this.phase = PHASE.PLAYING;
    this.accumulator = 0;
    this.lastTime = 0;
    this.publish();
  }

  toTitle() {
    this.demo.cancel();
    this.demoComplete = false;
    this.time.reset();
    this.level.resetWorld();
    this.level.clones = [];
    this.particles.clear();
    this.shake = 0;
    this.flash = 0;
    this.hint = null;
    this.advisory = null;
    this.hints.reset();
    this.phase = PHASE.TITLE;
    this.publish();
  }

  victory() {
    if (this.phase !== PHASE.PLAYING) return;
    this.phase = PHASE.VICTORY;
    if (this.demo.active) {
      this.demo.complete();
      this.demoComplete = true;
    }
    this.level.reactor.setStability(100);
    const z = this.level.exitZone;
    this.particles.burst(z.x + z.w / 2, z.y + z.h / 2, 90, {
      color: PALETTE.emerald,
      speed: 330,
      life: 1.3,
      size: 3.4,
      drag: 1.6,
    });
    this.particles.burst(this.level.player.x, this.level.player.y, 40, {
      color: PALETTE.cyanSoft,
      speed: 220,
      life: 1,
      size: 3,
      drag: 2,
    });
    this.flash = 0.8;
    this.flashColor = '#d8fff0';
    this.shake = 16;
    this.rewindOrigin = { x: this.level.player.x, y: this.level.player.y };
    this.victoryWave = 1;
    this.particles.burst(this.level.player.x, this.level.player.y, 60, {
      color: PALETTE.emerald,
      speed: 520,
      life: 0.9,
      size: 2.4,
      drag: 1.2,
    });
    this.emit('victory');
    this.publish();
  }

  defeat() {
    if (this.phase !== PHASE.PLAYING) return;
    this.phase = PHASE.DEFEAT;
    const p = this.level.player;
    this.particles.burst(p.x, p.y, 50, {
      color: PALETTE.crimson,
      speed: 260,
      life: 1,
      size: 3.4,
      drag: 2,
    });
    this.flash = 0.45;
    this.flashColor = '#ff3355';
    this.shake = 20;
    this.emit('defeat');
    this.publish();
  }

  /* -------------------------------------------------------------- events */

  emit(type, payload = {}) {
    switch (type) {
      case 'dash':
        this.shake = Math.max(this.shake, 2.4);
        if (!this.flags.dashSeen) {
          this.flags.dashSeen = true;
          this.showToast('Dash: brief burst of speed and invulnerability.', 'info', 3.4);
        }
        break;

      case 'plate:down':
        if (payload.id === 'A' && !this.flags.plateSeen) {
          this.flags.plateSeen = true;
          this.showToast('Plate energised. Press Q to rewind and leave an echo holding it.', 'success', 5);
        }
        break;

      case 'drone:alert':
        if (!this.flags.alertSeen) {
          this.flags.alertSeen = true;
          this.showToast('Security drone alert! Break line of sight or dash away.', 'alert', 4);
        }
        break;

      case 'player:damage':
        this.shake = Math.max(this.shake, 9);
        this.flash = Math.max(this.flash, 0.14);
        this.flashColor = '#ff3355';
        this.gamepad.pulse(0.7, 0.9, 200);
        break;

      case 'rewind:success':
        this.gamepad.pulse(0.3, 0.6, 140);
        break;

      case 'core:collect':
        this.level.reactor.addStability(22);
        this.stats.cores += 1;
        this.showToast('Auxiliary core recovered — reactor integrity rising.', 'success', 3.4);
        break;

      case 'door:open':
        // routing power through the gate feeds the containment field
        this.level.reactor.addStability(28);
        this.shake = Math.max(this.shake, 12);
        this.flash = Math.max(this.flash, 0.22);
        this.flashColor = '#c9ffe8';
        this.gamepad.pulse(0.5, 0.8, 240);
        break;

      default:
        break;
    }
  }

  showToast(text, tone = 'info', duration = 3.4) {
    if (!text) return;
    this.toast = { text, tone, until: this.elapsed + duration };
  }

  /* ------------------------------------------------------------ snapshot */

  publish() {
    const { level, time } = this;
    this.onSnapshot({
      phase: this.phase,
      levelName: level.name,
      levelIndex: this.levelIndex,
      levelTotal: LEVELS.length,
      hasNextLevel: this.hasNextLevel,
      sector: level.sector,
      health: Math.round(level.player.health),
      maxHealth: level.player.maxHealth,
      clones: time.recordings.length,
      maxClones: time.maxClones,
      segments: time.recordings.map((frames, index) => ({
        frames: frames.length,
        color: CLONE_COLORS[index % CLONE_COLORS.length],
      })),
      recordingFrames: time.recording.length,
      recordingSeconds: time.recordingSeconds,
      stability: Math.round(level.reactor.displayStability),
      doorOpen: level.door.open,
      plates: level.plates.map((p) => ({ id: p.plateId, label: p.label, pressed: p.pressed })),
      platesTotal: level.plates.length,
      coresCollected: level.collectedCores,
      coresTotal: level.cores.length,
      toast: this.toast.text ? { text: this.toast.text, tone: this.toast.tone } : null,
      stats: {
        time: this.runTime,
        rewinds: this.stats.rewinds,
        echoes: this.stats.echoes,
        cores: this.stats.cores,
      },
      dashCharge: clamp(level.player.dashCharge, 0, 1),
      canRewind: time.canRewind,
      blockReason: time.blockReason,
      advisory: this.advisory,
      devVision: this.devVision,
      demo: {
        active: this.demo.active,
        caption: this.demo.caption,
        elapsed: this.demo.t,
        total: this.demo.total,
        progress: this.demo.progress,
      },
      demoComplete: this.demoComplete,
      gamepad: this.gamepad.status(),
      phone: this.phone.status(),
      drones: level.drones.map((drone) => ({
        id: drone.id,
        state: drone.state,
        path: drone.pathLength,
        detect: drone.detectRadius,
      })),
    });
  }
}

export default GameEngine;
