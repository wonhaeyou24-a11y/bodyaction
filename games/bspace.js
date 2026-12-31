// bspace 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.
// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.
export function install(K) {
  const { bodyHint, bodyHitters, drawHitters, drawSkeleton, elapsed, games, getBody, spaceStep } = K;

  games.bspace = {
    ...games.space, body: true, camAlpha: 0.55,
    init() { this.pp = {}; this.hs = []; },
    spawn() { games.space.spawn.call(this); K.objs[K.objs.length - 1].speed *= 0.85; },     // 몸으로 움직이는 건 손보다 느려서 조금 천천히
    interval: () => Math.max(0.55, 1.2 - elapsed() * 0.009),
    update(dt) { this.hs = bodyHitters(this); spaceStep(dt, this.hs); },
    draw() { games.space.draw.call(this); drawSkeleton(getBody(), "#7df9ff", 0.7); drawHitters(this.hs || []); bodyHint(); },
  };
}
