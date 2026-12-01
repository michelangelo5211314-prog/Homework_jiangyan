// 脸的天气：FaceMesh 只读取面部关键点。作品响应嘴角曲线，不把它宣称为“情绪诊断”。
const $ = id => document.getElementById(id);
const canvas = $('garden');
const ctx = canvas.getContext('2d');
const video = $('camera');
const state = { face:null, smile:0, rain:0, targetSmile:0, targetRain:0, handOpen:false, demo:false };
const raindrops = Array.from({length:360}, () => ({x:Math.random(),y:Math.random(),speed:.8+Math.random()*2.6,length:8+Math.random()*21}));
const fireworks = [];
const FACE_OUTLINE = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,152,176,149,150,136,172,234,93,132,58,172];

function resize(){
  const ratio=Math.min(devicePixelRatio,2);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;canvas.style.width=`${innerWidth}px`;canvas.style.height=`${innerHeight}px`;ctx.setTransform(ratio,0,0,ratio,0,0);
}
addEventListener('resize',resize);resize();

// object-fit: cover 的视频与 Canvas 保持同一套裁切比例，轮廓才能贴在脸上。
function screenPoint(point){
  const vw=video.videoWidth||1,vh=video.videoHeight||1,scale=Math.max(innerWidth/vw,innerHeight/vh);
  return {x:point.x*scale-(vw*scale-innerWidth)/2,y:point.y*scale-(vh*scale-innerHeight)/2};
}
function keypoint(face,index){return face?.keypoints?.[index]}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function handPoint(hand,name){const indexes={wrist:0,thumb_tip:4,index_finger_mcp:5,middle_finger_mcp:9,pinky_finger_mcp:17,pinky_finger_tip:20};return hand?.keypoints?.find(p=>p.name===name)||hand?.keypoints?.[indexes[name]]}

function readFace(faces){
  const face=faces?.[0]||null;state.face=face;
  if(!face)return;
  // MediaPipe FaceMesh：61 / 291 是嘴角，13 / 14 是嘴中央，234 / 454 用来归一化脸宽。
  const left=keypoint(face,61),right=keypoint(face,291),upper=keypoint(face,13),lower=keypoint(face,14),faceLeft=keypoint(face,234),faceRight=keypoint(face,454);
  if(!(left&&right&&upper&&lower&&faceLeft&&faceRight))return;
  const mouthCenter=(upper.y+lower.y)/2,cornerY=(left.y+right.y)/2,faceWidth=distance(faceLeft,faceRight)||1;
  const curve=(mouthCenter-cornerY)/faceWidth;
  // 正值是嘴角上扬，负值是嘴角向下；平滑后再控制画面，避免识别抖动。
  state.targetSmile=Math.max(0,Math.min(1,(curve-.012)*13));
  state.targetRain=Math.max(0,Math.min(1,(-curve-.012)*13));
  $('trackingStatus').textContent='입가 곡선을 읽는 중 · 正在读取嘴角曲线';
}

async function startWeather(){
  $('welcome').classList.add('hidden');$('hud').classList.remove('hidden');
  try{
    video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    await video.play();
    if(!window.ml5)throw new Error('ml5 missing');
    const faceMesh=await window.ml5.faceMesh({flipped:true,maxFaces:1});
    faceMesh.detectStart(video,readFace);
    // 右手张开是“点火”动作：从收拢变为展开时，手的位置会爆出一次烟花。
    const handPose=await window.ml5.handPose({flipped:true,maxHands:1});
    handPose.detectStart(video,readHands);
  }catch(error){console.warn(error);state.demo=true;$('trackingStatus').textContent='터치 데모 · 触摸演示模式';}
}
$('enterGarden').addEventListener('click',startWeather);

