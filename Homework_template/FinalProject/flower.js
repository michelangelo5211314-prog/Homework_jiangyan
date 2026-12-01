// 彼岸花海：右手带动发光花瓣云，张开扩散、合拢收缩；左手横移旋转整片粒子。
const $ = id => document.getElementById(id);
const canvas = $('garden');
const MAX_PETALS = 1800;
const state = { particles: [], demo:false, me:null, guests:[], lastRight:null, lastLeft:null, lastSound:0, rotation:0, rotationVelocity:0, seeded:false, room:'FLOWER-01', color:'#ff5870', audio:null };
let renderer, scene, camera, dots, flowers, dummy, particleColor, fallbackCtx, usingInstancing = false;

// 用极坐标做一个五瓣轮廓，不需要下载图片；它会和圆形粒子混合出现。
function makeFlowerGeometry() {
  const shape = new THREE.Shape();
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = .52 + .26 * Math.cos(angle * 5);
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  return new THREE.ShapeGeometry(shape, 10);
}

// InstancedMesh：只保留一份花瓣几何与材质，所有花瓣共享 GPU draw call。
function initRenderer() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(0, innerWidth, innerHeight, 0, -10, 10);
    const material = new THREE.MeshBasicMaterial({ transparent:true, opacity:.88, vertexColors:true, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, depthWrite:false });
    // 两个 InstancedMesh＝两次 draw call：一个画圆粒子，一个画五瓣小花。
    dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.5, 12), material, MAX_PETALS);
    flowers = new THREE.InstancedMesh(makeFlowerGeometry(), material.clone(), MAX_PETALS);
    [dots, flowers].forEach(mesh => { mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; scene.add(mesh); });
    dummy = new THREE.Object3D(); particleColor = new THREE.Color(); usingInstancing = true;
  } catch (error) {
    fallbackCtx = canvas.getContext('2d');
    console.warn('WebGL unavailable, using Canvas fallback', error);
  }
  resize();
}
function resize() {
  if (usingInstancing) { renderer.setSize(innerWidth, innerHeight, false); camera.right = innerWidth; camera.bottom = innerHeight; camera.updateProjectionMatrix(); }
  else if (fallbackCtx) { canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; fallbackCtx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0); }
}
addEventListener('resize', resize); initRenderer();

async function enterGarden() {
  const name = $('nameInput').value.trim() || 'Flower Friend'; state.room = $('roomInput').value.trim().toUpperCase() || 'FLOWER-01'; $('roomLabel').textContent = state.room;
  $('welcome').classList.add('hidden'); $('hud').classList.remove('hidden');
  enableAudio();
  seedGarden();
  try { await p5party.connect('wss://demoserver.p5party.org', 'flower-sea-hand-garden', state.room); state.me = await p5party.loadMyShared({name,lx:.5,ly:.55,rx:.5,ry:.55,open:.22,turn:0,color:state.color}); state.guests = p5party.loadGuestShareds(); }
  catch (error) { console.warn(error); $('trackingStatus').textContent = '오프라인 데모 · 离线演示模式'; }
  await startCamera();
}
$('enterGarden').addEventListener('click', enterGarden);

// 浏览器不需要音频文件：用 Web Audio 合成一小段“花音”。横向位置决定音高，手势速度决定音量。
function enableAudio(){
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!AudioContext)return;
  if(!state.audio)state.audio=new AudioContext();
  if(state.audio.state==='suspended')state.audio.resume();
}
function playBloomNote(player){
  const ctx=state.audio;if(!ctx)return;
  const scale=[220,261.63,293.66,329.63,392,440,523.25];
  const index=Math.max(0,Math.min(scale.length-1,Math.floor((player.rx??.5)*scale.length)));
  const now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(scale[index]*2,now);osc.frequency.exponentialRampToValueAtTime(scale[index],now+.42);
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.018+(player.speed||0)*.035,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.62);
  osc.connect(gain).connect(ctx.destination);osc.start(now);osc.stop(now+.65);
}

async function startCamera() {
  try {
    $('camera').srcObject = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    if (!window.ml5) throw new Error('ml5 missing');
    const handPose = await window.ml5.handPose({flipped:true}); handPose.detectStart($('camera'), processHands);
    $('trackingStatus').textContent = '양손을 카메라에 보여 주세요 · 请向摄像头展示双手';
  } catch { state.demo = true; $('trackingStatus').textContent = '터치로 꽃을 심어 보세요 · 请触摸屏幕种花'; }
}

