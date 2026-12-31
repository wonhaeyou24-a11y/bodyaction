// versus 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { burst, ctx, elapsed, games, pointers, popup, segHitsCircle, sfx } = K;

  games.versus = {
    ...games.balloon,
    bg: "#1f2a44", camAlpha: 0.6, versus: true,
    trail: (p) => (p.x < K.W / 2 ? "#4c8dff" : "#ff5d8f"),
    init() { this.s = [0, 0]; },
    scoreText() { return `🔵 ${this.s[0]} : ${this.s[1]} 🔴`; },
    update(dt) {
      for (const o of K.objs) o.y += o.vy * dt * 60 * (1 + elapsed() * 0.010);
      K.objs = K.objs.filter((o) => o.y > -o.r * 2);
      for (const p of pointers) for (const o of K.objs) {
        if (o.dead || !segHitsCircle(p.px, p.py, p.x, p.y, o.x, o.y, o.r + 10)) continue;
        o.dead = true; const side = p.x < K.W / 2 ? 0 : 1, pts = o.gold ? 3 : 1; this.s[side] += pts;
        burst(o.x, o.y, side ? "#ff5d8f" : "#4c8dff"); popup(o.x, o.y, "+" + pts, side ? "#ff9fbf" : "#9fc0ff");
        sfx.pop(o.x);
      }
      K.objs = K.objs.filter((o) => !o.dead);
    },
    draw() {
      ctx.fillStyle = "rgba(76,141,255,.10)"; ctx.fillRect(0, 0, K.W / 2, K.H);
      ctx.fillStyle = "rgba(255,93,143,.10)"; ctx.fillRect(K.W / 2, 0, K.W / 2, K.H);
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.moveTo(K.W / 2, 0); ctx.lineTo(K.W / 2, K.H); ctx.stroke(); ctx.setLineDash([]);
      games.balloon.draw.call(this);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "900 64px sans-serif"; ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.fillText(this.s[0], K.W * 0.25, K.H - 80); ctx.fillText(this.s[1], K.W * 0.75, K.H - 80);
    },
  };
}
