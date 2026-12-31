// pose 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { anglesOf, award, bodyHint, burst, bv, ctx, drawGhost, drawMascot, drawUserLimbs, easeOutBack, games, getBody, hintFor, lerpAngles, levelConfig, levelFor, matchPose, needsLegs, pickPose, popup, poseScore, sfx, speak, torsoLength, triggerWaveBanner } = K;

  const POSE_PRAISE = ["좋아요! 👍", "잘했어요! 🎉", "멋져요! ✨", "완벽해요! 💯"];

  games.pose = {
    bg: "#1f1147", camAlpha: 0.40, body: true, noCursor: true, manual: true,
    init() {
      this.level = 1; this.cfg = levelConfig(1); this.done = 0; this.streak = 0; this.lastId = null; this.pose = null;
      this.t = 0; this.trans = 1; this.happy = 0; this.ok = false; this.match = null; this.syncPct = 0; this.hint = null; this.hintT = 0; this.spoke = false;
      this.cur = anglesOf({ arms: [100, 100, 80, 80], legs: null }); this.from = this.cur; this.to = this.cur;
      this.next();
    },
    result() { return ` · 성공 ${this.done}번 · 레벨 ${this.level}`; },
    next() {
      const prevLevel = this.level;
      this.level = levelFor(this.done); this.cfg = levelConfig(this.level);
      this.pose = pickPose(this.level, this.lastId); this.lastId = this.pose.id;
      this.from = this.cur; this.to = anglesOf(this.pose); this.trans = 0;       // 캐릭터가 새 자세로 부드럽게 바뀜
      this.limit = this.cfg.time; this.left = this.limit; this.hold = 0; this.spoke = false; this.hint = null; this.hintT = 0.8;
      if (this.level > prevLevel) {
        triggerWaveBanner(`LEVEL ${this.level}`, `${this.cfg.name} · 더 어려운 자세가 나와요!`, false);
        sfx.levelUp(); speak([`레벨 ${this.level}!`, this.pose.name], true);
      } else speak(this.pose.name);
    },
    update(dt) {
      this.t += dt; this.happy = Math.max(0, this.happy - dt);
      this.trans = Math.min(1, this.trans + dt / 0.45);
      this.cur = lerpAngles(this.from, this.to, easeOutBack(this.trans));
      const body = getBody();
      let ok = false;
      if (K.useMouse) { ok = performance.now() - K.poseMatchKey < 1500; this.match = null; this.syncPct = ok ? 100 : 0; }
      else if (body) {
        this.match = matchPose(this.pose, this.level, body); ok = this.match.matched;
        this.syncPct = Math.round(this.syncPct * 0.6 + this.match.score * 100 * 0.4);       // 일치율(HUD): 부드럽게 변함
      } else { this.match = null; this.syncPct = 0; }
      this.ok = ok && this.trans >= 0.6;                  // 캐릭터가 자세를 바꾸는 중에는 판정하지 않음 (눈으로 확인할 시간)
      if (body || K.useMouse) this.left -= dt;              // 몸이 안 보이는 동안은 시간이 줄지 않아요
      this.hold = this.ok ? this.hold + dt : Math.max(0, this.hold - dt * 2);

      // 어디가 틀렸는지 안내 (0.4초마다 갱신). 시간이 절반 지났는데 가까워졌다면 음성으로도 한 번 알려 줌
      this.hintT -= dt;
      if (this.ok) this.hint = null;
      else if (this.hintT <= 0 && body && !K.useMouse) {
        this.hintT = 0.4; this.hint = hintFor(this.pose, this.level, body);
        if (this.hint && !this.spoke && this.left < this.limit * 0.5 && this.syncPct > 35) { this.spoke = true; speak(this.hint); }
      }

      if (this.hold >= this.cfg.hold) {
        this.done++; this.streak++;
        const pts = poseScore(this.level, this.left, this.streak);
        award(K.W / 2, K.H * 0.5, pts, "#80ed99");
        burst(K.W / 2, K.H * 0.5, "#80ed99", 30); burst(K.W / 2, K.H * 0.5, "#ffd166", 16); sfx.pop(K.W / 2, true);
        popup(K.W / 2, K.H * 0.4, this.streak >= 3 ? `${this.streak}연속! 🔥` : POSE_PRAISE[(Math.random() * POSE_PRAISE.length) | 0], "#ffd166");
        this.happy = 0.8; this.next();
      } else if (this.left <= 0) {
        this.streak = 0; K.combo = 0; popup(K.W / 2, K.H * 0.4, "아쉬워요 😅", "#ff9a9a"); sfx.chip(K.W / 2); this.next();
      }
    },
    draw() {
      if (!this.pose) return;
      const body = getBody(), legs = needsLegs(this.pose);
      // 1) 내 몸 위: 실물 1:1 홀로그램 가이드라인 + 사이버 타겟 링 + 마디별 전신 네온 스켈레톤
      if (body && bv(body, 11, 0.35) && bv(body, 12, 0.35)) {
        const u = torsoLength(body);
        drawGhost(ctx, this.to, { x: (body[11].x + body[12].x) / 2, y: (body[11].y + body[12].y) / 2 }, u, {
          body,
          legs,
          alpha: this.level >= 4 ? 0.65 : 0.85,
          t: this.t,
        });
      }
      drawUserLimbs(ctx, body, this.match, this.pose, { needLegs: legs });

      // 2) 캐릭터 안내판 (넓은 화면은 왼쪽, 좁은 화면은 위쪽 가운데)
      const side = K.W >= 900, s = Math.min(side ? K.W * 0.26 : K.W * 0.5, K.H * 0.42);
      const pw = s * 1.3, ph = s * 1.5 + 118, px = side ? Math.max(pw / 2 + 16, K.W * 0.15) : K.W / 2, py = side ? Math.max(120, K.H * 0.17) : 92;
      ctx.save();
      ctx.fillStyle = "rgba(14,6,36,.78)"; ctx.strokeStyle = this.ok ? "#00e676" : "rgba(125,249,255,.55)"; ctx.lineWidth = this.ok ? 5 : 3;
      ctx.beginPath(); ctx.roundRect(px - pw / 2, py, pw, ph, 22); ctx.fill(); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffd166"; ctx.font = `900 ${Math.max(13, s * 0.075)}px sans-serif`;
      ctx.fillText(`LEVEL ${this.level} · ${this.cfg.name}  ${"★".repeat(this.level)}${"☆".repeat(5 - this.level)}`, px, py + 20);
      drawMascot(ctx, this.cur, { x: px, y: py + 34, h: s * 1.28 }, { t: this.t, mood: this.ok || this.happy > 0 ? "happy" : "normal" });
      // 자세 이름 (길면 글자 크기를 줄여서 안내판 안에 맞춤)
      let fs = Math.max(15, s * 0.1); ctx.font = `900 ${fs}px sans-serif`;
      while (ctx.measureText(this.pose.name).width > pw - 16 && fs > 11) { fs -= 1; ctx.font = `900 ${fs}px sans-serif`; }
      ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.fillStyle = "#fff";
      const ny = py + 34 + s * 1.28 + 20;
      ctx.strokeText(this.pose.name, px, ny); ctx.fillText(this.pose.name, px, ny);
      // 남은 시간(노랑) / 자세 유지(초록) 막대 + 일치율
      const bw = pw - 36, bx = px - bw / 2, by = ny + 18;
      ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(bx, by, bw, 9); ctx.fillStyle = this.left < this.limit * 0.25 ? "#ff6b6b" : "#ffd166"; ctx.fillRect(bx, by, bw * Math.max(this.left, 0) / this.limit, 9);
      ctx.fillStyle = "rgba(255,255,255,.22)"; ctx.fillRect(bx, by + 15, bw, 9); ctx.fillStyle = "#00e676"; ctx.fillRect(bx, by + 15, bw * Math.min(this.hold / this.cfg.hold, 1), 9);
      ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.max(12, s * 0.07)}px sans-serif`; ctx.fillText(`일치 ${this.syncPct}%`, px, by + 42);
      ctx.restore();

      // 3) 어디를 고쳐야 하는지 한 줄 안내 (몸 근처 아래쪽 가운데)
      const msg = K.useMouse ? "(테스트: 스페이스/클릭 = 자세 맞추기)" : this.ok ? "좋아요! 그대로 유지!" : this.hint;
      if (msg) {
        ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `900 ${Math.max(18, Math.min(K.W * 0.034, 34))}px sans-serif`;
        ctx.lineWidth = 7; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.fillStyle = this.ok ? "#00e676" : "#ffd166";
        const mx = side ? Math.max(K.W * 0.58, px + pw / 2 + 200) : K.W / 2, my = K.H * 0.84;
        ctx.strokeText(msg, mx > K.W - 160 ? K.W / 2 : mx, my); ctx.fillText(msg, mx > K.W - 160 ? K.W / 2 : mx, my); ctx.restore();
      }
      bodyHint();
    },
  };
}