// 读取 ml5 的手部关键点：右手食指位置＝粒子云中心，右手张开度＝扩散半径，左手横移＝整体旋转。
// ml5 在不同版本可能只给 keypoints 数组；索引备用可保证食指尖仍然可读。
function point(hand,name){const indexes={wrist:0,index_finger_tip:8,pinky_finger_tip:20};return hand?.keypoints?.find(k=>k.name===name)||hand?.keypoints?.[indexes[name]]}
function label(hand){return String(hand?.handedness||hand?.handednesses?.[0]?.categoryName||'').toLowerCase()}
function processHands(hands) {
  const left=hands.find(h=>label(h).includes('left')), right=hands.find(h=>label(h).includes('right'));
  const vw=$('camera').videoWidth||1,vh=$('camera').videoHeight||1;
  if(left){const w=point(left,'wrist');if(w)updateLeft(w.x/vw,w.y/vh)}
  if(right){const f=point(right,'index_finger_tip')||point(right,'wrist'),thumb=point(right,'thumb_tip'),pinky=point(right,'pinky_finger_tip');if(f){const open=thumb&&pinky?Math.hypot(thumb.x-pinky.x,thumb.y-pinky.y)/vw:.18;updateRight(f.x/vw,f.y/vh,open)}}
}
function updateLeft(x,y){const player=state.me||state,last=state.lastLeft,dx=last?x-last.x:0;player.lx=x;player.ly=y;state.lastLeft={x,y};if(Math.abs(dx)>.0015){state.rotationVelocity=Math.max(-.16,Math.min(.16,state.rotationVelocity+dx*1.6));player.turn=(player.turn||0)+dx*3}}
function updateRight(x,y,open){const now=performance.now(),p=state.me||state,last=state.lastRight;const speed=last?Math.min(1,Math.hypot(x-last.x,y-last.y)*30):0;p.rx=x;p.ry=y;p.open=Math.max(.035,Math.min(.52,open*1.7));p.speed=speed;state.lastRight={x,y};const cursor=$('handCursor');Object.assign(cursor.style,{position:'fixed',zIndex:2,left:`${x*100}%`,top:`${y*100}%`,width:'26px',height:'26px',border:'1px solid #ffd6dc',borderRadius:'50%',pointerEvents:'none',transform:`translate(-50%,-50%) scale(${.7+p.open*2})`,opacity:'1',boxShadow:'0 0 8px #ff4162,0 0 26px #ff4162',transition:'opacity .18s'});$('trackingStatus').textContent='오른손=추적·펼침 / 왼손=회전 · 右手=跟随·开合，左手=旋转';if(speed>.08&&now-state.lastSound>145){state.lastSound=now;playBloomNote(p)}}

// 一次性生成高密度粒子：之后只移动实例矩阵，不会不断创建 / 删除 DOM 或 Mesh。
function seedGarden(){if(state.seeded)return;state.seeded=true;const cx=innerWidth*.5,cy=innerHeight*.55;for(let i=0;i<MAX_PETALS;i++){const ring=Math.pow(Math.random(),.62);state.particles.push({x:cx,y:cy,angle:Math.random()*Math.PI*2,ring,size:1.5+Math.random()*4.5,spin:(Math.random()-.5)*.035,wave:Math.random()*Math.PI*2,kind:Math.random()<.16?'flower':'dot',color:Math.random()<.2?'#ffd5de':state.color})}}
function syncRemote(){$('peopleCount').textContent=1+(state.guests||[]).length}

function updatePhysics() {
  const player=state.me||state;
  const handX=(player.rx??.5)*innerWidth,handY=(player.ry??.55)*innerHeight,spread=18+(player.open??.18)*Math.min(innerWidth,innerHeight)*1.45,time=performance.now()*.001;
  state.rotation+=state.rotationVelocity;state.rotationVelocity*=.94;
  state.particles.forEach(p=>{const angle=p.angle+state.rotation+Math.sin(time*1.2+p.wave)*.12;const radius=spread*p.ring*(.82+Math.sin(time*1.7+p.wave)*.18);const tx=handX+Math.cos(angle)*radius,ty=handY+Math.sin(angle)*radius;p.x+=(tx-p.x)*.13;p.y+=(ty-p.y)*.13;p.rot=angle+Math.PI/2+time*p.spin*12});
  return player;
}
function renderInstanced() {
  let dotIndex=0, flowerIndex=0;
  state.particles.forEach(p=>{
    const mesh=p.kind==='flower'?flowers:dots, index=p.kind==='flower'?flowerIndex++:dotIndex++;
    dummy.position.set(p.x,innerHeight-p.y,0);dummy.rotation.set(0,0,p.rot);
    const scale=p.kind==='flower'?p.size*1.8:p.size;dummy.scale.set(scale,scale,1);dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);particleColor.set(p.color);mesh.setColorAt(index,particleColor);
  });
  [dots, flowers].forEach((mesh,index)=>{mesh.count=index===0?dotIndex:flowerIndex;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true});renderer.render(scene,camera);
}
function renderFallback(){fallbackCtx.clearRect(0,0,innerWidth,innerHeight);fallbackCtx.globalCompositeOperation='lighter';state.particles.forEach(p=>{fallbackCtx.save();fallbackCtx.translate(p.x,p.y);fallbackCtx.rotate(p.rot);fallbackCtx.globalAlpha=.86;fallbackCtx.fillStyle=p.color;fallbackCtx.shadowBlur=9;fallbackCtx.shadowColor=p.color;if(p.kind==='dot'){fallbackCtx.beginPath();fallbackCtx.arc(0,0,p.size*.5,0,Math.PI*2);fallbackCtx.fill()}else{for(let i=0;i<5;i++){fallbackCtx.save();fallbackCtx.rotate(i*Math.PI*2/5);fallbackCtx.beginPath();fallbackCtx.ellipse(0,-p.size*.65,p.size*.36,p.size*.68,0,0,Math.PI*2);fallbackCtx.fill();fallbackCtx.restore()}fallbackCtx.beginPath();fallbackCtx.arc(0,0,p.size*.28,0,Math.PI*2);fallbackCtx.fill()}fallbackCtx.restore()});fallbackCtx.globalCompositeOperation='source-over'}
function draw(){syncRemote();const p=updatePhysics();if(usingInstancing)renderInstanced();else renderFallback();requestAnimationFrame(draw)}draw();

// 触摸备用：左半屏横向拖动旋转，右半屏拖动带动粒子云；右边越靠右代表手张得越开。
canvas.addEventListener('pointermove',e=>{if(!state.demo)return;const x=e.clientX/innerWidth,y=e.clientY/innerHeight;if(x<.5)updateLeft(x,y);else updateRight(x,y,Math.abs(x-.5)*.7)});
$('demoMode').addEventListener('click',()=>{enableAudio();seedGarden();state.demo=true;$('trackingStatus').textContent='왼쪽=회전 · 오른쪽=추적/开合 · 左边=旋转，右边=跟随/开合'});