function readHands(hands){
  const hand=hands?.[0];if(!hand)return;
  const thumb=handPoint(hand,'thumb_tip'),pinky=handPoint(hand,'pinky_finger_tip'),index=handPoint(hand,'index_finger_mcp'),base=handPoint(hand,'pinky_finger_mcp'),palm=handPoint(hand,'middle_finger_mcp');
  if(!(thumb&&pinky&&index&&base&&palm))return;
  const openness=distance(thumb,pinky)/(distance(index,base)||1),open=openness>1.22;
  if(open&&!state.handOpen){const p=screenPoint(palm);makeFirework(p.x,p.y);$('trackingStatus').textContent='손을 펼쳐 불꽃을 만들었어요 · 张开手掌，烟花绽开';}
  state.handOpen=open;
}
function makeFirework(x,y){
  for(let i=0;i<78;i++){const angle=Math.random()*Math.PI*2,speed=1.8+Math.random()*5.8;fireworks.push({x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:1,color:Math.random()<.16?'#fff7b5':Math.random()<.54?'#ddecff':'#398cff'});}
}

function drawRain(){
  const amount=Math.floor(18+state.rain*300);ctx.save();ctx.lineCap='round';ctx.strokeStyle=`rgba(184,214,255,${.14+state.rain*.64})`;ctx.lineWidth=.65;ctx.shadowBlur=state.rain*9;ctx.shadowColor='#8dccff';
  for(let i=0;i<amount;i++){const drop=raindrops[i];drop.y+=drop.speed*(.5+state.rain*2.2)/innerHeight;if(drop.y>1.08){drop.y=-.08;drop.x=Math.random()}const x=drop.x*innerWidth,y=drop.y*innerHeight;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-1.5,y+drop.length*(.4+state.rain));ctx.stroke()}ctx.restore();
}
function drawGlow(){
  if(!state.face||state.smile<.04)return;const glow=state.smile;ctx.save();ctx.strokeStyle=`rgba(180,222,255,${.15+glow*.8})`;ctx.lineWidth=1.1+glow*2.4;ctx.shadowBlur=10+glow*30;ctx.shadowColor='#398cff';ctx.beginPath();
  FACE_OUTLINE.forEach((index,i)=>{const point=keypoint(state.face,index);if(!point)return;const p=screenPoint(point);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y)});ctx.stroke();ctx.restore();
}
function drawFireworks(){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=fireworks.length-1;i>=0;i--){const p=fireworks[i];p.px=p.x;p.py=p.y;p.vy+=.06;p.x+=p.vx;p.y+=p.vy;p.vx*=.985;p.vy*=.985;p.life-=.018;if(p.life<=0){fireworks.splice(i,1);continue}ctx.globalAlpha=p.life;ctx.strokeStyle=p.color;ctx.lineWidth=1.1+p.life*1.3;ctx.shadowBlur=10;ctx.shadowColor=p.color;ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();}ctx.restore();
}
function draw(){
  ctx.clearRect(0,0,innerWidth,innerHeight);state.smile+=(state.targetSmile-state.smile)*.08;state.rain+=(state.targetRain-state.rain)*.08;drawRain();drawGlow();drawFireworks();
  $('weatherLabel').textContent=state.smile>.2?'빛나는 중 · 正在发光':state.rain>.2?'비 내리는 중 · 正在下雨':'흐림 · 阴天';requestAnimationFrame(draw);
}
draw();

// 没有摄像头时，触摸上半部模拟笑容，下半部模拟雨，用于课堂演示。
canvas.addEventListener('pointermove',event=>{if(!state.demo)return;const level=event.clientY/innerHeight;state.targetSmile=Math.max(0,(.52-level)*2.4);state.targetRain=Math.max(0,(level-.48)*2.4)});
canvas.addEventListener('pointerdown',event=>{if(state.demo)makeFirework(event.clientX,event.clientY)});
$('demoMode').addEventListener('click',()=>{state.demo=true;$('trackingStatus').textContent='위쪽=빛 / 아래쪽=비 · 上方=发光，下方=下雨'});
