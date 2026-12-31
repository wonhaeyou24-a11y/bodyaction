// brick 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, ac, award, burst, ctx, endGame, games, heartsText, panOf, pointers, popup, sfx, speak, tone, topHud } = K;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  games.brick = {
    bg: "#14213d", camAlpha: 0.45, manual: true, noCursor: true,
    init() { this.level = 1; this.lives = 3; this.px = K.W / 2; this.t = 0; this.newLevel(); this.resetBall(); },
    newLevel() { this.rows = Math.min(7, 3 + this.level); this.cols = 8; this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(1)); this.left = this.rows * this.cols; },
    pw() { return clamp(K.W * 0.24, 110, 260); },
    py() { return K.H * 0.9; },
    speed() { return Math.min(K.W, K.H) * (1.18 + 0.10 * this.level); }, // ⚡ 1.55배 쾌속 바운스로 짜릿한 타격 반응
    rect(r, c) { const m = K.W * 0.04, bw = (K.W - 2 * m) / this.cols, bh = Math.min(K.H * 0.045, 34); return { x: m + c * bw + 2, y: K.H * 0.16 + r * (bh + 4), w: bw - 4, h: bh }; },
    resetBall() { this.ball = { x: this.px, y: this.py() - 14, r: Math.max(9, Math.min(K.W, K.H) * 0.02), vx: 0, vy: 0, stuck: true, t: 0 }; },
    update(dt) {
      this.t += dt;
      const p = pointers[0], pw = this.pw(), py = this.py(), b = this.ball;
      if (p) this.px += (p.x - this.px) * Math.min(1, dt * 20);
      this.px = clamp(this.px, pw / 2, K.W - pw / 2);
      if (b.stuck) {
        b.x = this.px; b.y = py - b.r - 2; b.t += dt;
        if (b.t > 0.6) { const a = (Math.random() - 0.5) * 0.9, sp = this.speed(); b.vx = sp * Math.sin(a); b.vy = -sp * Math.cos(a); b.stuck = false; }
        return;
      }
      const N = 4;
      for (let s = 0; s < N; s++) {
        b.x += b.vx * dt / N; b.y += b.vy * dt / N;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } else if (b.x > K.W - b.r) { b.x = K.W - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
        if (b.vy > 0 && b.y + b.r >= py && b.y - b.r <= py + 16 && b.x >= this.px - pw / 2 - b.r && b.x <= this.px + pw / 2 + b.r) {   // 판에 맞음: 맞은 위치에 따라 각도가 달라짐
          const ang = clamp((b.x - this.px) / (pw / 2), -1, 1) * 1.0, sp = this.speed();
          b.vx = sp * Math.sin(ang); b.vy = -sp * Math.cos(ang); b.y = py - b.r;
          tone(300, ac().currentTime, 0.08, "square", 0.1, 200, panOf(b.x));
        }
        outer: for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
          if (!this.grid[r][c]) continue;
          const k = this.rect(r, c), cx = clamp(b.x, k.x, k.x + k.w), cy = clamp(b.y, k.y, k.y + k.h), dx = b.x - cx, dy = b.y - cy;
          if (dx * dx + dy * dy >= b.r * b.r) continue;
          this.grid[r][c] = 0; this.left--;
          if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx; else b.vy = -b.vy;
          const col = `hsl(${(r * 47 + 10) % 360} 85% 60%)`;
          award(k.x + k.w / 2, k.y, 1, col); burst(k.x + k.w / 2, k.y + k.h / 2, col, 10); sfx.pop(k.x + k.w / 2);
          break outer;
        }
      }
      if (b.y > K.H + b.r) {
        this.lives--; K.combo = 0; sfx.crash();
        if (this.lives <= 0) { endGame(); return; }
        speak("아쉬워요! 한 번 더!"); this.resetBall(); return;
      }
      if (this.left <= 0) {
        this.level++; K.score += 10; popup(K.W / 2, K.H * 0.45, "클리어! +10", "#ffd166"); speak("클리어! 다음 판!", true); sfx.levelUp();
        this.newLevel(); this.resetBall();
      }
    },
    draw() {
      if (!this.grid) return;
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
        if (!this.grid[r][c]) continue;
        const k = this.rect(r, c);
        const col = `hsl(${(r * 47 + 10) % 360} 85% 60%)`;
        ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(k.x, k.y, k.w, k.h, 6); ctx.fill();
        // 상단 젤리 하이라이트
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.roundRect(k.x + 2, k.y + 2, k.w - 4, k.h * 0.45, 4); ctx.fill();
      }
      const pw = this.pw(), py = this.py(), b = this.ball;
      Art.drawBrickPaddle(this.px, py, pw, b);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "32px serif"; ctx.fillStyle = "#fff"; ctx.fillText(heartsText(this.lives), K.W / 2, 104);
      if (this.t < 7) topHud("손을 좌우로 움직여 공을 튕겨요!", K.H * 0.6);
    },
  };
}
