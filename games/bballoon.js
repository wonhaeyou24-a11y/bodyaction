// bballoon 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, COLORS, award, bodyHint, bodyHitters, burst, ctx, drawHitters, drawSkeleton, elapsed, games, getBody, popup, segHit, sfx, speak } = K;

  games.bballoon = {
    bg: "#2a2a5a", camAlpha: 0.85, body: true, noCursor: true,
    init() { this.pp = {}; this.pops = 0; this.kicks = 0; this.heads = 0; this.hs = []; this.warned = false; },
    result() { return ` · 풍선 ${this.pops}개 · 발차기 ${this.kicks} · 헤딩 ${this.heads}`; },
    spawn() {
      const bomb = !K.isFeverTime && K.currentWave >= 2 && Math.random() < 0.10;
      const isGold = !bomb && (K.isFeverTime ? Math.random() < 0.38 : (K.currentWave === 2 ? Math.random() < 0.15 : Math.random() < 0.08));
      const r = (46 + Math.random() * 26) * Math.max(0.8, Math.min(1.4, K.H / 720));
      const speedBonus = K.currentWave === 3 ? 1.35 : K.currentWave === 2 ? 1.18 : 1.0;
      // ⚡ 2배 고속 상승으로 전신 펀치 및 킥 연타감 강화
      K.objs.push({ x: r + Math.random() * (K.W - 2 * r), y: K.H + r, r, vy: -(2.8 + Math.random() * 3.4) * (K.H / 800) * speedBonus,
        color: isGold ? "#ffd700" : COLORS[(Math.random() * COLORS.length) | 0], gold: isGold, bomb, ph: Math.random() * 6.28, t: 0 });
    },
    interval: () => Math.max(0.20, 0.40 - elapsed() * 0.005),
    update(dt) {
      for (const o of K.objs) { o.t += dt; o.y += o.vy * dt * 60 * (1 + elapsed() * 0.009); o.x += Math.sin(o.t * 2 + o.ph) * 0.9 * (K.H / 800); }
      K.objs = K.objs.filter((o) => o.y > -o.r * 2);
      const hs = this.hs = bodyHitters(this);
      for (const h of hs) for (const o of K.objs) {
        if (o.dead || !segHit(h.px, h.py, h.x, h.y, o.x, o.y, o.r * 0.92 + h.r)) continue;
        o.dead = true;
        if (o.bomb) {
          K.score = Math.max(0, K.score - 5); K.combo = 0;
          burst(o.x, o.y, "#ff3030", 28); popup(o.x, o.y, "-5", "#ff5d5d"); sfx.bomb(o.x);
          if (!this.warned) { this.warned = true; speak("검은 폭탄 풍선은 피하세요!"); }
          continue;
        }
        let pts = o.gold ? 5 : 1, tag = null;
        if (h.kind === "foot") { pts += 1; this.kicks++; tag = "발차기! 🦶"; }
        else if (h.kind === "head") { pts += 1; this.heads++; tag = "헤딩! ⚽"; }
        this.pops++;
        burst(o.x, o.y, o.color, o.gold ? 24 : 14);
        award(o.x, o.y, pts, o.gold ? "#ffd700" : "#fff"); sfx.pop(o.x, o.gold);
        if (tag) popup(o.x, o.y - o.r, tag, "#ffd166");
      }
      K.objs = K.objs.filter((o) => !o.dead);
    },
    draw() {
      for (const o of K.objs) {
        if (o.bomb) {
          ctx.save(); ctx.fillStyle = "#1c1c28"; ctx.strokeStyle = "#ff4d4d"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill(); ctx.stroke();
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `${o.r * 1.2}px serif`; ctx.fillText("💣", o.x, o.y + 2); ctx.restore();
        } else Art.drawBalloon(o.x, o.y, o.r, o.color, o.gold);
      }
      drawSkeleton(getBody(), "#7df9ff", 0.7);
      drawHitters(this.hs || []);
      bodyHint();
    },
  };
}
