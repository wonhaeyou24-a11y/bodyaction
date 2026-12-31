// crun 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { CRUN, ac, addShake, award, bodyHint, burst, ckeys, createRun, ctx, drawCharacter, drawEquippedCostumesOnBody, endGame, games, getBody, heartsLine, hintText, jumpSample, kbEdge, newJumpState, newLaneState, popup, sfx, skeletonFromBody, speak, staticLayer, stepJump, stepLane, stepRun, tone, triggerWaveBanner } = K;

  function drawBodyRunner(ctx, ux, hipY, feetY, u, run, t) {
    ctx.save();
    // 1. 발 아래 사이버 펄스 그림자 패드
    const padW = u * (1.2 - run.y * 0.4);
    const padH = u * 0.18;
    const shadowG = ctx.createRadialGradient(ux, K.H * 0.9 + 4, 2, ux, K.H * 0.9 + 4, Math.max(10, padW));
    shadowG.addColorStop(0, "rgba(0, 210, 255, 0.45)");
    shadowG.addColorStop(0.7, "rgba(0, 210, 255, 0.15)");
    shadowG.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shadowG;
    ctx.beginPath();
    ctx.ellipse(ux, K.H * 0.9 + 4, padW, padH, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 점프 시 부스터 이펙트
    if (run.y > 0.08) {
      ctx.save();
      ctx.fillStyle = "#ffb800";
      ctx.shadowColor = "#ff5500";
      ctx.shadowBlur = 14;
      for (const sx of [-u * 0.3, u * 0.3]) {
        ctx.beginPath();
        ctx.moveTo(ux + sx - 8, feetY);
        ctx.lineTo(ux + sx + 8, feetY);
        ctx.lineTo(ux + sx, feetY + 28 * run.y + Math.sin(t * 24) * 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 웅크리기(슬라이드) 시 사이버 슬라이딩 쉴드 이펙트
    if (run.duck) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 255, 200, 0.85)";
      ctx.lineWidth = 3.5;
      ctx.shadowColor = "#00ffcc";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(ux, feetY - u * 0.5, u * 1.15, u * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. 🤖 탈출런 주인공: 우리만의 귀여운 로봇 '볼트(Bolt)' 캐릭터 렌더링!
    const tilt = Math.max(-0.25, Math.min(0.25, (run.laneX - run.lane) * 0.4));
    ctx.translate(ux, hipY);
    ctx.rotate(tilt);

    // 달리기 애니메이션 사이클
    const runFreq = 12;
    const legCycle = Math.sin(t * runFreq);
    const armCycle = Math.cos(t * runFreq);

    const duckScale = run.duck ? 0.62 : 1.0;
    const charU = u * 1.05 * duckScale;

    // 볼트(Bolt) 캐릭터용 정밀 3D 뼈대(sk) 구축
    const headPos = [0, -charU * 1.55];
    const neckPos = [0, -charU * 1.12];
    const chestPos = [0, -charU * 0.95];
    const hipMid = [0, 0];
    const ls = [-charU * 0.34, -charU * 0.95];
    const rs = [charU * 0.34, -charU * 0.95];
    const le = [-charU * 0.44, -charU * 0.5 + armCycle * charU * 0.18];
    const re = [charU * 0.44, -charU * 0.5 - armCycle * charU * 0.18];
    const lw = [-charU * 0.50, -charU * 0.1 + armCycle * charU * 0.35];
    const rw = [charU * 0.50, -charU * 0.1 - armCycle * charU * 0.35];
    const lh = [-charU * 0.20, 0];
    const rh = [charU * 0.20, 0];
    const lk = [-charU * 0.24, charU * 0.65 + (run.duck ? 0 : legCycle * charU * 0.22)];
    const rk = [charU * 0.24, charU * 0.65 - (run.duck ? 0 : legCycle * charU * 0.22)];
    const la = [-charU * 0.26, charU * 1.45 + (run.duck ? -charU * 0.35 : legCycle * charU * 0.32)];
    const ra = [charU * 0.26, charU * 1.45 - (run.duck ? -charU * 0.35 : legCycle * charU * 0.32)];

    const boltSk = {
      u: charU,
      head: headPos,
      neck: neckPos,
      ls, rs, le, re, lw, rw,
      lh, rh, lk, rk, la, ra,
      hipMid,
      est: { hips: false, legs: false, arms: false, head: false }
    };

    try {
      drawCharacter(ctx, "bolt", boltSk, { t, mood: run.lives > 1 ? "happy" : "normal", shadow: false });
    } catch (err) {
      console.warn("볼트 캐릭터 렌더링 예외:", err);
    }

    // 5. 플레이어 커스튬 파츠 도킹 (모자/가면/오라 등)
    const runnerSkel = new Array(33).fill(null);
    runnerSkel[0] = { x: headPos[0], y: headPos[1] };
    runnerSkel[11] = { x: ls[0], y: ls[1] };
    runnerSkel[12] = { x: rs[0], y: rs[1] };
    runnerSkel[15] = { x: lw[0], y: lw[1] };
    runnerSkel[16] = { x: rw[0], y: rw[1] };
    runnerSkel[23] = { x: lh[0], y: lh[1] };
    runnerSkel[24] = { x: rh[0], y: rh[1] };
    runnerSkel[27] = { x: la[0], y: la[1] };
    runnerSkel[28] = { x: ra[0], y: ra[1] };

    try {
      drawEquippedCostumesOnBody(ctx, runnerSkel, [{ x: lw[0], y: lw[1] }, { x: rw[0], y: rw[1] }], false);
    } catch (err) {}

    ctx.restore();
  }

  games.crun = {
    bg: "#0b0b22", camAlpha: 0.32, camPip: true, noCostume: false, body: true, noCursor: true, manual: true,
    init() {
      this.run = createRun({ rng: K.rng });
      this.ls = newLaneState();
      this.js = newJumpState();
      this.jumpBufUntil = 0;
      this.t = 0;
      this.flash = 0;
      this.kp = {};
      this.kbLane = null;
      this.kbT = -1e9;
      this.dist10 = 0;
      this.milestone = 0;
      this.src = "body";
      // 🌟 진행형 스테이지 페이즈 & 서프라이즈 이벤트 시스템
      this.stagePhase = 1;
      this.event = null;
      this.eventTimer = 0;
      this.nextEventT = 11;
      this.goldRushSpawnT = 0;
    },
    result() { return ` · ${Math.round(this.run.dist)}m · 코인 ${this.run.coinCount} · 맞은 횟수 ${this.run.hits}`; },
    warmup(dt) {
      this.t += dt;
      const now = performance.now(), run = this.run;
      let lane = run.lane, jump = false, duck = false;
      const b = !K.useMouse ? getBody() : null, sk = b ? skeletonFromBody(b) : null;
      if (sk) {
        const sw = Math.hypot(sk.rs[0] - sk.ls[0], sk.rs[1] - sk.ls[1]) || 80;
        lane = stepLane(this.ls, ((sk.ls[0] + sk.rs[0]) / 2) / sw, dt, (((K.bodyTracks[11]?.vx ?? 0) + (K.bodyTracks[12]?.vx ?? 0)) / 2) * 1000 / sw) + 1;
        const sm = jumpSample(b);
        if (sm) {
          const r = stepJump(this.js, sm, dt, now);
          jump = r.jump; duck = r.duck;
        }
      }
      // ⚡ 레디타임 5초 동안에도 내 몸 움직임에 맞춰 캐릭터가 좌우 이동·점프·슬라이딩 즉각 반응!
      stepRun(run, { lane, jump, duck }, dt, 0.35);
    },
    update(dt) {
      try {
        this.t += dt; this.flash = Math.max(0, this.flash - dt * 2.2);
        const now = performance.now(), run = this.run;

        // 1. 🏁 진행형 스테이지 페이즈 진화 (0~100m: Phase 1 네온 시티, 100~250m: Phase 2 하이퍼 터널, 250m+: Phase 3 카오스 매트릭스)
        if (run.dist >= 250) { this.stagePhase = 3; }
        else if (run.dist >= 100) { this.stagePhase = 2; }
        else { this.stagePhase = 1; }

        // 2. 🎲 서프라이즈 이벤트 스케줄러 (골드로드 피버 & 터보 오버드라이브)
        this.nextEventT -= dt;
        if (this.nextEventT <= 0 && !this.event) {
          const evTypes = ["goldRoad", "turbo"];
          this.event = evTypes[Math.floor(Math.random() * evTypes.length)];
          if (this.event === "goldRoad") {
            this.eventTimer = 6.5;
            triggerWaveBanner("🌟 GOLD ROAD FEVER!", "모든 길에 황금 코인이 쏟아집니다! 온몸으로 쓸어담으세요!", true);
            sfx.feverStart?.();
          } else if (this.event === "turbo") {
            this.eventTimer = 7.0;
            triggerWaveBanner("⚡ TURBO OVERDRIVE!", "광속 질주 가속! 무적 파괴 보너스 발동!", false);
            sfx.levelUp?.();
          }
          this.nextEventT = 16 + Math.random() * 6;
        }
        if (this.event) {
          this.eventTimer -= dt;
          if (this.eventTimer <= 0) this.event = null;
        }

        // 골드로드 피버 중에는 모든 레인(0, 1, 2)에 코인 폭풍 스폰!
        if (this.event === "goldRoad") {
          this.goldRushSpawnT = (this.goldRushSpawnT || 0) - dt;
          if (this.goldRushSpawnT <= 0) {
            this.goldRushSpawnT = 0.22;
            for (let l = 0; l < 3; l++) {
              run.coins.push({ lane: l, d: CRUN.D_MAX, got: false, h: 0.25 });
            }
          }
        }

        // 키보드 (마우스 모드 · 보조)
        let jump = false, duck = false;
        if (kbEdge(this.kp, "arrowleft") || kbEdge(this.kp, "a")) { this.kbLane = Math.max(0, (this.kbLane ?? run.lane) - 1); this.kbT = now; }
        if (kbEdge(this.kp, "arrowright") || kbEdge(this.kp, "d")) { this.kbLane = Math.min(2, (this.kbLane ?? run.lane) + 1); this.kbT = now; }
        if (kbEdge(this.kp, " ") || kbEdge(this.kp, "arrowup") || kbEdge(this.kp, "w")) { jump = true; this.kbT = now; }
        if (ckeys.has("arrowdown") || ckeys.has("s")) { duck = true; this.kbT = now; }
        const kbOn = K.useMouse || now - this.kbT < 800;

        // 몸 입력: 길 = lane.js (몸 중심/어깨너비), 점프·웅크리기 = jump.js
        let lane = run.lane, bodyJump = false, bodyDuck = false;
        const b = !K.useMouse ? getBody() : null, sk = b ? skeletonFromBody(b) : null;
        if (sk) {
          const sw = Math.max(50, Math.hypot(sk.rs[0] - sk.ls[0], sk.rs[1] - sk.ls[1]) || 80);
          lane = stepLane(this.ls, ((sk.ls[0] + sk.rs[0]) / 2) / sw, dt, (((K.bodyTracks[11]?.vx ?? 0) + (K.bodyTracks[12]?.vx ?? 0)) / 2) * 1000 / sw) + 1;
          const sm = jumpSample(b); if (sm) { const r = stepJump(this.js, sm, dt, now); bodyJump = r.jump; bodyDuck = r.duck; }
        }
        if (kbOn) { if (this.kbLane != null) lane = this.kbLane; } else { jump = bodyJump; duck = bodyDuck; }
        // 점프 입력 보관(0.2초): 착지 직전이나 슬라이딩 끝나기 직전에 뛰어도 곧바로 뛰어요 (캐릭터가 공중/앉기 중이면 점프가 그냥 사라지던 문제)
        if (jump) this.jumpBufUntil = now + 200;
        if (this.jumpBufUntil > now && !run.air && !run.ducking) { jump = true; this.jumpBufUntil = 0; } else if (run.air || run.ducking) jump = false;

        // 터보 이벤트 시 속도 1.35배 가속
        let speedMul = (K.currentWave === 3 ? 1.1 : K.currentWave === 2 ? 1.05 : 1);
        if (this.event === "turbo") speedMul *= 1.35;

        const ev = stepRun(run, { lane, jump, duck }, dt, speedMul);
        const px = K.W / 2 + (run.laneX - 1) * K.W * 0.2, py = K.H * 0.55;

        for (const e of ev) {
          if (e.type === "jump") { tone(480, ac().currentTime, 0.14, "triangle", 0.16, 900); burst(px, K.H * 0.9, "#00d2ff", 10); }
          else if (e.type === "coin") { award(px, py - 40, this.event === "goldRoad" ? 2 : 1, "#ffd166"); sfx.pop(px, true); }
          else if (e.type === "pass") {
            // ⚡ [Near-Miss] 아슬아슬하게 점프/슬라이딩/레인 비켜서 통과 시 쾌감 보너스!
            const isNear = (e.obs === "low" && run.y < 0.65) || (e.obs === "high" && run.ducking) || (e.obs === "wall" && Math.abs(run.laneX - e.lane) < 1.25);
            if (isNear) {
              award(px, py - 60, e.obs === "wall" ? 4 : 5, "#00ffff");
              popup(px, py - 95, "⚡ NEAR MISS! +5", "#00ffff");
              sfx.nearMiss?.(px);
              addShake?.(0.12, 4);
            } else {
              award(px, py - 60, e.obs === "wall" ? 2 : 3, "#7df9ff");
            }
          }
          else if (e.type === "hit") {
            if (this.event === "turbo") {
              // 🚀 터보 오버드라이브 중에는 장애물 무적 돌파 & 파괴 보너스!
              run.lives = Math.min(CRUN.LIVES, run.lives + 1); // 깎인 목숨 복구
              award(px, py - 40, 5, "#ff0055");
              popup(px, py - 65, "💥 SMASH! +5", "#ff0055");
              burst(px, py, "#ff0055", 16);
              addShake?.(0.14, 6);
              sfx.pop(px, true);
            } else {
              K.combo = 0; this.flash = 1; sfx.crash(); addShake?.(0.18, 8);
              popup(px, py - 40, "쾅! 💥", "#ff6b6b");
              if (run.lives === 1) speak("한 번 더 맞으면 끝이에요!");
              else if (run.lives > 1) speak("앗, 조심!");
            }
          }
          else if (e.type === "life") { popup(px, py - 80, "❤️ 목숨 회복!", "#ff9ad5"); sfx.levelUp(); }
          else if (e.type === "over") { endGame(); return; }
        }

        const d10 = Math.floor(run.dist / 10);
        if (d10 > this.dist10) { K.score += d10 - this.dist10; this.dist10 = d10; }

        // 100m 단위 마일스톤 돌파
        const curMile = Math.floor(run.dist / 100);
        if (curMile > this.milestone) {
          this.milestone = curMile;
          popup(K.W / 2, K.H * 0.32, `🚩 ${this.milestone * 100}m 돌파!`, "#ffd166");
          sfx.levelUp();
          addShake?.(0.1, 3);
        }
      } catch (err) {
        console.warn("crun update err:", err);
      }
    },
    draw() {
      const run = this.run; if (!run) return;
      const hz = K.H * 0.26, gy = K.H * 0.93, laneSp = K.W * 0.2, S = (d) => 1 / (1 + d * 0.075), X = (lane, d) => K.W / 2 + (lane - 1) * laneSp * S(d), Y = (d) => hz + (gy - hz) * S(d);
      
      // 🎨 페이즈별 테마 색상 설정
      const isP3 = this.stagePhase === 3;
      const isP2 = this.stagePhase === 2;
      const laneCol = isP3 ? "rgba(255,215,0,.55)" : isP2 ? "rgba(255,0,128,.55)" : "rgba(125,249,255,.45)";
      const postCol1 = isP3 ? "#ffd700" : isP2 ? "#ff007f" : "#00d2ff";
      const postCol2 = isP3 ? "#a855f7" : isP2 ? "#ff7700" : "#ff3377";

      // 하늘 + 멀리 보이는 도시 + 바닥색: 안 변하는 그림이라 한 번만 그려 두고 매 프레임 한 장으로 찍어요
      const bgLayerName = `crun_p${this.stagePhase}`;
      ctx.drawImage(staticLayer(bgLayerName, (c) => {
        const sky = c.createLinearGradient(0, 0, 0, hz);
        if (isP3) { sky.addColorStop(0, "#19082b"); sky.addColorStop(1, "#4c1d95"); }
        else if (isP2) { sky.addColorStop(0, "#200516"); sky.addColorStop(1, "#831843"); }
        else { sky.addColorStop(0, "#0b0b22"); sky.addColorStop(1, "#5a2a8a"); }
        c.fillStyle = sky; c.fillRect(0, 0, K.W, hz + 1);
        c.fillStyle = isP3 ? "rgba(50,15,80,.85)" : isP2 ? "rgba(60,10,40,.85)" : "rgba(20,8,50,.85)";
        for (let i = 0; i < 16; i++) { const bw = K.W / 14, bh = K.H * (0.05 + 0.07 * ((i * 37) % 7) / 7); c.fillRect(i * bw - 20, hz - bh, bw - 6, bh); }
        const floor = c.createLinearGradient(0, hz, 0, K.H);
        if (isP3) { floor.addColorStop(0, "#3b1260"); floor.addColorStop(1, "#180628"); }
        else if (isP2) { floor.addColorStop(0, "#4a0e2e"); floor.addColorStop(1, "#1c0512"); }
        else { floor.addColorStop(0, "#2a1450"); floor.addColorStop(1, "#120a2c"); }
        c.fillStyle = floor; c.fillRect(0, hz, K.W, K.H - hz);
      }), 0, 0, K.W, K.H);

      // 길(레인) 선 + 흘러가는 점선
      ctx.strokeStyle = laneCol; ctx.lineWidth = 2.5;
      for (const off of [-1.5, -0.5, 0.5, 1.5]) { ctx.beginPath(); ctx.moveTo(K.W / 2 + off * laneSp * S(CRUN.D_MAX + 20), Y(CRUN.D_MAX + 20)); ctx.lineTo(K.W / 2 + off * laneSp * S(-3), Y(-3)); ctx.stroke(); }
      ctx.strokeStyle = this.event === "goldRoad" ? "rgba(255,215,0,.7)" : "rgba(255,255,255,.28)"; ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const d = i * 5 - (run.dist % 5); if (d < 0) continue; for (const k of [0.5, 1.5]) { const s1 = S(d), s2 = S(d + 1.6); ctx.beginPath(); ctx.moveTo(K.W / 2 + (k - 1) * laneSp * s1, hz + (gy - hz) * s1); ctx.lineTo(K.W / 2 + (k - 1) * laneSp * s2, hz + (gy - hz) * s2); ctx.stroke(); } }
      
      // 길가의 네온 기둥
      for (let i = 0; i < 9; i++) { const d = i * 8 - (run.dist % 8); if (d < 0.5) continue; for (const sgn of [-1, 1]) { const s = S(d), x = K.W / 2 + sgn * laneSp * 2.0 * s, y = hz + (gy - hz) * s; ctx.fillStyle = sgn < 0 ? postCol1 : postCol2; ctx.fillRect(x - 3 * s, y - K.H * 0.26 * s, 6 * s, K.H * 0.26 * s); ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(x, y - K.H * 0.26 * s, 14 * s, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } }
      
      // 코인 + 장애물 (먼 것부터)
      for (const c of run.coins) { if (c.d > CRUN.D_MAX || c.d < -1) continue; const s = S(Math.max(c.d, 0)), x = X(c.lane, Math.max(c.d, 0)), y = Y(Math.max(c.d, 0)) - (0.2 + c.h) * K.H * 0.14 * s; ctx.fillStyle = "#ffd166"; ctx.strokeStyle = "#a86b00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 * s + 3, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.arc(x - 4 * s, y - 4 * s, 4 * s + 1, 0, 7); ctx.fill(); }
      for (const o of [...run.obs].sort((a, b) => b.d - a.d)) { if (o.d > CRUN.D_MAX) continue; const d = Math.max(o.d, -0.5), s = S(d), x = X(o.lane, d), yb = Y(d), w = laneSp * 0.8 * s; drawCrunObstacle(o.type, x, yb, w, s, o.d < 14 ? 1 : 0.85); }
      
      // ⚡ [순수 몸게임 러너] 플레이어 실제 신체 & 커스튬 기반 네온 러너 렌더링
      const u = K.H * 0.122, ux = K.W / 2 + (run.laneX - 1) * laneSp, feetY = K.H * 0.9 - run.y * K.H * 0.14, hipY = feetY - 1.72 * u;
      ctx.save();
      if (run.inv > 0 && Math.floor(this.t * 14) % 2) ctx.globalAlpha = 0.4;
      // 터보 이벤트 중 잔상 효과
      if (this.event === "turbo") {
        ctx.save();
        ctx.globalAlpha = 0.35;
        drawBodyRunner(ctx, ux - 18, hipY, feetY, u, run, this.t - 0.05);
        drawBodyRunner(ctx, ux + 18, hipY, feetY, u, run, this.t - 0.05);
        ctx.restore();
      }
      drawBodyRunner(ctx, ux, hipY, feetY, u, run, this.t);
      ctx.restore();

      // 점선 위험 표시는 생략, 안내/상태
      heartsLine(run.lives, CRUN.LIVES);
      ctx.save(); ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.font = "900 22px sans-serif"; ctx.fillStyle = "#fff"; ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.6)";
      const phaseLabel = isP3 ? "PHASE 3 • CHAOS VORTEX ☄️" : isP2 ? "PHASE 2 • HYPER TUNNEL 🔥" : "PHASE 1 • CYBER CITY 🌆";
      const dm = `🏃 ${Math.round(run.dist)}m   🪙 ${run.coinCount}   [${phaseLabel}]`; ctx.strokeText(dm, 16, K.H * 0.2); ctx.fillText(dm, 16, K.H * 0.2); ctx.restore();

      // 🌟 서프라이즈 이벤트 HUD 배지
      if (this.event) {
        ctx.save();
        const badgeText = this.event === "goldRoad" ? `🌟 GOLD ROAD FEVER (${Math.ceil(this.eventTimer)}s)` : `⚡ TURBO OVERDRIVE (${Math.ceil(this.eventTimer)}s)`;
        const badgeCol = this.event === "goldRoad" ? "#ffd700" : "#ff007f";
        ctx.font = "900 19px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const bw = ctx.measureText(badgeText).width + 36;
        ctx.fillStyle = "rgba(10, 10, 25, 0.82)";
        ctx.strokeStyle = badgeCol;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(K.W / 2 - bw / 2, K.H * 0.14, bw, 34, 17);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = badgeCol;
        ctx.fillText(badgeText, K.W / 2, K.H * 0.14 + 17);
        ctx.restore();
      }

      if (this.flash > 0) { ctx.fillStyle = `rgba(255,50,50,${this.flash * 0.35})`; ctx.fillRect(0, 0, K.W, K.H); }
      hintText(K.useMouse ? "← → 길 바꾸기 · Space 점프 · ↓ 웅크리기" : "몸을 옆으로 기울여 길 바꾸기 · 점프로 넘기 · 웅크려서 아래로!", K.H * 0.4, 9, this.t);
      bodyHint();
    },
  };

  function drawCrunObstacle(type, x, yb, w, s, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineJoin = "round"; const lw = Math.max(1.5, 3 * s);
    if (type === "low") {                                    // 낮은 장애물 (점프)
      const h = K.H * 0.07 * (0.9 + CRUN.LOW_H) * s * 1.6; ctx.fillStyle = "#ffb703"; ctx.strokeStyle = "#3a2200"; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.roundRect(x - w * 0.45, yb - h, w * 0.9, h, 4 * s); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = "#2a1a00"; for (let i = -3; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x - w * 0.45 + i * w * 0.2, yb); ctx.lineTo(x - w * 0.45 + i * w * 0.2 + w * 0.1, yb); ctx.lineTo(x - w * 0.45 + i * w * 0.2 + w * 0.3, yb - h); ctx.lineTo(x - w * 0.45 + i * w * 0.2 + w * 0.2, yb - h); ctx.fill(); } ctx.restore();
    } else if (type === "high") {                            // 높은 장애물 (웅크려서 아래로)
      const ph = K.H * 0.34 * s, bh = K.H * 0.07 * s; ctx.fillStyle = "#6a6a88"; ctx.strokeStyle = "#1a1a2e"; ctx.lineWidth = lw;
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.roundRect(x + sg * w * 0.46 - w * 0.04, yb - ph, w * 0.08, ph, 2); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = "#ff4d5e"; ctx.beginPath(); ctx.roundRect(x - w * 0.5, yb - ph, w, bh, 3 * s); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = "#fff"; for (let i = -2; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x - w * 0.5 + i * w * 0.18, yb - ph + bh); ctx.lineTo(x - w * 0.5 + i * w * 0.18 + w * 0.09, yb - ph + bh); ctx.lineTo(x - w * 0.5 + i * w * 0.18 + w * 0.2, yb - ph); ctx.lineTo(x - w * 0.5 + i * w * 0.18 + w * 0.11, yb - ph); ctx.fill(); } ctx.restore();
    } else {                                                 // 벽 (길을 바꿔야 함)
      const h = K.H * 0.30 * s; const g = ctx.createLinearGradient(0, yb - h, 0, yb); g.addColorStop(0, "#9b5cff"); g.addColorStop(1, "#4a2a9a"); ctx.fillStyle = g; ctx.strokeStyle = "#1c1040"; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.roundRect(x - w * 0.46, yb - h, w * 0.92, h, 6 * s); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = `900 ${h * 0.5}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", x, yb - h * 0.5);
    }
    ctx.restore();
  }
}
