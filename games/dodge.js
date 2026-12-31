// dodge 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { addShake, award, bodyHint, burst, bv, ctx, drawSkeleton, elapsed, endGame, games, getBody, popup, sfx, speak, triggerWaveBanner } = K;

  games.dodge = {
    bg: "#0f2027", camAlpha: 0.85, body: true, noCursor: true, manual: true,
    init() {
      this.items = []; this.spawnT = 0.6; this.lives = 3; this.inv = 0; this.flash = 0; this.coins = 0;
      this.phase = 1; this.event = null; this.eventTimer = 0; this.nextEventT = 11;
      this.shield = false; this.magnetT = 0;
    },
    result() { return ` · 동전 ${this.coins}개`; },
    update(dt) {
      try {
        const b = getBody(), e = elapsed();

        // 1. 🌋 진행형 스테이지 페이즈 진화 (0~20s: 동굴, 20~40s: 화산마그마, 40s+: 우주카오스)
        if (e >= 40) { this.phase = 3; this.bg = "#180930"; }
        else if (e >= 20) { this.phase = 2; this.bg = "#250d18"; }
        else { this.phase = 1; this.bg = "#0f2027"; }

        // 2. 🎲 서프라이즈 이벤트 스케줄러 (골드러시 & 회오리 돌개바람)
        this.nextEventT -= dt;
        if (this.nextEventT <= 0 && !this.event) {
          const evTypes = ["goldRush", "tornado"];
          this.event = evTypes[Math.floor(Math.random() * evTypes.length)];
          if (this.event === "goldRush") {
            this.eventTimer = 6.0;
            triggerWaveBanner("🌟 GOLD RUSH FEVER!", "황금 코인과 보석이 쏟아집니다! 온몸으로 쓸어담으세요!", true);
            sfx.feverStart?.();
          } else if (this.event === "tornado") {
            this.eventTimer = 7.0;
            triggerWaveBanner("🌪️ TORNADO WARNING!", "강력한 회오리바람! 바위가 요동치며 휘몰아칩니다!", false);
            sfx.crash?.();
          }
          this.nextEventT = 15 + Math.random() * 6;
        }
        if (this.event) {
          this.eventTimer -= dt;
          if (this.eventTimer <= 0) this.event = null;
        }

        this.magnetT = Math.max(0, this.magnetT - dt);
        this.inv = Math.max(0, this.inv - dt);
        this.flash = Math.max(0, this.flash - dt * 2);

        // 3. 🎯 동적 스폰 간격 (공정하고 스릴 넘치는 회피 난이도 밸런싱)
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          if (this.event === "goldRush") {
            // 골드러시: 0.16초마다 초고속 코인 & 다이아몬드 폭포 스폰
            this.spawnT = 0.16;
            const isDia = Math.random() < 0.25;
            const r = isDia ? 26 : 28;
            this.items.push({
              type: isDia ? "diamond" : "coin",
              x: r + Math.random() * (K.W - 2 * r), baseX: 0,
              y: -r, r,
              vy: (260 + e * 4) * (K.H / 800),
              rot: 0
            });
          } else if (this.event === "tornado") {
            // 🌪️ 회오리 돌개바람: 바위가 요동치므로 피할 수 있는 공간을 위해 스폰 간격을 여유 있게(0.42초) 조절
            this.spawnT = 0.42 + Math.random() * 0.16;
            const rand = Math.random();
            let type = "rock";
            let r = 30 + Math.random() * 12; // 바위 크기를 적정선으로 조정하여 회피 공간 확보
            if (rand < 0.38) {
              type = "coin"; r = 26;
            } else if (rand < 0.48 && !this.shield) {
              type = "shield"; r = 30; // 🛡️ 방어막 아이템 지원
            }
            const spawnX = r + Math.random() * (K.W - 2 * r);
            this.items.push({
              type,
              x: spawnX, baseX: spawnX,
              y: -r, r,
              vy: Math.min(520, (380 + e * 5) * (K.H / 800)), // 회오리 중 과도한 초고속 낙하 방지
              rot: 0
            });
          } else {
            // 일반/피버 모드: 플레이어가 몸을 피할 수 있는 최소 0.36초 안전 간격 유지
            const minInterval = K.isFeverTime ? 0.36 : 0.48;
            this.spawnT = Math.max(minInterval, 0.58 - e * 0.006) * (0.8 + Math.random() * 0.5);
            const rand = Math.random();
            let type = "rock";
            let r = 32 + Math.random() * 16;
            if (rand < 0.32) {
              type = "coin"; r = 28;
            } else if (rand < 0.38 && !this.shield) {
              type = "shield"; r = 32; // 🛡️ 방어막 아이템
            } else if (rand < 0.44 && this.magnetT <= 0) {
              type = "magnet"; r = 32; // 🧲 자석 아이템
            }
            const spawnX = r + Math.random() * (K.W - 2 * r);
            this.items.push({
              type,
              x: spawnX, baseX: spawnX,
              y: -r, r,
              vy: Math.min(620, (380 + e * 6.5) * (K.H / 800)) * (type === "coin" ? 0.88 : 1),
              rot: 0
            });
          }
        }

        // 플레이어 관절 추출
        const torso = [], hands = [];
        if (b) {
          for (const i of [0, 11, 12, 23, 24]) if (bv(b, i, 0.3) && b[i]) torso.push(b[i]);
          if (bv(b, 11, 0.3) && bv(b, 12, 0.3) && b[11] && b[12]) torso.push({ x: (b[11].x + b[12].x) / 2, y: (b[11].y + b[12].y) / 2 });
          if (bv(b, 23, 0.3) && bv(b, 24, 0.3) && b[23] && b[24]) torso.push({ x: (b[23].x + b[24].x) / 2, y: (b[23].y + b[24].y) / 2 });
          for (const i of [15, 16]) if (bv(b, i, 0.3) && b[i]) hands.push(b[i]);
        }
        const centerBody = torso[0] || (hands[0] ? { x: hands[0].x, y: hands[0].y + 100 } : null);

        // 4. 아이템 이동 및 상호작용
        for (const it of this.items) {
          it.y += it.vy * dt;
          it.rot += dt * 2.5;

          // 돌개바람 이벤트 중에는 좌우 사인파 요동
          if (this.event === "tornado" && it.type === "rock") {
            it.x = Math.max(it.r, Math.min(K.W - it.r, it.baseX + Math.sin(it.y * 0.018 + e * 4) * 85));
          }

          // 🧲 자석 파워업 효과: 코인과 다이아가 몸 쪽으로 유도
          if (this.magnetT > 0 && (it.type === "coin" || it.type === "diamond") && centerBody) {
            const dx = centerBody.x - it.x, dy = centerBody.y - it.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 380) {
              it.x += (dx / dist) * dt * 500;
              it.y += (dy / dist) * dt * 500;
            }
          }

          if (it.dead) continue;

          // [A] 코인 & 다이아몬드 획득
          if (it.type === "coin" || it.type === "diamond") {
            if ([...torso, ...hands].some((p) => p && Math.hypot(p.x - it.x, p.y - it.y) < it.r + 28)) {
              it.dead = true;
              this.coins++;
              const pts = it.type === "diamond" ? 3 : 1;
              award(it.x, it.y, pts, it.type === "diamond" ? "#00ffff" : "#ffd166");
              sfx.pop(it.x, true);
              burst(it.x, it.y, it.type === "diamond" ? "#00ffff" : "#ffd166", 16);
            }
          }
          // [B] 🧲 자석 아이템 획득
          else if (it.type === "magnet") {
            if ([...torso, ...hands].some((p) => p && Math.hypot(p.x - it.x, p.y - it.y) < it.r + 28)) {
              it.dead = true;
              this.magnetT = 6.0;
              popup(it.x, it.y - 30, "🧲 MAGNET ON!", "#00d2ff");
              sfx.levelUp?.();
              burst(it.x, it.y, "#00d2ff", 22);
            }
          }
          // [C] 🛡️ 보호막 아이템 획득
          else if (it.type === "shield") {
            if ([...torso, ...hands].some((p) => p && Math.hypot(p.x - it.x, p.y - it.y) < it.r + 28)) {
              it.dead = true;
              this.shield = true;
              popup(it.x, it.y - 30, "🛡️ SHIELD READY!", "#00ffcc");
              sfx.levelUp?.();
              burst(it.x, it.y, "#00ffcc", 22);
            }
          }
          // [D] 바위 피격 / 보호막 방어
          else if (it.type === "rock" && this.inv <= 0 && torso.some((p) => p && Math.hypot(p.x - it.x, p.y - it.y) < it.r * 0.85 + 8)) {
            it.dead = true;
            if (this.shield) {
              // 🛡️ 보호막이 대신 막아줌! 목숨 차감 없음
              this.shield = false;
              this.inv = 0.9;
              burst(it.x, it.y, "#00ffcc", 28);
              sfx.whack?.(it.x, true);
              popup(it.x, it.y - 30, "🛡️ SHIELD SAVED!", "#00ffcc");
              addShake?.(0.16, 7);
            } else {
              this.lives--;
              this.inv = 1.5;
              this.flash = 1;
              K.combo = 0;
              burst(it.x, it.y, "#ff6b4a", 28);
              sfx.crash();
              if (this.lives === 1) speak("한 번 더 맞으면 끝이에요!");
              else if (this.lives > 1) speak("앗, 조심!");
              if (this.lives <= 0) {
                endGame();
                return;
              }
            }
          }
          // [E] ⚡ [Near-Miss] 아슬아슬 근접 회피 보너스
          else if (it.type === "rock" && !it.nearMissed && torso.some((p) => p && Math.hypot(p.x - it.x, p.y - it.y) < it.r + 52)) {
            it.nearMissed = true;
            award(it.x, it.y, 2, "#00ffff");
            popup(it.x, it.y - 25, "⚡ NEAR MISS! +2", "#00ffff");
            sfx.nearMiss?.(it.x);
            addShake?.(0.12, 4);
          }

          // 바닥 통과 보너스
          if (!it.dead && it.y > K.H + it.r) {
            it.dead = true;
            if (it.type === "rock" && b) {
              K.score += 1;
              popup(it.x, K.H - 60, "+1", "#9fe8ff");
            }
          }
        }

        this.items = this.items.filter((it) => !it.dead);
      } catch (err) {
        console.warn("Dodge update safe catch:", err);
      }
    },
    draw() {
      try {
        if (!this.items) return;
        const b = getBody();

        // 아이템 렌더링
        for (const it of this.items) {
          ctx.save();
          ctx.translate(it.x, it.y);
          ctx.rotate(it.rot);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `${it.r * 2}px serif`;

          let emo = "🪨";
          if (it.type === "coin") emo = "🪙";
          else if (it.type === "diamond") emo = "💎";
          else if (it.type === "magnet") emo = "🧲";
          else if (it.type === "shield") emo = "🛡️";
          else {
            // 페이즈별 바위 비주얼 변화
            emo = this.phase === 3 ? "☄️" : (this.phase === 2 ? "🔥" : "🪨");
          }
          ctx.fillText(emo, 0, 0);
          ctx.restore();
        }

        // 플레이어 스켈레톤 & 🛡️ 보호막 링 렌더링
        drawSkeleton(b, this.inv > 0 ? "#ff6b4a" : "#7df9ff", this.inv > 0 && ((this.inv * 10) | 0) % 2 ? 0.35 : 1);

        if (this.shield && b && b[11] && b[12]) {
          const cx = (b[11].x + b[12].x) / 2, cy = (b[11].y + b[12].y) / 2 + 50;
          ctx.save();
          ctx.strokeStyle = "rgba(0, 255, 200, 0.75)";
          ctx.lineWidth = 3.5;
          ctx.shadowColor = "#00ffcc";
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(cx, cy, 95 + Math.sin(performance.now() * 0.008) * 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 상단 HUD: 목숨 + 활성 이벤트/파워업 배지
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.font = "32px serif";
        ctx.fillText("❤️".repeat(Math.max(this.lives, 0)) + "🖤".repeat(3 - Math.max(this.lives, 0)), K.W / 2, 104);

        // 이벤트/파워업 알림 태그
        ctx.font = "bold 18px Nunito Sans, sans-serif";
        if (this.event === "goldRush") {
          ctx.fillStyle = "#ffd700";
          ctx.fillText(`🌟 GOLD RUSH (${this.eventTimer.toFixed(1)}s)`, K.W / 2, 134);
        } else if (this.event === "tornado") {
          ctx.fillStyle = "#ff5599";
          ctx.fillText(`🌪️ TORNADO WARNING (${this.eventTimer.toFixed(1)}s)`, K.W / 2, 134);
        } else if (this.magnetT > 0) {
          ctx.fillStyle = "#00d2ff";
          ctx.fillText(`🧲 MAGNET ACTIVE (${this.magnetT.toFixed(1)}s)`, K.W / 2, 134);
        }

        if (this.flash > 0) {
          ctx.fillStyle = `rgba(255,50,50,${this.flash * 0.4})`;
          ctx.fillRect(0, 0, K.W, K.H);
        }
        bodyHint();
      } catch (err) {
        console.warn("Dodge draw safe catch:", err);
      }
    },
  };
}
