// ⚡ 비동기 AI 엔진 - 작업자(Web Worker) 쪽
// MediaPipe 손/몸 인식을 화면(메인 스레드)과 따로 돌려서, 인식하는 동안에도 게임 화면이 멈추지 않게 해요.
//
// 주의: MediaPipe는 내부에서 importScripts()를 쓰기 때문에 "모듈 작업자"에서는 동작하지 않아요.
//       그래서 일반(classic) 작업자로 만들고, 라이브러리는 동적 import()로 불러와요.
//
// 메시지
//   받음  { type: "init",   kind: "hand"|"pose", model, options, cpu }
//         { type: "detect", kind, ts, bitmap }            (bitmap은 ImageBitmap, 소유권이 넘어옴)
//   보냄  { type: "ready",  kind, delegate }  |  { type: "error", kind, msg }
//         { type: "result", kind, ts, landmarks, inferMs }
// 라이브러리·모델은 사이트에 같이 들어 있는 파일(assets/mediapipe)을 먼저 쓰고, 안 되면 인터넷(CDN)에서 받아요 → 인터넷이 없어도 처음부터 실행돼요
const BUNDLE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const LOCAL = new URL("./assets/mediapipe/", self.location.href).href;
const LOCAL_BUNDLE = LOCAL + "vision_bundle.mjs", LOCAL_WASM = LOCAL + "wasm";
const LOCAL_MODELS = {   // 인터넷 주소 → 같이 들어 있는 파일
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task": LOCAL + "hand_landmarker.task",
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task": LOCAL + "pose_landmarker_lite.task",
};
let local = true;   // 한 번 실패하면 이후엔 인터넷만 써요

let lib = null, fileset = null;
const tasks = {};      // kind -> landmarker
const lastTs = {};     // kind -> 마지막으로 넣은 시각 (MediaPipe는 시각이 계속 커져야 해요)

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "init") {
    try {
      if (tasks[m.kind] && !m.replace) { self.postMessage({ type: "ready", kind: m.kind, delegate: tasks[m.kind].__delegate }); return; }
      if (!lib) { try { if (!local) throw 0; lib = await import(LOCAL_BUNDLE); fileset = await lib.FilesetResolver.forVisionTasks(LOCAL_WASM); } catch { local = false; lib = await import(BUNDLE); fileset = await lib.FilesetResolver.forVisionTasks(WASM); } }
      const Cls = m.kind === "pose" ? lib.PoseLandmarker : lib.HandLandmarker;
      const opts = (delegate, model) => ({ baseOptions: { modelAssetPath: model, delegate }, runningMode: "VIDEO", ...m.options });
      let src = "cdn";
      const make = async (delegate) => { const loc = local && LOCAL_MODELS[m.model]; if (loc) { try { const t = await Cls.createFromOptions(fileset, opts(delegate, loc)); src = "local"; return t; } catch { /* 같이 든 파일이 없으면 인터넷에서 */ } } src = "cdn"; return Cls.createFromOptions(fileset, opts(delegate, m.model)); };
      let delegate = m.cpu ? "CPU" : "GPU", task;
      try { task = await make(delegate); }
      catch { delegate = "CPU"; task = await make("CPU"); }   // GPU가 안 되면 CPU로
      task.__delegate = delegate;
      const old = tasks[m.kind];
      tasks[m.kind] = task;                    // replace(속도 자동 선택으로 GPU↔CPU 바꿀 때): 새 모델로 바꾼 뒤 옛 모델은 닫아요
      lastTs[m.kind] = 0;
      if (old && m.replace) { try { old.close(); } catch { /* 무시 */ } }
      self.postMessage({ type: "ready", kind: m.kind, delegate, replaced: !!m.replace, src: (local ? "local" : "cdn") + "/" + src });
    } catch (err) {
      self.postMessage({ type: "error", kind: m.kind, msg: String(err?.message || err) });
    }
    return;
  }

  if (m.type === "setOptions") {
    try {
      const task = tasks[m.kind];
      if (task?.setOptions) {
        task.setOptions(m.options);
      }
    } catch (err) {
      console.warn("setOptions 실패:", err);
    }
    return;
  }

  if (m.type === "detect") {
    const task = tasks[m.kind];
    try {
      if (!task) throw new Error("모델이 아직 준비되지 않았어요");
      const ts = Math.max(m.ts, (lastTs[m.kind] || 0) + 1);
      lastTs[m.kind] = ts;
      const t0 = performance.now();
      const r = task.detectForVideo(m.imageData ?? m.bitmap, ts);
      self.postMessage({ type: "result", kind: m.kind, ts: m.ts, landmarks: r.landmarks, handednesses: r.handednesses, inferMs: performance.now() - t0 });
    } catch (err) {
      self.postMessage({ type: "result", kind: m.kind, ts: m.ts, landmarks: null, error: String(err?.message || err) });
    } finally {
      m.bitmap?.close?.();
    }
  }
};
