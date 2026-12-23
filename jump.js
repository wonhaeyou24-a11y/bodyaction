// 점프/앉기 판정 (러너 게임용). 화면(DOM)을 모르는 순수 로직이라 Node로 테스트해요 (node test/jump.test.js).
//
// 예전 방식은 "어깨와 골반의 가운데 높이"를 쓰고 기준선(서 있는 높이)을 아주 좁은 범위에서만 따라가게 해서,
//  ① 골반이 보였다 안 보였다 하면 기준 높이가 갑자기 반 토막 튀어서 "점프"로 오인하고
//  ② 아주 작은 흔들림(가속도 750px/s², 속도 35px/s)만으로도 점프가 되고
//  ③ 몸을 조금 일으키거나 뒤로 물러서서 기준선이 어긋나면 "위로 9%"만으로 점프가 됐어요.
// 이제는: 어깨 높이만 쓰고(골반 유무와 상관없이 같은 값), 기준선은 천천히 움직이는 변화를 따라가고,
// 점프는 "몸통 길이 기준으로 충분히 빠르고(속도) + 충분히 올라가고(높이) + 연속 두 프레임 이어질 때"만 인정해요.

const SH_MIN_V = 0.20;                  // 어깨 가시성 기준 완화 (어두운 조명/먼 거리에서도 안정 인식)
const HIP_MIN_V = 0.35;
const JUMP_V = 0.45;                    // 점프 속도: 몸통 길이/초
const JUMP_RISE = 0.08;                 // 최근 0.4초 안에 가장 낮았던 곳에서 몸통 길이의 8% 이상 올라가야
const DUCK_ON = 0.15, DUCK_OFF = 0.10;  // 숙이기 기준
const COOLDOWN_MS = 340, STAND_UP_BLOCK_MS = 250, HIST_MS = 400;
const DUCK_STUCK_MS = 2000, DUCK_STUCK_MAX = 0.40;   // 2초 넘게 가만히 "앉음"이면(최대 몸통 40% 깊이까지) 그게 지금 서 있는 키예요 → 기준선을 새로 잡아요

/** 몸 점(33개)에서 판정에 쓸 값 {y, tl}을 뽑아요. 못 구하면 null. y=어깨 중심 높이, tl=몸통 길이(없으면 null) */
export function jumpSample(b) {
  if (!b) return null;
  const ok = (i, m) => b[i] && (b[i].v ?? 1) >= m && Number.isFinite(b[i].y);
  if (ok(11, SH_MIN_V) && ok(12, SH_MIN_V)) {
    const shY = (b[11].y + b[12].y) / 2;
    const tl = ok(23, HIP_MIN_V) && ok(24, HIP_MIN_V) ? Math.max(40, (b[23].y + b[24].y) / 2 - shY) : null;
    const sw = Math.hypot(b[11].x - b[12].x, b[11].y - b[12].y);
    return { y: shY, tl, swTl: Math.max(40, sw * 1.35) };
  }
  if (ok(0, 0.25)) {
    // 머리/얼굴만 보일 때: 양쪽 귀(7, 8) 거리로 거리 적응형 어깨 너비 및 기준 높이 환산
    const headW = ok(7, 0.20) && ok(8, 0.20) ? Math.hypot(b[7].x - b[8].x, b[7].y - b[8].y) : 55;
    const estSw = Math.max(45, headW * 2.3);
    return { y: b[0].y + estSw * 0.45, tl: null, swTl: estSw * 1.35 };
  }
  return null;
}

export function newJumpState() {
  return {
    base: null, tl: 0, hist: [], lastDuck: -1e9, lastJump: -1e9,
    prevY: null, vUp: 0, upFrames: 0, ducking: false, prevUp: false,
    stillDuckTime: 0, initFrames: 0, duckSince: 0
  };
}

/**
 * @param s 상태  @param sm {y, tl, swTl}  @param dt 프레임 간격(초)  @param now 현재 시각(ms)
 * @returns {{jump:boolean, duck:boolean}}
 */
