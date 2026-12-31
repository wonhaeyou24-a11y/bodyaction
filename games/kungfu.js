// kungfu 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, addShake, award, burst, ctx, elapsed, endGame, games, heartsText, mouse, pointers, popup, segHitsCircle, sfx, speak, topHud, triggerWaveBanner } = K;

  games.kungfu = {
    bg: "#160714",
    camAlpha: 0.42,
    trail: "#ff5500",
    init() {
      this.lives = 3;
      this.shake = 0;
      this.flash = 0;
      this.fx = [];
      this.t = 0;
      this.used = new Set();
      this.chi = 0; // 기(氣) 게이지 0 ~ 100%
      this.koCount = 0;
      this.guardActive = false;
      this.guardTimer = 0;
      this.dragonMode = false;
      this.dragonTimer = 0;
      this.dojoLanterns = Array.from({ length: 6 }, (_, i) => ({
        x: K.W * (0.15 + i * 0.14),
        y: K.H * 0.18,
        phase: Math.random() * Math.PI * 2
      }));
    },
    spawn() {
      const waveMult = K.currentWave === 3 ? 1.3 : K.currentWave === 2 ? 1.15 : 1.0;
      const r = Math.random();
      // dummy: 목인장(3연타 훈련), ninja: 닌자, oni: 오니 거인, shuriken: 비도/수리검, bomb: 폭탄
      let type = "ninja";
      let hp = 1;

      if (K.isFeverTime || this.dragonMode) {
        type = r < 0.45 ? "dummy" : r < 0.85 ? "ninja" : "oni";
        hp = type === "oni" ? 2 : 1;
      } else {
        if (r < 0.35) { type = "ninja"; hp = 1; }
        else if (r < 0.58) { type = "dummy"; hp = 2; }
        else if (r < 0.78) { type = "shuriken"; hp = 1; }
        else if (r < 0.90) { type = "oni"; hp = 3; }
        else { type = "bomb"; hp = 1; }
      }

      // ⚡ 1.9배 고속 돌진으로 권법 정권 찌르기 타격 리듬감 극대화
      const speed = (0.42 + elapsed() * 0.008) * waveMult * (type === "oni" ? 0.78 : type === "shuriken" ? 1.45 : 1.0);
      const sx = K.W * (0.25 + 0.5 * Math.random());
      const sy = K.H * 0.38;
      const ex = K.W * (0.12 + 0.76 * Math.random());
      const ey = K.H * (0.55 + 0.32 * Math.random());

      K.objs.push({
        type, hp, maxHp: hp, z: 0.05, speed, cool: 0,
        sx, sy, ex, ey, rot: 0, dead: false
      });
    },
    interval: () => Math.max(0.30, 0.70 - elapsed() * 0.009),
    pos(o) { return { x: o.sx + (o.ex - o.sx) * o.z, y: o.sy + (o.ey - o.sy) * o.z }; },
    size(o) {
      const base = Math.min(K.W, K.H) * 0.12 * (0.15 + o.z * 1.1);
      if (o.type === "oni") return base * 1.3;
      if (o.type === "shuriken") return base * 0.65;
      if (o.type === "dummy") return base * 1.15;
      return base;
    },
    update(dt) {
      this.t += dt;
      this.shake = Math.max(0, this.shake - dt);
      this.flash = Math.max(0, this.flash - dt * 2);
      this.guardTimer = Math.max(0, this.guardTimer - dt);
      this.fx = this.fx.filter((f) => (f.t -= dt) > 0);

      // 1. 가드(Iron Guard) 모션 감지: 양손을 가슴 앞 중앙으로 모았을 때
      this.guardActive = false;
      if (K.useMouse) {
        if (mouse.down && mouse.x > K.W * 0.42 && mouse.x < K.W * 0.58 && mouse.y > K.H * 0.5) {
          this.guardActive = true;
        }
      } else if (pointers.length >= 2) {
        const p1 = pointers[0], p2 = pointers[1];
        const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (dist < 155 && (p1.y + p2.y) / 2 > K.H * 0.35) {
          this.guardActive = true;
        }
      }

      // 2. 용오름 각성 피버(Dragon Mode) 관리
      if (this.dragonMode) {
        this.dragonTimer -= dt;
        if (this.dragonTimer <= 0) {
          this.dragonMode = false;
          this.chi = 0;
        }
      } else if (this.chi >= 100 || K.isFeverTime) {
        this.dragonMode = true;
        this.dragonTimer = 8.0;
        this.chi = 100;
        sfx.kungfuDragon(K.W / 2);
        popup(K.W / 2, K.H * 0.4, "🐉 DRAGON AWAKENING!! 점수 2배!", "#ff5500");
        triggerWaveBanner("🐉 DRAGON AWAKEN!", "기폭발 모드! 타격 점수 2배!", true);
        addShake(0.25, 12);
      }

      // 3. 적 오브젝트 3D 비행 및 타격/가드 판정
      for (const o of K.objs) {
        if (o.dead) continue;
        o.z += o.speed * dt * (0.5 + o.z * 1.25);
        o.cool -= dt;
        if (o.type === "shuriken") o.rot += dt * 18;

        const c = this.pos(o), r = this.size(o);

        // (A) 철벽 가드 판정: 적이 플레이어 타격 존에 도달했을 때 가드 중이면 방어
        if (this.guardActive && o.z >= 0.85 && o.z <= 1.05) {
          if (o.type === "shuriken" || o.type === "ninja" || o.type === "oni") {
            o.dead = true;
            sfx.kungfuGuard(c.x);
            burst(c.x, c.y, "#ffd166", 24);
            popup(c.x, c.y - 30, "GUARD SUCCESS! 🛡️", "#ffd166");
            award(c.x, c.y, 2, "#ffd166");
            this.chi = Math.min(100, this.chi + 12);
            addShake(0.08, 5);
            continue;
          }
        }

        // (B) 정권 찌르기 & 빠른 타격 판정
        if (!o.dead && o.cool <= 0) {
          for (const p of pointers) {
            const isFistPunch = p.punch && !this.used.has(p.punchId);
            const reachMod = this.dragonMode ? 45 : 0;
            const hitRadius = r * 1.35 + 32 + K.reach + reachMod;
            const inRange = Math.hypot(p.x - c.x, p.y - c.y) < hitRadius;
            const highSpeedSwipe = p.speed >= 15 && segHitsCircle(p.px, p.py, p.x, p.y, c.x, c.y, r + 10 + reachMod);

            if ((isFistPunch && inRange) || highSpeedSwipe) {
              if (isFistPunch) this.used.add(p.punchId);

              if (o.type === "bomb") {
                o.dead = true;
                K.score = Math.max(0, K.score - 3);
                K.combo = 0;
                burst(c.x, c.y, "#ff3030", 25);
                popup(c.x, c.y, "-3", "#ff5d5d");
                sfx.bomb(c.x);
                speak("앗, 폭탄!");
                break;
              }

              o.hp--;
              o.cool = 0.22;
              const ptsMultiplier = this.dragonMode ? 2 : 1;
              this.fx.push({ x: c.x, y: c.y, t: 0.38, type: o.type });
              this.shake = 0.16;

              if (o.hp <= 0) {
                o.dead = true;
                this.koCount++;
                const basePts = o.type === "oni" ? 4 : o.type === "dummy" ? 3 : 1;
                const pts = basePts * ptsMultiplier;
                award(c.x, c.y - r, pts, "#ffd166");
                burst(c.x, c.y, this.dragonMode ? "#ff5500" : "#ffb347", 22);
                sfx.whack(c.x, o.type === "oni");
                sfx.slice(c.x);

                this.chi = Math.min(100, this.chi + (o.type === "dummy" ? 22 : 14));
                if (o.type === "dummy") {
                  popup(c.x, c.y - 45, "COMBO SMASH! 🥋", "#ff9f1c");
                }
              } else {
                burst(c.x, c.y, "#fff", 10);
                sfx.chip(c.x);
              }
              break;
            }
          }
        }

        // (C) 적이 플레이어를 타격(Z >= 1.0)
        if (!o.dead && o.z >= 1) {
          o.dead = true;
          if (o.type !== "bomb") {
            this.lives--;
            this.flash = 1;
            this.shake = 0.3;
            K.combo = 0;
            this.chi = Math.max(0, this.chi - 25);
            sfx.crash();
            if (this.lives === 1) speak("한 번 더 맞으면 끝이에요!");
            else if (this.lives > 1) speak("앗, 맞았어요!");
            if (this.lives <= 0) { endGame(); return; }
          }
        }
      }
      K.objs = K.objs.filter((o) => !o.dead);
    },
    draw() {
      if (this.lives == null) return;
      const cx = K.W / 2, cy = K.H * 0.48;

      ctx.save();
      if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);

      // 1. 사이버 도장 배경 & 등불 렌더링
      this.dojoLanterns.forEach((lt, i) => {
        const sway = Math.sin(this.t * 2 + lt.phase) * 8;
        ctx.strokeStyle = "rgba(225, 3, 125, 0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(lt.x, 0);
        ctx.lineTo(lt.x + sway, lt.y);
        ctx.stroke();

        ctx.fillStyle = this.dragonMode ? "#ff5500" : "#e1037d";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(lt.x + sway, lt.y, 14, 0, Math.PI * 2);
        ctx.fill();
      });

      // 도장 바닥 팔괘 원형 링
      ctx.strokeStyle = this.dragonMode ? "rgba(255, 85, 0, 0.35)" : "rgba(0, 210, 255, 0.25)";
      ctx.lineWidth = 3;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, K.H * 0.65, Math.min(K.W, K.H) * 0.38, 0, Math.PI * 2);
      ctx.stroke();

      // 2. 3D 적 및 타겟 렌더링
      for (const o of [...K.objs].sort((a, b) => a.z - b.z)) {
        const c = this.pos(o), r = this.size(o);
        Art.drawKungfuFighter(c, r, o);
      }

      // 3. 타격 POW! / CRACK! 이펙트 렌더링
      for (const f of this.fx) {
        const k = 1 - f.t / 0.38;
        ctx.globalAlpha = 1 - k * 0.6;
        ctx.font = `${60 + k * 70}px serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.dragonMode ? "🔥" : "👊", f.x, f.y);

        ctx.font = `900 ${28 + k * 22}px 'Rubik', sans-serif`;
        ctx.fillStyle = this.dragonMode ? "#ff5500" : "#ffd166";
        ctx.shadowColor = "#ff0055";
        ctx.shadowBlur = 16;
        const hitWord = f.type === "dummy" ? "SMASH!" : f.type === "oni" ? "CRACK!" : "POW!";
        ctx.fillText(hitWord, f.x, f.y - 50 - k * 20);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";
        ctx.globalAlpha = 1;
      }

      // 4. 철벽 가드(Iron Guard) 활성화 비주얼 쉴드
      if (this.guardActive) {
        ctx.save();
        const guardGrad = ctx.createRadialGradient(cx, K.H * 0.6, 20, cx, K.H * 0.6, 170);
        guardGrad.addColorStop(0, "rgba(255, 209, 102, 0.45)");
        guardGrad.addColorStop(0.7, "rgba(255, 150, 0, 0.25)");
        guardGrad.addColorStop(1, "rgba(255, 80, 0, 0)");
        ctx.fillStyle = guardGrad;
        ctx.beginPath();
        ctx.arc(cx, K.H * 0.6, 170, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 6;
        ctx.shadowColor = "#ffd166";
        ctx.shadowBlur = 25;
        ctx.stroke();

        ctx.font = "900 24px 'Rubik', sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText("🛡️ IRON GUARD ACTIVE", cx, K.H * 0.6);
        ctx.restore();
      }

      ctx.restore();

      // 5. 기(氣) 게이지 프로그레스 바 & 라이프
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.font = "32px serif";
      ctx.fillStyle = "#fff";
      ctx.fillText(heartsText(this.lives), K.W / 2, 100);

      // 기 게이지 (화면 상단 가로 바)
      const barW = Math.min(K.W * 0.45, 340);
      const barH = 14;
      const barX = K.W / 2 - barW / 2;
      const barY = 115;

      ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
      ctx.fillRect(barX, barY, barW, barH);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.strokeRect(barX, barY, barW, barH);

      const chiGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      chiGrad.addColorStop(0, "#ffd166");
      chiGrad.addColorStop(1, "#ff5500");
      ctx.fillStyle = chiGrad;
      ctx.fillRect(barX + 2, barY + 2, (barW - 4) * (this.chi / 100), barH - 4);

      ctx.font = "900 12px 'Rubik', sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`CHI ENERGY ${Math.floor(this.chi)}%`, K.W / 2, barY + 28);
      ctx.restore();

      if (this.flash > 0) {
        ctx.fillStyle = `rgba(255,50,50,${this.flash * 0.4})`;
        ctx.fillRect(0, 0, K.W, K.H);
      }

      if (this.t < 7) {
        topHud(K.useMouse ? "적을 클릭해 펀치! 중앙 클릭으로 가드!" : "주먹을 앞으로 쭉! 뻗어 펀치! 양손 모으면 가드!");
      }
    }
  };
}
