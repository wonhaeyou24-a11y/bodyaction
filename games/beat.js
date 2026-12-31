// beat 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { Art, BEAT_TRACKS, BGM, SLASH, armVel, award, bodyHint, buildMap, burst, ctx, drawSkeleton, elapsed, games, getBody, hashSeed, judgeCut, mouse, newFlow, newSwingState, nextNotes, pointers, popup, sfx, songVol, stepSwing, sweepBlade, tipDirection } = K;

  let lastBeatTrackIdx = -1;

  function drawSlashArrow(o) {
    const r = o.r;
    if (r < 14) return;
    ctx.save();
    ctx.translate(o.x, o.y);
    // 🎵 화살표를 완전히 빼고, 비트세이버 스타일의 영롱한 순백색 네온 비트 펄스 코어(Dot Note) 렌더링
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = o.color || "#00d2ff";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3.5, r * 0.22), 0, Math.PI * 2);
    ctx.fill();

    // 외곽 네온 링
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = Math.max(1.2, r * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(6, r * 0.36), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  games.beat = {
    fastArms: true,   // 팔꿈치·손목을 "빠른 팔" 추적기로 (그림자처럼 늦는 느낌을 줄여요)
    body: true, bg: "#060312", camAlpha: 0.38, manual: true, // 🎵 오디오 타임스탬프 100% 동기화 엔진 가동
    trail: (p) => (p.x < K.W / 2 ? "#00d2ff" : "#ff3377"),

    // 🎵 [초정밀 스무스 오디오 클록 (Smooth Interpolated Audio Clock)]
    // 브라우저 Audio.currentTime의 계단식 툭툭 끊김을 나노초 고해상도 타이머(performance.now)로 1ms 단위 매끄럽게 보간
    getSongTime() {
      const nowPerf = performance.now();
      // 1. 실제 MP3 오디오 정상 재생 중: 고해상도 타이머로 프레임 사이를 1ms 단위로 부드럽게 전진
      if (K.bgmAudio && !K.bgmAudio.paused && !isNaN(K.bgmAudio.currentTime) && K.bgmAudio.currentTime > 0) {
        const curAudio = K.bgmAudio.currentTime;
        if (this._lastAudioTime !== curAudio) {
          // 브라우저 오디오 틱이 새 값으로 갱신된 순간 앵커 포인트 동기화
          this._lastAudioTime = curAudio;
          this._audioAnchorPerf = nowPerf;
          this._audioAnchorTime = curAudio;
        }
        // 앵커 시각 이후 실제로 흐른 고해상도 시간(초)을 더해 물 흐르듯 60fps/120fps 완벽 보간
        const elapsedSinceTick = this._audioAnchorPerf ? (nowPerf - this._audioAnchorPerf) / 1000 : 0;
        let smoothTime = (this._audioAnchorTime ?? curAudio) + Math.min(0.18, Math.max(0, elapsedSinceTick));
        // 만약 브라우저 오디오 시각과 0.12초 이상 드리프트 발생 시 부드럽게 앵커로 수렴
        if (Math.abs(smoothTime - curAudio) > 0.12) {
          smoothTime = curAudio;
          this._audioAnchorTime = curAudio;
          this._audioAnchorPerf = nowPerf;
        }
        this.simSongTime = smoothTime;
        return smoothTime;
      }
      // 2. Web Audio Context가 실행 중이고 시간이 실제로 전진할 때
      if (this.songStartTime > 0 && K.actx && K.actx.state === "running") {
        const actxElapsed = K.actx.currentTime - this.songStartTime;
        if (actxElapsed > 0) {
          this.simSongTime = Math.max(this.simSongTime || 0, actxElapsed);
          return this.simSongTime;
        }
      }
      // 3. 🛡️ [iOS / 아이패드 절대 정지 방지 폴백]
      // 오디오가 Safari 정책으로 멈췄거나 actx가 suspended여도 자체 시계(simSongTime)로 100% 무중단 전진!
      if (this.realStartTime > 0) {
        const wallElapsed = (nowPerf - this.realStartTime) / 1000;
        this.simSongTime = Math.max(this.simSongTime || 0, wallElapsed);
        return this.simSongTime;
      }
      return Math.max(0, elapsed());
    },

    init() {
      // 🎵 유저가 선택한 곡(또는 랜덤 셔플)으로 트랙 확정
      let track = null;
      if (this.chosenTrackId && this.chosenTrackId !== "random") {
        track = BEAT_TRACKS.find((t) => t.id === this.chosenTrackId);
      }
      if (!track) {
        // 랜덤: 15곡 전곡(K-POP 포함)이 담긴 "섞은 곡 주머니"에서 하나씩 꺼내요. 주머니가 비기 전에는 같은 곡이 다시 안 나와서 모든 곡을 골고루 듣고, 다 쓰면 새로 섞어요.
        const poolIds = BEAT_TRACKS.map((t) => t.id);   // 15곡 전곡 공평 랜덤 셔플
        let bag = [];
        try { bag = JSON.parse(localStorage.getItem("kk_beat_bag") || "[]").filter((id) => poolIds.includes(id)); } catch { bag = []; }
        if (!bag.length) {
          bag = poolIds.slice();
          for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
          let lastId = null; try { lastId = localStorage.getItem("kk_last_beat_track"); } catch {}
          if (bag.length > 1 && bag[bag.length - 1] === lastId) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];   // 새 주머니의 첫 곡이 직전 곡이면 바꿔요
        }
        const pickedId = bag.pop();
        try { localStorage.setItem("kk_beat_bag", JSON.stringify(bag)); } catch {}
        track = BEAT_TRACKS.find((t) => t.id === pickedId) || BEAT_TRACKS[0];
        lastBeatTrackIdx = BEAT_TRACKS.indexOf(track);
      }
      try { localStorage.setItem("kk_last_beat_track", track.id); } catch {}
      this.currentTrack = track;
      BGM.beat = { ...this.currentTrack };
      // 곡 파일에서 실제로 뽑아 둔 박자(타격 순간) 목록. 있으면 큐브를 거기에 맞춰요 (없으면 예전처럼 BPM 격자)
      this.beatMap = null; this.maps = null; this.lastSpawnT = -1; this.wallAt = 12; this.flashNote = 0;
      this.beatPulse = 0; // 🎵 비트세이버 바닥 & 소실점 레이저 비트 펄스 조명
      this.beatMapLoaded = !track.audioFile; // 신스 곡은 즉시 로드 완료
      this._lastAudioTime = -1;
      this._audioAnchorPerf = 0;
      this._audioAnchorTime = 0;

      if (track.audioFile) {
        const wantId = track.id;
        fetch(track.audioFile.replace(/\.\w+$/, ".beats.json")).then((r) => (r.ok ? r.json() : null)).then((m) => {
          if (m && Array.isArray(m.notes) && this.currentTrack?.id === wantId) {
            this.beatMap = m;
            // 곡 분석 결과(소리 세기·높낮이·구간 에너지)로 큐브 배치(맵)를 미리 짜 둬요: 같은 곡은 항상 같은 맵이에요 (slash.js buildMap)
            this.maps = null;
            if (m.v === 2 && Array.isArray(m.f_notes) && m.f_notes.length === m.notes.length) {
              try {
                this.maps = { notes: buildMap(m.notes, m.f_notes, hashSeed(wantId + "notes")), dense: Array.isArray(m.dense) && Array.isArray(m.f_dense) && m.f_dense.length === m.dense.length ? buildMap(m.dense, m.f_dense, hashSeed(wantId + "dense")) : null };
              } catch (e) { console.warn("맵 만들기 실패 → 규칙 배치로", e); this.maps = null; }
            }
          }
          this.beatMapLoaded = true;
        }).catch(() => {
          this.beatMapLoaded = true;
        });
      }

      // 곡 시작 네온 배너 알림
      setTimeout(() => {
        popup(K.W / 2, K.H * 0.36, `🎵 NOW PLAYING: ${this.currentTrack.title}`, this.currentTrack.tagColor);
        popup(K.W / 2, K.H * 0.43, `[${this.currentTrack.genre}]  ${this.currentTrack.bpm} BPM`, "#ffffff");
        if (this.currentTrack.credit) popup(K.W / 2, K.H * 0.49, `♪ ${this.currentTrack.credit}`, "#9fb3c8");
      }, 250);

      this.halves = [];
      this.walls = [];
      this.sparkRings = []; // 컷팅 충격파 팽창 링 (NotebookLM)
      this.slashFlashes = []; // ⚡ 네온 레이저 슬래시 섬광 절단선 (비트세이버 임팩트)
      this.saberTrails = [[], []]; // 듀얼 세이버 네온 잔상 리본 트레일 (PSVR)
      this.laserAngle = 0; // 소실점 회전 레이저 각도
      this.beatFlash = 0; // 비트 싱크 플래시 & 페이드 조명

      this.realStartTime = 0; // 실제 게임 진행 물리 시작 시각 (performance.now)
      this.simSongTime = 0;   // 내부 무중단 전진 시계
      this.songStartTime = 0; // 게임 본편 시작 시각 (actx.currentTime)
      this.nextBeatIdx = 0; // 다음에 등장할 소절 박자 인덱스
      this.nextHit = null;   // 다음 노트 시각(초)
      this.nextWallBeat = 16; // 벽 장애물 스폰 박자
      this.spawnCount = 0;
      this.lastParity = 0; // 0: 좌팔(Cyan), 1: 우팔(Magenta) 교대 리듬 플로우

      this.lastSwingT = [0, 0];
      this.lastCutT = [0, 0]; // 스윙 모멘텀 쿨다운
      this.prevWrist = [{ x: K.W * 0.35, y: K.H * 0.6 }, { x: K.W * 0.65, y: K.H * 0.6 }];
      this.wristVel = [{ x: 0, y: 0, spd: 0 }, { x: 0, y: 0, spd: 0 }];
      this.sabers = [
        { base: { x: K.W * 0.35, y: K.H * 0.6 }, tip: { x: K.W * 0.3, y: K.H * 0.4 } },
        { base: { x: K.W * 0.65, y: K.H * 0.6 }, tip: { x: K.W * 0.7, y: K.H * 0.4 } }
      ];
      this.swingPower = [0, 0];
      this.swingSt = [newSwingState(), newSwingState()]; this.swinging = [false, false];
      this.flow = newFlow();                                   // 큐브 배치 흐름 (손 번갈아·위↔아래 왕복, slash.js)
      this.prevSabers = [null, null]; this.tipHist = [[], []]; this.swingN = [0, 0]; this.vHist = [[], []];   // 칼날이 쓸고 간 곳·칼끝 방향·휘두른 속도로 베기 판정 (slash.js)   // 어깨 기준 속도로 휘두름을 판정 (swing.js)

      this.energy = 50;
      this.multiplier = 1;
      this.screenShake = 0;
      this.flashColor = null;
    },

    // 준비 시간: 광선검이 내 손을 따라 움직여요 (큐브·점수는 아직 없음)
    warmup(dt) { this.update(dt); },

    // 🎵 레디타임(카운트다운) 종료 시점에 정확히 0.00초부터 오디오 및 비트 시퀀서 동기화 시작!
    onGameRealStart() {
      this.realStartTime = performance.now();
      this.simSongTime = 0;
      this._lastAudioTime = -1;
      this._audioAnchorPerf = performance.now();
      this._audioAnchorTime = 0;
      this.beatPulse = 0;
      this.songStartTime = (K.actx && K.actx.state === "running") ? K.actx.currentTime : 0;
      this.nextBeatIdx = 0; this.nextHit = null;
      this.nextWallBeat = 16; this.lastSpawnT = -1; this.wallAt = 12; this.flashNote = 0; this.flow = newFlow();
      if (!this.currentTrack?.audioFile && K.actx) { K.bgmNext = K.actx.currentTime + 0.08; K.bgmStep = 0; }   // 신스 곡은 본 게임 시작 순간부터 처음 박자로 다시 시작 (큐브 박자와 맞추기)
      K.objs = []; // 레디타임 잔여물 리셋
      if (K.bgmAudio) {
        try {
          K.bgmAudio.volume = K.soundOn ? songVol() : 0;
          if (K.bgmAudio.paused) {
            const p = K.bgmAudio.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
          }
        } catch (err) {
          console.warn("오디오 재생 호출 예외 -> 신스/자체 시계 엔진 유지:", err);
        }
      }
    },

    // 🎵 [Audio-Driven Note Scheduler] 노래의 실제 오디오 시간(songTime)을 미리 읽어 정확한 박자에 노트 예약 스폰
    scheduleNotes(songTime) {
      if (K.isReadyTime) return; // 5초 카운트다운 동안에는 사전 생성 대기
      const track = this.currentTrack || BEAT_TRACKS[0];
      const bpm = track.bpm || 132;
      const beatSec = Math.max(0.1, 60 / bpm);
      const firstBeat = track.audioFile ? (track.firstBeat ?? 0.40) : 0.1;   // 신스 곡은 시작 박자가 0.08초 뒤
      const approachTime = track.approachTime ?? 1.8;
      const horizonTime = songTime + approachTime;

      // 큐브 배열이 너무 많이 쌓이지 않도록 안전 캡 유지
      if (K.objs.length > 28) {
        K.objs = K.objs.filter((o) => !o.dead && o.z < 1.25);
      }

      // 🎵 실제 노래에서 뽑은 박자가 있으면 그 순간에 큐브를 보내요 (피버에서는 더 촘촘한 목록)
      if (this.beatMap) {
        const useDense = K.currentWave === 3 && this.beatMap.dense;
        const list = useDense ? this.beatMap.dense : this.beatMap.notes, listKey = useDense ? "dense" : "notes";
        for (let i = 0; i < list.length && i < 4000; i++) {
          const t = list[i];
          if (t <= this.lastSpawnT) continue;
          if (t > horizonTime) break;
          if (t >= songTime - 0.12) this.spawnNoteAt(t, approachTime, listKey, i);
          this.lastSpawnT = t;
        }
        if (songTime + 3 >= this.wallAt) {
          const wallSide = K.rng() < 0.5 ? -1 : 1;
          this.walls.push({ hitTime: this.wallAt + 3, approachTime: approachTime * 1.05, side: wallSide, w: K.W * 0.38, h: K.H * 0.65, dead: false, hit: false, z: 0.0 });
          this.wallAt += 12;
        }
        return;
      }

      // 🎵 노트 시각을 "시간"으로 직접 관리해요 (예전엔 박자 번호로 관리해서, 피버에서 8분음표로 바뀔 때 번호의 뜻이 달라져
      //    계산된 시각이 과거로 밀려 큐브가 하나도 안 나왔어요). 피버: 격자 간격이 절반(8분음표), 2단계: 4박마다 반박자 당김.
      const step = K.currentWave === 3 ? beatSec * 0.5 : beatSec;
      if (this.nextHit == null || this.nextHit < songTime - 0.5 || this.nextHit > songTime + approachTime + beatSec * 2) {
        this.nextHit = firstBeat + Math.max(0, Math.ceil((songTime - 0.12 - firstBeat) / step)) * step;     // 지금 시각 다음 격자로 재동기화
      }
      let loopGuard = 0;
      while (loopGuard++ < 16) {
        let hitTime = this.nextHit;
        if (K.currentWave === 2 && Math.round((hitTime - firstBeat) / beatSec) % 4 === 2) hitTime -= beatSec * 0.5;   // 2단계: 경쾌한 당김음
        if (hitTime > horizonTime) break;                   // 소실점 시야 바깥의 먼 미래 노트는 다음 프레임에
        if (hitTime >= songTime - 0.12) this.spawnNoteAt(hitTime, approachTime);
        this.nextHit += step; this.nextBeatIdx += step / beatSec;
      }

      // 🎵 네온 벽 장애물 (16비트 주기 온몸 좌우 피하기)
      if (this.nextBeatIdx >= this.nextWallBeat) {
        this.nextWallBeat += 16;
        const wallHitTime = firstBeat + this.nextWallBeat * beatSec;
        const wallSide = K.rng() < 0.5 ? -1 : 1;
        this.walls.push({
          hitTime: wallHitTime,
          approachTime: approachTime * 1.05,
          side: wallSide,
          w: K.W * 0.38,
          h: K.H * 0.65,
          dead: false,
          hit: false,
          z: 0.0
        });
      }
    },

    spawnNoteAt(hitTime, approachTime, listKey = null, idx = -1) {
      // 곡 분석으로 미리 짠 맵이 있으면 그대로(곡의 세기·높낮이·구간을 따라 배치), 없으면(신스 곡 등) 흐름 규칙으로: 손 번갈아, 위↔아래 왕복, 가끔 양손 동시 (slash.js)
      const fromMap = listKey && this.maps?.[listKey]?.[idx];
      for (const q of fromMap || nextNotes(this.flow, K.rng, K.currentWave, hitTime)) this.spawnOne(q, hitTime, approachTime, !!fromMap);
    },

    spawnOne(q, hitTime, approachTime, fromMap = false) {
      this.spawnCount++;
      // 네온 스파이크 폭탄: 맵에서는 곡이 잔잔한 곳에 정해 둔 자리, 규칙 배치에서는 9개 큐브마다 1개 꼴
      const isBomb = fromMap ? !!q.bomb : (this.spawnCount % 9 === 0 && K.rng() < 0.65);
      const isLeft = q.hand === 0;
      const targetX = [K.W * 0.18, K.W * 0.38, K.W * 0.62, K.W * 0.82][q.lane];
      const targetY = [K.H * 0.28, K.H * 0.52, K.H * 0.74][q.row];
      K.objs.push({
        hitTime, // 정확히 이 시점(노래의 박자 순간)에 판정선(z=1.0)에 도달!
        approachTime,
        targetX,
        targetY,
        isLeft,
        dir: null,          // 🎵 화살표 없이 어떤 방향으로든 자유롭게 벨 수 있음 (자유 방향 네온 비트 코어)
        color: isLeft ? "#00d2ff" : "#ff3377",
        isBomb,
        dead: false,
        cut: false,
        z: 0.0,
        x: K.W * 0.5,
        y: K.H * 0.42,
        r: 16
      });
    },

    update(dt) {
      try {
        const judgeZ = 1.0; // 정확히 플레이어 눈앞 판정선
      const now = performance.now();
      const swing = [false, false];
      this.screenShake = Math.max(0, this.screenShake - dt * 3);
      this.beatFlash = Math.max(0, this.beatFlash - dt * 2.8);
      this.beatPulse = Math.max(0, (this.beatPulse || 0) - dt * 3.8); // 🎵 바닥 비트 펄스 부드러운 감쇠
      this.laserAngle += dt * 0.95;
      this.prevSabers = this.sabers.map((sb) => (sb && sb.base && sb.tip ? { bx: sb.base.x, by: sb.base.y, tx: sb.tip.x, ty: sb.tip.y } : null));   // 이전 프레임 칼 모양 (칼날이 쓸고 간 곳 계산용)

      // ⚡ 레디타임 종료 후에는 프레임 dt를 시계에 즉각 합산하여 프레임 동기화 보장
      if (!K.isReadyTime && this.realStartTime > 0) {
        this.simSongTime = (this.simSongTime || 0) + dt;
      }

      // 🎵 1. 오디오 단일 기준 시간(songTime)을 기준으로 비트 스케줄러 가동
      const songTime = this.getSongTime();
      this.scheduleNotes(songTime);
      // 진짜 노래의 박자에 맞춘 화면 번쩍임 및 무대 네온 비트 펄스 (드럼 비트 싱크)
      if (!K.isReadyTime && this.beatMap) {
        const nl = this.beatMap.notes; let fi = this.flashNote || 0;
        while (fi < nl.length && nl[fi] <= songTime) {
          if (nl[fi] > songTime - 0.15) {
            this.beatFlash = Math.max(this.beatFlash, 0.6);
            this.beatPulse = 1.0; // 🎵 비트 펄스 점등!
          }
          fi++;
        }
        this.flashNote = fi;
      } else if (!K.isReadyTime && this.currentTrack) {
        const bs = Math.max(0.1, 60 / (this.currentTrack.bpm || 120)), bi = Math.floor((songTime - (this.currentTrack.firstBeat ?? 0.4)) / bs);
        if (bi !== this.flashIdx) {
          if (this.flashIdx != null && bi > this.flashIdx) {
            this.beatFlash = Math.max(this.beatFlash, 0.7);
            this.beatPulse = 1.0; // 🎵 비트 펄스 점등!
          }
          this.flashIdx = bi;
        }
      }

      // 콤보 배수 계산
      if (K.combo >= 14) this.multiplier = 8;
      else if (K.combo >= 6) this.multiplier = 4;
      else if (K.combo >= 2) this.multiplier = 2;
      else this.multiplier = 1;

      // 전신 포즈 인식 (양팔 세이버 및 스윙 가속도 검출)
      const skel = getBody();
      let headX = K.W / 2, headY = K.H * 0.35;

      // 🌟 전신 포즈 인식 (skel) 및 손끝 포인터 (pointers) 이중 지원으로 항상 광선검 쥐어주기!
      if (!K.useMouse) {
        const skel = getBody();
        const hasSkelHand = [false, false];

        if (skel) {
          if (skel[0] && (skel[0].v ?? 1) > 0.3) {
            headX = skel[0].x; headY = skel[0].y;
          } else if (skel[11] && skel[12]) {
            headX = (skel[11].x + skel[12].x) / 2;
            headY = (skel[11].y + skel[12].y) / 2 - 60;
          }

          const armIndices = [
            { shoulder: 11, elbow: 13, wrist: 15 },
            { shoulder: 12, elbow: 14, wrist: 16 }
          ];

          armIndices.forEach((arm, i) => {
            const wPt = skel[arm.wrist];
            const ePt = skel[arm.elbow];

            if (wPt && (wPt.v ?? 1) > 0.22) {
              hasSkelHand[i] = true;
              const prev = this.prevWrist[i] || { x: wPt.x, y: wPt.y };
              const vx = wPt.x - prev.x;
              const vy = wPt.y - prev.y;
              const spd = Math.hypot(vx, vy) / Math.max(0.25, dt * 60);   // 한 프레임 이동 px을 60fps 기준으로 환산 (프레임 속도가 달라져도 같은 값)

              this.wristVel[i] = { x: vx, y: vy, spd };
              this.prevWrist[i] = { x: wPt.x, y: wPt.y };
              this.swingPower[i] = Math.max(0, this.swingPower[i] - dt * 3.5) + spd * 0.18;

              let dirX = vx, dirY = vy;
              if (ePt && (ePt.v ?? 1) > 0.2) {
                dirX = wPt.x - ePt.x;
                dirY = wPt.y - ePt.y;
              }
              const len = Math.hypot(dirX, dirY) || 1;
              const nx = (dirX / len) || (i === 0 ? -0.5 : 0.5);
              const ny = (dirY / len) || -0.86;
              const bladeLen = 150 + Math.min(this.swingPower[i] * 5, 45);

              this.sabers[i] = {
                base: { x: wPt.x, y: wPt.y },
                tip: { x: wPt.x + nx * bladeLen, y: wPt.y + ny * bladeLen }
              };

              // 휘두름 판정: 어깨 기준 손목 속도(어깨너비/초)로 — 멀리/가까이 서도, 점프·기울이기만 해서는 안 걸려요. 팔 속도를 못 구할 때만 예전 방식(화면 px)
              const av = armVel[1 - i];                                   // beat의 i=0은 왼손목(15) → armVel[1]
              let swingNow;
              if (now - av.t < 300) { const sr = stepSwing(this.swingSt[i], av.vN(now), now); swingNow = sr.swing; this.swinging[i] = sr.swinging; }
              else { swingNow = spd > 5.2 && now - this.lastSwingT[i] > 85; this.swinging[i] = spd > 4.5; }
              if (swingNow) {
                swing[i] = true;
                this.lastSwingT[i] = now;
                // ⚔️ 비트세이버 & 스타워즈 광선검 스윙음: 공기를 가르는 '웅- 슉!' 풍압 플라즈마 사운드
                sfx.saberSwing(wPt.x, i === 0, Math.max(0.9, spd / 5.5));
                if (K.isReadyTime) {
                  burst(wPt.x, wPt.y, i === 0 ? "#00d2ff" : "#ff3377", 8);
                }
              }
            }
          });
        }

        // 🛡️ 포즈 신뢰도가 낮을 때도 손끝 포인터(pointers)로 즉시 세이버 유지
        [0, 1].forEach((i) => {
          if (!hasSkelHand[i] && pointers && pointers[i]) {
            const pt = pointers[i];
            const prev = this.prevWrist[i] || { x: pt.x, y: pt.y };
            const vx = pt.x - prev.x, vy = pt.y - prev.y, spd = Math.hypot(vx, vy) / Math.max(0.25, dt * 60);
            this.wristVel[i] = { x: vx, y: vy, spd };
            this.swinging[i] = spd > 4.5;
            this.prevWrist[i] = { x: pt.x, y: pt.y };
            const nx = i === 0 ? -0.4 : 0.4;
            const ny = -0.91;
            this.sabers[i] = {
              base: { x: pt.x, y: pt.y },
              tip: { x: pt.x + nx * 150, y: pt.y + ny * 150 }
            };
            if (spd > 5.2 && now - this.lastSwingT[i] > 85) {
              swing[i] = true;
              this.lastSwingT[i] = now;
              sfx.saberSwing(pt.x, i === 0, Math.max(0.9, spd / 5.5));
              if (K.isReadyTime) {
                burst(pt.x, pt.y, i === 0 ? "#00d2ff" : "#ff3377", 8);
              }
            }
          }
        });
      }

      if (K.useMouse) {
        headX = mouse.x; headY = mouse.y;
        const prevM = this.prevWrist[0] || { x: mouse.x, y: mouse.y };
        const mx = mouse.x, my = mouse.y;
        const mSpd = Math.hypot(mx - prevM.x, my - prevM.y);
        this.prevWrist[0] = { x: mx, y: my };
        this.prevWrist[1] = { x: mx, y: my };
        this.wristVel[0] = { x: mx - prevM.x, y: my - prevM.y, spd: mSpd };
        this.wristVel[1] = { x: mx - prevM.x, y: my - prevM.y, spd: mSpd };

        this.sabers[0] = { base: { x: mx - 25, y: my + 20 }, tip: { x: mx - 70, y: my - 105 } };
        this.sabers[1] = { base: { x: mx + 25, y: my + 20 }, tip: { x: mx + 70, y: my - 105 } };

        const isMouseSwing = (mouse.down && mSpd > 2.5) || mSpd > 7;
        this.swinging = [isMouseSwing, isMouseSwing];
        if (isMouseSwing && now - this.lastSwingT[0] > 85) {
          swing[0] = true; swing[1] = true;
          this.lastSwingT[0] = now;
          sfx.saberSwing(mx, true, Math.max(0.9, mSpd / 8));
          if (K.isReadyTime) {
            burst(mx, my, "#00d2ff", 8);
          }
        }
      }

      // 슬래시 판정용 기록: 칼끝이 움직이는 방향과 휘두른 속도(어깨너비/초)
      {
        const shW = skel && skel[11] && skel[12] ? Math.hypot(skel[11].x - skel[12].x, skel[11].y - skel[12].y) : 0;
        for (let i = 0; i < 2; i++) {
          const sb = this.sabers[i];
          if (!sb || !sb.base || !sb.tip) continue;
          const hist = this.tipHist[i];
          hist.push({ t: now, x: sb.tip.x, y: sb.tip.y });
          while (hist.length > 16 || (hist.length && now - hist[0].t > 220)) hist.shift();
          const av = armVel[1 - i];                                     // 몸 인식: 어깨 기준 손목 속도 (왼손=armVel[1])
          const vNow = !K.useMouse && now - av.t < 300 ? av.vFast(now) : (((this.wristVel[K.useMouse ? 0 : i]?.spd || 0) * 60) / (shW > 40 ? shW : K.W * 0.14));
          const vh = (this.vHist ??= [[], []])[i]; vh.push({ t: now, v: vNow }); while (vh.length && now - vh[0].t > SLASH.PEAK_MS) vh.shift();
          this.swingN[i] = vh.reduce((m, e) => Math.max(m, e.v), 0);       // 최근 0.14초 동안의 최고 속도 (인식이 느려도 빠른 휘두름을 놓치지 않게)
        }
      }

      // [PSVR 비트세이버 세이버 리본 트레일 기록]
      [0, 1].forEach((i) => {
        const s = this.sabers[i];
        if (s && s.base && s.tip) {
          this.saberTrails[i].unshift({
            bx: s.base.x, by: s.base.y,
            tx: s.tip.x, ty: s.tip.y
          });
          if (this.saberTrails[i].length > 8) this.saberTrails[i].pop();
        }
      });

      // 2. 네온 벽 장애물 (Walls - 오디오 시간 기준 전진)
      for (const w of this.walls) {
        const timeRem = w.hitTime - songTime;
        w.z = 1.0 - (timeRem / w.approachTime);
        if (!w.dead && w.z >= 0.82 && w.z <= 1.05 && !w.hit) {
          const isInWall = (w.side < 0 && headX < K.W * 0.42) || (w.side > 0 && headX > K.W * 0.58);
          if (isInWall) {
            w.hit = true;
            this.energy = Math.max(0, this.energy - 6);
            this.screenShake = 0.25;
            K.combo = 0; this.multiplier = 1;
            sfx.incoming(headX);
            popup(headX, K.H * 0.35, "WALL HIT! 피하세요! ⚡", "#ff3366");
          }
        }
        if (w.z > 1.25) w.dead = true;
      }
      this.walls = this.walls.filter((w) => !w.dead);

      // 🎵 3. 큐브 노트: 노트북LM Audio-Visual-Input Tri-Sync (하드웨어 오디오 버퍼 45ms 보정)
      // 브라우저 사운드 출력 지연을 보정하여 귀에 비트가 들리는 순간 정확히 큐브가 칼날 앞에 도달
      const AUDIO_LATENCY_OFFSET = 0.045;
      const perceivedSongTime = songTime - AUDIO_LATENCY_OFFSET;
      const originX = K.W * 0.5, originY = K.H * 0.42;
      for (const o of K.objs) {
        const timeRemaining = o.hitTime - perceivedSongTime;
        o.z = 1.0 - (timeRemaining / o.approachTime);
        o.x = originX + (o.targetX - originX) * o.z;
        o.y = originY + (o.targetY - originY) * o.z;
        o.r = Math.max(12, 16 + o.z * 52);

        // 베기 판정 (비트세이버 방식): 박자 앞뒤 SLASH.WINDOW(0.22초) 안에, 칼날이 큐브를 "쓸고 지나가며" 충분히 빠르게 휘둘렀을 때
        if (!o.dead && !o.cut && Math.abs(timeRemaining) <= SLASH.WINDOW && o.z >= 0.55) {
          const handIdx = o.isLeft ? 0 : 1;
          const hands = K.useMouse || o.isBomb ? [0, 1] : [handIdx];       // 마우스는 아무 칼, 폭탄은 어느 칼이든 닿으면
          for (const hI of hands) {
            const sab = this.sabers[hI];
            if (!sab || !sab.base || !sab.tip) continue;
            const cur = { bx: sab.base.x, by: sab.base.y, tx: sab.tip.x, ty: sab.tip.y };
            const sw = sweepBlade(this.prevSabers[hI], cur, o.x, o.y, o.isBomb ? o.r * 0.8 : o.r, o.isBomb ? 6 : SLASH.PAD);
            if (!sw.hit) continue;

            // [A] 네온 폭탄: 칼날이 닿으면 대폭발!
            if (o.isBomb) {
              o.dead = true;
              this.energy = Math.max(0, this.energy - 12);
              this.screenShake = 0.35;
              this.beatFlash = 0.8;
              K.combo = 0; this.multiplier = 1;
              sfx.incoming(o.x);
              burst(o.x, o.y, "#ff0055", 35);
              popup(o.x, o.y, "BOMB HIT! 💥 -12", "#ff0055");
              break;
            }

            // [B] 일반 큐브: 속도·방향·정확도·박자로 채점 (최대 115점)
            if (now - (this.lastCutT[hI] || 0) <= 90) continue;          // 한 번 휘두름에 같은 손으로 연달아 베이는 것 방지
            const tipDir = tipDirection(this.tipHist[hI], now);
            const j = judgeCut({ dir: o.dir, r: o.r }, { dist: sw.dist, swingN: this.swingN[hI], tipDir, dtMs: Math.abs(timeRemaining) * 1000 });
            if (!j.cut) continue;                                         // 너무 느리게 스친 것: 안 베어져요 (그냥 손을 옮기는 건 베기가 아니에요)
            this.lastCutT[hI] = now;
            o.dead = true;
            o.cut = true;
            const ang = tipDir ? Math.atan2(-tipDir[0], tipDir[1]) : 0;      // 베는 방향에 맞춰 큐브가 갈라지게 (갈림선이 칼이 지나간 방향)
            const px = Math.cos(ang), py = Math.sin(ang);

            if (j.bad) {                                                  // 반대 방향으로 벰: 점수 없이 콤보 끊김
              this.energy = Math.max(0, this.energy - 4);
              this.screenShake = 0.15;
              K.combo = 0; this.multiplier = 1;
              sfx.chip(o.x);
              popup(o.x, o.y - 40, "WRONG WAY! ↺ 화살표 방향으로!", "#ff9f43");
              this.halves.push(
                { x: o.x - 10, y: o.y, r: o.r, color: "#7a7f93", vx: -px * 4, vy: -py * 4, rot: ang, vRot: -0.1, half: -1, life: 0.8 },
                { x: o.x + 10, y: o.y, r: o.r, color: "#7a7f93", vx: px * 4, vy: py * 4, rot: ang, vRot: 0.1, half: 1, life: 0.8 }
              );
              break;
            }

            const diffMs = Math.abs(timeRemaining) * 1000;
            const finalScore = j.total * this.multiplier;                  // 점수는 아래 award()에서 한 번만 더해짐 (콤보도 award()가 올림)
            this.energy = Math.min(100, this.energy + 2.8);
            // 💥 묵직하고 살아있는 화면 타격 셰이크 진동 반동!
            this.screenShake = isPerfect ? 0.42 : 0.28;
            this.beatFlash = 1.0;
            const isPerfect = diffMs <= 60 && j.total >= 95;

            // 📳 손끝 햅틱 진동 (모바일/태블릿 지원 시 리얼 손맛)
            try {
              if (navigator.vibrate) {
                navigator.vibrate(isPerfect ? [45, 20, 55] : 35);
              }
            } catch {}

            // ⚡ 4중 레이어 큐브 크런치 사운드
            sfx.cubeSlice(o.x, o.isLeft, isPerfect);

            // 🌟 폭발적인 네온 스파크 & 중심 백색 플라즈마 파열
            burst(o.x, o.y, o.color, isPerfect ? 55 : 38);
            burst(o.x, o.y, "#ffffff", 18);

            // ⚡ 칼날 궤적을 따라 화면을 가르는 레이저 슬래시 섬광 절단선
            this.slashFlashes.push({
              x: o.x, y: o.y,
              ang: ang,
              len: o.r * 3.6,
              color: o.color,
              life: 1.0
            });

            this.sparkRings.push({ x: o.x, y: o.y, r: o.r * 0.4, vr: o.r * 8.5, color: o.color, life: 1.0 });
            award(o.x, o.y, finalScore, isPerfect ? "#ffd700" : o.color);
            const note = o.dir != null && j.parts.dir < 10 ? " · 방향!" : j.parts.speed < 25 ? " · 더 힘차게!" : "";
            popup(o.x, o.y - 40, `${isPerfect ? "PERFECT" : "SLASH"} ${j.total}${this.multiplier > 1 ? ` ×${this.multiplier}` : ""}${note}`, isPerfect ? "#ffd700" : o.color);

            // 쪼개진 큐브 반쪽이 폭발적인 횡방향 반동으로 날아감 (넉백 & 고속 회전 강화)
            this.halves.push(
              { x: o.x - 12, y: o.y, r: o.r, color: o.color, vx: -px * 12 - 2, vy: -py * 12 - 5, rot: ang, vRot: -0.38, half: -1, life: 1 },
              { x: o.x + 12, y: o.y, r: o.r, color: o.color, vx: px * 12 + 2, vy: py * 12 - 5, rot: ang, vRot: 0.38, half: 1, life: 1 }
            );
            break;
          }
        }

        // 판정선 완전히 지나쳐 놓침 (MISS) - 음악 시간 기준 180ms 초과 시
        if (!o.dead && !o.cut && (timeRemaining < -(SLASH.WINDOW + 0.01) || o.z > 1.3)) {
          o.dead = true;
          if (!o.isBomb) {
            K.combo = 0;
            this.multiplier = 1;
            this.energy = Math.max(0, this.energy - 7);
            popup(o.x, o.y, "MISS (1x)", "#ff3366");
          }
        }
      }

      K.objs = K.objs.filter((o) => !o.dead && o.z < 1.35);

      // 충격파 링 시뮬레이션
      if (this.sparkRings.length > 20) this.sparkRings = this.sparkRings.slice(-15);
      for (const ring of this.sparkRings) {
        ring.r += ring.vr * dt;
        ring.life -= dt * 2.5;
      }
      this.sparkRings = this.sparkRings.filter((r) => r.life > 0);

      // ⚡ 레이저 슬래시 섬광 절단선 시뮬레이션
      if (this.slashFlashes && this.slashFlashes.length > 0) {
        for (const sf of this.slashFlashes) {
          sf.life -= dt * 6.5;
        }
        this.slashFlashes = this.slashFlashes.filter((sf) => sf.life > 0);
      }

      // 쪼개진 큐브 반쪽 파편 물리 이동 & 회전
      if (this.halves.length > 25) this.halves = this.halves.slice(-20);
      for (const h of this.halves) {
        h.x += h.vx; h.y += h.vy; h.vy += dt * 32;
        h.rot += (h.vRot || 0) * dt * 45;
        h.life -= 0.04;
      }
      this.halves = this.halves.filter((h) => h.life > 0);
      } catch (err) {
        console.warn("Beat update error:", err);
      }
    },
    draw() {
      try {
        const originX = K.W * 0.5, originY = K.H * 0.42;

      ctx.save();
      if (this.screenShake > 0) {
        const shakeMag = this.screenShake * 24;
        ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
      }

      // 1. 비트 펄스 네온 타격 가이드 라인 (Stitch 3D 터널 위의 라이트닝 스트라이크 존)
      const flashAlpha = 0.45 + this.beatFlash * 0.4;
      ctx.strokeStyle = K.isFeverTime ? "#ff0055" : `rgba(0, 210, 255, ${flashAlpha})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(K.W * 0.08, K.H * 0.32); ctx.lineTo(K.W * 0.92, K.H * 0.32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(K.W * 0.05, K.H * 0.54); ctx.lineTo(K.W * 0.95, K.H * 0.54); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(K.W * 0.08, K.H * 0.74); ctx.lineTo(K.W * 0.92, K.H * 0.74); ctx.stroke();

      // 2. 네온 벽 장애물 (Walls) 렌더링
      for (const w of this.walls) {
        const scale = w.z;
        const wallW = w.w * scale, wallH = w.h * scale;
        const wallX = w.side < 0 ? (K.W * 0.2 - wallW * 0.5) : (K.W * 0.8 - wallW * 0.5);
        const wallY = K.H * 0.48 - wallH * 0.4;

        ctx.save();
        ctx.fillStyle = w.hit ? "rgba(255, 51, 102, 0.45)" : "rgba(255, 30, 80, 0.25)";
        ctx.strokeStyle = "#ff2266"; ctx.lineWidth = 4;
        ctx.fillRect(wallX, wallY, wallW, wallH);
        ctx.strokeRect(wallX, wallY, wallW, wallH);

        ctx.fillStyle = "#ffffff";
        ctx.font = "900 20px 'Rubik', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DODGE! ⚠️", wallX + wallW / 2, wallY + 30);
        ctx.restore();
      }

      // 3. 3D 입체 큐브 및 네온 폭탄 렌더링 (Z축 깊이 순)
      const sorted = [...K.objs].sort((a, b) => a.z - b.z);
      for (const o of sorted) {
        if (o.isBomb) {
          Art.drawNeonBomb(o.x, o.y, o.r);
        } else {
          Art.drawBeatNote(o.x, o.y, o.r, o.color, 0);
          drawSlashArrow(o);
        }
      }
      // 잘린 큐브 파편 렌더링
      for (const h of this.halves) {
        ctx.save(); ctx.globalAlpha = Math.max(h.life, 0);
        Art.drawBeatNote(h.x, h.y, h.r, h.color, h.half, h.rot || 0);
        ctx.restore();
      }

      // 4. 컷팅 충격파 팽창 링 FX (고속 가산 블렌딩)
      for (const ring of this.sparkRings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ring.life);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1.5, 4 * ring.life);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 4-1. ⚡ [레이저 슬래시 섬광 절단선 FX] 칼날 궤적을 따라 화면을 가르는 레이저 플래시
      if (this.slashFlashes && this.slashFlashes.length > 0) {
        for (const sf of this.slashFlashes) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.max(0, sf.life);
          const cos = Math.cos(sf.ang), sin = Math.sin(sf.ang);

          // 외곽 네온 글로우 빔
          ctx.strokeStyle = sf.color || "#00d2ff";
          ctx.lineWidth = 14 * sf.life;
          ctx.beginPath();
          ctx.moveTo(sf.x - cos * sf.len, sf.y - sin * sf.len);
          ctx.lineTo(sf.x + cos * sf.len, sf.y + sin * sf.len);
          ctx.stroke();

          // 내부 고열 순백색 레이저 코어
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 5 * sf.life;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. 전신 포즈 스켈레톤
      const skel = getBody();
      if (!K.useMouse && skel) {
        drawSkeleton(skel, "rgba(0, 210, 255, 0.45)", 0.6);
      }

      // 6. 🌟 [PSVR 세이버 잔상 리본 트레일 (Saber Ribbon Trails)]
      const saberCols = ["#00d2ff", "#ff3377"];
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      [0, 1].forEach((i) => {
        const trail = this.saberTrails[i];
        if (!trail || trail.length < 2) return;
        const col = saberCols[i];
        for (let k = 0; k < trail.length - 1; k++) {
          const p1 = trail[k], p2 = trail[k + 1];
          const alpha = (1 - k / trail.length) * 0.45;
          ctx.fillStyle = col;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.moveTo(p1.bx, p1.by);
          ctx.lineTo(p1.tx, p1.ty);
          ctx.lineTo(p2.tx, p2.ty);
          ctx.lineTo(p2.bx, p2.by);
          ctx.closePath();
          ctx.fill();
        }
      });
      ctx.restore();

      // 7. 🌟 [PSVR 듀얼 라이트세이버 블레이드 렌더링 - 60FPS 고속 2-Pass 네온]
      this.sabers.forEach((s, i) => {
        if (!s || !s.base || !s.tip) return;
        const col = saberCols[i];
        ctx.save();

        // 손잡이 (Hilt)
        const dx = s.tip.x - s.base.x, dy = s.tip.y - s.base.y;
        const len = Math.hypot(dx, dy) || 1;
        const hiltLen = 22;
        const hx = s.base.x - (dx / len) * hiltLen, hy = s.base.y - (dy / len) * hiltLen;
        ctx.strokeStyle = "#3a4055"; ctx.lineWidth = 9; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(s.base.x, s.base.y); ctx.stroke();

        // 가드 이미터
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(s.base.x, s.base.y, 6, 0, Math.PI * 2); ctx.fill();

        // 초고속 2-Pass 플라즈마 블레이드 (shadowBlur 0ms 완전 대체)
        // 외곽 넓은 네온 글로우 빔
        ctx.strokeStyle = col === "#00d2ff" ? "rgba(0, 210, 255, 0.45)" : "rgba(255, 51, 119, 0.45)";
        ctx.lineWidth = 18; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(s.base.x, s.base.y); ctx.lineTo(s.tip.x, s.tip.y); ctx.stroke();

        // 중간 네온 메인 빔
        ctx.strokeStyle = col; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(s.base.x, s.base.y); ctx.lineTo(s.tip.x, s.tip.y); ctx.stroke();

        // 내부 고열 순백색 코어
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(s.base.x, s.base.y); ctx.lineTo(s.tip.x, s.tip.y); ctx.stroke();
        ctx.restore();
      });

      ctx.restore(); // screenShake restore
      bodyHint();
      } catch (err) {
        console.warn("Beat draw error:", err);
      }
    }
  };
}
