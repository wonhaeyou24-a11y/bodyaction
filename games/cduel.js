// cduel 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { DUEL, addShake, anglesOf, armVel, award, bodyHint, burst, characterById, ckeys, createDuel, ctx, drawCharacter, endGame, games, getBody, heartsLine, hintText, kbEdge, loadCharacterId, mouse, newPunchState, popup, preloadPuppet, recKey, sfx, skeletonFromAngles, skeletonFromBody, skeletonRetarget, skeletonToPx, speak, staticLayer, stepDuel, stepPunchN, triggerWaveBanner } = K;

  const IDLE_ANGLES = anglesOf({ arms: [100, 100, 80, 80], legs: null });

  function gameCharacterSkeleton(hipX, hipY, u) {
    const b = getBody(), sk = b ? skeletonFromBody(b) : null;
    return sk ? skeletonRetarget(sk, [hipX, hipY], u) : skeletonToPx(skeletonFromAngles(IDLE_ANGLES), hipX, hipY - u, u);
  }

  function drawGameCharacter(sk, t, mood) { try { drawCharacter(ctx, K.currentCharacterId, sk, { t, mood, shadow: false }); } catch {} }

  function prepareCharacter() {
    K.currentCharacterId = loadCharacterId(localStorage, recKey("character_v1"));
    const c = characterById(K.currentCharacterId); if (c?.art) preloadPuppet(c.id);
  }

  function drawEnemyArt(id, x, feetY, S, t, o) {              // x: 가운데, feetY: 발 위치, S: 키(px)
    ctx.save(); ctx.translate(x, feetY); ctx.lineJoin = "round"; const OUT = "#2a1a3a", lw = Math.max(2, S * 0.022);
    if (o.dead) ctx.globalAlpha = 0.45;
    const lunge = o.lunge || 0; ctx.translate(-lunge, 0);
    if (o.hurt > 0) ctx.translate((Math.random() - 0.5) * S * 0.04, 0);
    const body = (c1, c2) => { const g = ctx.createLinearGradient(0, -S, 0, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); return g; };
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(0, 4, S * 0.42, S * 0.06, 0, 0, 7); ctx.fill();
    const eye = (ex, ey, r) => { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex, ey, r, 0, 7); ctx.fill(); ctx.strokeStyle = OUT; ctx.lineWidth = lw * 0.7; ctx.stroke(); ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(ex - r * 0.25, ey + r * 0.1, r * 0.5, 0, 7); ctx.fill(); };
    if (id === "slime") {
      const sq = 1 + Math.sin(t * 4) * 0.06 + (o.windup || 0) * 0.15; ctx.scale(1 / sq, sq);
      ctx.fillStyle = body("#9dff8a", "#2fbf55"); ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-S * 0.42, 0); ctx.bezierCurveTo(-S * 0.5, -S * 0.5, -S * 0.2, -S * 0.7, 0, -S * 0.7); ctx.bezierCurveTo(S * 0.2, -S * 0.7, S * 0.5, -S * 0.5, S * 0.42, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      eye(-S * 0.14, -S * 0.36, S * 0.075); eye(S * 0.14, -S * 0.36, S * 0.075);
      ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, -S * 0.22, S * 0.1, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(-S * 0.22, -S * 0.55, S * 0.08, S * 0.04, -0.6, 0, 7); ctx.fill();
    } else if (id === "goblin") {
      ctx.fillStyle = "#7a5230"; ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.beginPath(); ctx.roundRect(-S * 0.2, -S * 0.52, S * 0.4, S * 0.4, S * 0.08); ctx.fill(); ctx.stroke();           // 몸
      ctx.fillStyle = "#3f6b3a"; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.roundRect(sg * S * 0.12 - S * 0.07, -S * 0.14, S * 0.14, S * 0.14, 4); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = body("#a8e063", "#56ab2f"); for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * S * 0.28, -S * 0.82); ctx.lineTo(sg * S * 0.62, -S * 0.9); ctx.lineTo(sg * S * 0.3, -S * 0.66); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // 귀
      ctx.beginPath(); ctx.arc(0, -S * 0.72, S * 0.3, 0, 7); ctx.fill(); ctx.stroke(); eye(-S * 0.11, -S * 0.74, S * 0.07); eye(S * 0.11, -S * 0.74, S * 0.07);
      ctx.strokeStyle = OUT; ctx.beginPath(); ctx.moveTo(-S * 0.12, -S * 0.6); ctx.lineTo(S * 0.12, -S * 0.62); ctx.stroke();
      ctx.strokeStyle = "#6a4a20"; ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(-S * 0.3, -S * 0.36, S * 0.28, -1.2, 1.2); ctx.stroke(); ctx.lineWidth = lw * 0.5; ctx.beginPath(); ctx.moveTo(-S * 0.3 + Math.cos(-1.2) * S * 0.28, -S * 0.36 + Math.sin(-1.2) * S * 0.28); ctx.lineTo(-S * 0.3 + Math.cos(1.2) * S * 0.28, -S * 0.36 + Math.sin(1.2) * S * 0.28); ctx.stroke();    // 활
    } else if (id === "skeleton") {
      ctx.fillStyle = "#f4f1e6"; ctx.strokeStyle = OUT; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(0, -S * 0.74, S * 0.27, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.roundRect(-S * 0.15, -S * 0.52, S * 0.3, S * 0.12, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1a1030"; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * S * 0.1, -S * 0.76, S * 0.07, S * 0.09, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = "#ff4d5e"; for (const sg of [-1, 1]) { ctx.beginPath(); ctx.arc(sg * S * 0.1, -S * 0.75, S * 0.025, 0, 7); ctx.fill(); }
      ctx.strokeStyle = "#f4f1e6"; ctx.lineWidth = S * 0.05; ctx.lineCap = "round"; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-S * 0.18, -S * 0.38 + i * S * 0.07); ctx.lineTo(S * 0.18, -S * 0.38 + i * S * 0.07); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -S * 0.4); ctx.lineTo(0, -S * 0.1); ctx.moveTo(-S * 0.08, -S * 0.1); ctx.lineTo(-S * 0.1, 0); ctx.moveTo(S * 0.08, -S * 0.1); ctx.lineTo(S * 0.1, 0); ctx.stroke();
      ctx.fillStyle = o.guarding ? "#7df9ff" : "#9aa7c7"; ctx.strokeStyle = OUT; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(-S * 0.3, -S * 0.3, S * 0.18, S * 0.24, 0, 0, 7); ctx.fill(); ctx.stroke();                          // 방패
    } else {                                                                              // dragon
      ctx.fillStyle = body("#ff7b5c", "#b8242c"); ctx.strokeStyle = OUT; ctx.lineWidth = lw;
      const flap = Math.sin(t * 3) * S * 0.04;
      for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sg * S * 0.2, -S * 0.55); ctx.quadraticCurveTo(sg * S * 0.75, -S * (0.95 + flap / S), sg * S * 0.7, -S * 0.3); ctx.quadraticCurveTo(sg * S * 0.45, -S * 0.42, sg * S * 0.2, -S * 0.3); ctx.closePath(); ctx.fillStyle = "#c93a4a"; ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = body("#ff8a6c", "#b8242c"); ctx.beginPath(); ctx.ellipse(0, -S * 0.34, S * 0.34, S * 0.34, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd9a8"; ctx.beginPath(); ctx.ellipse(0, -S * 0.26, S * 0.2, S * 0.24, 0, 0, 7); ctx.fill();
      ctx.fillStyle = body("#ff8a6c", "#d03a44"); ctx.beginPath(); ctx.ellipse(-S * 0.18, -S * 0.78, S * 0.3, S * 0.24, 0, 0, 7); ctx.fill(); ctx.stroke();      // 머리(왼쪽을 봄)
      ctx.fillStyle = "#ffd84a"; for (const sg of [0.12, 0.34]) { ctx.beginPath(); ctx.moveTo(-S * 0.18 + sg * S, -S * 0.98); ctx.lineTo(-S * 0.1 + sg * S, -S * 1.12); ctx.lineTo(-S * 0.02 + sg * S, -S * 0.96); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      eye(-S * 0.3, -S * 0.82, S * 0.06); ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(-S * 0.44, -S * 0.72, S * 0.02, 0, 7); ctx.fill();
      if ((o.windup || 0) > 0) { ctx.fillStyle = `rgba(255,170,40,${0.4 + 0.5 * o.windup})`; ctx.beginPath(); ctx.arc(-S * 0.46, -S * 0.7, S * (0.05 + 0.08 * o.windup), 0, 7); ctx.fill(); }
    }
    if (o.hurt > 0) { ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, o.hurt * 3)})`; ctx.fillRect(-S, -S * 1.3, S * 2, S * 1.4); }
    ctx.restore();
  }

  games.cduel = {
    bg: "#14102b", camAlpha: 0, camPip: true, noCostume: true, body: true, noCursor: true, manual: true,
    init() {
      prepareCharacter();
      this.d = createDuel({ rng: K.rng }); this.fsm = newPunchState(); this.t = 0; this.kp = {}; this.sUp = false; this.ultT = 0; this.lastSwing = -9; this.flash = 0; this.parryFx = 0; this.hurtFx = 0; this.mouseWas = false; this.src = "";
      this.hudT = 0;
    },
    result() { const d = this.d; return ` · 처치 ${d.kills} · 패링 ${d.parries} · 막기 ${d.blocks}`; },
    update(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt * 2.5); this.parryFx = Math.max(0, this.parryFx - dt * 2.5); this.hurtFx = Math.max(0, this.hurtFx - dt * 2.2);
      const now = performance.now(), d = this.d;
      let swing = 0, shield = false, ultIn = false;
      // 키보드/마우스 (테스트 · 보조)
      const mdown = K.useMouse && mouse.down; if (mdown && !this.mouseWas) swing = 1.4; this.mouseWas = !!mdown;
      if (kbEdge(this.kp, " ") || kbEdge(this.kp, "j")) swing = Math.max(swing, 1.4);
      if (ckeys.has("shift") || ckeys.has("s")) shield = true;
      if (ckeys.has("u")) ultIn = true;
      // 몸 입력: 오른손 휘두르기 = 어깨 기준 3D 속도(armtrack+punch), 왼손 올리기 = 방패, 양손 번쩍 = 필살기
      const b = !K.useMouse ? getBody() : null, sk = b ? skeletonFromBody(b) : null;
      if (sk) {
        const hit = stepPunchN(this.fsm, armVel[0].vN(now), dt, undefined, armVel[0].dir(now)); if (hit.strike) swing = Math.max(swing, hit.intensity);
        const lwVis = b[15] && b[15].v >= 0.4, rwVis = b[16] && b[16].v >= 0.4;
        const dyL = (sk.lw[1] - sk.ls[1]) / sk.u;                                  // 왼손목이 왼어깨보다 얼마나 아래인지 (몸통 길이 단위)
        this.sUp = lwVis && (this.sUp ? dyL < 0.6 : dyL < 0.32);                   // 올릴 때 0.32, 내릴 때 0.6 (덜덜거림 방지)
        if (this.sUp) shield = true;
        const above = lwVis && rwVis && sk.lw[1] < sk.head[1] && sk.rw[1] < sk.head[1];
        this.ultT = above ? this.ultT + dt : 0; if (this.ultT > 0.25) ultIn = true;
      }
      if (swing > 0) this.lastSwing = this.t;
      const ev = stepDuel(d, { swing, shield, ult: ultIn }, dt);
      const ex = K.W * 0.72, ey = K.H * 0.5, cx = K.W * 0.28;
      for (const e of ev) {
        switch (e.type) {
          case "enemyAttack": sfx.incoming?.(ex); if (e.kind === "melee") speak("가까이 와요! 칼로 끊거나 방패!"); break;
          case "enemyHit": { const pts = e.src === "swing" ? Math.round(e.amount * 2) : 0; if (pts) award(ex, ey - 80, pts, "#ffd166"); burst(ex, ey - 40, e.src === "ult" ? "#ffd84a" : "#ff6b6b", e.src === "ult" ? 40 : 14); sfx.slice?.(ex); break; }
          case "clang": sfx.chip(ex); popup(ex, ey - 120, "CLANG!", "#9fe8ff"); break;
          case "guardBreak": award(ex, ey - 100, 4, "#7df9ff"); popup(ex, ey - 140, "방어 깨짐!", "#7df9ff"); sfx.levelUp(); break;
          case "interrupt": award(ex, ey - 100, 5, "#80ed99"); popup(ex, ey - 140, "공격 끊기! ✂️", "#80ed99"); sfx.chip(ex); break;
          case "block": award(cx + 80, ey - 40, 2, "#7df9ff"); popup(cx + 80, ey - 90, "BLOCK 🛡️", "#7df9ff"); sfx.chip(cx); burst(cx + 80, ey - 40, "#7df9ff", 14); this.parryFx = 0.4; break;
          case "parry": award(cx + 80, ey - 40, 10, "#ffd84a"); popup(cx + 80, ey - 100, "PARRY!! ⚡", "#ffd84a"); sfx.levelUp(); sfx.pop(cx, true); burst(cx + 80, ey - 40, "#ffd84a", 30); this.parryFx = 1; addShake?.(0.12, 6); break;
          case "hit": K.combo = 0; this.hurtFx = 1; sfx.crash(); addShake?.(0.2, 8); popup(cx, ey - 100, `-${e.dmg}`, "#ff6b6b"); if (d.hp === 1) speak("한 번 더 맞으면 끝이에요!"); else speak("앗!"); break;
          case "shieldBreak": popup(cx, ey - 120, "방패 지침! 😵", "#ff9a9a"); sfx.chip(cx); break;
          case "ultimate": award(ex, ey - 100, 30, "#ffd84a"); popup(K.W / 2, K.H * 0.3, "필살기!!! 💥", "#ffd84a"); sfx.levelUp(); sfx.bomb?.(ex); addShake?.(0.3, 14); this.flash = 1; break;
          case "enemyDown": award(ex, ey - 80, 20 * (e.stage + 1), "#ffd166"); burst(ex, ey - 40, "#ffd84a", 40); sfx.levelUp(); speak(e.boss ? "보스를 쓰러뜨렸어요!" : "쓰러뜨렸어요!"); break;
          case "stage": triggerWaveBanner(`STAGE ${e.stage + 1}`, d.enemy.name, false); break;
          case "over": endGame(); return;
        }
      }
    },
    draw() {
      const d = this.d; if (!d) return; const e = d.enemy, t = this.t;
      const gy = K.H * 0.9, ex = K.W * 0.72, S = K.H * 0.36, cx = K.W * 0.28, u = K.H * 0.16;
      // 배경: 어두운 성 안 + 바닥
      ctx.drawImage(staticLayer("cduel", (c) => {
        const bg = c.createLinearGradient(0, 0, 0, K.H); bg.addColorStop(0, "#1a1240"); bg.addColorStop(0.62, "#3a1f66"); bg.addColorStop(0.63, "#1e1236"); bg.addColorStop(1, "#120a24"); c.fillStyle = bg; c.fillRect(0, 0, K.W, K.H);
        c.fillStyle = "rgba(255,255,255,.06)"; for (let i = 0; i < 5; i++) { const x = K.W * (0.1 + i * 0.2); c.beginPath(); c.roundRect(x - 40, K.H * 0.16, 80, K.H * 0.42, [40, 40, 0, 0]); c.fill(); }
      }), 0, 0, K.W, K.H);
      for (const x of [K.W * 0.08, K.W * 0.92]) { ctx.fillStyle = "#ffb347"; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 7 + x); ctx.beginPath(); ctx.arc(x, K.H * 0.4, 14, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = "#3a2a1a"; ctx.fillRect(x - 3, K.H * 0.4, 6, K.H * 0.5); }
      // 적
      const atk = d.atk, wp = atk ? Math.min(1, atk.t / atk.T) : 0;
      const lunge = atk && atk.kind === "melee" ? Math.max(0, wp - 0.7) / 0.3 * (ex - cx) * 0.3 : 0;
      if (!e.dead || d.pause > 0.6) drawEnemyArt(e.id, ex, gy, S, t, { hurt: e.hurt, dead: e.dead, guarding: e.guarding > 0, windup: atk ? wp : 0, lunge });
      // 적 체력
      const bw = K.W * 0.2, bx = ex - bw / 2, by = K.H * 0.31; ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.beginPath(); ctx.roundRect(bx - 3, by - 3, bw + 6, 20, 8); ctx.fill(); ctx.fillStyle = e.stun > 0 ? "#7df9ff" : "#ff5d73"; ctx.beginPath(); ctx.roundRect(bx, by, bw * Math.max(0, e.hp) / e.maxHp, 14, 6); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "800 15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(`${e.name}  ·  STAGE ${d.stage + 1}${e.stun > 0 ? "  😵" : e.guarding > 0 ? "  🛡️" : ""}`, ex, by - 6);
      // 적 공격 표시 (화살/불꽃/슬라임 탄) + 준비 동작 경고
      if (atk) {
        const mx = ex - S * 0.42, my = gy - S * 0.6, tx = cx + 70, ty = gy - K.H * 0.2;
        if (atk.kind === "melee") { ctx.fillStyle = `rgba(255,80,80,${0.25 + 0.35 * Math.abs(Math.sin(t * 10))})`; ctx.beginPath(); ctx.arc(ex, gy - S * 0.5, S * 0.55 * (0.6 + wp * 0.5), 0, 7); ctx.fill(); ctx.font = `900 ${S * 0.3}px sans-serif`; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", ex, gy - S * 1.15); }
        else {
          const px = mx + (tx - mx) * wp, arc = atk.kind === "lob" ? Math.sin(Math.PI * wp) * K.H * 0.22 : 0, py = my + (ty - my) * wp - arc;
          ctx.save(); ctx.translate(px, py);
          if (atk.kind === "arrow") { ctx.rotate(Math.atan2(ty - my, tx - mx)); ctx.strokeStyle = "#e8d9b0"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(20, 0); ctx.stroke(); ctx.fillStyle = "#ff4d5e"; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(14, -9); ctx.lineTo(14, 9); ctx.fill(); }
          else if (atk.kind === "fire") { for (let i = 3; i >= 0; i--) { ctx.fillStyle = `rgba(255,${120 + i * 30},40,${0.9 - i * 0.2})`; ctx.beginPath(); ctx.arc(i * 14, 0, 26 - i * 4, 0, 7); ctx.fill(); } }
          else { ctx.fillStyle = "#6bff8a"; ctx.strokeStyle = "#1f7a38"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill(); ctx.stroke(); }
          ctx.restore();
          // 도착 지점 표시 (방패를 올릴 타이밍): 가까워질수록 또렷하게, 패링 구간에서는 금색
          const inParry = atk.T - atk.t <= DUEL.PARRY_WINDOW + DUEL.LAG;
          ctx.strokeStyle = inParry ? "#ffd84a" : "rgba(255,255,255,.45)"; ctx.lineWidth = inParry ? 6 : 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.arc(tx, ty, 54 + (1 - wp) * 26, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      // 캐릭터 + 검 + 방패
      const hipY = gy - 1.72 * u, sk = gameCharacterSkeleton(cx, hipY, u);
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(cx, gy + 4, u * 0.9, u * 0.12, 0, 0, 7); ctx.fill();
      ctx.save(); if (this.hurtFx > 0 && Math.floor(t * 20) % 2) ctx.globalAlpha = 0.5;
      drawGameCharacter(sk, t, d.shieldUp || this.t - this.lastSwing < 0.3 ? "happy" : "normal"); ctx.restore();
      this.drawWeapons(sk, d);
      // 검 휘두른 궤적
      if (t - this.lastSwing < 0.22) { const k = (t - this.lastSwing) / 0.22; ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 10 * (1 - k); ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx + u * 0.5, gy - u * 2.2, u * (1.4 + k * 1.2), -1.1 + k * 0.5, 0.3 + k * 0.6); ctx.stroke(); ctx.restore(); }
      // 플레이어 상태: 하트, 필살기 게이지, 방패 스태미나
      heartsLine(d.hp, d.maxHp);
      const gx = 18, gy2 = K.H * 0.2; ctx.save(); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = "800 14px sans-serif";
      const bar = (label, v, col, y) => { ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.roundRect(gx, y, 160, 16, 8); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(gx, y, Math.max(0, 160 * v), 16, 8); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(label, gx + 168, y + 8); };
      bar(d.gauge >= DUEL.GAUGE_MAX ? "필살기 준비! 양손 번쩍!" : "필살기", d.gauge / DUEL.GAUGE_MAX, d.gauge >= DUEL.GAUGE_MAX ? "#ffd84a" : "#c77dff", gy2); bar(d.broken > 0 ? "방패 지침" : "방패", d.stamina, d.broken > 0 ? "#ff9a9a" : "#4cc9f0", gy2 + 24); ctx.restore();
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,230,120,${this.flash * 0.4})`; ctx.fillRect(0, 0, K.W, K.H); }
      if (this.hurtFx > 0) { ctx.fillStyle = `rgba(255,50,50,${this.hurtFx * 0.3})`; ctx.fillRect(0, 0, K.W, K.H); }
      hintText(K.useMouse ? "클릭/Space 검 · Shift 방패 · U 필살기" : "오른손 휘두르기 = 검 · 왼손 올리기 = 방패 · 양손 번쩍 = 필살기", K.H * 0.4, 10, t);
      bodyHint();
    },
    drawWeapons(sk, d) {
      const u = sk.u; ctx.save(); ctx.lineJoin = "round"; ctx.lineCap = "round";
      // 검: 오른손(화면 오른쪽) 손목에서 팔 방향으로 뻗기
      const rw = sk.rw, re = sk.re; let ang = Math.atan2(rw[1] - re[1], rw[0] - re[0]); if (!Number.isFinite(ang)) ang = -1.2;
      const swing = this.t - this.lastSwing < 0.2; const len = u * 1.25;
      ctx.translate(rw[0], rw[1]); ctx.rotate(ang);
      ctx.fillStyle = "#8a5a2a"; ctx.fillRect(-u * 0.12, -u * 0.04, u * 0.22, u * 0.08);
      ctx.fillStyle = "#ffd84a"; ctx.strokeStyle = "#3a2a00"; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(u * 0.08, -u * 0.17, u * 0.07, u * 0.34, 3); ctx.fill(); ctx.stroke();
      const g = ctx.createLinearGradient(0, -u * 0.06, 0, u * 0.06); g.addColorStop(0, "#fff"); g.addColorStop(1, "#9fb4d8"); ctx.fillStyle = g; ctx.strokeStyle = swing ? "#fff" : "#1a2a4a"; ctx.lineWidth = swing ? 5 : 3;
      ctx.beginPath(); ctx.moveTo(u * 0.15, -u * 0.06); ctx.lineTo(len, -u * 0.02); ctx.lineTo(len + u * 0.12, 0); ctx.lineTo(len, u * 0.02); ctx.lineTo(u * 0.15, u * 0.06); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      // 방패: 왼손(화면 왼쪽) 앞에 둥근 방패. 올리면 커지고 빛나요
      const lw = sk.lw, up = d.shieldUp, R = u * (up ? 0.62 : 0.42); ctx.save(); ctx.translate(lw[0] - u * 0.1, lw[1] - u * 0.1);
      ctx.globalAlpha = d.broken > 0 ? 0.4 : 1; const sg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R); sg.addColorStop(0, "#9fe8ff"); sg.addColorStop(1, up ? "#2a7ad8" : "#3a5a9a");
      ctx.fillStyle = sg; ctx.strokeStyle = up ? "#fff" : "#1a2a4a"; ctx.lineWidth = up ? 6 : 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#ffd84a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, 7); ctx.stroke(); ctx.fillStyle = "#ffd84a"; ctx.font = `900 ${R * 0.7}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("★", 0, R * 0.04);
      if (this.parryFx > 0) { ctx.strokeStyle = `rgba(255,216,74,${this.parryFx})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R * (1.1 + (1 - this.parryFx) * 0.9), 0, 7); ctx.stroke(); }
      ctx.restore(); ctx.restore();
    },
  };
}
