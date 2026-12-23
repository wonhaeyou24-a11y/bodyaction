// 러너 점프/앉기 판정을 "느린 AI·늦은 영상·골반 안 보임·가까이/멀리 서기" 같은 어려운 조건에서 시험해요:  node test/jump-stress.mjs
// (기본 시험은 AI 20Hz인데, 실제 컴퓨터는 게임 중 5~10Hz로 느려질 수 있어서 그 조건을 따로 확인)
import { AlphaBeta } from "../tracker.js";
import * as J from "../jump.js";
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const BODY_AB = { alpha: 0.55, beta: 0.18, tau: 60, maxPredictMs: 120, stillSpeed: 0.04, jumpPx: 300 };
const FPS = 60;
const jumpAt = (t0, h, d) => (tt) => { const u = (tt - t0) / d; return u > 0 && u < 1 ? -4 * h * u * (1 - u) : 0; };
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const duckAt = (t0, depth, down, hold, up) => (tt) => depth * (ease((tt - t0) / down) - ease((tt - t0 - down - hold) / up));

/** cond: {aiHz, lat(초), hip(골반 보임), tl(몸통 길이 px), noise(px), vis} */
function run(seconds, yAt, cond, seed) {
  const { aiHz = 20, lat = 0.04, hip = true, tl: TL = 200, noise = 2, vis = 0.9, hipVis = 0.9 } = cond, rng = mulberry(seed);
  const trk = [11, 12, 23, 24].map(() => new AlphaBeta(BODY_AB)), s = J.newJumpState(); const jumps = [], duckT = []; let aiNext = 0;
  for (let i = 0; i < seconds * FPS; i++) {
    const tt = i / FPS, now = 1000 + tt * 1000;
    if (tt >= aiNext) {
      aiNext = tt + (1 / aiHz) * (0.7 + rng() * 0.6); const y = 300 + yAt(tt - lat);
      [[340, y], [460, y], [360, y + TL], [440, y + TL]].forEach(([x, yy], k) => trk[k].update(x + (rng() - 0.5) * noise, yy + (rng() - 0.5) * 2 * noise, now));
    }
    const b = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
    [11, 12, 23, 24].forEach((idx, k) => { const p = trk[k].ready ? trk[k].at(now) : { x: 0, y: 0 }; b[idx] = { x: p.x, y: p.y, v: idx < 20 ? vis : hip ? hipVis : 0.05 }; });
    const sm = J.jumpSample(b); if (!sm) continue;
    const r = J.stepJump(s, sm, 1 / FPS, now); if (r.jump) jumps.push(tt); if (r.duck) duckT.push(tt);
  }
  return { jumps, duckT };
}
const N = 16;
const jumpRate = (cond, hFrac, d) => { const TL = cond.tl ?? 200; let ok = 0; for (let k = 0; k < N; k++) if (run(4.5, jumpAt(2.2, hFrac * TL, d), cond, 100 + k).jumps.some((t) => t > 2.1 && t < 3.0)) ok++; return ok; };
const duckRate = (cond, dep) => { const TL = cond.tl ?? 200; let ok = 0; for (let k = 0; k < N; k++) { const r = run(5.5, duckAt(2, dep * TL, 0.3, 1.0, 0.3), cond, 200 + k); if (r.duckT.filter((t) => t > 2.5 && t < 3.2).length >= 0.5 * 0.7 * FPS) ok++; } return ok; };
const falseJumps = (cond, f, secs = 20) => { let n = 0; for (let k = 0; k < 4; k++) n += run(secs, f, cond, 300 + k).jumps.length; return n; };
const stuckDuck = (cond, f) => { let worst = 0; for (let k = 0; k < 4; k++) { const r = run(14, f, cond, 400 + k); worst = Math.max(worst, r.duckT.filter((t) => t > 9).length / FPS); } return worst.toFixed(1); };

const CONDS = [
  ["AI 20Hz 보통", { aiHz: 20 }],
  ["AI 10Hz", { aiHz: 10 }],
  ["AI 6Hz + 늦게 도착 0.25초", { aiHz: 6, lat: 0.25 }],
  ["AI 10Hz 골반 안 보임(가까이 섬)", { aiHz: 10, hip: false }],
  ["AI 6Hz 골반 안 보임", { aiHz: 6, hip: false }],
  ["어두움: 어깨 가시성 0.3, 잡음 5px", { aiHz: 10, vis: 0.3, noise: 5 }],
  ["멀리 섬 (몸통 90px) AI 10Hz", { aiHz: 10, tl: 90, noise: 2 }],
  ["가까이 섬 (몸통 320px) AI 10Hz", { aiHz: 10, tl: 320, noise: 3 }],
];
console.log("=== 점프 인식 (16번 중) — 작은 뜀 몸통 12%/ 보통 22% / 큰 40% ===");
for (const [name, c] of CONDS) console.log(name.padEnd(34), [[0.12, 0.35], [0.22, 0.42], [0.4, 0.55]].map(([h, d]) => `${Math.round(h * 100)}%:${jumpRate(c, h, d)}`).join("  "));
console.log("\n=== 앉기 인식 (16번 중) — 깊이 몸통 20% / 30% / 45% ===");
for (const [name, c] of CONDS) console.log(name.padEnd(34), [0.2, 0.3, 0.45].map((d) => `${Math.round(d * 100)}%:${duckRate(c, d)}`).join("  "));
console.log("\n=== 오인식 점프(80초 합계, 0이어야 함): 서있기 / 제자리걷기 / 좌우기울이기 ===");
for (const [name, c] of CONDS) console.log(name.padEnd(34), [() => 0, (tt) => 0.04 * 200 * Math.sin(tt * 2 * Math.PI * 1.8), (tt) => 0.05 * 200 * Math.sin(tt * 2 * Math.PI * 0.7)].map((f) => falseJumps(c, f)).join(" / "));
console.log("\n=== 앉기에 갇힘(서 있는데 앉은 것으로 계속 보이는 시간, 초) — 중간에 다가오기/물러서기/자세 바꿈 ===");
const drift = (to) => (tt) => (tt < 3 ? 0 : Math.min(1, (tt - 3) / 2)) * to * 200;
for (const [name, c] of CONDS.slice(0, 5)) console.log(name.padEnd(34), "다가옴(아래로 25%):", stuckDuck(c, drift(0.25)), " 구부정(아래로 18%):", stuckDuck(c, drift(0.18)), " 물러섬(위로 30%):", stuckDuck(c, drift(-0.3)));
