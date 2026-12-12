/* Hexa Sort 2.5D — Isometric Honeycomb Stacks, ASMR Flipping Cascades & 3 Ad-Free Boosters */

(() => {
  const WORLD_W = 390;
  const WORLD_H = 530;
  const BOARD_CENTER_X = WORLD_W / 2;
  const BOARD_CENTER_Y = 205;
  const TRAY_Y = 408;
  const TRAY_H = WORLD_H - TRAY_Y;
  const Y_TILT = 0.76;
  const CLEAR_THRESHOLD = 10;

  const STORAGE_LEVEL = 'hexa_sort_level_v1';
  const STORAGE_BEST_LV = 'hexa_sort_best_level_v1';
  const STORAGE_SCORE = 'hexa_sort_score_v1';

  const AXIAL_DIRS = [
    [1, 0], [1, -1], [0, -1],
    [-1, 0], [-1, 1], [0, 1]
  ];

  // 7 Vivid Macaron / Jewel Chip Colors
  const CHIP_COLORS = [
    { name: '紅', top: '#ff4d6d', side: '#b51740', light: '#ffb3c1' },
    { name: '藍', top: '#38bdf8', side: '#0369a1', light: '#bae6fd' },
    { name: '黃', top: '#facc15', side: '#a16207', light: '#fef08a' },
    { name: '綠', top: '#22c55e', side: '#15803d', light: '#bbf7d0' },
    { name: '紫', top: '#a855f7', side: '#6b21a8', light: '#e9d5ff' },
    { name: '橘', top: '#fb923c', side: '#c2410c', light: '#fed7aa' },
    { name: '青', top: '#14b8a6', side: '#0f766e', light: '#99f6e4' }
  ];

  // DOM
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const boardFrame = document.getElementById('boardFrame');
  const calloutLayer = document.getElementById('calloutLayer');
  const toolBanner = document.getElementById('toolBanner');

  const levelVal = document.getElementById('levelVal');
  const goalFill = document.getElementById('goalFill');
  const goalText = document.getElementById('goalText');
  const scoreVal = document.getElementById('scoreVal');

  const overlay = document.getElementById('overlay');
  const overlayEmoji = document.getElementById('overlayEmoji');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayDesc = document.getElementById('overlayDesc');
  const resLevel = document.getElementById('resLevel');
  const resScore = document.getElementById('resScore');
  const resBest = document.getElementById('resBest');
  const btnOverlayAction = document.getElementById('btnOverlayAction');

  const btnMusic = document.getElementById('btnMusic');
  const btnSound = document.getElementById('btnSound');
  const btnRestart = document.getElementById('btnRestart');
  const btnHammer = document.getElementById('btnHammer');
  const btnSwap = document.getElementById('btnSwap');
  const btnRefresh = document.getElementById('btnRefresh');
  const cntHammer = document.getElementById('cntHammer');
  const cntSwap = document.getElementById('cntSwap');
  const cntRefresh = document.getElementById('cntRefresh');

  const audio = new window.HexaAudio();

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.max(200, Math.round(rect.width * dpr));
    const h = Math.max(280, Math.round(rect.height * dpr));
    canvas.width = w;
    canvas.height = h;
    ctx.setTransform(w / WORLD_W, 0, 0, h / WORLD_H, 0, 0);
  }

  // State
  let level = Math.max(1, Number(localStorage.getItem(STORAGE_LEVEL) || 1));
  let bestLevel = Math.max(level, Number(localStorage.getItem(STORAGE_BEST_LV) || 1));
  let score = Number(localStorage.getItem(STORAGE_SCORE) || 0);

  let cells = []; // { q, r, key, x, y, stack: number[] }
  let cellMap = new Map();
  let hexSize = 31;
  let tileThick = 5.8;

  let colorCount = 4;
  let clearedCount = 0;
  let levelGoal = 40;
  let tray = [null, null, null]; // Array of number[] stacks

  let state = 'ready'; // 'ready' | 'animating' | 'levelclear' | 'gameover'
  let cascadeChain = 0;

  // Boosters
  let boosters = { hammer: 3, swap: 3, refresh: 3 };
  let activeTool = null; // null | 'hammer' | 'swap'
  let swapFirstCell = null;

  // Dragging State
  let drag = null; // { trayIdx, stack, pointerId, x, y, liftY, hoverCell }

  // Animations & VFX
  let flyingTiles = []; // { color, fromX, fromY, toX, toY, toCell, t, delay, idx }
  let clearingTiles = []; // { color, x, y, vx, vy, t, delay, idx, scale }
  let particles = [];
  let popups = [];
  let clock = 0;

  function syncAudioButtons() {
    btnMusic.classList.toggle('active', audio.musicEnabled);
    btnMusic.classList.toggle('muted', !audio.musicEnabled);
    btnSound.textContent = audio.sfxEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', audio.sfxEnabled);
    btnSound.classList.toggle('muted', !audio.sfxEnabled);
  }

  function showCallout(text, color = '#fde047') {
    const el = document.createElement('div');
    el.className = 'callout';
    el.textContent = text;
    el.style.color = color;
    calloutLayer.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  function updateHUD() {
    levelVal.textContent = level;
    scoreVal.textContent = score.toLocaleString();
    const pct = Math.min(100, (clearedCount / Math.max(1, levelGoal)) * 100);
    goalFill.style.width = `${pct.toFixed(1)}%`;
    goalText.textContent = `${clearedCount} / ${levelGoal} 片`;

    cntHammer.textContent = boosters.hammer;
    cntSwap.textContent = boosters.swap;
    cntRefresh.textContent = boosters.refresh;

    btnHammer.disabled = boosters.hammer <= 0 || state !== 'ready';
    btnSwap.disabled = boosters.swap <= 0 || state !== 'ready';
    btnRefresh.disabled = boosters.refresh <= 0 || state !== 'ready';

    btnHammer.classList.toggle('armed', activeTool === 'hammer');
    btnSwap.classList.toggle('armed', activeTool === 'swap');

    if (activeTool === 'hammer') {
      toolBanner.textContent = '🔨 點擊任一疊方塊將它敲碎（再點按鈕取消）';
      toolBanner.classList.remove('hidden');
    } else if (activeTool === 'swap') {
      toolBanner.textContent = swapFirstCell
        ? '🔄 請點擊第二格完成交換'
        : '🔄 請依序點擊兩格交換位置（再點按鈕取消）';
      toolBanner.classList.remove('hidden');
    } else {
      toolBanner.classList.add('hidden');
    }

    if (level > bestLevel) bestLevel = level;
    try {
      localStorage.setItem(STORAGE_LEVEL, String(level));
      localStorage.setItem(STORAGE_BEST_LV, String(bestLevel));
      localStorage.setItem(STORAGE_SCORE, String(score));
    } catch (_) {}
  }

  function axialKey(q, r) {
    return `${q},${r}`;
  }

  function generateBoardCoords(lv) {
    const coords = [];
    const variant = (lv - 1) % 4;
    const rad = variant >= 2 ? 3 : 2;

    for (let q = -rad; q <= rad; q++) {
      for (let r = -rad; r <= rad; r++) {
        const s = -q - r;
        const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
        if (dist > rad) continue;

        if (variant === 0) {
          // Classic 19-cell Hex
          coords.push([q, r]);
        } else if (variant === 1) {
          // 19-cell + wing accent (wait: rad=2 gives 19; let's skip center hole? No, solid is cleaner; use rad=3 pruned to 23!)
          coords.push([q, r]);
        } else if (variant === 2) {
          // Sculpted 25-cell Flower (remove 6 outer tips? No, remove alternate outer corners)
          if (dist === 3 && (Math.abs(q) === 3 || Math.abs(r) === 3 || Math.abs(s) === 3)) {
            if (Math.abs(q) === 3 && r === 0) continue;
            if (Math.abs(r) === 3 && q === 0) continue;
            if (Math.abs(s) === 3 && q === -r) continue;
          }
          // Keep compact diamond/flower ~25 cells
          if (Math.abs(r) <= 2) coords.push([q, r]);
        } else {
          // Grand 31-cell Hex (prune extreme top/bottom row corners so it fits tall portrait beautifully!)
          if (Math.abs(r) <= 2 || (Math.abs(r) === 3 && Math.abs(q + r * 0.5) <= 1.2)) {
            coords.push([q, r]);
          }
        }
      }
    }

    // For variant 1, add 2 extra side cells for a cute 21-cell wide hex!
    if (variant === 1) {
      coords.push([-3, 1], [-3, 2], [3, -1], [3, -2]);
    }
    return coords;
  }

  function buildBoard(lv) {
    const coords = generateBoardCoords(lv);
    // Compute unit raw coordinates to auto-fit cleanly inside 390 x 340 board area
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const raw = coords.map(([q, r]) => {
      const rx = Math.sqrt(3) * (q + r * 0.5);
      const ry = 1.5 * r * Y_TILT;
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry;
      if (ry > maxY) maxY = ry;
      return { q, r, rx, ry };
    });

    const spanX = (maxX - minX) + Math.sqrt(3);
    const spanY = (maxY - minY) + 2.0 * Y_TILT;
    hexSize = Math.min(34, Math.min(342 / spanX, 275 / spanY));
    tileThick = Math.max(4.4, hexSize * 0.19);

    const midX = (minX + maxX) * 0.5;
    const midY = (minY + maxY) * 0.5;

    cells = [];
    cellMap.clear();
    for (const item of raw) {
      const cell = {
        q: item.q,
        r: item.r,
        key: axialKey(item.q, item.r),
        x: BOARD_CENTER_X + (item.rx - midX) * hexSize,
        y: BOARD_CENTER_Y + (item.ry - midY) * hexSize + 18,
        stack: []
      };
      cells.push(cell);
      cellMap.set(cell.key, cell);
    }

    // Painter's order: top (smaller y) drawn first, bottom (larger y) drawn last!
    cells.sort((a, b) => a.y - b.y);
  }

  function getNeighbors(cell) {
    const out = [];
    for (const [dq, dr] of AXIAL_DIRS) {
      const nb = cellMap.get(axialKey(cell.q + dq, cell.r + dr));
      if (nb) out.push(nb);
    }
    return out;
  }

  function topColor(cell) {
    return cell.stack.length > 0 ? cell.stack[cell.stack.length - 1] : -1;
  }

  function topRunLength(cell) {
    const len = cell.stack.length;
    if (len === 0) return 0;
    const tc = cell.stack[len - 1];
    let run = 0;
    for (let i = len - 1; i >= 0; i--) {
      if (cell.stack[i] === tc) run++;
      else break;
    }
    return run;
  }

  function distinctColors(cell) {
    return new Set(cell.stack).size;
  }

  function generateTrayStack() {
    // 1 to 3 color bands, total 3 to 6 tiles
    const bands = Math.random() < 0.25 ? 1 : Math.random() < 0.78 ? 2 : 3;
    const stack = [];
    let lastColor = -1;
    for (let b = 0; b < bands; b++) {
      let c = Math.floor(Math.random() * colorCount);
      while (c === lastColor && colorCount > 1) {
        c = Math.floor(Math.random() * colorCount);
      }
      lastColor = c;
      const cnt = bands === 1 ? (3 + Math.floor(Math.random() * 3)) : (1 + Math.floor(Math.random() * 3));
      for (let k = 0; k < cnt; k++) stack.push(c);
    }
    return stack;
  }

  function refillTray() {
    tray = [generateTrayStack(), generateTrayStack(), generateTrayStack()];
  }

  function startLevel(lv) {
    level = lv;
    colorCount = Math.min(CHIP_COLORS.length, 4 + Math.floor((lv - 1) / 2));
    levelGoal = 35 + (lv - 1) * 15;
    clearedCount = 0;
    cascadeChain = 0;
    boosters = { hammer: 3, swap: 3, refresh: 3 };
    activeTool = null;
    swapFirstCell = null;
    drag = null;
    flyingTiles = [];
    clearingTiles = [];
    particles = [];
    popups = [];
    state = 'ready';
    overlay.classList.remove('visible');

    buildBoard(lv);

    // Seed 3-4 gentle starting stacks on board so immediate merges are fun from move 1!
    const shuffled = cells.slice().sort(() => Math.random() - 0.5);
    const seedCount = Math.min(4, Math.floor(cells.length * 0.22));
    for (let i = 0; i < seedCount; i++) {
      const c = i % colorCount;
      const cnt = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < cnt; k++) shuffled[i].stack.push(c);
    }

    refillTray();
    updateHUD();
    showCallout(`第 ${level} 關・目標 ${levelGoal} 片`, '#67e8f9');
  }

  /* ==================== ASMR Cascade & Merge Engine ==================== */

  function findBestMergePair() {
    let best = null;
    let bestPriority = -Infinity;

    for (const a of cells) {
      if (a.stack.length === 0) continue;
      const colA = topColor(a);
      const distA = distinctColors(a);
      const runA = topRunLength(a);

      for (const b of getNeighbors(a)) {
        if (b.stack.length === 0) continue;
        if (topColor(b) !== colA) continue;

        const distB = distinctColors(b);
        const runB = topRunLength(b);

        // Decide direction: pour FROM mixed INTO mono-color, or smaller INTO larger!
        let src = a;
        let dst = b;
        if (distA < distB) {
          src = b; dst = a;
        } else if (distB < distA) {
          src = a; dst = b;
        } else if (runA > runB) {
          src = b; dst = a;
        } else if (runB > runA) {
          src = a; dst = b;
        } else {
          // Tie-breaker: pour into cell with more same-color neighbors
          const nbA = getNeighbors(a).filter((n) => topColor(n) === colA).length;
          const nbB = getNeighbors(b).filter((n) => topColor(n) === colA).length;
          if (nbA > nbB) { src = b; dst = a; }
          else { src = a; dst = b; }
        }

        const combined = runA + runB;
        const priority = (combined >= CLEAR_THRESHOLD ? 1000 : 0) + (distinctColors(dst) === 1 ? 100 : 0) + combined;
        if (priority > bestPriority) {
          bestPriority = priority;
          best = { src, dst, color: colA };
        }
      }
    }

    return best;
  }

  function spawnSparkles(x, y, colorIdx, count = 14) {
    const pal = CHIP_COLORS[colorIdx] || CHIP_COLORS[0];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 65 + Math.random() * 145;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 3 + Math.random() * 4,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? pal.light : pal.top,
        life: 1
      });
    }
  }

  function stepCascade() {
    // 1. Check if any cell reached >= 10 same-color tiles on top!
    const clearCell = cells.find((c) => topRunLength(c) >= CLEAR_THRESHOLD);
    if (clearCell) {
      state = 'animating';
      cascadeChain++;
      const runLen = topRunLength(clearCell);
      const col = topColor(clearCell);
      const baseStackLen = clearCell.stack.length;

      for (let k = 0; k < runLen; k++) {
        clearCell.stack.pop();
        const tileIdx = baseStackLen - 1 - k;
        const ty = clearCell.y - tileIdx * tileThick;
        clearingTiles.push({
          color: col,
          x: clearCell.x,
          y: ty,
          vx: (Math.random() - 0.5) * 65,
          vy: -160 - Math.random() * 75,
          t: 0,
          delay: k * 0.032,
          idx: k,
          popped: false
        });
      }

      clearedCount += runLen;
      const pts = runLen * 25 * cascadeChain;
      score += pts;
      popups.push({
        x: clearCell.x,
        y: clearCell.y - baseStackLen * tileThick - 12,
        text: `+${pts}`,
        color: cascadeChain >= 2 ? '#fde047' : '#67e8f9',
        life: 1
      });

      if (cascadeChain >= 2) {
        showCallout(`🔥 連鎖 ×${cascadeChain}！+${runLen}片`, '#fde047');
      } else {
        showCallout(`✨ 消除 ×${runLen}！`, CHIP_COLORS[col].light);
      }

      updateHUD();
      return;
    }

    // 2. Otherwise find adjacent matching stacks to ASMR-flip together!
    const pair = findBestMergePair();
    if (pair) {
      state = 'animating';
      const { src, dst, color } = pair;
      const count = topRunLength(src);
      const srcBaseLen = src.stack.length;
      const dstBaseLen = dst.stack.length;

      for (let k = 0; k < count; k++) {
        src.stack.pop();
        const fromY = src.y - (srcBaseLen - 1 - k) * tileThick;
        const toY = dst.y - (dstBaseLen + k) * tileThick;
        flyingTiles.push({
          color,
          fromX: src.x,
          fromY,
          toX: dst.x,
          toY,
          toCell: dst,
          t: 0,
          delay: k * 0.052,
          idx: k
        });
      }
      return;
    }

    // 3. Board completely settled!
    cascadeChain = 0;

    if (clearedCount >= levelGoal) {
      state = 'levelclear';
      if (level + 1 > bestLevel) bestLevel = level + 1;
      try {
        localStorage.setItem(STORAGE_BEST_LV, String(bestLevel));
        localStorage.setItem(STORAGE_LEVEL, String(level + 1));
        localStorage.setItem(STORAGE_SCORE, String(score));
      } catch (_) {}
      audio.levelClear();
      setTimeout(() => {
        overlayEmoji.textContent = '⬡✨🎉';
        overlayTitle.textContent = `第 ${level} 關完成！`;
        overlayDesc.textContent = '色彩全部完美排序！準備挑戰下一張蜂巢關卡！';
        resLevel.textContent = level;
        resScore.textContent = score.toLocaleString();
        resBest.textContent = bestLevel;
        btnOverlayAction.textContent = '挑戰下一關 ›';
        overlay.classList.add('visible');
      }, 360);
      return;
    }

    if (tray.every((s) => s === null)) {
      refillTray();
    }

    state = 'ready';
    updateHUD();

    // Check if board has ZERO empty spaces left!
    const hasEmpty = cells.some((c) => c.stack.length === 0);
    if (!hasEmpty) {
      if (boosters.hammer > 0 || boosters.swap > 0) {
        showCallout('⚠️ 沒有空格！可用下方道具解圍', '#fb923c');
      } else {
        state = 'gameover';
        audio.gameOver();
        setTimeout(() => {
          overlayEmoji.textContent = '⬡💫';
          overlayTitle.textContent = '蜂巢已滿！';
          overlayDesc.textContent = '所有六角格都放滿了，再重新規劃一次連鎖路線吧！';
          resLevel.textContent = level;
          resScore.textContent = score.toLocaleString();
          resBest.textContent = bestLevel;
          btnOverlayAction.textContent = '重玩本關';
          overlay.classList.add('visible');
        }, 420);
      }
    }
  }

  function update(dt) {
    clock += dt;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt * 2.0;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 42 * dt;
      popups[i].life -= dt * 1.25;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    // Update ASMR Flipping Tiles
    let changed = false;
    for (let i = flyingTiles.length - 1; i >= 0; i--) {
      const f = flyingTiles[i];
      if (f.delay > 0) {
        f.delay -= dt;
        continue;
      }
      f.t += dt / 0.165;
      if (f.t >= 1) {
        f.toCell.stack.push(f.color);
        audio.flip(f.idx);
        flyingTiles.splice(i, 1);
        changed = true;
      }
    }

    // Update Clearing Popping Tiles
    for (let i = clearingTiles.length - 1; i >= 0; i--) {
      const c = clearingTiles[i];
      if (c.delay > 0) {
        c.delay -= dt;
        continue;
      }
      if (!c.popped) {
        c.popped = true;
        audio.popClear(c.idx);
        spawnSparkles(c.x, c.y, c.color, 5);
      }
      c.t += dt / 0.28;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 240 * dt;
      if (c.t >= 1) {
        clearingTiles.splice(i, 1);
        changed = true;
      }
    }

    if (changed && state === 'animating' && flyingTiles.length === 0 && clearingTiles.length === 0) {
      stepCascade();
    }
  }

  /* ==================== 2.5D Isometric Hexagon Renderer ==================== */

  function hexPoints(cx, cy, r, yTilt = Y_TILT) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      // Pointy-top hexagon (-30° start)
      const a = (Math.PI / 180) * (60 * i - 30);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * yTilt]);
    }
    return pts;
  }

  function tracePts(pts) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }

  function drawEmptyHexSlot(cell, highlightMode = null) {
    const pts = hexPoints(cell.x, cell.y, hexSize * 0.93);
    ctx.save();
    tracePts(pts);
    if (highlightMode === 'hover') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.4;
    } else if (highlightMode === 'selected') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.24)';
      ctx.lineWidth = 1.4;
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHexChip(cx, cy, radius, colorIdx, thick = tileThick, flipCos = 1, alpha = 1) {
    const pal = CHIP_COLORS[colorIdx] || CHIP_COLORS[0];
    const r = radius * 0.88;
    const tilt = Y_TILT * Math.max(0.18, Math.abs(flipCos));
    const topPts = hexPoints(cx, cy, r, tilt);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);

    // 3D Extruded Front Rim Wall (vertices 0 -> 1 -> 2 -> 3 are the bottom-front half!)
    ctx.fillStyle = pal.side;
    ctx.beginPath();
    ctx.moveTo(topPts[0][0], topPts[0][1]);
    ctx.lineTo(topPts[1][0], topPts[1][1]);
    ctx.lineTo(topPts[2][0], topPts[2][1]);
    ctx.lineTo(topPts[3][0], topPts[3][1]);
    ctx.lineTo(topPts[3][0], topPts[3][1] + thick);
    ctx.lineTo(topPts[2][0], topPts[2][1] + thick);
    ctx.lineTo(topPts[1][0], topPts[1][1] + thick);
    ctx.lineTo(topPts[0][0], topPts[0][1] + thick);
    ctx.closePath();
    ctx.fill();

    // Top Glossy Hexagon Face
    const grad = ctx.createLinearGradient(cx - r, cy - r * tilt, cx + r, cy + r * tilt);
    grad.addColorStop(0, pal.light);
    grad.addColorStop(0.45, pal.top);
    grad.addColorStop(1, pal.side);
    tracePts(topPts);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    ctx.restore();
  }

  function drawStackAt(cx, cy, stack, radius, thick, showCount = true, alpha = 1) {
    for (let i = 0; i < stack.length; i++) {
      drawHexChip(cx, cy - i * thick, radius, stack[i], thick, 1, alpha);
    }
    if (showCount && stack.length > 0) {
      const topC = stack[stack.length - 1];
      let run = 0;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i] === topC) run++;
        else break;
      }
      const topY = cy - (stack.length - 1) * thick;
      ctx.save();
      ctx.font = `900 ${Math.round(Math.max(11, radius * 0.42))}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = run >= 8 ? '#fef08a' : '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 5;
      ctx.fillText(String(run), cx, topY);
      ctx.restore();
    }
  }

  function getTrayCenter(idx) {
    const slotW = WORLD_W / 3;
    return {
      x: slotW * (idx + 0.5),
      y: TRAY_Y + TRAY_H * 0.64
    };
  }

  function render() {
    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Subtle tray divider
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, TRAY_Y - 4);
    ctx.lineTo(WORLD_W - 16, TRAY_Y - 4);
    ctx.stroke();

    // 1. Draw Empty Hex Base Slots first
    for (const cell of cells) {
      let hl = null;
      if (drag && drag.hoverCell === cell) hl = 'hover';
      else if (swapFirstCell === cell) hl = 'selected';
      drawEmptyHexSlot(cell, hl);
    }

    // 2. Draw Stacked Hexagons in Painter's Order (back to front)
    for (const cell of cells) {
      if (cell.stack.length > 0) {
        drawStackAt(cell.x, cell.y, cell.stack, hexSize, tileThick, true, 1);
      }
      // Translucent snap preview on hovered empty cell
      if (drag && drag.hoverCell === cell && cell.stack.length === 0) {
        drawStackAt(cell.x, cell.y, drag.stack, hexSize, tileThick, false, 0.42);
      }
    }

    // 3. Draw ASMR Flipping Tiles
    for (const f of flyingTiles) {
      if (f.delay > 0) {
        drawHexChip(f.fromX, f.fromY, hexSize, f.color, tileThick, 1, 1);
        continue;
      }
      const u = Math.min(1, f.t);
      const ease = 1 - Math.pow(1 - u, 2.5);
      const cx = f.fromX + (f.toX - f.fromX) * ease;
      const cy = f.fromY + (f.toY - f.fromY) * ease - Math.sin(u * Math.PI) * 44;
      const flipCos = Math.cos(u * Math.PI);
      drawHexChip(cx, cy, hexSize, f.color, tileThick, flipCos, 1);
    }

    // 4. Draw Clearing Popping Tiles
    for (const c of clearingTiles) {
      if (c.delay > 0) {
        drawHexChip(c.x, c.y, hexSize, c.color, tileThick, 1, 1);
        continue;
      }
      const alpha = Math.max(0, 1 - c.t);
      drawHexChip(c.x, c.y, hexSize * (1 + c.t * 0.25), c.color, tileThick, 1, alpha);
    }

    // 5. Draw 3 Tray Slots
    const trayHexR = Math.min(28, hexSize * 0.92);
    const trayThick = tileThick * 0.92;
    for (let i = 0; i < 3; i++) {
      const st = tray[i];
      if (!st) continue;
      if (drag && drag.trayIdx === i) continue;
      const ctr = getTrayCenter(i);
      drawStackAt(ctr.x, ctr.y, st, trayHexR, trayThick, false, 1);
    }

    // 6. Draw Currently Dragged Floating Stack (lifted cleanly above thumb!)
    if (drag) {
      drawStackAt(drag.x, drag.y - drag.liftY, drag.stack, hexSize * 0.96, tileThick, false, 0.96);
    }

    // 7. Particles & Popups
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.font = '900 19px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.88)';
      ctx.shadowBlur = 7;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  /* ==================== Touch Drag & Booster Tap Controls ==================== */

  function clientToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * WORLD_W,
      y: ((clientY - rect.top) / rect.height) * WORLD_H
    };
  }

  function findClosestCell(wx, wy, emptyOnly = false) {
    let best = null;
    let bestD = hexSize * 1.05;
    for (const c of cells) {
      if (emptyOnly && c.stack.length > 0) continue;
      // Account slightly for stack height when tapping occupied cells
      const visualCenterY = emptyOnly ? c.y : c.y - Math.min(3, c.stack.length * 0.4) * tileThick;
      const d = Math.hypot(wx - c.x, (wy - visualCenterY) / Y_TILT);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'ready') return;
    e.preventDefault();
    audio.unlock();
    const pt = clientToWorld(e.clientX, e.clientY);

    // Handle Armed Boosters (Hammer / Swap)
    if (activeTool === 'hammer') {
      const target = findClosestCell(pt.x, pt.y, false);
      if (target && target.stack.length > 0) {
        const topC = topColor(target);
        spawnSparkles(target.x, target.y - target.stack.length * tileThick * 0.5, topC, 22);
        target.stack = [];
        boosters.hammer--;
        activeTool = null;
        audio.hammer();
        showCallout('🔨 敲碎清空！', '#fb923c');
        updateHUD();
      }
      return;
    }

    if (activeTool === 'swap') {
      const target = findClosestCell(pt.x, pt.y, false);
      if (!target) return;
      if (!swapFirstCell) {
        swapFirstCell = target;
        audio.pick();
        updateHUD();
      } else if (swapFirstCell === target) {
        swapFirstCell = null;
        updateHUD();
      } else {
        const tmp = swapFirstCell.stack;
        swapFirstCell.stack = target.stack;
        target.stack = tmp;
        boosters.swap--;
        activeTool = null;
        swapFirstCell = null;
        audio.swap();
        showCallout('🔄 交換完成！', '#67e8f9');
        updateHUD();
        stepCascade();
      }
      return;
    }

    // Normal Tray Drag Start
    if (pt.y >= TRAY_Y - 14) {
      const slotIdx = Math.max(0, Math.min(2, Math.floor(pt.x / (WORLD_W / 3))));
      const stack = tray[slotIdx];
      if (!stack) return;

      canvas.setPointerCapture?.(e.pointerId);
      audio.pick();
      drag = {
        trayIdx: slotIdx,
        stack,
        pointerId: e.pointerId,
        x: pt.x,
        y: pt.y,
        liftY: e.pointerType === 'touch' ? 66 : 0,
        hoverCell: null
      };
      drag.hoverCell = findClosestCell(drag.x, drag.y - drag.liftY, true);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const pt = clientToWorld(e.clientX, e.clientY);
    drag.x = pt.x;
    drag.y = pt.y;
    drag.hoverCell = findClosestCell(drag.x, drag.y - drag.liftY, true);
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.preventDefault();
    const finished = drag;
    drag = null;

    if (finished.hoverCell && finished.hoverCell.stack.length === 0) {
      finished.hoverCell.stack = finished.stack.slice();
      tray[finished.trayIdx] = null;
      audio.place();
      stepCascade();
    }
  });

  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  // Buttons
  btnOverlayAction.addEventListener('click', () => {
    if (state === 'levelclear') startLevel(level + 1);
    else startLevel(level);
  });

  btnRestart.addEventListener('click', () => startLevel(level));

  btnHammer.addEventListener('click', () => {
    if (state !== 'ready' || boosters.hammer <= 0) return;
    swapFirstCell = null;
    activeTool = activeTool === 'hammer' ? null : 'hammer';
    updateHUD();
  });

  btnSwap.addEventListener('click', () => {
    if (state !== 'ready' || boosters.swap <= 0) return;
    swapFirstCell = null;
    activeTool = activeTool === 'swap' ? null : 'swap';
    updateHUD();
  });

  btnRefresh.addEventListener('click', () => {
    if (state !== 'ready' || boosters.refresh <= 0) return;
    activeTool = null;
    swapFirstCell = null;
    boosters.refresh--;
    refillTray();
    audio.swap();
    showCallout('🔀 已更換新方塊！', '#67e8f9');
    updateHUD();
  });

  btnMusic.addEventListener('click', () => { audio.toggleMusic(); syncAudioButtons(); });
  btnSound.addEventListener('click', () => { audio.toggleSfx(); syncAudioButtons(); });

  // Init
  resizeCanvas();
  syncAudioButtons();
  startLevel(level);

  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(boardFrame);
  }

  let last = null;
  function loop(now) {
    requestAnimationFrame(loop);
    if (last === null) last = now;
    const dt = Math.max(0, Math.min(0.033, (now - last) / 1000));
    last = now;
    update(dt);
    render();
  }

  requestAnimationFrame(loop);
})();
