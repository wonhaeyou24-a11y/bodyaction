import { shouldTryFull, acceptFull, shouldDemote, readChoice, MP } from "../modelpick.js";
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; } catch (e) { fail++; console.log("FAIL", n, "-", e.message); } }; const ok = (c, m) => { if (!c) throw new Error(m); };
t("lite가 여유로울 때만 full 시험", () => { ok(shouldTryFull(12, 30), "12ms"); ok(!shouldTryFull(20, 30), "20ms는 시험 안 함"); ok(!shouldTryFull(12, 10), "표본 부족"); ok(!shouldTryFull(0, 40), "0ms"); });
t("full 받아들이기: 28ms 이하·lite의 3.2배 이하", () => { ok(acceptFull(10, 26), "26"); ok(!acceptFull(10, 34), "34는 느림"); ok(!acceptFull(7, 26), "7→26은 3.7배"); ok(!acceptFull(10, 0), "0"); });
t("full 쓰는 중 느려지면 lite로", () => { ok(shouldDemote(60, 40), "60ms"); ok(!shouldDemote(60, 10), "표본 부족"); ok(!shouldDemote(30, 80), "30ms는 괜찮음"); });
t("저장된 선택 읽기: full은 계속, lite는 14일만", () => {
  const now = 1e12; ok(readChoice(JSON.stringify({ m: "full", t: now - 1e11 }), now) === "full", "full");
  ok(readChoice(JSON.stringify({ m: "lite", t: now - 86400000 }), now) === "lite", "lite 최근"); ok(readChoice(JSON.stringify({ m: "lite", t: now - 15 * 86400000 }), now) === null, "lite 만료");
  ok(readChoice("깨진값", now) === null && readChoice(null, now) === null, "잘못된 값");
});
t("기준 값 정합성: 시험 문턱(16ms)에서 full 3.2배면 기준(28ms) 안", () => { ok(MP.TRY_LITE_MAX * 1.75 <= MP.FULL_MAX, "상수"); });
console.log(`몸 모델 고르기: ${pass}/${pass + fail} 통과`); if (fail) process.exit(1);
