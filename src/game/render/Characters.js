import { PALETTE } from '../constants.js';

const TAU = Math.PI * 2;

const PLAYER_THEME = {
  plateTop: '#24405a',
  plateBottom: '#0a1620',
  plateEdge: 'rgba(150, 220, 255, 0.85)',
  plateShade: '#0b141d',
  visor: '#bff6ff',
  trim: PALETTE.cyan,
  jet: PALETTE.cyanSoft,
  shadow: 'rgba(0, 0, 0, 0.5)',
  holo: false,
};

function echoTheme(color) {
  return {
    plateTop: `${color}66`,
    plateBottom: `${color}14`,
    plateEdge: color,
    plateShade: `${color}22`,
    visor: '#ffffff',
    trim: color,
    jet: color,
    shadow: 'rgba(0, 0, 0, 0)',
    holo: true,
  };
}

function hexagon(ctx, radius, squash = 1) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (TAU * i) / 6 + Math.PI / 6;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius * squash;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Procedural top-down sci-fi engineer.
 * Drawn in local space where -Y is "forward": the whole rig rotates to face the
 * movement direction so the silhouette reads instantly at gameplay scale.
 */
export function drawEngineer(ctx, options) {
  const {
    x,
    y,
    facing = { x: 0, y: 1 },
    time = 0,
    walkPhase = 0,
    dashing = false,
    hit = 0,
    alpha = 1,
    mode = 'player',
    color = PALETTE.cyan,
  } = options;

  const theme = mode === 'echo' ? echoTheme(color) : PLAYER_THEME;
  const angle = Math.atan2(facing.y, facing.x) + Math.PI / 2;
  const step = Math.sin(walkPhase * 2.4);

  ctx.save();
  ctx.globalAlpha = alpha;

  // ground shadow
  if (theme.shadow !== 'rgba(0, 0, 0, 0)') {
    ctx.fillStyle = theme.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 11, 4.6, 0, 0, TAU);
    ctx.fill();
  }

  ctx.translate(x, y);
  ctx.rotate(angle);
  if (theme.holo) ctx.globalCompositeOperation = 'lighter';

  // ---- thruster pack (behind the body)
  ctx.fillStyle = theme.plateShade;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-6, 5, 12, 8, 2) : ctx.rect(-6, 5, 12, 8);
  ctx.fill();
  ctx.strokeStyle = theme.plateEdge;
  ctx.globalAlpha = alpha * 0.5;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // jets
  const jetStrength = dashing ? 1 : 0.22 + Math.max(0, step) * 0.18;
  if (jetStrength > 0.1) {
    ctx.globalCompositeOperation = 'lighter';
    for (const nx of [-3.6, 3.6]) {
      const len = (dashing ? 16 : 6) * (0.6 + Math.random() * 0.5);
      const grad = ctx.createLinearGradient(0, 12, 0, 12 + len);
      grad.addColorStop(0, `${theme.jet}dd`);
      grad.addColorStop(1, `${theme.jet}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(nx - 2.1, 12);
      ctx.lineTo(nx + 2.1, 12);
      ctx.lineTo(nx, 12 + len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = theme.holo ? 'lighter' : 'source-over';
  }

  // ---- legs
  ctx.fillStyle = theme.plateShade;
  ctx.strokeStyle = theme.plateEdge;
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    const swing = step * side * 2.2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(side * 3.6 - 2.4, 3 + swing, 4.8, 8.5, 2.2) : ctx.rect(side * 3.6 - 2.4, 3 + swing, 4.8, 8.5);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.45;
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }

  // ---- shoulder pads
  for (const side of [-1, 1]) {
    ctx.beginPath();
    hexagon(ctx, 5.2, 0.8);
    ctx.save();
    ctx.translate(side * 8.6, -1.5);
    ctx.rotate(side * 0.25);
    const sg = ctx.createLinearGradient(-5, -5, 5, 5);
    sg.addColorStop(0, theme.plateTop);
    sg.addColorStop(1, theme.plateBottom);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = theme.plateEdge;
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha * 0.8;
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = alpha;
  }

  // ---- torso armour
  const torso = ctx.createLinearGradient(-8, -9, 8, 9);
  torso.addColorStop(0, theme.plateTop);
  torso.addColorStop(0.55, theme.plateShade);
  torso.addColorStop(1, theme.plateBottom);
  ctx.beginPath();
  hexagon(ctx, 9.2, 1.06);
  ctx.fillStyle = torso;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.plateEdge;
  ctx.stroke();

  // chest trim
  ctx.beginPath();
  ctx.moveTo(-4.4, -3.6);
  ctx.lineTo(0, -6.4);
  ctx.lineTo(4.4, -3.6);
  ctx.strokeStyle = theme.trim;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = alpha * (0.65 + Math.sin(time * 4) * 0.2);
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // core lamp
  ctx.beginPath();
  ctx.arc(0, 1.4, 2.1, 0, TAU);
  ctx.fillStyle = theme.visor;
  ctx.shadowColor = theme.trim;
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;

  // ---- helmet
  const helmet = ctx.createRadialGradient(-2.4, -6.2, 1, 0, -4.4, 7.6);
  helmet.addColorStop(0, theme.plateTop);
  helmet.addColorStop(1, theme.plateBottom);
  ctx.beginPath();
  ctx.arc(0, -4.4, 6.6, 0, TAU);
  ctx.fillStyle = helmet;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = theme.plateEdge;
  ctx.stroke();

  // visor
  const visor = ctx.createLinearGradient(0, -9.4, 0, -2.4);
  visor.addColorStop(0, theme.visor);
  visor.addColorStop(1, `${theme.trim}33`);
  ctx.beginPath();
  ctx.ellipse(0, -6.1, 4.5, 2.7, 0, 0, TAU);
  ctx.fillStyle = visor;
  ctx.shadowColor = theme.trim;
  ctx.shadowBlur = theme.holo ? 14 : 8;
  ctx.fill();
  ctx.shadowBlur = 0;

  // antenna
  ctx.beginPath();
  ctx.moveTo(4.8, -7.6);
  ctx.lineTo(6.4, -11.4);
  ctx.strokeStyle = theme.plateEdge;
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = alpha * 0.7;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(6.4, -11.6, 1.1, 0, TAU);
  ctx.fillStyle = Math.sin(time * 6) > 0 ? PALETTE.crimson : `${PALETTE.crimson}55`;
  ctx.fill();

  // hit flash
  if (hit > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, hit) * 0.6;
    ctx.beginPath();
    hexagon(ctx, 11, 1.05);
    ctx.fillStyle = PALETTE.crimson;
    ctx.fill();
  }

  // hologram scanlines
  if (theme.holo) {
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = `${color}aa`;
    ctx.lineWidth = 0.7;
    for (let i = -10; i <= 10; i += 2.6) {
      const yy = i + ((time * 34) % 2.6);
      ctx.beginPath();
      ctx.moveTo(-10, yy);
      ctx.lineTo(10, yy);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export default drawEngineer;