export function stepJump(s, sm, dt, now) {
  // 몸통 길이: 골반이 보일 때만 천천히 갱신, 안 보이면 마지막 값(없으면 어깨너비로 추정)을 그대로 써요 → 골반이 깜박여도 기준이 안 튐
  if (sm.tl) s.tl = s.tl ? s.tl + (sm.tl - s.tl) * 0.1 : sm.tl;
  else if (!s.tl) s.tl = sm.swTl || 120;
  const tl = s.tl, y = sm.y;
  if (s.base == null || s.initFrames < 18) {
    s.initFrames = (s.initFrames || 0) + 1;
    // 초기 18프레임 동안 가장 똑바로 선(y가 가장 작은) 안정된 기립 자세로 base를 확립
    s.base = s.base == null ? y : Math.min(s.base, y);
  }
  if (s.prevY == null) s.prevY = y;
  const safeDt = Math.max(dt, 0.008);

  const raw = (s.prevY - y) / safeDt;                                  // 위로 올라가는 속도(px/s)
  s.vUp += (raw - s.vUp) * Math.min(1, safeDt * 20);
  s.prevY = y;

  s.hist.push({ t: now, y });
  while (s.hist.length && now - s.hist[0].t > HIST_MS) s.hist.shift();

  const dy = y - s.base;                                              // +면 기준보다 아래(숙임)
  const isStill = Math.abs(s.vUp) < 0.30 * tl;

  // ⚡ 1. 기준선(서 있는 키) 동적 적응:
  // - 사용자가 몸을 펴서 더 위로 서면(dy < 0, 점프가 아닌 정상 움직임): 즉시 사용자의 최대 기립 키로 base를 끌어올림!
  // - 가만히 서 있을 때(dy < DUCK_OFF * tl): 미세 변화를 천천히 따라감
  if (dy < 0 && isStill) {
    s.base += dy * Math.min(1, safeDt * 2.5);
  } else if (isStill && dy < DUCK_OFF * tl && dy > -0.3 * tl) {
    s.base += dy * Math.min(1, safeDt * 0.8);
  }

  // ⚡ 1-b. 앉기에 갇힘 방지: 카메라 쪽으로 다가오거나 구부정하게 서서 어깨가 기준보다 15% 넘게 내려간 채 가만히 있으면
  //   예전에는 기준선이 영영 안 따라와서 "계속 앉은 상태"가 되고 점프가 막혔어요. 오래 가만히 있으면 새 기준으로 삼아요.
  if (s.ducking && isStill && dy < DUCK_STUCK_MAX * tl && s.duckSince && now - s.duckSince > DUCK_STUCK_MS) {
    s.base += dy * Math.min(1, safeDt * 1.5);
  }

  // ⚡ 2. 앉기(Duck) 상태 판정: 몸이 기준선 근처로 올라오면 해제
  if (s.ducking ? dy > DUCK_OFF * tl : dy > DUCK_ON * tl) {
    if (!s.ducking) s.duckSince = now;
    s.ducking = true;
    s.lastDuck = now;
  } else {
    s.ducking = false; s.duckSince = 0;
  }

  // ⚡ 3. 점프 높이(rise) 및 도약 판정
  let low = y;
  for (const h of s.hist) if (h.y > low) low = h.y;
  const rise = low - y;                                               // 최근 0.4초 중 가장 낮은 곳에서 올라온 높이

  const up = !s.ducking && now - s.lastDuck > STAND_UP_BLOCK_MS && s.vUp > JUMP_V * tl && rise > JUMP_RISE * tl;
  s.upFrames = up ? s.upFrames + 1 : 0;                               // 한 프레임 튐 무시: 연속 2프레임 필수

  const fire = s.upFrames >= 2 && !s.prevUp && now - s.lastJump > COOLDOWN_MS;
  if (fire) s.lastJump = now;
  s.prevUp = s.upFrames >= 2;
  return { jump: fire, duck: s.ducking };
}
