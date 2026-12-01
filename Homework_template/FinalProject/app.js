const $ = id => document.getElementById(id);
const screens = document.querySelectorAll('.screen');
let me, guests, player = 0, leftDie, rightDie, deskDie, rolling = false;
const demo = { left: 0, right: 0 };

function show(id) { screens.forEach(s => s.classList.toggle('active', s.id === id)); }
function records() { return me ? [me, ...guests] : []; }
function updateOnline() {
  const count = me ? records().length : 0;
  const text = count ? `접속 중 · ${count}명` : '연결 안 됨';
  ['onlineCount','onlineCountGame'].forEach(id => { if ($(id)) $(id).textContent = text; });
}
function syncUI() {
  let left = me?.player === 1 ? me.roll : guests?.find(p => p.player === 1)?.roll;
  let right = me?.player === 2 ? me.roll : guests?.find(p => p.player === 2)?.roll;
  if (!me) { left = demo.left; right = demo.right; }
  $('leftRoll').textContent = left || '?'; $('rightRoll').textContent = right || '?';
  if (!left || !right) $('result').textContent = '두 사람이 각각 자신의 주사위를 눌러 주세요.';
  else $('result').textContent = left === right ? '무승부 · 다시 한 번!' : (player === 1 ? left > right : right > left) ? '이겼어요! · WIN' : '아쉬워요 · LOSE';
  updateOnline();
}
async function connect() {
  const room = $('roomCode').value.trim().toUpperCase() || 'DESK-12';
  $('connection').textContent = '연결 중...';
  try { await p5party.connect('wss://demoserver.p5party.org', 'between-us-dice-v2', room); me = await p5party.loadMyShared({ player, roll:0, updated:0 }); guests = p5party.loadGuestShareds(); $('connection').textContent = `${room} 방에 연결됐어요`; }
  catch { $('connection').textContent = '오프라인 데모 모드'; }
  syncUI();
}
$('joinRoom').onclick = connect;
$('diceLabel').onclick = () => show('playerScreen');
$('noteLabel').onclick = () => show('noteScreen');
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show('deskScreen'));
document.querySelectorAll('.player-choice').forEach(b => b.onclick = () => { player = Number(b.dataset.player); $('roleText').textContent = player === 1 ? 'PLAYER 1 · 왼쪽 주사위를 조작해요.' : 'PLAYER 2 · 오른쪽 주사위를 조작해요.'; show('gameScreen'); connect(); });

function throwDie(which) {
  if (rolling || !player || player !== which) return;
  rolling = true;
  const mesh = which === 1 ? leftDie : rightDie, value = Math.floor(Math.random() * 6) + 1;
  // Reference motion: a quick drop, two increasingly small bounces, then a short roll
  // that loses energy before stopping. The easing prevents the rigid "spin in air" look.
  mesh.position.set(0, 3.5, 0);
  let vy = 0, vx = (Math.random() > .5 ? 1 : -1) * .034, bounces = 0, spin = .42, frames = 0;
  const fall = setInterval(() => {
    vy -= .012;
    mesh.position.y += vy;
    mesh.position.x += vx;
    mesh.rotation.x += spin;
    mesh.rotation.z += spin * .72;
    if (mesh.position.y <= 0) {
      mesh.position.y = 0;
      bounces += 1;
      if (bounces <= 2) { vy = Math.abs(vy) * (bounces === 1 ? .43 : .24); vx *= .58; spin *= .58; }
      else { vy = 0; vx *= .88; spin *= .88; }
    }
    // The final tiny side-to-side travel makes the dice feel like it settled on a desk.
    if (bounces >= 3 && Math.abs(vx) < .0025 && ++frames > 18) {
      clearInterval(fall); mesh.position.x = 0; mesh.position.y = 0;
      if (me) { me.roll = value; me.updated = Date.now(); } else demo[which === 1 ? 'left' : 'right'] = value;
      rolling = false; syncUI();
    }
  }, 16);
}
$('leftDice').onclick = () => throwDie(1); $('rightDice').onclick = () => throwDie(2);

function dice(size=1) {
  const g = new THREE.Group(), half = size / 2, radius = size * .14;
  // Rounded-cube geometry: move each subdivided box vertex onto a softly rounded corner.
  // This produces a proper D6 silhouette rather than a sharp cube.
  const geometry = new THREE.BoxGeometry(size, size, size, 8, 8, 8);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const p = new THREE.Vector3(positions.getX(i), positions.getY(i), positions.getZ(i));
    const core = p.clone().clampScalar(-half + radius, half - radius);
    const edge = p.sub(core);
    if (edge.lengthSq() > 0) p.copy(core).add(edge.normalize().multiplyScalar(radius));
    positions.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  const body = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color:0xfff4db, roughness:.22, clearcoat:.55, clearcoatRoughness:.18 }));
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  const pipMaterial = new THREE.MeshStandardMaterial({ color:0x58362d, roughness:.48 });
  const patterns = { 1:[[0,0]], 2:[[-1,1],[1,-1]], 3:[[-1,1],[0,0],[1,-1]], 4:[[-1,1],[1,1],[-1,-1],[1,-1]], 5:[[-1,1],[1,1],[0,0],[-1,-1],[1,-1]], 6:[[-1,1],[1,1],[-1,0],[1,0],[-1,-1],[1,-1]] };
  // Add pips to all six faces. Normals + bases keep each face oriented correctly.
  const addFace = (number, normal, right, up) => patterns[number].forEach(([x,y]) => {
    const pip = new THREE.Mesh(new THREE.SphereGeometry(size*.065, 16, 12), pipMaterial);
    pip.position.copy(normal).multiplyScalar(half * 1.005).addScaledVector(right, x * size * .22).addScaledVector(up, y * size * .22);
    pip.scale.z = .42; pip.castShadow = true; g.add(pip);
  });
  addFace(5, new THREE.Vector3(0,0,1), new THREE.Vector3(1,0,0), new THREE.Vector3(0,1,0));
  addFace(2, new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,-1), new THREE.Vector3(0,1,0));
  addFace(3, new THREE.Vector3(0,1,0), new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,-1));
  addFace(6, new THREE.Vector3(0,0,-1), new THREE.Vector3(-1,0,0), new THREE.Vector3(0,1,0));
  addFace(4, new THREE.Vector3(-1,0,0), new THREE.Vector3(0,0,1), new THREE.Vector3(0,1,0));
  addFace(1, new THREE.Vector3(0,-1,0), new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,1));
  return g;
}
function stage(container, kind) {
 const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(36,1,.1,50), renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.domElement.style.cssText='width:100%;height:100%;display:block';container.appendChild(renderer.domElement);camera.position.set(0,2.2,5);camera.lookAt(0,0,0);scene.add(new THREE.HemisphereLight(0xffecc7,0x46312b,2),new THREE.DirectionalLight(0xffffff,1.5));let d=dice(kind==='desk'?1.25:1.65);scene.add(d);if(kind==='desk'){d.position.y=.2;deskDie=d}else if(kind===1)leftDie=d;else rightDie=d;const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.MeshStandardMaterial({color:0x67402b}));floor.rotation.x=-Math.PI/2;floor.position.y=-.85;scene.add(floor);function draw(){let w=container.clientWidth,h=container.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}if(kind==='desk')d.rotation.y+=.006;renderer.render(scene,camera);requestAnimationFrame(draw)}draw();
}
stage($('threeDesk'),'desk'); stage($('leftDice3d'),1); stage($('rightDice3d'),2); setInterval(syncUI,300); updateOnline();
