// draw 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { ac, burst, ctx, games, noise, panOf, pointers, popup, sfx, speak, tone } = K;

  const PEN_COLORS = ["rainbow", "#ff5d73", "#ffd166", "#80ed99", "#4cc9f0", "#c77dff", "#ffffff"];

  const PEN_SIZES = [8, 16, 28];

  games.draw = {
    bg: "#10131f", camAlpha: 0.45, manual: true, noTimer: true, noCursor: true,
    hud() { return ""; },
    scoreText() { return "🎨 그림 그리기"; },
    init() {
      this.layer = document.createElement("canvas"); this.layer.width = K.W; this.layer.height = K.H; this.lctx = this.layer.getContext("2d");
      this.color = "rainbow"; this.eraser = false; this.sizeI = 1; this.hue = 0; this.lastCol = "#fff";
      this.down = [false, false]; this.lastPt = [null, null]; this.upT = [99, 99]; this.dwell = {}; this.fired = {}; this.t = 0;
      this.items = [...PEN_COLORS.map((c) => ({ k: "color", c })), { k: "eraser" }, { k: "size" }, { k: "clear" }, { k: "save" }];
      ac();                                                         // 그릴 때 소리: 높이(y)=음, 좌우(x)=소리 방향
      const o = K.actx.createOscillator(), g = K.actx.createGain(), p = K.actx.createStereoPanner();
      o.type = "triangle"; g.gain.value = 0; o.connect(g).connect(p).connect(K.master); o.start();
      this.syn = { o, g, p };
    },
    exit() { try { this.syn.g.gain.value = 0; this.syn.o.stop(); } catch {} },
    rects() {
      const n = this.items.length, s = Math.min(58, (K.W - 24) / (n + 0.6)), gap = Math.max(6, s * 0.12);
      return { s, gap, y: 26, x0: (K.W - (n * (s + gap) - gap)) / 2 };
    },
    pick(i) {
      const it = this.items[i], t = ac().currentTime;
      if (it.k === "color") { this.color = it.c; this.eraser = false; tone(880, t, 0.1, "triangle", 0.12); }
      else if (it.k === "eraser") { this.eraser = !this.eraser; tone(520, t, 0.1, "triangle", 0.12); }
      else if (it.k === "size") { this.sizeI = (this.sizeI + 1) % PEN_SIZES.length; tone(660, t, 0.1, "triangle", 0.12); }
      else if (it.k === "clear") { this.lctx.clearRect(0, 0, this.layer.width, this.layer.height); noise(t, 0.5, 0.25, 800); tone(300, t, 0.4, "sine", 0.15, 80); }
      else if (it.k === "save") this.save();
    },
    save() {
      const c = document.createElement("canvas"); c.width = this.layer.width; c.height = this.layer.height;
      const x = c.getContext("2d"); x.fillStyle = "#10131f"; x.fillRect(0, 0, c.width, c.height); x.drawImage(this.layer, 0, 0);
      c.toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "허공그림.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
      popup(K.W / 2, K.H * 0.3, "저장했어요! 💾", "#ffd166"); sfx.start(); speak("저장했어요!");
    },
    update(dt) {
      this.t += dt;
      if (this.layer.width !== K.W || this.layer.height !== K.H) {      // 창 크기가 바뀌면 그림 유지
        const old = this.layer; this.layer = document.createElement("canvas"); this.layer.width = K.W; this.layer.height = K.H;
        this.lctx = this.layer.getContext("2d"); this.lctx.drawImage(old, 0, 0, K.W, K.H);
      }
      const { s, gap, y, x0 } = this.rects(), uiBottom = y + s + 10;
      // 메뉴: 손을 올려 두면 선택 (선택 감도 넉넉하게 보장)
      this.items.forEach((_, i) => {
        const bx = x0 + i * (s + gap), m = 12 + K.reach * 0.35;
        const on = pointers.some((p) => p.x > bx - m && p.x < bx + s + m && p.y > y - m && p.y < y + s + m);
        if (on) { this.dwell[i] = (this.dwell[i] || 0) + dt; if (this.dwell[i] >= 0.6 && !this.fired[i]) { this.fired[i] = true; this.pick(i); } }
        else { this.dwell[i] = 0; this.fired[i] = false; }
      });
      // 그리기 및 지우기
      const size = PEN_SIZES[this.sizeI], c = this.lctx;
      pointers.forEach((p, i) => {
        const isEraserMotion = this.eraser || !!p.openPalm;
        const pen = !p.fist && p.y > uiBottom;                       // 주먹이거나 메뉴 위면 안 그림
        if (pen) {
          // 펜이 잠깐(0.2초) 떨어졌다 다시 닿으면 이전 점에서 이어 그림 → 순간 끊김 방지
          const lp = this.lastPt[i];
          const join = !this.down[i] && lp && this.upT[i] < 0.2 && Math.hypot(p.x - lp.x, p.y - lp.y) < Math.min(K.W, K.H) * 0.3;
          const from = this.down[i] ? { x: p.px, y: p.py } : join ? lp : { x: p.x, y: p.y };
          const speed = join ? Math.hypot(p.x - lp.x, p.y - lp.y) : p.speed;
          c.lineCap = "round"; c.lineJoin = "round";
          if (isEraserMotion) {
            c.globalCompositeOperation = "destination-out";
            c.shadowBlur = 0;
            c.lineWidth = size * 3.8;                                // 손 쫙 펴기 지우개: 시원하고 넉넉한 지우개 반경
            c.strokeStyle = "#000";
          } else {
            let col = this.color;
            if (col === "rainbow") { this.hue = (this.hue + speed * 0.5 + 0.5) % 360; col = `hsl(${this.hue}, 100%, 60%)`; }
            this.lastCol = col; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = size * 1.2;
            c.lineWidth = size * (1.15 - Math.min(speed / 60, 0.5));
          }
          c.beginPath(); c.moveTo(from.x, from.y); c.lineTo(p.x + 0.01, p.y); c.stroke();
          c.shadowBlur = 0; c.globalCompositeOperation = "source-over";
          if (!isEraserMotion && speed > 3 && Math.random() < 0.35) burst(p.x, p.y, this.lastCol, 2);
        }
        if (pen) { this.lastPt[i] = { x: p.x, y: p.y }; this.upT[i] = 0; } else this.upT[i] += dt;
        this.down[i] = pen;
      });
      for (let i = pointers.length; i < 2; i++) { this.down[i] = false; this.upT[i] += dt; }
      const now = K.actx.currentTime, k = pointers.findIndex((_, i) => this.down[i]), lead = pointers[k];
      if (lead) {
        const idx = Math.max(0, Math.min(9, Math.floor((1 - lead.y / K.H) * 10)));
        const semi = [0, 2, 4, 7, 9][idx % 5] + 12 * Math.floor(idx / 5);
        this.syn.o.frequency.setTargetAtTime(261.63 * 2 ** (semi / 12), now, 0.03);
        this.syn.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, panOf(lead.x))), now, 0.03);
        const isLeadEraser = this.eraser || !!lead.openPalm;
        this.syn.g.gain.setTargetAtTime(isLeadEraser ? 0.02 : Math.min(0.14, 0.05 + lead.speed * 0.004), now, 0.05);
      } else this.syn.g.gain.setTargetAtTime(0, now, 0.08);
    },
    draw() {
      if (!this.layer) return;
      ctx.drawImage(this.layer, 0, 0, K.W, K.H);
      const { s, gap, y, x0 } = this.rects();
      this.items.forEach((it, i) => {
        const bx = x0 + i * (s + gap), cx = bx + s / 2, cy = y + s / 2;
        const sel = (it.k === "color" && !this.eraser && it.c === this.color) || (it.k === "eraser" && this.eraser);
        ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.beginPath(); ctx.roundRect(bx, y, s, s, 12); ctx.fill();
        ctx.lineWidth = sel ? 4 : 2; ctx.strokeStyle = sel ? "#ffd166" : "rgba(255,255,255,.35)"; ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `${s * 0.55}px serif`; ctx.fillStyle = "#fff";
        if (it.k === "color") {
          if (it.c === "rainbow") ctx.fillText("🌈", cx, cy + 2);
          else { ctx.fillStyle = it.c; ctx.beginPath(); ctx.arc(cx, cy, s * 0.3, 0, 7); ctx.fill(); }
        } else if (it.k === "eraser") ctx.fillText("🧽", cx, cy + 2);
        else if (it.k === "size") { ctx.beginPath(); ctx.arc(cx, cy, PEN_SIZES[this.sizeI] * 0.6 + 3, 0, 7); ctx.fill(); }
        else if (it.k === "clear") ctx.fillText("🗑️", cx, cy + 2);
        else if (it.k === "save") ctx.fillText("💾", cx, cy + 2);
        const d = this.dwell[i] || 0;                                  // 선택 진행 표시
        if (d > 0 && !this.fired[i]) { ctx.strokeStyle = "#7df9ff"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, s * 0.46, -Math.PI / 2, -Math.PI / 2 + (d / 0.6) * Math.PI * 2); ctx.stroke(); }
      });
      // 펜/지우개 커서 렌더링
      pointers.forEach((p, i) => {
        const isEraserMotion = this.eraser || !!p.openPalm;
        const r = isEraserMotion ? PEN_SIZES[this.sizeI] * 1.9 : (p.fist ? PEN_SIZES[this.sizeI] * 0.55 : PEN_SIZES[this.sizeI] * 0.75 + 4);
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7);
        if (isEraserMotion) {
          // 손을 쫙 폈을 때 지우개 원형 가이드 & 🧽 아이콘 표시
          ctx.setLineDash([6, 4]); ctx.strokeStyle = "#ff5d73"; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = "rgba(255, 93, 115, 0.16)"; ctx.fill();
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.font = `${Math.max(16, r * 0.85)}px serif`;
          ctx.fillText("🧽", p.x, p.y);
        } else if (p.fist) {
          ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
        } else if (this.down[i]) {
          ctx.fillStyle = this.lastCol; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.stroke();
        } else {
          ctx.setLineDash([6, 6]); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
        }
      });
      if (this.t < 9) {
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `800 ${Math.max(14, Math.min(K.W * 0.032, K.H * 0.045))}px sans-serif`;
        ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.fillStyle = "#ffd166";
        const t = "☝️ 검지 손가락: 그리기 | ✋ 손 쫙 펴기: 지우개 | ✊ 주먹: 펜 멈춤";
        ctx.strokeText(t, K.W / 2, K.H * 0.22); ctx.fillText(t, K.W / 2, K.H * 0.22);
      }
    },
  };
}
