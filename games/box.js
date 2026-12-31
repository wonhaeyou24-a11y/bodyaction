// box 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, KICK_N, addShake, award, burst, ctx, games, getBody, legVel, mouse, newPunchState, pointers, popup, sfx, speak, stepPunch, stepPunchN } = K;

  games.box = {
    body: true, // 🥋 온몸 게임 전환: 전신 관절(포즈 33개 관절) 추적 활성화
    bg: "#160714", camAlpha: 0.45, manual: true,
    trail: "#ff4b72",
    init() {
      this.tilt = 0;
      this.tiltVel = 0;
      // 주먹별 펀치 궤도 FSM 상태 머신 (IDLE -> PUNCH -> RETRACT)
      this.fistFSM = Array.from({ length: 4 }, () => newPunchState());
      // 양발 킥 전용 FSM 상태 머신 (0: 왼발, 1: 오른발)
      this.kickFSM = [newPunchState(), newPunchState()];
      this.prevAnkles = [
        { x: 0, y: 0, vy: 0, spd: 0 },
        { x: 0, y: 0, vy: 0, spd: 0 }
      ];
      this.recentKicks = []; // 발차기 타격 이펙트 링 목록
      this.mouseCool = 0;
      this.flash = 0;
      this.punches = 0;
      this.kicks = 0;
      this.shake = 0;
      this.targets = [];
      this.beatTimer = 0;
      this.beatInterval = 0.70; // 음악 비트 타격 큐
    },
    update(dt) {
      this.shake = Math.max(0, this.shake - dt);
      this.flash = Math.max(0, this.flash - dt * 2.5);
      this.tiltVel -= this.tilt * 45 * dt;
      this.tiltVel *= 0.93;
      this.tilt += this.tiltVel * dt;

      const bw = 175, bh = Math.min(K.H * 0.52, 335);
      const cx = K.W / 2, cy = K.H * 0.48;

      // 1. 리듬 타격 비트 큐 생성 (LEFT / RIGHT 펀치 & 킥 유도)
      this.beatTimer += dt;
      if (this.beatTimer >= this.beatInterval) {
        this.beatTimer = 0;
        const isLeft = Math.random() < 0.5;
        const isKickTarget = Math.random() < 0.35; // 35% 확률로 강력한 킥 타겟 등장!
        let targetText = "";
        if (isKickTarget) {
          targetText = isLeft ? "LEFT KICK! 🥋" : "RIGHT KICK! 🥋";
        } else {
          targetText = isLeft ? "LEFT JAB 🥊" : "RIGHT STRAIGHT 🥊";
        }
        this.targets.push({
          t: 0, maxT: 0.85, isLeft, isKick: isKickTarget,
          text: targetText,
          color: isKickTarget ? "#ffd700" : (isLeft ? "#00d2ff" : "#ff4b72"),
          hit: false
        });
      }

      // 2. 피트니스 섀도우 복싱 펀치 & 킥 모션 엔진
      let strikeOccurred = false;
      let strikeSideLeft = true;
      let strikeIntensity = 1.0;
      let isKickStrike = false;
      let kickLabel = "POWER KICK";
      let strikeX = cx, strikeY = cy;

      // 마우스 모드: 클릭 또는 빠른 스와이프 (우클릭 또는 하단 클릭 시 킥 시뮬레이션)
      if (K.useMouse) {
        this.mouseCool = Math.max(0, this.mouseCool - dt);
        if (mouse.down && this.mouseCool <= 0) {
          this.mouseCool = 0.15;
          strikeOccurred = true;
          strikeSideLeft = mouse.x < K.W / 2;
          const isMouseKick = mouse.y > K.H * 0.65;
          if (isMouseKick) {
            isKickStrike = true;
            kickLabel = mouse.y < K.H * 0.45 ? "HIGH KICK" : "POWER KICK";
            strikeIntensity = 2.0;
          } else {
            strikeIntensity = 1.2;
          }
          strikeX = mouse.x; strikeY = mouse.y;
        }
      }

      // 웹캠 손인식: 양손 펀치 궤도 & 가속도 피크(Peak Acceleration) 판정
      pointers.forEach((p, i) => {
        const fsm = this.fistFSM[i] ?? (this.fistFSM[i] = newPunchState());
        const isLeftFist = p.x < K.W / 2;
        const hit = p.vN !== undefined ? stepPunchN(fsm, p.vN, dt, undefined, p.dirN) : stepPunch(fsm, p.vps ?? p.speed * 60, !!p.punch, dt, Math.min(K.W, K.H));
        if (hit.strike) {
          strikeOccurred = true;
          strikeSideLeft = isLeftFist;
          strikeIntensity = hit.intensity;
          isKickStrike = false;
          strikeX = p.x; strikeY = p.y;
        }
      });

      // 🥋 [핵심 추가] 웹캠 전신 포즈 인식: 양발 발차기(로우킥 / 미들킥 / 하이킥) 궤도 & 급상승 가속도 판정
      const skel = getBody();
      if (!K.useMouse && skel) {
        const legs = [
          { ankle: 27, knee: 25, hip: 23, isLeft: true },
          { ankle: 28, knee: 26, hip: 24, isLeft: false }
        ];

        legs.forEach((leg, idx) => {
          const ank = skel[leg.ankle], hipP = skel[leg.hip], knee = skel[leg.knee];
          if (!ank || !hipP || !knee || (ank.v ?? 1) <= 0.22) return;
          this.prevAnkles[idx] = { x: ank.x, y: ank.y, vy: 0, spd: 0 };
          const fsm = this.kickFSM[idx] ?? (this.kickFSM[idx] = newPunchState());
          // 발이 땅에서 충분히 올라와 있을 때만 킥 (걷거나 한 걸음 내딛는 건 킥이 아니에요). 서 있을 때 엉덩이→발목 거리 ≈ 허벅지의 2배
          const thigh = Math.hypot(knee.x - hipP.x, knee.y - hipP.y) || 1;
          const lifted = (ank.y - hipP.y) < thigh * 1.6;
          const kickHit = stepPunchN(fsm, lifted ? legVel[idx].vN(performance.now()) : 0, dt, KICK_N);
          if (kickHit.strike) {
            strikeOccurred = true;
            strikeSideLeft = leg.isLeft;
            isKickStrike = true;
            strikeX = ank.x; strikeY = ank.y;
            // 차올린 높이에 따라 하이킥 / 파워킥 세분화 판정
            if (ank.y < cy) {
              kickLabel = "HIGH KICK";
              strikeIntensity = Math.max(2.4, kickHit.intensity * 1.8);
            } else {
              kickLabel = "POWER KICK";
              strikeIntensity = Math.max(1.9, kickHit.intensity * 1.4);
            }
            // 시각적 발차기 잔상 등록
            this.recentKicks.push({ x: ank.x, y: ank.y, t: 0.45, label: kickLabel, color: leg.isLeft ? "#00d2ff" : "#ff4b72" });
          }
        });
      }

      // 3. 타격(펀치 or 킥) 임팩트 발동 및 샌드백 물리 반응
      if (strikeOccurred) {
        this.punches++;
        if (isKickStrike) this.kicks++;

        // 타이밍 리듬 비트 타겟과 일치 검사 (LEFT / RIGHT & 펀치/킥 일치 여부)
        const currentTarget = this.targets.find(
          (tg) => !tg.hit && tg.t >= 0.65 && tg.t <= 1.05 && tg.isLeft === strikeSideLeft
        );
        let perfect = false;

        if (currentTarget) {
          currentTarget.hit = true;
          perfect = true;
          const pts = Math.round(isKickStrike ? 4 * strikeIntensity : 3 * strikeIntensity);
          award(cx, cy - 60, pts, "#ffd700");
          const hitMsg = isKickStrike ? `PERFECT ${kickLabel}!! ⚡ +${pts}` : `PERFECT HIT!! 💥 +${pts}`;
          popup(cx, cy - 90, hitMsg, "#ffd700");
          addShake(isKickStrike ? 0.16 : 0.08, isKickStrike ? 9 : 5);
        } else {
          if (isKickStrike) {
            const pts = Math.round(2 * strikeIntensity);
            award(cx, cy - 30, pts, "#ffd166");
            popup(cx, cy - 75, `⚡ ${kickLabel}!! 🥋 +${pts}`, "#ffd166");
            addShake(0.12, 7);
          } else {
            const pts = strikeIntensity > 1.6 ? 2 : 1;
            award(cx, cy, pts, strikeSideLeft ? "#00d2ff" : "#ff4b72");
            if (strikeIntensity > 1.6) {
              popup(cx, cy - 70, `HEAVY PUNCH!! 🥊 +2`, strikeSideLeft ? "#00d2ff" : "#ff4b72");
              addShake(0.06, 4);
            }
          }
        }

        // 사운드: 발차기는 묵직한 중저음 베이스 타격음 동시 재생
        if (isKickStrike) {
          sfx.hitHeavy(cx);
          sfx.bagPunch(cx, perfect);
        } else if (this.punches >= 20 || K.isFeverTime) {
          sfx.punchRush(this.punches);
        } else {
          sfx.bagPunch(cx, perfect);
        }

        // 샌드백 물리 틸트: 발차기는 펀치 대비 1.7배 더 묵직하게 회전!
        const tiltDir = strikeSideLeft ? 1 : -1;
        const kickTiltMult = isKickStrike ? 1.7 : 1.0;
        this.tiltVel += tiltDir * (perfect ? 0.58 : 0.40) * strikeIntensity * kickTiltMult;
        if (this.flash < 0.3) this.flash = isKickStrike ? 0.95 : 0.8;
        this.shake = isKickStrike ? 0.14 : (perfect ? 0.12 : (strikeIntensity > 1.6 ? 0.08 : 0));

        // 샌드백 타격점에 화려한 파티클 버스트 (발차기는 대량의 황금 불꽃 버스트)
        const impactCol = isKickStrike ? "#ffd166" : (strikeSideLeft ? "#00d2ff" : "#ff4b72");
        burst(cx + tiltDir * 24, cy + (isKickStrike ? 40 : 0), perfect ? "#ffd700" : impactCol, isKickStrike ? 40 : (perfect ? 32 : 18));

        if (this.punches % 20 === 0) speak(`${this.punches} 타격 달성! 불타오르는 콤보 러시!`, true);
      }

      // 발차기 이펙트 링 갱신
      for (let i = this.recentKicks.length - 1; i >= 0; i--) {
        const rk = this.recentKicks[i];
        rk.t -= dt;
        if (rk.t <= 0) this.recentKicks.splice(i, 1);
      }

      // 타겟 진행 및 소멸
      for (const tg of this.targets) tg.t += dt / tg.maxT;
      this.targets = this.targets.filter((tg) => tg.t <= 1.15);
    },
    draw() {
      const cx = K.W / 2, cy = K.H * 0.48;
      const bw = 175, bh = Math.min(K.H * 0.52, 335);

      ctx.save();
      if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);

      // 1. 샌드백 본체 렌더링
      Art.drawPunchBag(cx, cy, bw, bh, this.tilt, this.flash);

      // 2. 리듬 타격 링 & 비트 큐 (LEFT / RIGHT 펀치 & 킥 안내)
      for (const tg of this.targets) {
        if (tg.hit) continue;
        const scale = Math.max(0.2, 1.8 - tg.t * 0.8);
        const alpha = Math.min(1, Math.max(0, 1 - Math.abs(tg.t - 0.85) * 2));
        ctx.save();
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = tg.isKick ? 8 : 6;
        ctx.shadowColor = tg.color;
        ctx.shadowBlur = tg.isKick ? 24 : 18;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(cx, cy, (tg.isKick ? 95 : 85) * scale, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = "900 28px 'Rubik', sans-serif";
        ctx.fillStyle = tg.color; ctx.textAlign = "center";
        ctx.fillText(tg.text, cx, cy - 95 * scale);
        ctx.restore();
      }
      ctx.restore();

      // 3. 발차기 타격 궤적 & 이펙트 링 렌더링
      this.recentKicks.forEach((rk) => {
        const alpha = Math.max(0, rk.t / 0.45);
        const rad = (1 - alpha) * 110 + 30;
        ctx.save();
        ctx.strokeStyle = rk.color;
        ctx.lineWidth = 6 * alpha;
        ctx.shadowColor = rk.color;
        ctx.shadowBlur = 20;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // 4. 플레이어 복싱 글러브 렌더링 (자신의 주먹 궤적 실시간 확인)
      pointers.forEach((p, i) => {
        const isLeft = p.x < K.W / 2;
        ctx.save();
        ctx.font = "46px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🥊", p.x, p.y);
        ctx.restore();
      });

      // 5. 🥋 발목/발끝 킥 트래커 렌더링 (발의 실시간 위치 및 킥 마크 표시)
      const skel = getBody();
      if (!K.useMouse && skel) {
        [27, 28].forEach((ankIdx) => {
          const ank = skel[ankIdx];
          if (ank && (ank.v ?? 1) > 0.22) {
            const isLeft = ankIdx === 27;
            const col = isLeft ? "#00d2ff" : "#ff4b72";
            ctx.save();
            ctx.strokeStyle = col;
            ctx.lineWidth = 3.5;
            ctx.shadowColor = col;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(ank.x, ank.y, 24, 0, Math.PI * 2);
            ctx.stroke();

            ctx.font = "26px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("🥋", ank.x, ank.y);
            ctx.restore();
          }
        });
      }

      if (K.useMouse) {
        ctx.save();
        ctx.font = "46px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(mouse.y > K.H * 0.65 ? "🥋" : "🥊", mouse.x, mouse.y);
        ctx.restore();
      }
    }
  };
}
