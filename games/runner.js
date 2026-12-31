// runner 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, ac, award, bodyHint, burst, ctx, drawSkeleton, elapsed, endGame, games, getBody, heartsText, jumpSample, newJumpState, popup, sfx, speak, stepJump, tone, topHud, triggerWaveBanner } = K;

  games.runner = {
    bg: "#100624", camAlpha: 0.40, body: true, noCursor: true, manual: true,
    hs() { return Math.min(K.W, K.H) * 0.24; }, // 🚀 1.5배 대형화된 고품질 아스트로 러너 캐릭터
    gy() { return K.H * 0.78; },
    cx() { return K.W * 0.24; },

    init() {
      this.t = 0;
      this.phase = "run"; // ⚡ 캘리브레이션 대기 단계 없이 시작 즉시 즉각 반응!
      this.cal = 0;
      this.base = null;
      this.prevJump = false;
      this.js = newJumpState();
      this.lives = 3;
      this.inv = 0;
      this.flash = 0;
      this.obs = [];
      this.spawnT = 1.0;
      this.vy = 0;
      this.jy = 0;
      this.duck = false;
      K.rkJump = false;
      K.rkDuck = false;
      this.dist = 0;
      this.prevY = null;
      this.prevVUp = 0;
      this.lastJumpTime = 0;
      this.lastDuckTime = 0;
      this.lastStandUpTime = 0;
      this.isDuckingState = false;
      this.jumpBufferUntil = 0;

      // 🚀 아스트로 점프 러너 전용 파워업 & 통계 시스템
      this.boostTimer = 0; // 하이퍼 대시 무적 부스터 시간
      this.jumpCount = 0;
      this.duckCount = 0;
      this.coinsCollected = 0;
      this.event = null;
      this.eventTimer = 0;
      this.nextEventT = 11;
      this.milestone = 0;

      // 광속 스피드 라인 파티클 풀
      this.speedLines = [];
      for (let i = 0; i < 28; i++) {
        this.speedLines.push({
          x: Math.random() * K.W,
          y: K.H * (0.2 + Math.random() * 0.55),
          len: 60 + Math.random() * 120,
          spd: 900 + Math.random() * 700
        });
      }
    },

    sense(dt) { // 🚀 [NotebookLM 최적화] 점프 반동 웅크림과 앉기 완전 분리 + 복귀 시 점프 오작동 100% 차단 + 초저지연 반응
      let jump = K.rkJump, duck = K.rkDuck; K.rkJump = false;
      const b = !K.useMouse ? getBody() : null;
      const now = performance.now();

      if (!K.useMouse && b) {
        // 점프/앉기 판정은 jump.js 하나만 써요 (시험으로 검증된 엔진).
        const sm = jumpSample(b);
        if (sm) {
          const r = stepJump(this.js, sm, dt, now);
          duck = r.duck;
          if (r.jump && now - this.lastJumpTime > 220) {
            jump = true;
            this.lastJumpTime = now;
            duck = false; // 점프 발동 시 앉기 즉시 해제
          }
          this.seen = true;
        } else {
          this.seen = false;
        }
      }

      // ⚡ 시작 초기(0.55초) 슬라이딩 오작동 방지: 게임 시작 시 서는 동작 중 앉기 자세 오인 차단
      if (this.t < 0.55) {
        duck = false;
      }
      if (jump) {
        duck = false;
      }

      // ⚡ 선제 점프 입력 버퍼링: 캐릭터가 착지하기 전(180ms 이내)에 미리 뛰어도 착지 즉시 도약 발동!
      if (jump) {
        this.jumpBufferUntil = now + 180;
      }
      const shouldJump = jump || (this.jumpBufferUntil > now && this.jy <= 0);
      if (shouldJump && this.jy <= 0) {
        this.jumpBufferUntil = 0;
        duck = false;
      }

      return { jump: shouldJump, duck };
    },

    // 준비 시간: 내가 뛰고 앉는 대로 캐릭터가 점프·슬라이드해요 (장애물·점수·통계 없음)
    warmup(dt) {
      this.t += dt;
      const { jump, duck } = this.sense(dt), hs = this.hs(), g = K.H * 3.6, v0 = Math.sqrt(2 * g * hs * 1.10);
      if (jump && this.jy <= 0) {
        this.vy = v0;
        this.jumpBufferUntil = 0;
        this.duck = false;
        tone(480, ac().currentTime, 0.16, "triangle", 0.18, 950);
        burst(this.cx(), this.gy() - 8, "#00d2ff", 10);
      }
      this.jy += this.vy * dt; this.vy -= g * dt;
      if (this.jy <= 0) { this.jy = 0; this.vy = 0; }
      this.duck = !jump && duck && this.jy === 0;
      for (const line of this.speedLines) {
        line.x -= line.spd * 0.5 * dt;
        if (line.x < -line.len) { line.x = K.W + Math.random() * 80; line.y = K.H * (0.2 + Math.random() * 0.55); }
      }
    },

    update(dt) {
      try {
        this.t += dt;
        const { jump, duck } = this.sense(dt), e = elapsed(), hs = this.hs();

        // 🎲 서프라이즈 이벤트 스케줄러 (무중력 우주유영 & 추격 드론 레이저)
        this.nextEventT -= dt;
        if (this.nextEventT <= 0 && !this.event) {
          const evTypes = ["zeroG", "droneChase"];
          this.event = evTypes[Math.floor(Math.random() * evTypes.length)];
          if (this.event === "zeroG") {
            this.eventTimer = 7.0;
            triggerWaveBanner("🌌 ZERO-G SPACE FLOAT!", "무중력 구역 진입! 체공 시간이 2배로 증가합니다!", true);
            sfx.levelUp?.();
          } else if (this.event === "droneChase") {
            this.eventTimer = 6.5;
            triggerWaveBanner("⚠️ DRONE LASER CHASE!", "상공 추격 드론 출현! 연속 레이저 빔 회피!", false);
            sfx.incoming?.(K.W / 2);
          }
          this.nextEventT = 16 + Math.random() * 6;
        }
        if (this.event) {
          this.eventTimer -= dt;
          if (this.eventTimer <= 0) this.event = null;
        }

        // 부스터 타이머 갱신
        this.boostTimer = Math.max(0, this.boostTimer - dt);
        const isBoosting = this.boostTimer > 0;
        const isZeroG = this.event === "zeroG";

        // 🌌 무중력 상태 반영 점프 물리 (체공 시간 및 높이 2배)
        const g = isZeroG ? K.H * 1.8 : K.H * 4.2; // ⚡ 날렵하고 탄력적인 착지감
        const v0 = Math.sqrt(2 * g * hs * (isZeroG ? 1.45 : 1.10));
        if (jump && this.jy <= 0) {
          this.vy = v0;
          this.jumpCount++;
          this.jumpBufferUntil = 0;
          this.duck = false;
          tone(isZeroG ? 620 : 480, ac().currentTime, 0.16, "triangle", 0.18, 950);
          burst(this.cx(), this.gy() - 8, isZeroG ? "#ff00ff" : "#00d2ff", 16);
          popup(this.cx(), this.gy() - hs * 0.8, isZeroG ? "ZERO-G FLOAT! 🌌" : "JUMP! 🦘", isZeroG ? "#ff77ff" : "#00d2ff");
        }
        this.jy += this.vy * dt;
        this.vy -= g * dt;
        if (this.jy <= 0) { this.jy = 0; this.vy = 0; }

        // 슬라이딩 앉기 (점프 중이거나 도약 시 절대 억제)
        const wasDuck = this.duck;
        this.duck = !jump && duck && this.jy === 0;
        if (!wasDuck && this.duck) {
          this.duckCount++;
          tone(220, ac().currentTime, 0.12, "sine", 0.15, 140);
          popup(this.cx(), this.gy() - hs * 0.35, "SLIDE! ⚡", "#ffea00");
        }

        // 🚀 3단계 웨이브 & 부스터 연동 속도 계산 (1.45배 고속 주행감)
        const waveMult = K.currentWave === 3 ? 1.55 : (K.currentWave === 2 ? 1.25 : 1.0);
        const boostMult = isBoosting ? 1.50 : 1.0;
        const v = K.W * 0.66 * waveMult * boostMult * (1 + e * 0.010);
        this.dist += v * dt;

        // 🏁 진행형 마일스톤 돌파 & 테마 배경 전환
        const m100 = Math.floor(this.dist / (K.W * 0.46 * 3.5));
        if (m100 > this.milestone) {
          this.milestone = m100;
          popup(K.W / 2, K.H * 0.35, `${this.milestone * 100}m 돌파! 🏁`, "#ffd166");
          sfx.levelUp?.();
          if (this.milestone === 1) this.bg = "#1f0933"; // 2단계: 네온 시티
          else if (this.milestone >= 2) this.bg = "#081830"; // 3단계: 하이퍼 우주
        }

        this.spawnT -= dt;
        this.inv = Math.max(0, this.inv - dt);
        this.flash = Math.max(0, this.flash - dt * 2);

        // 🚀 스피드 라인 파티클 시뮬레이션
        for (const line of this.speedLines) {
          line.x -= line.spd * (isBoosting || K.currentWave === 3 ? 1.8 : 1.0) * dt;
          if (line.x < -line.len) {
            line.x = K.W + Math.random() * 80;
            line.y = K.H * (0.2 + Math.random() * 0.55);
          }
        }

        // 장애물 & 파워업 동적 스케줄링
        if (this.spawnT <= 0) {
          const baseInterval = K.currentWave === 3 ? 1.0 : (K.currentWave === 2 ? 1.25 : 1.5);
          this.spawnT = Math.max(0.70, baseInterval - e * 0.01) * (0.85 + K.rng() * 0.4);
          const r = K.rng(), x = K.W + 70;

          if (this.event === "droneChase") {
            // ⚠️ 드론 체이스: 고공 레이저 드론 연속 스폰 (슬라이딩 회피 필요)
            this.obs.push({ type: "bar", x, w: hs * 0.75, h: hs * 0.55, y0: hs * 0.58 });
          } else if (this.event === "zeroG") {
            // 🌌 무중력 상태: 공중 높은 코인 트레일 대량 배치!
            for (let k = 0; k < 4; k++) {
              this.obs.push({
                type: "coin",
                x: x + k * hs * 0.55,
                w: hs * 0.35,
                h: hs * 0.35,
                y0: hs * 1.35 + Math.sin(k * 0.8) * hs * 0.3,
                coinRot: k * 0.4
              });
            }
          } else if (r < 0.15 && !isBoosting) {
            // 🚀 하이퍼 부스터 링
            this.obs.push({ type: "ring", x, w: hs * 0.75, h: hs * 0.75, y0: hs * 0.45 });
          } else if (r < 0.48) {
            // [점프 허들] 레이저 바리케이드
            this.obs.push({ type: "rock", x, w: hs * 0.48, h: hs * 0.40, y0: 0 });
          } else if (r < 0.78) {
            // [슬라이딩 장애물] 고공 사이버 드론 (충분한 하단 통과 높이 제공)
            this.obs.push({ type: "bar", x, w: hs * 0.70, h: hs * 0.50, y0: hs * 0.65 });
          } else {
            // [보너스 코인] 3연속 코인 트레일
            const hi = K.rng() < 0.45;
            for (let k = 0; k < 3; k++) {
              this.obs.push({
                type: "coin",
                x: x + k * hs * 0.55,
                w: hs * 0.32,
                h: hs * 0.32,
                y0: hi ? hs * 1.25 : hs * 0.22,
                coinRot: k * 0.4
              });
            }
          }
        }

        // 공정한 피격 판정: 슬라이딩 시 캐릭터 높이를 대폭 낮춰(0.40) 쾌적한 회피 보장
        const cx = this.cx(), cw = hs * 0.32, ch = this.duck ? hs * 0.40 : hs;
        for (const o of this.obs) {
          o.x -= v * dt;
          if (o.type === "coin") o.coinRot = (o.coinRot || 0) + dt * 4;

          const overlapX = o.x < cx + cw * 0.38 && o.x + o.w > cx - cw * 0.38;
          const overlapY = o.y0 < this.jy + ch * 0.92 && o.y0 + o.h > this.jy + ch * 0.08;

          if (!o.dead && overlapX && overlapY) {
            if (o.type === "coin") {
              // 🪙 골든 스타 코인 획득
              o.dead = true;
              this.coinsCollected++;
              award(o.x, this.gy() - o.y0 - o.h, 2, "#ffd166");   // 콤보/피버 배수는 award()가 한 번만 처리
              burst(o.x, this.gy() - o.y0 - o.h, "#ffd166", 12);
              sfx.pop(o.x, true);
            } else if (o.type === "ring") {
              // 🚀 하이퍼 부스터 링 통과! (3.2초 무적 질주 모드 돌입)
              o.dead = true;
              this.boostTimer = 3.2;
              K.score += 15;
              sfx.levelUp();
              burst(cx, this.gy() - hs * 0.6, "#00f0ff", 35);
              popup(cx, this.gy() - hs * 1.1, "HYPER DASH!! 🚀 무적 질주!", "#00f0ff");
              speak("하이퍼 부스터 질주!", true);
            } else if (isBoosting) {
              // 💥 무적 부스터 상태로 장애물 돌파 박살!
              o.dead = true;
              K.score += 8;
              K.combo++;
              burst(o.x, this.gy() - o.y0 - o.h * 0.5, "#ff0077", 26);
              sfx.saber(o.x, true);
              popup(o.x, this.gy() - o.y0 - o.h, "SMASH! +8 💥", "#ffea00");
            } else if (this.inv <= 0) {
              // 앗! 장애물 충돌 피격
              o.dead = true;
              this.lives--;
              this.inv = 1.6;
              this.flash = 1;
              K.combo = 0;
              burst(cx, this.gy() - hs / 2, "#ff2a4b", 25);
              sfx.crash();
              if (this.lives === 1) speak("한 번 더 부딪히면 끝이에요! 조심해요!");
              else if (this.lives > 1) speak("앗, 조심해요!");
              if (this.lives <= 0) { endGame(); return; }
            }
          }

          // 점프/슬라이딩으로 장애물 회피 성공 채점
          if (!o.dead && !o.counted && o.type !== "coin" && o.type !== "ring" && o.x + o.w < cx - cw * 0.4) {
            o.counted = true;
            award(cx, this.gy() - hs * 1.3, 3, "#a5e7ff");        // 콤보/피버 배수는 award()가 한 번만 처리
            popup(cx, this.gy() - hs * 0.9, o.type === "rock" ? "JUMP CLEAR!" : "SLIDE CLEAR!", "#00d2ff");
          }
        }

        this.obs = this.obs.filter((o) => !o.dead && o.x > -o.w - 80);
      } catch (err) {
        console.warn("Runner update error:", err);
      }
    },

    draw() {
      try {
        if (!this.obs) return;
      const hs = this.hs(), gy = this.gy(), cx = this.cx();
      const isBoosting = this.boostTimer > 0;

      // 🌟 [모션인식 피드백] 플레이어 전신 실시간 네온 스켈레톤 렌더링 (스켈레톤 가시화)
      if (!K.useMouse) {
        const b = getBody();
        if (b) {
          drawSkeleton(b, K.isFeverTime ? "rgba(255, 46, 147, 0.70)" : (isBoosting ? "rgba(0, 240, 255, 0.85)" : "rgba(0, 210, 255, 0.65)"), 0.7);
        } else {
          bodyHint();
        }
      }

      // 1. 네온 사이버 하이웨이 트랙 바닥 (Stitch 아케이드 3D 펄스 트랙)
      ctx.save();
      // 바닥 심도 그라데이션
      const trackGrad = ctx.createLinearGradient(0, gy, 0, K.H);
      trackGrad.addColorStop(0, K.isFeverTime ? "rgba(225, 3, 125, 0.45)" : "rgba(0, 210, 255, 0.35)");
      trackGrad.addColorStop(0.3, "#190b30");
      trackGrad.addColorStop(1, "#0c0618");
      ctx.fillStyle = trackGrad;
      ctx.fillRect(0, gy, K.W, K.H - gy);

      // 트랙 최상단 발광 LED 레일
      ctx.strokeStyle = K.isFeverTime ? "#ff2e93" : (isBoosting ? "#00f0ff" : "#a5e7ff");
      ctx.lineWidth = 4;
      ctx.shadowColor = K.isFeverTime ? "#ff2e93" : "#00d2ff";
      ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(K.W, gy); ctx.stroke();
      ctx.shadowBlur = 0;

      // 고속 이동 네온 타일 격자 (질주감 부여)
      ctx.strokeStyle = K.isFeverTime ? "rgba(255, 46, 147, 0.35)" : "rgba(0, 210, 255, 0.25)";
      ctx.lineWidth = 2.5;
      const tileSpacing = 75;
      const tileOffset = -((this.dist * 1.6) % tileSpacing);
      for (let x = tileOffset; x < K.W + tileSpacing; x += tileSpacing) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x - 30, gy + 32);
        ctx.stroke();
      }
      // 하단 보조 LED 라인
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.beginPath(); ctx.moveTo(0, gy + 32); ctx.lineTo(K.W, gy + 32); ctx.stroke();
      ctx.restore();

      // 2. 피버 타임 & 부스터 광속 스피드 라인 (Speed Lines)
      if (isBoosting || K.currentWave === 3) {
        ctx.save();
        ctx.strokeStyle = isBoosting ? "rgba(0, 240, 255, 0.45)" : "rgba(255, 46, 147, 0.4)";
        ctx.lineWidth = 2;
        for (const line of this.speedLines) {
          ctx.beginPath();
          ctx.moveTo(line.x, line.y);
          ctx.lineTo(line.x + line.len, line.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. 고품질 장애물 & 파워업 그래픽 렌더링 (명확한 액션 인지 디자인)
      for (const o of this.obs) {
        const y = gy - o.y0 - o.h;

        if (o.type === "coin") {
          // 🪙 3D 회전하는 홀로그램 골든 스타 코인
          ctx.save();
          const cx = o.x + o.w / 2, cy = y + o.h / 2;
          const rot = (o.coinRot || 0) + this.t * 3;
          ctx.translate(cx, cy);

          // 외곽 황금빛 아우라
          const aura = ctx.createRadialGradient(0, 0, 5, 0, 0, o.w * 0.9);
          aura.addColorStop(0, "rgba(255, 215, 0, 0.45)");
          aura.addColorStop(1, "rgba(255, 180, 0, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath(); ctx.arc(0, 0, o.w * 0.9, 0, Math.PI * 2); ctx.fill();

          // 3D 회전 코인 본체
          ctx.scale(Math.cos(rot), 1);
          ctx.fillStyle = "#ffd166";
          ctx.strokeStyle = "#e59b00";
          ctx.lineWidth = 3;
          ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(0, 0, o.w * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

          // 코인 내부 스타 각인
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#ffffff";
          const rOuter = o.w * 0.35, rInner = o.w * 0.16;
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            const r = i % 2 === 0 ? rOuter : rInner;
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
          ctx.restore();
        } else if (o.type === "ring") {
          // 🚀 하이퍼 부스터 링 (에너지 가속 포털)
          ctx.save();
          const rx = o.x + o.w / 2, ry = y + o.h / 2;
          const pulse = 1.0 + Math.sin(this.t * 8) * 0.08;
          ctx.translate(rx, ry);
          ctx.scale(pulse, pulse);

          // 외곽 네온 글로우 링
          ctx.strokeStyle = "#00d2ff";
          ctx.shadowColor = "#00d2ff"; ctx.shadowBlur = 25;
          ctx.lineWidth = 8;
          ctx.beginPath(); ctx.ellipse(0, 0, o.w * 0.48, o.h * 0.52, 0, 0, Math.PI * 2); ctx.stroke();

          // 내부 고출력 화이트 코어 링
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5;
          ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 15;
          ctx.beginPath(); ctx.ellipse(0, 0, o.w * 0.36, o.h * 0.40, 0, 0, Math.PI * 2); ctx.stroke();

          // 회전하는 4점 가속 노즐
          ctx.fillStyle = "#ffd166";
          for (let i = 0; i < 4; i++) {
            const a = this.t * 4 + (i * Math.PI) / 2;
            const nx = Math.cos(a) * o.w * 0.48, ny = Math.sin(a) * o.h * 0.52;
            ctx.beginPath(); ctx.arc(nx, ny, 5, 0, Math.PI * 2); ctx.fill();
          }

          // 상단 부스터 안내 뱃지
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(0, 210, 255, 0.25)";
          ctx.strokeStyle = "#00d2ff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(-48, -o.h * 0.68 - 14, 96, 26, 13); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = "900 13px 'Rubik', sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("🚀 BOOST!", 0, -o.h * 0.68);
          ctx.restore();
        } else if (o.type === "rock") {
          // ⚡ [점프 허들] 사이버 스파이크 바리케이드 & 플라즈마 펜스
          ctx.save();
          const bounce = Math.sin(this.t * 10) * 4;

          // 1. 바닥 위험 예고 스트라이프 (Hazard Warning Strip)
          ctx.save();
          ctx.fillStyle = "rgba(255, 170, 0, 0.35)";
          ctx.fillRect(o.x - 15, gy - 6, o.w + 30, 6);
          ctx.strokeStyle = "#ffaa00"; ctx.lineWidth = 2;
          ctx.strokeRect(o.x - 15, gy - 6, o.w + 30, 6);
          ctx.restore();

          // 2. 바리케이드 하단 베이스 블록 (경고 빗금 무늬)
          const baseH = o.h * 0.45;
          const baseY = gy - baseH;
          ctx.fillStyle = "#221439";
          ctx.strokeStyle = "#fbb500";
          ctx.lineWidth = 3;
          ctx.shadowColor = "#fbb500"; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.roundRect(o.x, baseY, o.w, baseH, 6); ctx.fill(); ctx.stroke();

          // 빗금 경고 무늬 (Hazard Lines)
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = "rgba(251, 181, 0, 0.45)"; ctx.lineWidth = 5;
          for (let lx = o.x - baseH; lx < o.x + o.w + baseH; lx += 18) {
            ctx.beginPath(); ctx.moveTo(lx, gy); ctx.lineTo(lx + baseH, baseY); ctx.stroke();
          }
          ctx.restore();

          // 3. 상단 솟구치는 네온 플라즈마 스파이크 (3연속 침)
          const spikeCount = 3;
          const spikeW = o.w / spikeCount;
          for (let i = 0; i < spikeCount; i++) {
            const sx = o.x + i * spikeW;
            const grad = ctx.createLinearGradient(0, y, 0, baseY);
            grad.addColorStop(0, "#ffffff");
            grad.addColorStop(0.3, "#ff3366");
            grad.addColorStop(1, "#fbb500");
            ctx.fillStyle = grad;
            ctx.strokeStyle = "#ff0055"; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx + 3, baseY);
            ctx.lineTo(sx + spikeW / 2, y);
            ctx.lineTo(sx + spikeW - 3, baseY);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
          }

          // 지글거리는 고전압 번개 아크
          ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
          ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(o.x + 8, y + 8);
          ctx.lineTo(o.x + o.w * 0.35, y + 2);
          ctx.lineTo(o.x + o.w * 0.65, y + 10);
          ctx.lineTo(o.x + o.w - 8, y + 4);
          ctx.stroke();

          // 4. 🔥 직관적 초대형 점프 액션 뱃지 (▲ 점프! JUMP)
          const badgeY = y - 30 + bounce;
          const badgeW = 110, badgeH = 30;
          const badgeX = o.x + o.w / 2 - badgeW / 2;

          ctx.shadowColor = "#fbb500"; ctx.shadowBlur = 20;
          ctx.fillStyle = "#1e1035";
          ctx.strokeStyle = "#fbb500"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 15); ctx.fill(); ctx.stroke();

          ctx.fillStyle = "#fbb500";
          ctx.shadowColor = "#fbb500"; ctx.shadowBlur = 8;
          ctx.font = "900 15px 'Rubik', sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("▲ 점프! JUMP", o.x + o.w / 2, badgeY + badgeH / 2);
          ctx.restore();
        } else if (o.type === "bar") {
          // 🛸 [슬라이딩 허들] 고공 사이버 드론 & 플라즈마 레이저 커튼
          ctx.save();
          const droneH = o.h * 0.34;
          const droneY = y;
          const bounce = Math.sin(this.t * 8) * 3;

          // 1. 드론 좌/우 회전 터빈
          ctx.fillStyle = "#3c2e54";
          ctx.strokeStyle = "#e1037d"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(o.x - 8, droneY + 4, 12, droneH - 8, 4); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(o.x + o.w - 4, droneY + 4, 12, droneH - 8, 4); ctx.fill(); ctx.stroke();

          // 2. 드론 본체 (메탈릭 다크 쉘)
          ctx.fillStyle = "#14062b";
          ctx.strokeStyle = "#e1037d"; ctx.lineWidth = 3;
          ctx.shadowColor = "#e1037d"; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.roundRect(o.x, droneY, o.w, droneH, 8); ctx.fill(); ctx.stroke();

          // 드론 중앙 붉은 센서 코어 (펄스 점멸)
          ctx.fillStyle = "#ff0055"; ctx.shadowColor = "#ff0055"; ctx.shadowBlur = 15;
          ctx.beginPath(); ctx.arc(o.x + o.w / 2, droneY + droneH / 2, 7, 0, Math.PI * 2); ctx.fill();

          // 3. 빽빽한 전자기 플라즈마 레이저 커튼 (위에서 아래로 쏟아짐)
          const curtainTop = droneY + droneH;
          const curtainBottom = y + o.h;

          // 반투명 레이저 위험 필름
          const filmGrad = ctx.createLinearGradient(0, curtainTop, 0, curtainBottom);
          filmGrad.addColorStop(0, "rgba(225, 3, 125, 0.45)");
          filmGrad.addColorStop(1, "rgba(255, 0, 85, 0.15)");
          ctx.fillStyle = filmGrad;
          ctx.fillRect(o.x + 4, curtainTop, o.w - 8, curtainBottom - curtainTop);

          // 5줄의 고압 전자기 레이저 빔
          ctx.shadowColor = "#ff2e93"; ctx.shadowBlur = 12;
          ctx.strokeStyle = "#ff2e93"; ctx.lineWidth = 3.5;
          for (let i = 0; i < 5; i++) {
            const bx = o.x + 8 + i * ((o.w - 16) / 4);
            ctx.beginPath(); ctx.moveTo(bx, curtainTop); ctx.lineTo(bx, curtainBottom); ctx.stroke();
          }

          // 레이저 하단 지글거리는 불꽃 스파크
          ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 8;
          for (let i = 0; i < 5; i++) {
            const bx = o.x + 8 + i * ((o.w - 16) / 4);
            ctx.beginPath(); ctx.arc(bx, curtainBottom, 3, 0, Math.PI * 2); ctx.fill();
          }

          // 4. 하단 안전 통과 구역 표시 (SAFE SLIDE CLEARANCE)
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "rgba(0, 210, 255, 0.6)"; ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(o.x - 10, curtainBottom + 6); ctx.lineTo(o.x + o.w + 10, curtainBottom + 6); ctx.stroke();
          ctx.setLineDash([]);

          // 5. 🔥 직관적 초대형 슬라이딩 액션 뱃지 (▼ 숙여요! SLIDE)
          const badgeY = curtainBottom + 12 + bounce;
          const badgeW = 114, badgeH = 28;
          const badgeX = o.x + o.w / 2 - badgeW / 2;

          ctx.fillStyle = "#1e1035";
          ctx.strokeStyle = "#e1037d"; ctx.lineWidth = 2.5;
          ctx.shadowColor = "#e1037d"; ctx.shadowBlur = 18;
          ctx.beginPath(); ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 14); ctx.fill(); ctx.stroke();

          ctx.fillStyle = "#ff2e93";
          ctx.shadowColor = "#ff2e93"; ctx.shadowBlur = 8;
          ctx.font = "900 15px 'Rubik', sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("▼ 숙여요! SLIDE", o.x + o.w / 2, badgeY + badgeH / 2);
          ctx.restore();
        }
      }

      // 4. 고품질 아스트로 사이버 러너 마스코트 아바타 렌더링 (화면의 진정한 주인공)
      Art.drawRunnerMascot(cx, gy, this.jy, hs, this.duck, this.dist, this.inv, K.isFeverTime, isBoosting);

      // ⚡ 레디타임 전용: 내 점프/슬라이딩 모션 실시간 인식 상태 배너
      if (K.isReadyTime) {
        ctx.save();
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "800 19px 'Rubik', sans-serif";
        const statusText = this.jy > 0 ? "🦘 점프 감지됨! (JUMP)" : (this.duck ? "⚡ 슬라이드 감지됨! (SLIDE)" : (this.seen ? "🧍 몸 인식 완료! 가볍게 뛰어보세요!" : "카메라 앞에 전신이 보이게 서 주세요"));
        const statusColor = this.jy > 0 ? "#00ffff" : (this.duck ? "#ffd700" : (this.seen ? "#4ade80" : "#ff3366"));
        ctx.fillStyle = "rgba(16, 9, 34, 0.88)";
        ctx.strokeStyle = statusColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(K.W / 2 - 200, K.H * 0.20, 400, 46, 23);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = statusColor;
        ctx.fillText(statusText, K.W / 2, K.H * 0.20 + 23);
        ctx.restore();
      }
      // 하트 라이프
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "32px serif";
      ctx.fillText(heartsText(this.lives), K.W / 2, 98);

      // 주행 거리 네온 배지
      const distMeter = Math.floor(this.dist / 12);
      ctx.fillStyle = "rgba(25, 11, 48, 0.85)";
      ctx.strokeStyle = "rgba(0, 210, 255, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(K.W * 0.05, 78, 140, 36, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a5e7ff"; ctx.font = "900 13px 'Rubik', sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`🚀 ${distMeter} m`, K.W * 0.05 + 70, 96);

      // 부스터 가동 시 상단 네온 게이지 바
      if (isBoosting) {
        const bRatio = this.boostTimer / 3.2;
        ctx.fillStyle = "rgba(0, 240, 255, 0.2)";
        ctx.fillRect(K.W * 0.35, 120, K.W * 0.30, 8);
        ctx.fillStyle = "#00f0ff"; ctx.shadowColor = "#00f0ff"; ctx.shadowBlur = 10;
        ctx.fillRect(K.W * 0.35, 120, K.W * 0.30 * bRatio, 8);
        ctx.shadowBlur = 0;
      }

      // 🌌 서프라이즈 이벤트 활성 배지
      if (this.event === "zeroG") {
        ctx.fillStyle = "#ff77ff"; ctx.font = "bold 17px Nunito Sans, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(`🌌 ZERO-G SPACE FLOAT (${this.eventTimer.toFixed(1)}s)`, K.W / 2, 136);
      } else if (this.event === "droneChase") {
        ctx.fillStyle = "#ff3366"; ctx.font = "bold 17px Nunito Sans, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(`⚠️ DRONE LASER CHASE (${this.eventTimer.toFixed(1)}s)`, K.W / 2, 136);
      }
      ctx.restore();

      // 피격 플래시
      if (this.flash > 0) {
        ctx.fillStyle = `rgba(255, 50, 50, ${this.flash * 0.38})`;
        ctx.fillRect(0, 0, K.W, K.H);
      }

      // 7. 모션 인식 캘리브레이션 오버레이
      if (this.phase === "calib") {
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = `900 ${Math.max(20, Math.min(K.W * 0.055, K.H * 0.065))}px 'Rubik', sans-serif`;
        ctx.lineWidth = 8; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.fillStyle = "#ffd166";
        const t = this.seen ? `똑바로 서서 준비! ${Math.max(0, Math.ceil(2 - this.cal))}` : "전신이 보이게 카메라 앞에 서 주세요";
        ctx.strokeText(t, K.W / 2, K.H * 0.4); ctx.fillText(t, K.W / 2, K.H * 0.4);
      } else if (this.t < 8) {
        topHud(K.useMouse ? "스페이스/클릭 = 점프, ↓ 키 = 앉기 슬라이드!" : "몸을 위로 점프하면 넘고, 숙여 앉으면 지나가요!");
      }
      bodyHint();
      } catch (err) {
        console.warn("Runner draw error:", err);
      }
    },
  };
}
