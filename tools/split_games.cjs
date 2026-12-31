// main.js 에서 게임 15개를 games/*.js 로 옮기는 자동 변환 (AST 기반). 사용: node --expose-internals split.cjs <프로젝트폴더> [--write]
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const walk = require('internal/deps/acorn/acorn-walk/dist/walk');
const fs = require('fs'), path = require('path');
const root = process.argv[2], WRITE = process.argv.includes('--write');
const VER = '20261231_1300';
const raw = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const crlf = raw.includes('\r\n'); const src = raw.replace(/\r\n/g, '\n');
const comments = [];
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onComment: comments });

function collect(p, out) { if (!p) return; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => collect(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(q => q && collect(q, out)); else if (p.type === 'AssignmentPattern') collect(p.left, out); else if (p.type === 'RestElement') collect(p.argument, out); }
const decl = new Map(), kindOf = new Map();
ast.body.forEach((n, i) => { const names = []; let k = null;
  if (n.type === 'VariableDeclaration') { n.declarations.forEach(d => collect(d.id, names)); k = n.kind; }
  else if (n.type === 'FunctionDeclaration') { names.push(n.id.name); k = 'function'; }
  else if (n.type === 'ClassDeclaration') { names.push(n.id.name); k = 'class'; }
  else if (n.type === 'ImportDeclaration') { n.specifiers.forEach(s => names.push(s.local.name)); k = 'import'; }
  names.forEach(x => { decl.set(x, i); kindOf.set(x, k); }); });
const refs = ast.body.map(n => { const s = new Set(); walk.fullAncestor(n, (node, st, anc) => { if (node.type !== 'Identifier') return; const p = anc[anc.length - 2];
  if (p && p.type === 'MemberExpression' && p.property === node && !p.computed) return; if (p && p.type === 'Property' && p.key === node && !p.computed && !p.shorthand) return; if (p && p.type === 'MethodDefinition' && p.key === node) return;
  if (decl.has(node.name)) s.add(node.name); }); return s; });
const seeds = {}; ast.body.forEach((n, i) => { if (n.type === 'ExpressionStatement' && n.expression.type === 'AssignmentExpression' && n.expression.operator === '=' && n.expression.left.type === 'MemberExpression' && n.expression.left.object.name === 'games' && !n.expression.left.computed) seeds[n.expression.left.property.name] = i; });
const users = ast.body.map(() => new Set()); refs.forEach((s, i) => s.forEach(nm => { const d = decl.get(nm); if (d !== i) users[d].add(i); }));
const owner = new Map(); for (const [g, i] of Object.entries(seeds)) owner.set(i, g);
let ch = true; while (ch) { ch = false; ast.body.forEach((n, d) => { if (owner.has(d) || n.type === 'ImportDeclaration' || !users[d].size) return; const gs = new Set([...users[d]].map(u => owner.get(u) ?? '*')); if (gs.size === 1 && !gs.has('*')) { owner.set(d, [...gs][0]); ch = true; } }); }

// ---- 지역 이름 가림을 아는 식별자 바꾸기
function rewrite(stmt, live, localTop) {
  const edits = [];
  const bindPat = (p, sc) => { const o = []; collect(p, o); o.forEach(x => sc.add(x)); };
  const hoist = (node, sc) => { // var 선언을 함수 범위로
    const rec = (n) => { if (!n || typeof n.type !== 'string') return; if (/^Function|^Arrow/.test(n.type)) return; if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => bindPat(d.id, sc)); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(rec); else if (v && typeof v.type === 'string') rec(v); } }; rec(node); };
  const blockDecl = (stmts, sc) => stmts.forEach(s => { if (s.type === 'VariableDeclaration' && s.kind !== 'var') s.declarations.forEach(d => bindPat(d.id, sc)); else if (s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') sc.add(s.id.name); });
  const isBound = (name, scopes) => scopes.some(s => s.has(name));
  function ref(node, scopes, parent) {
    if (!live.has(node.name) || isBound(node.name, scopes)) return;
    if (parent && parent.type === 'Property' && parent.shorthand && parent.value === node) { edits.push([node.start, node.end, `${node.name}: K.${node.name}`]); return; }
    edits.push([node.start, node.end, `K.${node.name}`]);
  }
  function V(n, scopes, parent) {
    if (!n) return;
    switch (n.type) {
      case 'Identifier': ref(n, scopes, parent); return;
      case 'MemberExpression': V(n.object, scopes, n); if (n.computed) V(n.property, scopes, n); return;
      case 'Property': if (n.computed) V(n.key, scopes, n); if (n.shorthand) { if (n.value.type === 'AssignmentPattern') { V(n.value.right, scopes, n.value); ref(n.value.left, scopes, n); } else ref(n.value, scopes, n); } else V(n.value, scopes, n); return;
      case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) V(n.key, scopes, n); V(n.value, scopes, n); return;
      case 'LabeledStatement': V(n.body, scopes, n); return; case 'BreakStatement': case 'ContinueStatement': return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
        const sc = new Set(); if (n.type === 'FunctionExpression' && n.id) sc.add(n.id.name); n.params.forEach(p => bindPat(p, sc)); const ns = [...scopes, sc];
        n.params.forEach(p => patDefaults(p, ns));
        if (n.body.type === 'BlockStatement') { hoist(n.body, sc); blockDecl(n.body.body, sc); n.body.body.forEach(s => V(s, ns, n.body)); } else V(n.body, ns, n); return; }
      case 'BlockStatement': { const sc = new Set(); blockDecl(n.body, sc); const ns = [...scopes, sc]; n.body.forEach(s => V(s, ns, n)); return; }
      case 'ForStatement': { const sc = new Set(); if (n.init && n.init.type === 'VariableDeclaration' && n.init.kind !== 'var') n.init.declarations.forEach(d => bindPat(d.id, sc)); const ns = [...scopes, sc]; V(n.init, ns, n); V(n.test, ns, n); V(n.update, ns, n); V(n.body, ns, n); return; }
      case 'ForInStatement': case 'ForOfStatement': { const sc = new Set(); if (n.left.type === 'VariableDeclaration' && n.left.kind !== 'var') n.left.declarations.forEach(d => bindPat(d.id, sc)); const ns = [...scopes, sc]; V(n.right, scopes, n); V(n.left, ns, n); V(n.body, ns, n); return; }
      case 'CatchClause': { const sc = new Set(); if (n.param) bindPat(n.param, sc); V(n.body, [...scopes, sc], n); return; }
      case 'SwitchStatement': { V(n.discriminant, scopes, n); const sc = new Set(); n.cases.forEach(c => blockDecl(c.consequent, sc)); const ns = [...scopes, sc]; n.cases.forEach(c => { V(c.test, ns, c); c.consequent.forEach(s => V(s, ns, c)); }); return; }
      case 'VariableDeclaration': n.declarations.forEach(d => { patDefaults(d.id, scopes); V(d.init, scopes, d); }); return;
      case 'ClassDeclaration': case 'ClassExpression': V(n.superClass, scopes, n); n.body.body.forEach(m => V(m, scopes, n.body)); return;
      case 'TemplateLiteral': n.expressions.forEach(e => V(e, scopes, n)); return;
      default: for (const k of Object.keys(n)) { if (k === 'type' || k === 'start' || k === 'end' || k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && V(x, scopes, n)); else if (v && typeof v.type === 'string') V(v, scopes, n); }
    }
  }
  function patDefaults(p, scopes) { if (!p) return; if (p.type === 'AssignmentPattern') { V(p.right, scopes, p); patDefaults(p.left, scopes); } else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.type === 'RestElement') patDefaults(q.argument, scopes); else { if (q.computed) V(q.key, scopes, q); patDefaults(q.value, scopes); } }); else if (p.type === 'ArrayPattern') p.elements.forEach(q => patDefaults(q, scopes)); else if (p.type === 'RestElement') patDefaults(p.argument, scopes); }
  V(stmt, [localTop], null);
  return edits;
}

