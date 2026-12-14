// 2D Point-and-Click Canvas Renderer for EldenCripto
// 8 Distinct 2D Environments + Patrolling Spy Guards + Exact Color Palette

const PAL = {
  ink: '#0e0c10',
  deep: '#07050a',
  stone: '#1a1620',
  stone2: '#241e2c',
  panel: '#15111a',
  gold: '#d9a94a',
  gold2: '#f3d58a',
  goldDark: '#4a3a1c',
  goldBtn: '#8a6a2a',
  rune: '#4de1ff',
  runeDark: '#1d6f80',
  runeBg: '#0f2530',
  blood: '#c8412f',
  bloodDark: '#4a130e',
  threat: '#ff7a66',
  ok: '#7ee08a',
  okBg: '#12281a',
  txt: '#e9dfc9',
  black: '#000000'
};

const EldenScene = (() => {
  const W = 960;
  const H = 440;
  const FLOOR_Y = 330;

  const agent = {
    x: 150,
    y: 360,
    targetX: 150,
    targetY: 360,
    dir: 1,
    moving: false,
    sneakingToGuard: false,
    walkPhase: 0,
    onArrive: null
  };

  // Patrolling guard per room
  const guard = {
    hasGuard: false,
    x: 560,
    y: 356,
    minX: 380,
    maxX: 700,
    dir: -1,
    speed: 58,
    status: 'active', // 'active' | 'stunned' | 'killed'
    walkPhase: 0,
    spotCooldown: 0
  };

  const particles = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % W,
    y: (i * 53) % H,
    vy: 0.25 + (i % 5) * 0.12,
    size: (i % 3) + 1.5,
    isGold: i % 3 === 0
  }));

  let state = {
    level: 0,
    solved: false,
    openProgress: 0,
    agentName: 'Agente',
    hoveredId: null,
    ordersStatus: [],
    discoveredClues: {},
    guardAlert: 0,
    onGuardSpot: null,
    storyMode: false,
    storyLocks: []
  };

  let hotspots = [];
  let clickRipples = [];
  let stepTimer = 0;
  let keyVec = { x: 0, y: 0 };

  function setKeyVec(kx, ky) {
    keyVec.x = kx;
    keyVec.y = ky;
  }

  function setState(patch) {
    Object.assign(state, patch);
  }

  function setupGuard(cfg) {
    if (!cfg) {
      guard.hasGuard = false;
      guard.status = 'none';
      return;
    }
    guard.hasGuard = true;
    guard.x = cfg.x;
    guard.y = cfg.y || 356;
    guard.minX = cfg.minX;
    guard.maxX = cfg.maxX;
    guard.dir = cfg.dir || -1;
    guard.speed = cfg.speed || 58;
    guard.status = cfg.status || 'active';
    guard.spotCooldown = 0;
  }

  function setGuardStatus(st) {
    guard.status = st;
  }

  function getGuardStatus() {
    return guard.hasGuard ? guard.status : 'none';
  }

  function resetAgent(x, y) {
    agent.x = x;
    agent.y = y;
    agent.targetX = x;
    agent.targetY = y;
    agent.dir = 1;
    agent.moving = false;
    agent.sneakingToGuard = false;
    agent.onArrive = null;
  }

  function moveAgentTo(x, y, onArrive, isSneak) {
    agent.targetX = Math.max(55, Math.min(W - 55, x));
    agent.targetY = Math.max(FLOOR_Y + 8, Math.min(H - 22, y));
    agent.dir = agent.targetX >= agent.x ? 1 : -1;
    agent.moving = true;
    agent.sneakingToGuard = !!isSneak;
    agent.onArrive = onArrive || null;
  }

  function addRipple(x, y) {
    clickRipples.push({ x, y, r: 4, alpha: 1 });
  }

  function update(dt) {
    if (state.solved && state.openProgress < 1) {
      state.openProgress = Math.min(1, state.openProgress + dt * 1.4);
    } else if (!state.solved && state.openProgress > 0) {
      state.openProgress = 0;
    }

    // Update patrolling guard
    if (guard.hasGuard && guard.status === 'active') {
      if (guard.spotCooldown > 0) guard.spotCooldown -= dt;
      guard.x += guard.dir * guard.speed * dt;
      guard.walkPhase += dt * 7;
      if (guard.x <= guard.minX) {
        guard.x = guard.minX;
        guard.dir = 1;
      } else if (guard.x >= guard.maxX) {
        guard.x = guard.maxX;
        guard.dir = -1;
      }

      // Check if agent walks directly into guard's front vision cone
      if (!agent.sneakingToGuard && guard.spotCooldown <= 0) {
        const dx = agent.x - guard.x;
        const inFront = guard.dir > 0 ? (dx > 12 && dx < 145) : (dx < -12 && dx > -145);
        const closeY = Math.abs(agent.y - guard.y) < 34;
        if (inFront && closeY) {
          guard.spotCooldown = 2.5;
          agent.moving = false;
          agent.onArrive = null;
          // Push agent back safely
          agent.x = 120;
          agent.targetX = 120;
          if (state.onGuardSpot) state.onGuardSpot();
        }
      }
    }

    // Keyboard WASD / Arrow walking
    if (keyVec.x !== 0 || keyVec.y !== 0) {
      agent.moving = false;
      agent.onArrive = null;
      const len = Math.hypot(keyVec.x, keyVec.y) || 1;
      const spd = 235;
      agent.x = Math.max(55, Math.min(W - 55, agent.x + (keyVec.x / len) * spd * dt));
      agent.y = Math.max(FLOOR_Y + 8, Math.min(H - 22, agent.y + (keyVec.y / len) * (spd * 0.65) * dt));
      if (keyVec.x !== 0) agent.dir = keyVec.x > 0 ? 1 : -1;
      agent.walkPhase += dt * 12;
      stepTimer += dt;
      if (stepTimer > 0.28) {
        stepTimer = 0;
        if (typeof EldenAudio !== 'undefined') EldenAudio.sStep();
      }
    } else if (agent.moving) {
      const dx = agent.targetX - agent.x;
      const dy = agent.targetY - agent.y;
      const dist = Math.hypot(dx, dy);
      const speed = agent.sneakingToGuard ? 290 : 240;
      if (dist <= speed * dt) {
        agent.x = agent.targetX;
        agent.y = agent.targetY;
        agent.moving = false;
        agent.sneakingToGuard = false;
        const cb = agent.onArrive;
        agent.onArrive = null;
        if (cb) cb();
      } else {
        agent.x += (dx / dist) * speed * dt;
        agent.y += (dy / dist) * speed * dt;
        agent.walkPhase += dt * 12;
        stepTimer += dt;
        if (stepTimer > 0.28) {
          stepTimer = 0;
          if (typeof EldenAudio !== 'undefined') EldenAudio.sStep();
        }
      }
    }

    for (let i = clickRipples.length - 1; i >= 0; i--) {
      const rp = clickRipples[i];
      rp.r += dt * 48;
      rp.alpha -= dt * 2.2;
      if (rp.alpha <= 0) clickRipples.splice(i, 1);
    }
  }

  // ---------- Shared Drawing Primitives ----------
  function drawBrickWall(ctx, x, y, w, h) {
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(x, y, w, h);
    const bw = 48;
    const bh = 24;
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 2;
    for (let row = 0; row * bh < h; row++) {
      const yy = y + row * bh;
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col * bw < w; col++) {
        const xx = x + col * bw + offset;
        if ((row + col) % 5 === 0) {
          ctx.fillStyle = PAL.stone2;
          ctx.fillRect(xx + 2, yy + 2, bw - 4, bh - 4);
        }
        ctx.strokeRect(xx, yy, bw, bh);
      }
    }
  }

  function drawFloor(ctx, yStart, tint) {
    ctx.fillStyle = tint || PAL.deep;
    ctx.fillRect(0, yStart, W, H - yStart);
    ctx.strokeStyle = PAL.stone2;
    ctx.lineWidth = 2;
    for (let y = yStart; y < H; y += 26) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (let i = -4; i <= 14; i++) {
      const topX = i * 80;
      const botX = W / 2 + (topX - W / 2) * 1.45;
      ctx.beginPath(); ctx.moveTo(topX, yStart); ctx.lineTo(botX, H); ctx.stroke();
    }
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(0, yStart - 4, W, 6);
    ctx.fillStyle = PAL.black;
    ctx.fillRect(0, yStart + 2, W, 2);
  }

  function drawTorch(ctx, x, y, t) {
    ctx.fillStyle = PAL.black;
    ctx.fillRect(x - 5, y, 10, 26);
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(x - 7, y - 4, 14, 7);
    const f = Math.sin(t * 11 + x) * 2.5;
    ctx.fillStyle = PAL.blood;
    ctx.beginPath(); ctx.moveTo(x - 8, y - 4); ctx.lineTo(x + f, y - 28); ctx.lineTo(x + 8, y - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.moveTo(x - 5, y - 4); ctx.lineTo(x + f * 0.7, y - 20); ctx.lineTo(x + 5, y - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.gold2;
    ctx.fillRect(x - 2, y - 10, 4, 6);
  }

  function drawRunePillar(ctx, x, y, w, h, t, glow) {
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(x - 5, y, w + 10, 12);
    ctx.fillRect(x - 5, y + h - 14, w + 10, 14);
    const pulse = 0.55 + 0.45 * Math.sin(t * 3 + x * 0.1);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = glow || PAL.rune;
    ctx.fillRect(x + w / 2 - 2, y + 20, 4, h - 42);
    ctx.restore();
  }

  function drawBlastDoor(ctx, x, y, w, h, openProg, isSolved) {
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(x - 8, y - 8, w + 16, h + 8);
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 8, y - 8, w + 16, h + 8);
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(x, y, w, h);
    if (openProg > 0.1) {
      ctx.save();
      ctx.globalAlpha = 0.22 * openProg;
      ctx.fillStyle = PAL.ok;
      ctx.fillRect(x + 6, y + 6, w - 12, h - 6);
      ctx.restore();
    }
    const slide = (w / 2) * openProg;
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(x, y, w / 2 - slide, h);
    ctx.strokeRect(x, y, w / 2 - slide, h);
    ctx.fillRect(x + w / 2 + slide, y, w / 2 - slide, h);
    ctx.strokeRect(x + w / 2 + slide, y, w / 2 - slide, h);
    if (openProg < 0.85) {
      ctx.save();
      ctx.globalAlpha = 1 - openProg;
      const lx = x + w / 2;
      const ly = y + h / 2 - 10;
      ctx.fillStyle = PAL.black;
      ctx.fillRect(lx - 14, ly - 14, 28, 28);
      ctx.strokeStyle = isSolved ? PAL.ok : PAL.blood;
      ctx.lineWidth = 3;
      ctx.strokeRect(lx - 14, ly - 14, 28, 28);
      ctx.fillStyle = isSolved ? PAL.ok : PAL.blood;
      ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawServerRack(ctx, x, y, w, h, t, seed) {
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = PAL.goldDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    for (let row = 0; row < 6; row++) {
      const sy = y + 12 + row * 24;
      ctx.fillStyle = PAL.stone2;
      ctx.fillRect(x + 6, sy, w - 12, 16);
      const on = Math.sin(t * 4 + row * 1.7 + seed) > 0;
      ctx.fillStyle = on ? PAL.rune : PAL.runeDark;
      ctx.fillRect(x + 10, sy + 5, 6, 5);
      ctx.fillStyle = row % 3 === 0 ? PAL.gold : PAL.ok;
      ctx.fillRect(x + w - 18, sy + 5, 5, 5);
    }
  }

  function drawGrimoireLectern(ctx, x, y, t) {
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(x - 6, y - 34, 12, 34);
    ctx.fillRect(x - 18, y - 6, 36, 8);
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(x - 20, y - 48, 40, 18);
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 20, y - 48, 40, 18);
    ctx.fillStyle = PAL.rune;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.fillRect(x - 10, y - 42, 20, 4);
    ctx.globalAlpha = 1;
  }

  function drawCluePlaque(ctx, x, y, w, h, clueId, title, t) {
    const found = !!state.discoveredClues[clueId];
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = found ? PAL.ok : PAL.gold2;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = found ? PAL.ok : PAL.gold2;
    ctx.fillText(title, x + w / 2, y + h / 2 + 3);
    if (!found) {
      ctx.fillStyle = PAL.rune;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.fillRect(x + w - 10, y + 4, 6, 6);
      ctx.globalAlpha = 1;
    }
  }

  function drawGuard(ctx, t) {
    if (!guard.hasGuard) return;
    const x = Math.round(guard.x);
    const y = Math.round(guard.y);

    if (guard.status === 'active') {
      // Red vision cone
      ctx.save();
      ctx.fillStyle = 'rgba(200, 65, 47, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x + guard.dir * 8, y - 58);
      ctx.lineTo(x + guard.dir * 145, y - 82);
      ctx.lineTo(x + guard.dir * 145, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const bob = Math.abs(Math.sin(guard.walkPhase)) * 3;
      const leg = Math.sin(guard.walkPhase) * 6;

      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.ellipse(x, y + 4, 18, 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(x, y - bob);
      if (guard.dir < 0) ctx.scale(-1, 1);

      // Legs
      ctx.fillStyle = PAL.black;
      ctx.fillRect(-9 + leg * 0.5, -18, 7, 18);
      ctx.fillRect(2 - leg * 0.5, -18, 7, 18);

      // Heavy Hydra-Net Armor
      ctx.fillStyle = PAL.bloodDark;
      ctx.fillRect(-14, -52, 28, 36);
      ctx.strokeStyle = PAL.black;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-14, -52, 28, 36);
      ctx.fillStyle = PAL.blood;
      ctx.fillRect(-12, -52, 24, 6);

      // Helmet + Red Visor
      ctx.fillStyle = PAL.stone2;
      ctx.fillRect(-10, -72, 20, 20);
      ctx.strokeRect(-10, -72, 20, 20);
      ctx.fillStyle = PAL.threat;
      ctx.fillRect(1, -65, 9, 5);

      // Spear / Rifle
      ctx.fillStyle = PAL.goldDark;
      ctx.fillRect(10, -56, 5, 44);
      ctx.fillStyle = PAL.blood;
      ctx.fillRect(9, -64, 7, 10);

      ctx.restore();

      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = PAL.threat;
      ctx.fillText('GUARDA', x, y - 80);

      hotspots.push({
        id: 'guard',
        x: x - 24,
        y: y - 78,
        w: 48,
        h: 82,
        walkX: x - guard.dir * 34,
        walkY: y + 4,
        label: 'Atordoar / Eliminar Guarda',
        action: 'guard',
        isSneak: true
      });
    } else {
      // Stunned or Killed guard lying on floor
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = PAL.bloodDark;
      ctx.fillRect(-26, -14, 52, 16);
      ctx.strokeStyle = PAL.black;
      ctx.lineWidth = 2;
      ctx.strokeRect(-26, -14, 52, 16);
      ctx.fillStyle = PAL.stone2;
      ctx.fillRect(14, -18, 16, 16);
      if (guard.status === 'stunned') {
        // Spinning stun stars
        for (let s = 0; s < 3; s++) {
          const ang = t * 5 + s * 2.1;
          ctx.fillStyle = s % 2 === 0 ? PAL.rune : PAL.gold2;
          ctx.fillRect(22 + Math.cos(ang) * 12, -26 + Math.sin(ang) * 5, 4, 4);
        }
      }
      ctx.restore();
    }
  }

  function drawAgent(ctx, t) {
    const x = Math.round(agent.x);
    const y = Math.round(agent.y);
    const bob = agent.moving ? Math.abs(Math.sin(agent.walkPhase)) * 4 : Math.sin(t * 2.5) * 1.5;
    const legSwing = agent.moving ? Math.sin(agent.walkPhase) * 7 : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 4, 18, 6, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(x, y - bob);
    if (agent.dir < 0) ctx.scale(-1, 1);

    ctx.fillStyle = PAL.black;
    ctx.fillRect(-9 + legSwing * 0.5, -18, 7, 18);
    ctx.fillRect(2 - legSwing * 0.5, -18, 7, 18);
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(-9 + legSwing * 0.5, -6, 8, 6);
    ctx.fillRect(2 - legSwing * 0.5, -6, 8, 6);

    ctx.fillStyle = PAL.stone2;
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(-10, -52); ctx.lineTo(10, -52); ctx.lineTo(14, -14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = PAL.gold;
    ctx.fillRect(-11, -30, 22, 4);
    ctx.fillRect(-12, -52, 24, 5);

    ctx.fillStyle = PAL.runeBg;
    ctx.fillRect(-15, -32, 8, 12);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-15, -32, 8, 12);

    ctx.fillStyle = PAL.stone;
    ctx.beginPath();
    ctx.moveTo(-11, -50); ctx.lineTo(-8, -72); ctx.lineTo(9, -70); ctx.lineTo(11, -50);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.black;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = PAL.rune;
    ctx.fillRect(1, -63, 9, 4);
    ctx.fillStyle = PAL.gold2;
    ctx.fillRect(-2, -68, 4, 3);
    ctx.restore();

    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.black;
    ctx.fillText(state.agentName, x + 1, y - 82);
    ctx.fillStyle = PAL.gold2;
    ctx.fillText(state.agentName, x, y - 83);
  }

  function drawParticles(ctx, t, isRain) {
    for (const p of particles) {
      if (isRain) {
        const rx = (p.x - t * 40) % W;
        const ry = (p.y + t * 240 * p.vy) % H;
        ctx.strokeStyle = PAL.rune;
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx < 0 ? rx + W : rx, ry);
        ctx.lineTo((rx < 0 ? rx + W : rx) - 4, ry + 10);
        ctx.stroke();
      } else {
        const px = (p.x + Math.sin(t + p.y * 0.05) * 10 + W) % W;
        const py = (p.y - t * 14 * p.vy + H * 10) % FLOOR_Y;
        ctx.fillStyle = p.isGold ? PAL.gold2 : PAL.rune;
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 2 + p.x);
        ctx.fillRect(px, py, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawHotspotUI(ctx, t) {
    for (const hs of hotspots) {
      const isHov = state.hoveredId === hs.id;
      const pulse = 0.55 + 0.45 * Math.sin(t * 4);
      const col = hs.action === 'guard' ? PAL.threat : hs.solvedColor && state.solved ? PAL.ok : isHov ? PAL.gold2 : hs.isClue ? PAL.gold : PAL.rune;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = isHov ? 3 : 2;
      ctx.globalAlpha = isHov ? 1 : 0.48 * pulse;
      const b = 10;
      const { x, y, w, h } = hs;
      ctx.beginPath(); ctx.moveTo(x, y + b); ctx.lineTo(x, y); ctx.lineTo(x + b, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - b, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + b); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + h - b); ctx.lineTo(x, y + h); ctx.lineTo(x + b, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - b, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - b); ctx.stroke();
      ctx.restore();

      if (isHov) {
        ctx.font = 'bold 12px "Palatino Linotype", Georgia, serif';
        const label = hs.label.toUpperCase();
        const tw = ctx.measureText(label).width + 18;
        const tx = Math.max(8, Math.min(W - tw - 8, x + w / 2 - tw / 2));
        const ty = Math.max(8, y - 30);
        ctx.fillStyle = PAL.deep;
        ctx.fillRect(tx, ty, tw, 22);
        ctx.strokeStyle = PAL.gold;
        ctx.lineWidth = 2;
        ctx.strokeRect(tx, ty, tw, 22);
        ctx.fillStyle = PAL.gold2;
        ctx.textAlign = 'center';
        ctx.fillText(label, tx + tw / 2, ty + 15);
      }
    }
  }

  // ---------- 8 Distinct 2D Environments ----------

  function renderLevel0(ctx, t) {
    // 1. Sala dos Servidores (César)
    drawBrickWall(ctx, 0, 0, W, FLOOR_Y);
    drawFloor(ctx, FLOOR_Y);
    drawRunePillar(ctx, 22, 40, 32, FLOOR_Y - 40, t, state.solved ? PAL.ok : PAL.rune);
    drawTorch(ctx, 210, 150, t);
    drawServerRack(ctx, 250, 120, 78, FLOOR_Y - 120, t, 1);
    drawServerRack(ctx, 342, 120, 78, FLOOR_Y - 120, t, 4);
    drawTorch(ctx, 745, 150, t);
    drawCluePlaque(ctx, 455, 110, 115, 58, 'clue_s1', 'QUADRO DE TURNOS', t);

    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(455, FLOOR_Y - 56, 110, 12);
    ctx.fillRect(465, FLOOR_Y - 44, 10, 44);
    ctx.fillRect(545, FLOOR_Y - 44, 10, 44);
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(475, FLOOR_Y - 84, 70, 28);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 2;
    ctx.strokeRect(475, FLOOR_Y - 84, 70, 28);

    drawGrimoireLectern(ctx, 115, FLOOR_Y, t);
    drawBlastDoor(ctx, 795, 130, 115, FLOOR_Y - 130, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 87, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 115, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'clue_s1', x: 455, y: 110, w: 115, h: 58, walkX: 512, walkY: 350, label: 'Quadro de Turnos (Pista)', action: 'clue', clueId: 'clue_s1', isClue: true },
      { id: 'radio', x: 455, y: FLOOR_Y - 94, w: 110, h: 94, walkX: 510, walkY: 358, label: 'Rádio dos Guardas (César)', action: 'puzzle' },
      { id: 'door', x: 790, y: 126, w: 124, h: FLOOR_Y - 126, walkX: 830, walkY: 355, label: state.solved ? 'Avançar para Biblioteca ➤' : 'Porta Blindada (Trancada)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel1(ctx, t) {
    // 2. Biblioteca Rúnica (Atbash) - Arches & Bookshelves
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, FLOOR_Y);
    for (let ax = 40; ax < 760; ax += 180) {
      ctx.fillStyle = PAL.stone;
      ctx.fillRect(ax, 30, 140, FLOOR_Y - 30);
      ctx.strokeStyle = PAL.goldDark;
      ctx.lineWidth = 4;
      ctx.strokeRect(ax, 30, 140, FLOOR_Y - 30);
      // Books / Data-scrolls
      for (let sy = 55; sy < FLOOR_Y - 40; sy += 34) {
        ctx.fillStyle = PAL.stone2;
        ctx.fillRect(ax + 12, sy, 116, 22);
        ctx.fillStyle = sy % 68 === 55 ? PAL.gold : PAL.runeDark;
        ctx.fillRect(ax + 18, sy + 4, 14, 14);
        ctx.fillRect(ax + 40, sy + 4, 22, 14);
        ctx.fillRect(ax + 72, sy + 4, 16, 14);
      }
    }
    drawFloor(ctx, FLOOR_Y, PAL.stone);
    drawGrimoireLectern(ctx, 110, FLOOR_Y, t);

    // Espelho Rúnico
    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(255, 100, 96, 170);
    ctx.fillStyle = PAL.runeBg;
    ctx.fillRect(267, 112, 72, 146);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 2;
    ctx.strokeRect(267, 112, 72, 146);
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.rune;
    ctx.fillText('A ⇄ Z', 303, 185);

    drawCluePlaque(ctx, 575, 115, 110, 58, 'clue_s2', 'SELO DO ARQUITETO', t);
    drawBlastDoor(ctx, 790, 120, 120, FLOOR_Y - 120, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 82, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 110, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'mirror', x: 255, y: 100, w: 96, h: 170, walkX: 303, walkY: 355, label: 'Espelho Atbash (Puzzle)', action: 'puzzle' },
      { id: 'clue_s2', x: 575, y: 115, w: 110, h: 58, walkX: 630, walkY: 352, label: 'Selo do Arquiteto (Pista)', action: 'clue', clueId: 'clue_s2', isClue: true },
      { id: 'door', x: 785, y: 116, w: 128, h: FLOOR_Y - 116, walkX: 830, walkY: 355, label: state.solved ? 'Avançar para Ponte ➤' : 'Porta da Biblioteca (Trancada)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel2(ctx, t) {
    // 3. Ponte sobre o Fosso de Dados (Transposição / Cítala)
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(0, 0, W, H);

    // Glowing data-river chasm below the bridge
    ctx.fillStyle = PAL.runeBg;
    ctx.fillRect(0, FLOOR_Y + 30, W, H - FLOOR_Y - 30);
    for (let rx = 0; rx < W; rx += 60) {
      const flow = (rx + t * 55) % W;
      ctx.fillStyle = PAL.rune;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(flow, FLOOR_Y + 55, 34, 4);
      ctx.fillRect((flow + 30) % W, FLOOR_Y + 85, 22, 4);
    }
    ctx.globalAlpha = 1;

    // Steel suspension bridge deck
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(0, FLOOR_Y - 6, W, 42);
    ctx.strokeStyle = PAL.goldDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, FLOOR_Y - 6, W, 42);
    // Suspension cables
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 2;
    for (let cx = 120; cx < 820; cx += 140) {
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, FLOOR_Y - 6); ctx.stroke();
    }

    drawGrimoireLectern(ctx, 110, FLOOR_Y, t);

    // Scytale Cylinder Pedestal
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(405, FLOOR_Y - 96, 130, 90);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 3;
    ctx.strokeRect(405, FLOOR_Y - 96, 130, 90);
    ctx.fillStyle = PAL.gold2;
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MORSE / RÁDIO', 470, FLOOR_Y - 52);

    drawCluePlaque(ctx, 595, 160, 115, 56, 'clue_s3', 'CAIXA DE FUSÍVEIS', t);
    drawBlastDoor(ctx, 795, 115, 120, FLOOR_Y - 121, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 82, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 110, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'morse', x: 405, y: FLOOR_Y - 96, w: 130, h: 90, walkX: 470, walkY: 358, label: 'Terminal Morse (Puzzle)', action: 'puzzle' },
      { id: 'clue_s3', x: 595, y: 160, w: 115, h: 56, walkX: 652, walkY: 358, label: 'Caixa de Fusíveis (Pista)', action: 'clue', clueId: 'clue_s3', isClue: true },
      { id: 'door', x: 790, y: 112, w: 128, h: FLOOR_Y - 118, walkX: 835, walkY: 355, label: state.solved ? 'Avançar para Laboratório ➤' : 'Comporta da Ponte (Trancada)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel3(ctx, t) {
    // 4. Laboratório Alquímico-Digital (XOR) - Glowing Rune Vats
    drawBrickWall(ctx, 0, 0, W, FLOOR_Y);
    drawFloor(ctx, FLOOR_Y);
    drawGrimoireLectern(ctx, 110, FLOOR_Y, t);

    // 3 Glowing Rune Vats
    [200, 270, 620].forEach((vx, idx) => {
      ctx.fillStyle = PAL.deep;
      ctx.fillRect(vx, 90, 44, FLOOR_Y - 90);
      ctx.fillStyle = idx === 1 ? PAL.okBg : PAL.runeBg;
      ctx.fillRect(vx + 6, 110, 32, FLOOR_Y - 120);
      ctx.strokeStyle = PAL.goldDark;
      ctx.lineWidth = 3;
      ctx.strokeRect(vx, 90, 44, FLOOR_Y - 90);
      // Bubbles
      const by = FLOOR_Y - 25 - ((t * 40 + idx * 50) % 160);
      ctx.fillStyle = idx === 1 ? PAL.ok : PAL.rune;
      ctx.beginPath(); ctx.arc(vx + 22, by, 5, 0, Math.PI * 2); ctx.fill();
    });

    // Painel XOR
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(360, FLOOR_Y - 105, 190, 105);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 3;
    ctx.strokeRect(360, FLOOR_Y - 105, 190, 105);
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(376, FLOOR_Y - 90, 158, 48);
    ctx.fillStyle = PAL.gold2;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PORTA LÓGICA XOR (⊕)', 455, FLOOR_Y - 62);

    drawCluePlaque(ctx, 680, 130, 105, 58, 'clue_s4', 'NOTA RASGADA', t);
    drawBlastDoor(ctx, 795, 115, 120, FLOOR_Y - 115, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 82, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 110, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'xorpanel', x: 360, y: FLOOR_Y - 105, w: 190, h: 105, walkX: 455, walkY: 358, label: 'Painel XOR Bit-a-Bit (Puzzle)', action: 'puzzle' },
      { id: 'clue_s4', x: 680, y: 130, w: 105, h: 58, walkX: 730, walkY: 355, label: 'Ler Nota Rasgada (Pista)', action: 'clue', clueId: 'clue_s4', isClue: true },
      { id: 'door', x: 790, y: 112, w: 128, h: FLOOR_Y - 112, walkX: 835, walkY: 355, label: state.solved ? 'Avançar para Câmara do Relógio ➤' : 'Porta do Laboratório (Trancada)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel4(ctx, t) {
    // 5. Câmara do Relógio (Vigenère) - Giant Rotating Brass Gears
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Giant Clockwork Gears on wall
    [
      { x: 260, y: 165, r: 90, sp: 0.25 },
      { x: 420, y: 120, r: 64, sp: -0.38 },
      { x: 560, y: 185, r: 78, sp: 0.3 }
    ].forEach(g => {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(t * g.sp);
      ctx.strokeStyle = PAL.goldDark;
      ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(0, 0, g.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, g.r - 16, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = PAL.goldDark;
        ctx.fillRect(-6, -g.r - 12, 12, 24);
      }
      ctx.restore();
    });

    drawFloor(ctx, FLOOR_Y);
    drawGrimoireLectern(ctx, 115, FLOOR_Y, t);

    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(425, FLOOR_Y - 105, 165, 105);
    ctx.strokeStyle = PAL.gold2;
    ctx.lineWidth = 3;
    ctx.strokeRect(425, FLOOR_Y - 105, 165, 105);
    ctx.fillStyle = PAL.gold2;
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CILINDROS VIGENÈRE', 507, FLOOR_Y - 56);

    drawCluePlaque(ctx, 640, 120, 110, 58, 'clue_s5', 'INSCRIÇÃO ANTIGA', t);
    drawBlastDoor(ctx, 790, 115, 120, FLOOR_Y - 115, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 87, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 115, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'cyl', x: 425, y: FLOOR_Y - 105, w: 165, h: 105, walkX: 507, walkY: 358, label: 'Cilindros de Vigenère (Puzzle)', action: 'puzzle' },
      { id: 'clue_s5', x: 640, y: 120, w: 110, h: 58, walkX: 695, walkY: 355, label: 'Inscrição Antiga (Pista)', action: 'clue', clueId: 'clue_s5', isClue: true },
      { id: 'door', x: 785, y: 112, w: 128, h: FLOOR_Y - 112, walkX: 830, walkY: 355, label: state.solved ? 'Avançar para Pátio ➤' : 'Cofre Selado', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel5(ctx, t) {
    // 6. Pátio Interno Sob Holofotes (Quadrado de Políbio 5x5)
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Battlements silhouette
    ctx.fillStyle = PAL.stone;
    for (let bx = 0; bx < W; bx += 64) {
      ctx.fillRect(bx, 180, 44, FLOOR_Y - 180);
    }
    ctx.fillRect(0, 220, W, FLOOR_Y - 220);

    drawFloor(ctx, FLOOR_Y);
    drawTorch(ctx, 160, 190, t);
    drawGrimoireLectern(ctx, 115, FLOOR_Y, t);

    // Sweeping searchlights
    const sweep1 = Math.sin(t * 1.3) * 0.35;
    const sweep2 = Math.cos(t * 1.1) * 0.35;
    [{ x: 280, y: 55, ang: sweep1 }, { x: 600, y: 55, ang: sweep2 }].forEach(cam => {
      ctx.save();
      ctx.translate(cam.x, cam.y);
      ctx.rotate(cam.ang);
      ctx.fillStyle = 'rgba(200, 65, 47, 0.14)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70, 240); ctx.lineTo(70, 240); ctx.closePath(); ctx.fill();
      ctx.restore();
    });

    // Polybius Matrix Terminal
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(390, FLOOR_Y - 110, 150, 110);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 3;
    ctx.strokeRect(390, FLOOR_Y - 110, 150, 110);
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(406, FLOOR_Y - 96, 118, 52);
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.gold2;
    ctx.fillText('MATRIZ POLÍBIO 5x5', 465, FLOOR_Y - 68);

    drawBlastDoor(ctx, 780, 110, 125, FLOOR_Y - 110, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 87, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 115, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'polybius', x: 390, y: FLOOR_Y - 110, w: 150, h: 110, walkX: 465, walkY: 358, label: 'Matriz de Políbio (Puzzle)', action: 'puzzle' },
      { id: 'door', x: 775, y: 106, w: 134, h: FLOOR_Y - 106, walkX: 825, walkY: 355, label: state.solved ? 'Entrar no Elevador ➤' : 'Elevador (Trancado)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel6(ctx, t) {
    // 7. Poço do Elevador Panorâmico (RSA + Chave Privada)
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    ctx.fillStyle = PAL.deep;
    ctx.fillRect(280, 35, 400, 240);
    const scroll = (t * 90) % 60;
    ctx.fillStyle = PAL.stone2;
    for (let sy = -60 + scroll; sy < 280; sy += 60) {
      ctx.fillRect(280, 35 + sy, 400, 14);
      ctx.fillStyle = PAL.runeDark;
      ctx.fillRect(310, 35 + sy + 4, 60, 5);
      ctx.fillRect(590, 35 + sy + 4, 60, 5);
      ctx.fillStyle = PAL.stone2;
    }
    ctx.fillStyle = PAL.black;
    for (let gx = 320; gx < 680; gx += 40) ctx.fillRect(gx, 35, 5, 240);
    ctx.strokeStyle = PAL.goldDark;
    ctx.lineWidth = 5;
    ctx.strokeRect(280, 35, 400, 240);

    drawFloor(ctx, FLOOR_Y);
    drawGrimoireLectern(ctx, 105, FLOOR_Y, t);

    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(150, 95, 105, 130);
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(150, 95, 105, 130);
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = PAL.gold2;
    ctx.fillText('REGISTRO RSA', 202, 118);
    ctx.fillStyle = PAL.rune;
    ctx.fillText('PUB ⇄ PRIV', 202, 164);

    ctx.fillStyle = PAL.goldDark;
    ctx.fillRect(430, FLOOR_Y - 50, 100, 50);
    ctx.fillStyle = state.solved ? PAL.okBg : PAL.runeBg;
    ctx.fillRect(448, FLOOR_Y - 92, 64, 42);
    ctx.strokeStyle = state.solved ? PAL.ok : PAL.gold2;
    ctx.lineWidth = 3;
    ctx.strokeRect(448, FLOOR_Y - 92, 64, 42);
    ctx.fillStyle = state.solved ? PAL.ok : PAL.gold2;
    ctx.fillText(state.solved ? 'ABERTO' : 'RSA + PUB', 480, FLOOR_Y - 68);

    drawBlastDoor(ctx, 790, 115, 115, FLOOR_Y - 115, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 77, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 105, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'registry', x: 150, y: 95, w: 105, h: 130, walkX: 202, walkY: 355, label: 'Registro RSA & Pares (Puzzle)', action: 'puzzle' },
      { id: 'pkg', x: 430, y: FLOOR_Y - 96, w: 100, h: 96, walkX: 480, walkY: 358, label: 'Pacote Selado RSA (Puzzle)', action: 'puzzle' },
      { id: 'door', x: 785, y: 112, w: 124, h: FLOOR_Y - 112, walkX: 830, walkY: 355, label: state.solved ? 'Subir ao Heliporto ➤' : 'Saída do Elevador (Selada)', action: 'door', solvedColor: true }
    ];
  }

  function renderLevel7(ctx, t) {
    // 8. Heliporto no Topo da Torre (Hash + Selo Mestre)
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    ctx.fillStyle = PAL.stone;
    [60, 180, 310, 620, 740, 860].forEach((sx, idx) => {
      const sh = 120 + (idx % 3) * 45;
      ctx.fillRect(sx, FLOOR_Y - sh, 64, sh);
      ctx.fillStyle = PAL.rune;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(sx + 28, FLOOR_Y - sh + 12, 4, sh - 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PAL.stone;
    });

    drawFloor(ctx, FLOOR_Y);
    drawGrimoireLectern(ctx, 95, FLOOR_Y, t);

    ctx.save();
    ctx.translate(820, 215 + Math.sin(t * 2) * (state.solved ? 6 : 1));
    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(-65, -20, 110, 42);
    ctx.fillRect(-105, -8, 45, 14);
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(-65, -20, 110, 42);
    ctx.fillStyle = PAL.runeDark;
    ctx.fillRect(10, -14, 30, 22);
    const rotorW = Math.cos(t * (state.solved ? 26 : 5)) * 90;
    ctx.fillStyle = PAL.gold2;
    ctx.fillRect(-10 - Math.abs(rotorW), -28, Math.abs(rotorW) * 2, 4);
    ctx.restore();

    ctx.fillStyle = PAL.stone2;
    ctx.fillRect(360, FLOOR_Y - 120, 175, 120);
    ctx.strokeStyle = PAL.rune;
    ctx.lineWidth = 3;
    ctx.strokeRect(360, FLOOR_Y - 120, 175, 120);
    ctx.fillStyle = PAL.deep;
    ctx.fillRect(376, FLOOR_Y - 104, 143, 62);

    for (let i = 0; i < 4; i++) {
      const st = state.ordersStatus[i] || 'pending';
      ctx.fillStyle = st === 'ok' ? PAL.ok : st === 'bad' ? PAL.blood : PAL.gold;
      ctx.fillRect(388 + i * 33, FLOOR_Y - 82, 22, 22);
      ctx.strokeStyle = PAL.black;
      ctx.lineWidth = 2;
      ctx.strokeRect(388 + i * 33, FLOOR_Y - 82, 22, 22);
    }

    drawBlastDoor(ctx, 640, 120, 115, FLOOR_Y - 120, state.openProgress, state.solved);

    hotspots = [
      { id: 'grimorio', x: 67, y: FLOOR_Y - 56, w: 56, h: 58, walkX: 95, walkY: 360, label: 'Grimório de Protocolos', action: 'grimorio' },
      { id: 'audit', x: 360, y: FLOOR_Y - 120, w: 175, h: 120, walkX: 447, walkY: 358, label: 'Terminal Hash & Selo Final (Puzzle)', action: 'puzzle' },
      { id: 'door', x: 635, y: 116, w: 124, h: FLOOR_Y - 116, walkX: 685, walkY: 355, label: state.solved ? 'Embarcar no Helicóptero ➤' : 'Portão do Heliporto (Bloqueado)', action: 'door', solvedColor: true }
    ];
  }

  const RENDERERS = [
    renderLevel0,
    renderLevel1,
    renderLevel2,
    renderLevel3,
    renderLevel4,
    renderLevel5,
    renderLevel6,
    renderLevel7
  ];

  function drawStoryLocks(ctx, t) {
    if (!state.storyMode || !state.storyLocks || !state.storyLocks.length) return;
    const positions = [195, 315, 620];
    state.storyLocks.forEach((lk, i) => {
      const lx = positions[i % positions.length];
      const ly = FLOOR_Y - 64;
      const unlocked = !!lk.unlocked;
      const pulse = 0.65 + 0.35 * Math.sin(t * 5 + i);

      ctx.save();
      ctx.fillStyle = PAL.panel;
      ctx.fillRect(lx - 22, ly, 44, 64);
      ctx.strokeStyle = unlocked ? PAL.ok : PAL.blood;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(lx - 22, ly, 44, 64);

      ctx.fillStyle = unlocked ? PAL.okBg : PAL.bloodDark;
      ctx.fillRect(lx - 15, ly + 8, 30, 26);

      ctx.fillStyle = unlocked ? PAL.ok : `rgba(255, 122, 102, ${pulse})`;
      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(unlocked ? 'OK' : `LOCK ${i + 1}`, lx, ly + 25);

      ctx.fillStyle = PAL.gold2;
      ctx.fillText(`TRAVA ${i + 1}`, lx, ly - 6);
      ctx.restore();

      hotspots.push({
        id: 'story_lock_' + i,
        x: lx - 24,
        y: ly - 4,
        w: 48,
        h: 68,
        walkX: lx,
        walkY: 364,
        label: unlocked ? `Trava ${i + 1} Desativada ✓` : `[E] Enigma de Malakor #${i + 1}`,
        action: 'story_lock',
        lockIndex: i
      });
    });
  }

  function getNearestHotspot() {
    let best = null;
    let bestDist = 95;
    for (const hs of hotspots) {
      const d = Math.hypot(agent.x - hs.walkX, agent.y - hs.walkY);
      if (d < bestDist) {
        bestDist = d;
        best = hs;
      }
    }
    return best;
  }

  function render(ctx, t) {
    ctx.clearRect(0, 0, W, H);
    const fn = RENDERERS[state.level] || renderLevel0;
    fn(ctx, t);
    drawStoryLocks(ctx, t);

    drawParticles(ctx, t, state.level === 7);
    drawGuard(ctx, t);
    drawAgent(ctx, t);
    drawHotspotUI(ctx, t);

    const near = !state.hoveredId ? getNearestHotspot() : null;
    if (near) {
      ctx.save();
      ctx.font = 'bold 11px "Courier New", monospace';
      const label = '[E] ' + near.label.replace(/^\[E\]\s*/, '');
      const tw = ctx.measureText(label).width + 16;
      const bx = Math.max(8, Math.min(W - tw - 8, near.walkX - tw / 2));
      const by = Math.max(12, near.y - 26);
      ctx.fillStyle = 'rgba(14,12,16,0.92)';
      ctx.fillRect(bx, by, tw, 22);
      ctx.strokeStyle = PAL.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, tw, 22);
      ctx.fillStyle = PAL.gold2;
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + tw / 2, by + 15);
      ctx.restore();
    }

    for (const rp of clickRipples) {
      ctx.save();
      ctx.globalAlpha = rp.alpha;
      ctx.strokeStyle = PAL.rune;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (!state.solved && state.guardAlert > 0.7) {
      ctx.save();
      ctx.globalAlpha = (state.guardAlert - 0.7) * 0.6 * (0.5 + 0.5 * Math.sin(t * 8));
      ctx.strokeStyle = PAL.blood;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function hitTest(x, y) {
    for (let i = hotspots.length - 1; i >= 0; i--) {
      const hs = hotspots[i];
      if (x >= hs.x && x <= hs.x + hs.w && y >= hs.y && y <= hs.y + hs.h) {
        return hs;
      }
    }
    return null;
  }

  return {
    W,
    H,
    FLOOR_Y,
    setState,
    setKeyVec,
    getNearestHotspot,
    setupGuard,
    setGuardStatus,
    getGuardStatus,
    resetAgent,
    moveAgentTo,
    addRipple,
    update,
    render,
    hitTest
  };
})();
