// 몸 인식 모델 고르기 (순수 로직, 화면/작업자를 몰라요 → node test/modelpick.test.js 로 시험)
//   lite(가벼움, 기본) ↔ full(정확함, 약 2~3배 느림).
//   원칙: "느려지면 안 된다" — 지금 lite가 아주 여유로울 때만 full을 시험해 보고, 시험 결과가 기준 안이면 쓰고 아니면 바로 lite로 돌아와요.
export const POSE_LITE = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
export const POSE_FULL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";
export const MP = {
  WATCH_N: 30,          // lite로 사람이 잡힌 결과를 이만큼 본 뒤에 판단해요
  TRY_LITE_MAX: 16,     // lite 평균이 이 값(ms) 이하일 때만 full을 시험해요 (여유가 클 때만)
  TRIAL_WARM: 3, TRIAL_N: 20,
  FULL_MAX: 28,         // full 평균이 이 값(ms) 이하여야 써요 (카메라 30장/초의 간격 33ms 안에 끝나야 해서)
  FULL_MAX_RATIO: 3.2,  // full이 lite의 이 배수를 넘게 느리면 쓰지 않아요
  DEMOTE_MS: 45, DEMOTE_N: 40,   // full을 쓰는 중에 이동평균이 이 값 넘게 40번 이어지면 lite로 돌아가요
  RETRY_DAYS: 14,       // full을 거절당한 컴퓨터는 이 기간 동안 다시 시험하지 않아요
};
export const shouldTryFull = (liteAvg, n) => n >= MP.WATCH_N && liteAvg > 0 && liteAvg <= MP.TRY_LITE_MAX;
export const acceptFull = (liteAvg, fullAvg) => fullAvg > 0 && fullAvg <= MP.FULL_MAX && fullAvg <= liteAvg * MP.FULL_MAX_RATIO;
export const shouldDemote = (roll, n) => n >= MP.DEMOTE_N && roll > MP.DEMOTE_MS;
/** 저장된 선택을 읽어요: "full" | "lite" | null(없음/만료) */
export function readChoice(raw, now = Date.now()) {
  try { const v = typeof raw === "string" ? JSON.parse(raw) : raw; if (!v) return null; if (v.m === "full") return "full"; if (v.m === "lite" && now - (v.t || 0) < MP.RETRY_DAYS * 86400000) return "lite"; } catch { /* 무시 */ }
  return null;
}
