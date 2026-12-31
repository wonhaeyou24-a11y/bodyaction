// 게임 안에서 AI 인식 시간이 얼마나 걸리는지 재는 도구 (개발자 도구 콘솔/브라우저 자동화용). 주소에 ?bench 를 붙여서 열고 실행해요:
//   (await import("/test/browser-infer-probe.js")) 가 아니라, 이 파일 내용을 그대로 붙여 넣어 실행:  await probe("runner", 12)
// 다른 설정은 주소로: ?bench&lite=1  ?bench&engine=new  ?bench&full
(async function probe(gameMode, secs) {
  localStorage.clear(); localStorage.setItem("kk_setup_done_v1", "1");
  const html = await (await fetch("/index.html?x=" + Date.now())).text();
  const inject = `<base href="/"><script>
window.__fr=[]; window.__ft=[];
window.requestAnimationFrame=function(cb){return setTimeout(function(){var t=performance.now(); cb(t); if(cb.name==='frame'){window.__fr.push(performance.now()-t); window.__ft.push(t);}},16)};
window.cancelAnimationFrame=clearTimeout;
(function(){ var c=document.createElement('canvas'); c.width=640; c.height=480; var g=c.getContext('2d'); var k=0;
 setInterval(function(){ k++; g.fillStyle='#456'; g.fillRect(0,0,640,480); g.fillStyle='#e0b090'; g.beginPath(); g.arc(320+Math.sin(k/10)*150,240+Math.cos(k/13)*100,70,0,7); g.fill(); },33);
 navigator.mediaDevices.getUserMedia=async function(){ return c.captureStream(30); }; })();
<\/script>`;
  document.open(); document.write(html.replace("<head>", "<head>" + inject).replace(/main\.js\?v=[0-9_]+/, "main.js?v=t" + Date.now())); document.close();
  await new Promise((r) => setTimeout(r, 3000));
  document.getElementById("useMouse").checked = false;
  if (gameMode) document.querySelector(".mode[data-mode=" + gameMode + "]").click();
  await new Promise((r) => setTimeout(r, 14000));
  const samples = [], i0 = window.__fr.length;
  for (let i = 0; i < secs; i++) { await new Promise((r) => setTimeout(r, 1000)); const s = window.__kk.visionAI.stats; samples.push({ inferMs: Math.round(s.inferMs), results: s.results, delegate: s.delegate, scale: s.scale, path: s.path }); }
  const ft = window.__ft.slice(i0), span = (ft[ft.length - 1] - ft[0]) / 1000;
  const rate = (samples[samples.length - 1].results - samples[0].results) / (secs - 1);
  const inf = samples.map((s) => s.inferMs).sort((a, b) => a - b);
  return { url: location.search, game: gameMode, fps: +(ft.length / span).toFixed(1), aiHz: +rate.toFixed(1), inferMedian: inf[inf.length >> 1], inferMax: inf[inf.length - 1], delegate: samples[0].delegate, hud: (document.getElementById("hud") || {}).textContent };
});
