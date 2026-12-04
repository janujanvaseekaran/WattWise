import { PALETTE } from '../constants.js';

const TILE = 40;

/**
 * Developer Vision overlay.
 *
 * Draws what the simulation actually knows: the collision graph, dynamic solid
 * bounds, every entity's AABB, drone finite-state labels, their live A* routes
 * and the remaining frames of each echo's recording. It reads state only.
 */
export class DevVision {
  draw(ctx, engine) {
    const level = engine.level;
    ctx.save();
    ctx.lineWidth = 1;

    // 1: collision graph
    for (let ty = 0; ty < level.rows; ty += 1) {
      for (let tx = 0; tx < level.cols; tx += 1) {
        const floor = level.isFloor(tx, ty);
        ctx.strokeStyle = floor ? 'rgba(38, 229, 255, 0.10)' : 'rgba(255, 51, 85, 0.14)';
        ctx.strokeRect(tx * TILE + 0.5, ty * TILE + 0.5, TILE - 1, TILE - 1);
        if (!floor) {
          ctx.fillStyle = 'rgba(255, 51, 85, 0.05)';
          ctx.fillRect(tx * TILE + 1, ty * TILE + 1, TILE - 2, TILE - 2);
        }
      }
    }

    // 2: dynamic solids (closed gate + reactor housing)
    const solids = [];
    if (level.door.solidRect) solids.push({ rect: level.door.solidRect, label: 'SOLID · GATE' });
    if (level.reactor) {
      solids.push({
        rect: { x: level.reactor.left, y: level.reactor.top, w: level.reactor.w, h: level.reactor.h },
        label: 'SOLID · REACTOR',
      });
    }
    ctx.setLineDash([6, 4]);
    for (const { rect, label } of solids) {
      ctx.strokeStyle = 'rgba(255, 180, 39, 0.9)';
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      this.tag(ctx, rect.x + 4, rect.y - 6, label, PALETTE.amber);
    }
    ctx.setLineDash([]);

    // 3: exit volume
    const z = level.exitZone;
    ctx.strokeStyle = 'rgba(37, 255, 160, 0.8)';
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    this.tag(ctx, z.x + 4, z.y - 6, 'TRIGGER · EXIT', PALETTE.emerald);

    // 4: plate occupancy
    for (const plate of level.plates) {
      const color = plate.pressed ? PALETTE.emerald : PALETTE.amber;
      ctx.strokeStyle = color;
      ctx.strokeRect(plate.left, plate.top, plate.w, plate.h);
      this.tag(
        ctx,
        plate.left,
        plate.top - 6,
        `${plate.label} ${plate.pressed ? 'ON' : 'OFF'}`,
        color,
      );
    }

    // 5: echoes — remaining recording
    for (const clone of level.clones) {
      ctx.strokeStyle = `${clone.color}99`;
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      for (let i = clone.playhead; i < clone.frames.length; i += 4) {
        const frame = clone.frames[i];
        if (!frame) continue;
        if (i === clone.playhead) ctx.moveTo(frame.x, frame.y);
        else ctx.lineTo(frame.x, frame.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      this.box(ctx, clone, clone.color, `ECHO ${clone.label} · ${Math.round(clone.progress * 100)}%`);
    }

    // 6: drones — perception, FSM state and live A* route
    for (const drone of level.drones) {
      ctx.beginPath();
      ctx.arc(drone.x, drone.y, drone.detectRadius, 0, Math.PI * 2);
      ctx.strokeStyle = drone.state === 'chase' ? 'rgba(255,51,85,0.55)' : 'rgba(255,180,39,0.3)';
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (drone.lastSeen) {
        ctx.fillStyle = 'rgba(255, 51, 85, 0.5)';
        ctx.beginPath();
        ctx.arc(drone.lastSeen.x, drone.lastSeen.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      if (drone.path && drone.path.length > 0) {
        ctx.strokeStyle = 'rgba(160, 107, 255, 0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(drone.x, drone.y);
        for (let i = drone.pathIndex; i < drone.path.length; i += 1) {
          const node = drone.path[i];
          if (node) ctx.lineTo(node.x, node.y);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 194, 255, 0.95)';
        for (let i = drone.pathIndex; i < drone.path.length; i += 1) {
          const node = drone.path[i];
          if (!node) continue;
          ctx.beginPath();
          ctx.arc(node.x, node.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.lineWidth = 1;
      }

      const stateColor = drone.state === 'chase' ? PALETTE.crimson : drone.state === 'search' ? PALETTE.amber : '#ff8fa0';
      this.box(ctx, drone, stateColor, `${drone.id?.toUpperCase() || 'DRONE'} · ${drone.state.toUpperCase()}`);
    }

    // 7: player state + velocity
    const player = level.player;
    this.box(ctx, player, PALETTE.cyan, `PLAYER · HP ${Math.round(player.health)}`);
    ctx.strokeStyle = 'rgba(157, 243, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.vx * 0.18, player.y + player.vy * 0.18);
    ctx.stroke();

    ctx.restore();
  }

  box(ctx, entity, color, label) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(entity.left, entity.top, entity.w, entity.h);
    this.tag(ctx, entity.left, entity.top - 7, label, color);
    ctx.lineWidth = 1;
  }

  tag(ctx, x, y, text, color) {
    ctx.font = '600 8px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const width = ctx.measureText(text).width + 6;
    ctx.fillStyle = 'rgba(3, 7, 12, 0.82)';
    ctx.fillRect(x, y - 8, width, 11);
    ctx.fillStyle = color;
    ctx.fillText(text, x + 3, y);
  }
}

export default DevVision;
