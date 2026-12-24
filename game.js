(() => {
  const BOARD_KEY = "shot_zombie_sheep_leaderboard";
  const LANE_X = [70, 210, 350]; // 3 條軌道中心 X
  const ROW_Y = [345, 245, 145, 45, -55]; // index 0 = 最前排（目標）
  const INITIAL_SECONDS = 30;
  const WAVE_SIZE = 30;      // 每打 30 隻換色
  const WAVE_BONUS_SEC = 3;  // 每打完 30 隻 +3 秒

  // 5 種殭屍羊顏色主題（每 30 隻輪換）
  const ZOMBIE_THEMES = [
    { name: "毒綠殭屍羊", wool: "#d6ecc8", woolStroke: "#2c4424", skin: "#6fa161", ear: "#4d7841", eye: "#ff4d4f" },
    { name: "幽藍殭屍羊", wool: "#c7e2ff", woolStroke: "#1e3a5f", skin: "#5086c1", ear: "#356194", eye: "#ffe066" },
    { name: "屍紫殭屍羊", wool: "#e6cff7", woolStroke: "#3e2259", skin: "#8b5eb0", ear: "#643c85", eye: "#69db7c" },
    { name: "血紅殭屍羊", wool: "#ffd1d1", woolStroke: "#591d1d", skin: "#bd5151", ear: "#8f3232", eye: "#fff3bf" },
    { name: "腐金殭屍羊", wool: "#fff0bf", woolStroke: "#594318", skin: "#c29b38", ear: "#947221", eye: "#ff4d4f" }
  ];

  // DOM 元件
  const gameShell = document.getElementById("gameShell");
  const timerBox = document.getElementById("timerBox");
  const timeText = document.getElementById("timeText");
  const scoreText = document.getElementById("scoreText");
  const comboText = document.getElementById("comboText");
  const sheepLayer = document.getElementById("sheepLayer");
  const bannerTip = document.getElementById("bannerTip");
  const fxCanvas = document.getElementById("fxCanvas");
  const fxCtx = fxCanvas.getContext("2d");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const endOverlay = document.getElementById("endOverlay");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const restartFromPauseBtn = document.getElementById("restartFromPauseBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const muteBtn = document.getElementById("muteBtn");

  const finalScore = document.getElementById("finalScore");
  const finalCps = document.getElementById("finalCps");
  const finalCombo = document.getElementById("finalCombo");
  const newRecBadge = document.getElementById("newRecBadge");
  const startBoard = document.getElementById("startBoard");
  const endBoard = document.getElementById("endBoard");

  // 狀態變數
  let queue = []; // 每個元素為 { lane, themeIndex }
  let totalSpawned = 0;
  let isPlaying = false;
  let isPaused = false;
  let isStunned = false;
  let muted = false;
  let timeLeft = INITIAL_SECONDS;
  let totalElapsed = 0;
  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let timerInterval = null;
  let particles = [];
  let floatTexts = [];

  // Web Audio 合成音效
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }

  function playShot() {
    if (muted || !audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  function playError() {
    if (muted || !audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(95, t + 0.18);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  function playBonusTime() {
    if (muted || !audioCtx) return;
    [587.33, 783.99, 1046.5].forEach((f, i) => {
      const t = audioCtx.currentTime + i * 0.06;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  function playTick() {
    if (muted || !audioCtx) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(920, t);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  function playVictory() {
    if (muted || !audioCtx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = audioCtx.currentTime + i * 0.08;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  // 排行榜存取
  function getBoard() {
    try {
      return JSON.parse(localStorage.getItem(BOARD_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveScore(val) {
    const board = getBoard();
    const prevTop = board.length ? board[0] : 0;
    const isNew = val > prevTop;
    board.push(val);
    board.sort((a, b) => b - a);
    localStorage.setItem(BOARD_KEY, JSON.stringify(board.slice(0, 5)));
    return isNew;
  }

  function renderBoard(el) {
    const board = getBoard();
    if (!board.length) {
      el.innerHTML = `<div class="board-title">🏆 手速排行榜</div><div style="text-align:center;color:#999;">尚無紀錄，快來搶第一！</div>`;
      return;
    }
    const rows = board
      .map((s, i) => `<div class="board-row"><span>#${i + 1}</span><strong>${s} 隻</strong></div>`)
      .join("");
    el.innerHTML = `<div class="board-title">🏆 手速排行榜</div>${rows}`;
  }

  // 產生精緻 SVG 殭屍羊（蓬鬆羊毛 + 下垂羊耳 + 縫線嘴 + 獠牙 + 紅眼）
  function buildZombieSheepSVG(theme) {
    return `
      <svg viewBox="0 0 120 96" xmlns="http://www.w3.org/2000/svg">
        <!-- 底部兩隻小黑蹄 -->
        <rect x="38" y="76" width="10" height="14" rx="4" fill="#232323" stroke="#111" stroke-width="2"/>
        <rect x="72" y="76" width="10" height="14" rx="4" fill="#232323" stroke="#111" stroke-width="2"/>

        <!-- 蓬鬆雲朵羊毛身體 -->
        <g fill="${theme.wool}" stroke="${theme.woolStroke}" stroke-width="3" stroke-linejoin="round">
          <circle cx="32" cy="48" r="20"/>
          <circle cx="88" cy="48" r="20"/>
          <circle cx="44" cy="28" r="20"/>
          <circle cx="76" cy="28" r="20"/>
          <circle cx="60" cy="24" r="19"/>
          <circle cx="44" cy="64" r="19"/>
          <circle cx="76" cy="64" r="19"/>
          <circle cx="60" cy="68" r="18"/>
          <ellipse cx="60" cy="48" rx="34" ry="26" stroke="none"/>
        </g>

        <!-- 下垂的長羊耳朵（左、右） -->
        <ellipse cx="26" cy="46" rx="14" ry="7" transform="rotate(-24 26 46)" fill="${theme.ear}" stroke="${theme.woolStroke}" stroke-width="3"/>
        <ellipse cx="94" cy="46" rx="14" ry="7" transform="rotate(24 94 46)" fill="${theme.ear}" stroke="${theme.woolStroke}" stroke-width="3"/>

        <!-- 殭屍羊臉 -->
        <rect x="35" y="28" width="50" height="44" rx="22" fill="${theme.skin}" stroke="${theme.woolStroke}" stroke-width="3"/>

        <!-- 額頭上的縫線傷口 -->
        <path d="M52 34 L68 38 M56 32 L55 39 M62 33 L61 40" stroke="#1e1e1e" stroke-width="2" stroke-linecap="round"/>

        <!-- 頭頂一撮蓬鬆捲毛 -->
        <g fill="${theme.wool}" stroke="${theme.woolStroke}" stroke-width="2.5">
          <circle cx="50" cy="24" r="9"/>
          <circle cx="61" cy="20" r="10"/>
          <circle cx="71" cy="25" r="8"/>
        </g>

        <!-- 殭屍一大一小發光紅眼 -->
        <circle cx="48" cy="48" r="6.5" fill="${theme.eye}" stroke="#1a1a1a" stroke-width="1.5"/>
        <circle cx="48" cy="48" r="2.2" fill="#1a1a1a"/>
        <circle cx="72" cy="47" r="5" fill="${theme.eye}" stroke="#1a1a1a" stroke-width="1.5"/>
        <circle cx="72" cy="47" r="1.8" fill="#1a1a1a"/>

        <!-- 縫合線嘴巴與小獠牙 -->
        <path d="M46 61 Q60 65 74 60" stroke="#1a1a1a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
        <path d="M50 59 L50 65 M57 60 L57 66 M64 60 L64 66 M70 58 L70 64" stroke="#1a1a1a" stroke-width="2" stroke-linecap="round"/>
        <polygon points="52,63 55,63 53.5,68" fill="#ffffff"/>
      </svg>
    `;
  }

  function nextQueueItem() {
    const themeIndex = Math.floor(totalSpawned / WAVE_SIZE) % ZOMBIE_THEMES.length;
    totalSpawned++;
    return {
      lane: Math.floor(Math.random() * 3),
      themeIndex
    };
  }

  function initQueue() {
    queue = [];
    totalSpawned = 0;
    for (let i = 0; i < 5; i++) {
      queue.push(nextQueueItem());
    }
    renderSheepQueue();
  }

  function renderSheepQueue() {
    sheepLayer.innerHTML = "";
    queue.forEach((item, rowIdx) => {
      const theme = ZOMBIE_THEMES[item.themeIndex];
      const el = document.createElement("div");
      el.className = "zombie-sheep";
      el.style.left = `${LANE_X[item.lane]}px`;
      el.style.top = `${ROW_Y[rowIdx]}px`;
      el.innerHTML = `
        ${buildZombieSheepSVG(theme)}
        ${rowIdx === 0 ? `<span class="arrow-tag">▼</span>` : ""}
      `;
      sheepLayer.appendChild(el);
    });
  }

  function spawnParticles(lane, themeIndex) {
    const theme = ZOMBIE_THEMES[themeIndex];
    const x = LANE_X[lane];
    const y = ROW_Y[0] + 45;
    for (let i = 0; i < 12; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 9,
        vy: (Math.random() - 0.7) * 8,
        r: 4 + Math.random() * 6,
        color: Math.random() > 0.4 ? theme.wool : theme.skin,
        life: 1
      });
    }
  }

  function addFloatText(text, x, y, color = "#ffd43b") {
    floatTexts.push({ text, x, y, color, life: 1, vy: -1.6 });
  }

  function flashBeam(lane, isWrong = false) {
    const beam = document.getElementById(`beam${lane}`);
    beam.classList.remove("active", "wrong");
    void beam.offsetWidth;
    beam.classList.add(isWrong ? "wrong" : "active");
    setTimeout(() => beam.classList.remove("active", "wrong"), 120);
  }

  function triggerShoot(lane) {
    if (!isPlaying || isPaused || isStunned) return;
    ensureAudio();

    const btn = document.getElementById(`btn${lane}`);
    btn.classList.add("pressed");
    setTimeout(() => btn.classList.remove("pressed"), 80);

    const target = queue[0];
    if (target.lane === lane) {
      // 射中！
      playShot();
      flashBeam(lane, false);
      spawnParticles(lane, target.themeIndex);
      score++;
      combo++;
      if (combo > maxCombo) maxCombo = combo;

      // 每打完 30 隻 → +3 秒並提示換色
      if (score % WAVE_SIZE === 0) {
        timeLeft += WAVE_BONUS_SEC;
        playBonusTime();
        const nextTheme = ZOMBIE_THEMES[Math.floor(score / WAVE_SIZE) % ZOMBIE_THEMES.length];
        addFloatText(`+3秒！${nextTheme.name}`, 210, 210, "#ffd43b");
        bannerTip.textContent = `🎉 達成 ${score} 隻！時間 +3 秒`;
      } else {
        bannerTip.textContent = combo >= 10 ? `🔥 連擊 ${combo}！手速爆表！` : "用 V / B / N 射擊！";
      }

      queue.shift();
      queue.push(nextQueueItem());
      renderSheepQueue();
      updateHUD();
    } else {
      // 按錯軌道：卡彈懲罰
      playError();
      flashBeam(lane, true);
      combo = 0;
      isStunned = true;
      bannerTip.textContent = "⚠️ 射歪了！卡彈 0.45s";
      gameShell.classList.remove("shake");
      void gameShell.offsetWidth;
      gameShell.classList.add("shake");
      updateHUD();
      setTimeout(() => {
        isStunned = false;
        if (isPlaying && !isPaused) bannerTip.textContent = "用 V / B / N 射擊！";
      }, 450);
    }
  }

  function updateHUD() {
    timeText.textContent = timeLeft;
    timerBox.classList.toggle("urgent", timeLeft <= 5 && timeLeft > 0);
    scoreText.textContent = score;
    comboText.textContent = combo;
  }

  function startGame() {
    ensureAudio();
    isPlaying = true;
    isPaused = false;
    isStunned = false;
    timeLeft = INITIAL_SECONDS;
    totalElapsed = 0;
    score = 0;
    combo = 0;
    maxCombo = 0;
    particles = [];
    floatTexts = [];
    bannerTip.textContent = "用 V / B / N 射擊！";

    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    endOverlay.classList.add("hidden");

    initQueue();
    updateHUD();

    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!isPlaying || isPaused) return;
      timeLeft--;
      totalElapsed++;
      if (timeLeft <= 5 && timeLeft > 0) playTick();
      updateHUD();
      if (timeLeft <= 0) {
        endGame();
      }
    }, 1000);
  }

  function togglePause() {
    if (!isPlaying) return;
    isPaused = !isPaused;
    pauseOverlay.classList.toggle("hidden", !isPaused);
  }

  function endGame() {
    isPlaying = false;
    clearInterval(timerInterval);
    const isNew = saveScore(score);
    if (isNew && score > 0) playVictory();

    const cps = totalElapsed > 0 ? score / totalElapsed : 0;
    finalScore.textContent = score;
    finalCps.textContent = `${cps.toFixed(1)}/s`;
    finalCombo.textContent = maxCombo;
    newRecBadge.classList.toggle("hidden", !(isNew && score > 0));
    renderBoard(endBoard);
    renderBoard(startBoard);
    endOverlay.classList.remove("hidden");
  }

  // 事件綁定：鍵盤 V / B / N
  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === "v") triggerShoot(0);
    else if (key === "b") triggerShoot(1);
    else if (key === "n") triggerShoot(2);
    else if (key === "p" || key === "escape") togglePause();
  });

  // 點擊／觸控底部三顆按鈕
  [0, 1, 2].forEach((lane) => {
    document.getElementById(`btn${lane}`).addEventListener("pointerdown", (e) => {
      e.preventDefault();
      triggerShoot(lane);
    });
  });

  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  restartFromPauseBtn.addEventListener("click", startGame);
  pauseBtn.addEventListener("click", togglePause);
  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  // 粒子與浮動文字渲染迴圈
  function renderFX() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35;
      p.life -= 0.04;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = p.life;
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      fxCtx.fill();
    }

    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.y += ft.vy;
      ft.life -= 0.022;
      if (ft.life <= 0) {
        floatTexts.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = ft.life;
      fxCtx.font = "900 24px 'Microsoft JhengHei', sans-serif";
      fxCtx.textAlign = "center";
      fxCtx.strokeStyle = "#111";
      fxCtx.lineWidth = 5;
      fxCtx.strokeText(ft.text, ft.x, ft.y);
      fxCtx.fillStyle = ft.color;
      fxCtx.fillText(ft.text, ft.x, ft.y);
    }

    fxCtx.globalAlpha = 1;
    requestAnimationFrame(renderFX);
  }

  renderBoard(startBoard);
  renderFX();
})();
