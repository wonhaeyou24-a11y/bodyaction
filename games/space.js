// space 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, SHIELD_MAX, SPACE_HIT_Z, ctx, elapsed, games, pointers, sfx, spaceStep } = K;

  function spaceTarget() {
    const cx = K.W / 2, cy = K.H * 0.45, m = Math.min(K.W, K.H) * 0.36;
    for (let i = 0; i < 14; i++) {
      const tx = K.W * (-0.1 + Math.random() * 1.2), ty = K.H * (-0.05 + Math.random() * 1.1);
      if (Math.hypot(tx - cx, ty - cy) >= m) return { tx, ty };
    }
    const a = Math.random() * Math.PI * 2;
    return { tx: cx + Math.cos(a) * m * 1.3, ty: cy + Math.sin(a) * m * 1.3 };
  }

  games.space = {
    bg: "#04050f",
    camAlpha: 0.3,
    spawn() {
      const big = Math.random() < 0.18;
      const { tx, ty } = spaceTarget();
      // ⚡ 유성 비행 속도 대폭 상향 (도달 시간 4초 -> 2.1초의 박진감 넘치는 메테오 샤워)
      K.objs.push({ z: 0.04, speed: (0.44 + elapsed() * 0.008) * (big ? 0.85 : 1), big, hp: big ? 2 : 1, tx, ty,
        base: big ? 1.35 : 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.08,
        seed: Math.random() * 100, hitFlash: 0 });
      sfx.incoming(K.objs[K.objs.length - 1].tx);
    },
    interval: () => Math.max(0.26, 0.62 - elapsed() * 0.008),
    pos(o) { return { x: K.W / 2 + (o.tx - K.W / 2) * o.z, y: K.H * 0.45 + (o.ty - K.H * 0.45) * o.z }; },
    size(o) { return Math.min(K.W, K.H) * 0.14 * o.base * (0.12 + o.z * 1.1); },
    update(dt) { spaceStep(dt, pointers); },
    draw() {
      if (!K.stars) K.stars = Array.from({ length: 160 }, () => ({ a: Math.random() * 6.283, z: Math.random() }));
      ctx.fillStyle = "#fff";
      for (const s of K.stars) {
        s.z += 0.004 + s.z * 0.012; if (s.z > 1) { s.z = 0.01; s.a = Math.random() * 6.283; }
        const d = s.z * Math.hypot(K.W, K.H) * 0.6, d0 = d * 0.9;
        ctx.strokeStyle = `rgba(255,255,255,${0.2 + s.z * 0.8})`; ctx.lineWidth = 1 + s.z * 2;
        ctx.beginPath(); ctx.moveTo(K.W / 2 + Math.cos(s.a) * d0, K.H * 0.45 + Math.sin(s.a) * d0);
        ctx.lineTo(K.W / 2 + Math.cos(s.a) * d, K.H * 0.45 + Math.sin(s.a) * d); ctx.stroke();
      }
      for (const o of K.objs) {                         // 떨어질 곳 표시 (점선 원): 가까워질수록 또렷해져요
        const rr = this.size({ ...o, z: 1 }) * 0.55;
        ctx.save(); ctx.globalAlpha = 0.12 + 0.4 * o.z; ctx.strokeStyle = o.z >= SPACE_HIT_Z ? "#ffb347" : "#9fb4ff"; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(o.tx, o.ty, rr, 0, 7); ctx.stroke(); ctx.restore();
      }
      for (const o of [...K.objs].sort((a, b) => a.z - b.z)) {
        const c = this.pos(o), r = this.size(o), c0 = this.pos({ ...o, z: o.z * 0.75 });
        ctx.save(); if (o.z < SPACE_HIT_Z) ctx.globalAlpha = 0.5;      // 아직 멀어서 못 터뜨려요
        Art.drawMeteor(c, c0, r, o);
        ctx.restore();
      }
      if (K.flash > 0) { ctx.fillStyle = `rgba(255,50,50,${K.flash * 0.45})`; ctx.fillRect(0, 0, K.W, K.H); }
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.font = "32px serif";
      ctx.fillText("🛡️".repeat(Math.max(K.shield, 0)) + "▫️".repeat(SHIELD_MAX - Math.max(K.shield, 0)), K.W / 2, 104);
    },
    trail: "#00d2ff",
  };
}
