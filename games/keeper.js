// keeper 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, award, bodyHint, burst, ctx, drawSkeleton, elapsed, endGame, games, getBody, heartsText, mouse, pointers, popup, sfx, speak } = K;

  games.keeper = {
    body: true, bg: "#082112", camAlpha: 0.45,
    init() {
      this.lives = 5;
      this.goalW = Math.min(K.W * 0.72, 700);
      this.goalH = K.H * 0.65;
      this.saves = 0;
      this.flash = 0;
    },
    spawn() {
      // ⚡ 1.9배 쾌속 슈팅으로 진짜 월드컵 승부차기 같은 날렵한 반응성 부여
      const speed = (0.42 + elapsed() * 0.007) * (K.currentWave === 3 ? 1.35 : K.currentWave === 2 ? 1.18 : 1.0);
      
      // 저 멀리 페널티 스팟(출발 지점)에서 출발
      const startX = K.W / 2 + (Math.random() - 0.5) * 80;
      const startY = K.H * 0.44;
      
      // 골키퍼(나)가 지키는 골대 안쪽으로 날아오는 착탄 목표 좌표 (좌우 구석, 상단 구석 등)
      const targetX = K.W * 0.12 + Math.random() * (K.W * 0.76);
      const targetY = K.H * 0.16 + Math.random() * (K.H * 0.68);
      
      K.objs.push({
        z: 0.04, speed,
        startX, startY,
        targetX, targetY,
        x: startX, y: startY,
        rot: 0, r: 14, dead: false, saved: false,
        bounceVx: 0, bounceVy: 0
      });
    },
    interval: () => Math.max(0.32, 0.72 - elapsed() * 0.008),
    update(dt) {
      this.flash = Math.max(0, this.flash - dt * 2);
      for (const b of K.objs) {
        if (b.saved) {
          // 슈퍼 세이브 후 공이 튕겨나가는 물리 연출
          b.x += b.bounceVx * dt;
          b.y += b.bounceVy * dt;
          b.bounceVy += 400 * dt;
          b.rot += 0.2;
          continue;
        }

        b.z += b.speed * dt * (0.8 + b.z * 1.4);
        b.x = b.startX + (b.targetX - b.startX) * b.z;
        b.y = b.startY + (b.targetY - b.startY) * b.z;
        b.r = 14 + b.z * 56;
        b.rot += 0.12;

        if (!b.dead && !b.saved && b.z >= 0.75 && b.z <= 1.05) {
          let blocked = false;
          for (const p of pointers) {
            if (Math.hypot(p.x - b.x, p.y - b.y) < b.r + 75 + K.reach) { blocked = true; break; }
          }
          if (K.useMouse && Math.hypot(mouse.x - b.x, mouse.y - b.y) < b.r + 75 + K.reach) {
            blocked = true;
          }
          const skel = getBody();
          if (!blocked && skel) {
            const checkIds = [15, 16, 17, 18, 19, 20, 13, 14, 0, 11, 12];
            for (const idx of checkIds) {
              const pt = skel[idx];
              if (pt && (pt.v ?? 1) > 0.35 && Math.hypot(pt.x - b.x, pt.y - b.y) < b.r + 55 + K.reach) {
                blocked = true; break;
              }
            }
          }
          if (blocked) {
            b.saved = true;
            b.bounceVx = (b.x < K.W / 2 ? -1 : 1) * (200 + Math.random() * 250);
            b.bounceVy = -(280 + Math.random() * 200);
            this.saves++;
            sfx.gksave(b.x);
            burst(b.x, b.y, "#22c55e", 30);
            award(b.x, b.y, 3, "#22c55e");
            popup(b.x, b.y - 40, "SUPER SAVE! 🧤", "#22c55e");
          }
        }

        if (!b.dead && !b.saved && b.z >= 1.05) {
          b.dead = true;
          this.lives--;
          this.flash = 1;
          sfx.goal();
          speak(this.lives === 1 ? "마지막 골 찬스예요!" : "앗, 골인!");
          popup(b.x, b.y, "GOAL IN! ⚽", "#ff3366");
          if (this.lives <= 0) { endGame(); return; }
        }
      }
      K.objs = K.objs.filter((b) => !b.dead && b.z < 1.3);
    },
    draw() {
      Art.drawSoccerField(this.goalW, this.goalH, this.lives);
      const skel = getBody();
      if (!K.useMouse && skel) {
        drawSkeleton(skel, "rgba(34, 197, 94, 0.85)", 0.55);
        [15, 16].forEach((idx) => {
          const pt = skel[idx];
          if (pt && (pt.v ?? 1) > 0.35) {
            ctx.save();
            ctx.font = "40px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("🧤", pt.x, pt.y);
            ctx.restore();
          }
        });
      }
      if (K.useMouse) {
        ctx.save();
        ctx.font = "44px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("🧤", mouse.x, mouse.y);
        ctx.restore();
      }
      for (const b of K.objs) {
        if (b.saved) {
          ctx.save(); ctx.globalAlpha = 0.6;
          Art.drawSoccerBall(b.x, b.y, b.r * 0.9, b.rot);
          ctx.restore();
        } else {
          Art.drawSoccerBall(b.x, b.y, b.r, b.rot);
        }
      }
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "32px serif";
      ctx.fillStyle = "#fff"; ctx.fillText(heartsText(this.lives, 5), K.W / 2, 104);
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,50,50,${this.flash * 0.4})`; ctx.fillRect(0, 0, K.W, K.H); }
      bodyHint();
    }
  };
}