const report = {}, files = {}, removeRanges = [];
const allShared = new Set();
const liveGlobal = new Set([...kindOf].filter(([, k]) => k === 'let' || k === 'var').map(([n]) => n));
for (const g of Object.keys(seeds)) {
  const idxs = [...owner].filter(([, gg]) => gg === g).map(([i]) => i).sort((a, b) => a - b);
  const localTop = new Set(); idxs.forEach(i => { [...decl].filter(([, d]) => d === i).forEach(([n]) => localTop.add(n)); });
  const shared = new Set(); idxs.forEach(i => refs[i].forEach(nm => { if (!localTop.has(nm)) shared.add(nm); }));
  const live = new Set([...shared].filter(n => liveGlobal.has(n))), stable = [...shared].filter(n => !liveGlobal.has(n));
  let body = '';
  for (const i of idxs) {
    const n = ast.body[i]; let s = src.slice(n.start, n.end); const edits = rewrite(n, live, localTop).sort((a, b) => b[0] - a[0]);
    for (const [a, b, t] of edits) s = s.slice(0, a - n.start) + t + s.slice(b - n.start);
    body += '\n' + s.split('\n').map(l => l.length ? '  ' + l : l).join('\n') + '\n';
    removeRanges.push([n.start, n.end]);
  }
  shared.forEach(x => allShared.add(x));
  files[g] = `// ${g} 게임 — main.js 에서 옮겨 온 파일이에요 (동작은 그대로). 공유 값은 K(main.js가 넘겨 주는 연결 통로)로 받아요.\n// K.이름 으로 쓰는 것은 main.js 안에서 값이 바뀌는 변수(화면 크기·점수 등)라서 "그때그때" 읽고 써요.\nexport function install(K) {\n${stable.length ? `  const { ${stable.sort().join(', ')} } = K;\n` : ''}${body}}\n`;
  report[g] = { stmts: idxs.length, lines: files[g].split('\n').length, stable: stable.length, live: [...live] };
}
console.log(JSON.stringify(report, null, 1));
// 자기 검사: 새 파일의 자유 식별자 중 main.js 최상위 이름이 남아 있으면 오류
const bad = {};
const GLOB = new Set(Object.getOwnPropertyNames(globalThis).concat(['window', 'document', 'navigator', 'localStorage', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'location', 'AudioContext', 'webkitAudioContext', 'Audio', 'Image', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'addEventListener', 'removeEventListener', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'screen', 'history', 'matchMedia', 'getComputedStyle', 'fetch', 'alert', 'confirm', 'prompt', 'K']));
for (const [g, code] of Object.entries(files)) {
  let a; try { a = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { bad[g] = ['PARSE ' + e.message]; continue; }
  const fn = a.body[0].declaration; const top = new Set(); const names = new Set();
  walk.full(fn, (node) => { if (node.type === 'Identifier') names.add(node.name); });
  const mainTop = [...names].filter(n => decl.has(n) && !(g && new RegExp('\\b(?:const|let|var|function|class)\\s+' + n + '\\b').test(code)) );
  // 선언 없이 쓰인 main 최상위 이름 = 구조분해(stable)에도 없고 지역 선언도 없는 것
  const destruct = (code.match(/const \{([^}]*)\} = K;/) || [, ''])[1].split(',').map(s => s.trim());
  const left = mainTop.filter(n => !destruct.includes(n)).filter(n => !new RegExp('[.]' + n + '\\b').test(code) || new RegExp('(?<![.\\w])' + n + '\\b').test(code));
  if (left.length) bad[g] = left;
}
console.log('자기 검사(남은 main 이름):', JSON.stringify(bad));
if (WRITE) {
  fs.mkdirSync(path.join(root, 'games'), { recursive: true });
  for (const [g, code] of Object.entries(files)) fs.writeFileSync(path.join(root, 'games', g + '.js'), crlf ? code.replace(/\n/g, '\r\n') : code, 'utf8');
  // main.js: 옮긴 문장 제거, K + install 호출 추가
  let out = src; removeRanges.sort((a, b) => b[0] - a[0]).forEach(([a, b]) => { out = out.slice(0, a) + out.slice(b); });
  const gl = Object.keys(seeds).map(g => [seeds[g], g]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const imports = gl.map(g => `import { install as install_${g} } from "./games/${g}.js?v=${VER}";`).join('\n');
  const names = [...allShared].sort();
  const kLines = names.map(n => liveGlobal.has(n) ? `  get ${n}() { return ${n}; }, set ${n}(v) { ${n} = v; },` : `  get ${n}() { return ${n}; },`).join('\n');
  const tail = `\n// ============================================================================\n// 게임 파일 연결: 게임별 코드는 games/*.js 로 나눴어요. K는 게임이 main.js의 공유 값(화면 크기·점수·소리 함수 등)을 읽고 쓰는 통로예요.\n// 게임 등록은 파일 맨 끝에서 해요 (위의 모든 것이 준비된 뒤).\n// ============================================================================\nconst K = {\n${kLines}\n};\n${gl.map(g => `install_${g}(K);`).join('\n')}\n`;
  const lastImport = [...out.matchAll(/^import .*?;\s*$/gm)].pop();
  // 마지막 import 문(여러 줄) 뒤에 새 import 추가: AST 기준 끝 위치 사용
  const lastImp = ast.body.filter(n => n.type === 'ImportDeclaration').pop();
  // 제거로 위치가 바뀌었으니 문자열에서 다시 찾기
  const idx = out.indexOf(src.slice(lastImp.start, lastImp.end)); const insAt = idx + (lastImp.end - lastImp.start);
  out = out.slice(0, insAt) + '\n' + imports + out.slice(insAt);
  // bench 훅 앞에 install 삽입 (games 를 쓰는 훅보다 먼저)
  const benchAt = out.indexOf('// 개발용 측정 훅'); out = out.slice(0, benchAt) + tail + '\n' + out.slice(benchAt);
  fs.writeFileSync(path.join(root, 'main.js'), crlf ? out.replace(/\n/g, '\r\n') : out, 'utf8');
  console.log('written. main.js lines:', out.split('\n').length);
}
