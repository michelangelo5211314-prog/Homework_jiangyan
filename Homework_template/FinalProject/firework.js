// 指尖烟花：只用 ml5 HandPose；握拢后再张开手掌会触发一次蓝白放射爆破。
const $ = id => document.getElementById(id);
const canvas = $('garden');
const ctx = canvas.getContext('2d');
const video = $('camera');
const state = { armed:false, lastBurst:0, lastOpenness:0, hand:null, demo:false, tutorialStep:0 };
const sparks = [];
const rays = [];
let guideStartX = null;

function resize(){
  const ratio=Math.min(devicePixelRatio,2);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;canvas.style.width=`${innerWidth}px`;canvas.style.height=`${innerHeight}px`;ctx.setTransform(ratio,0,0,ratio,0,0);
}
addEventListener('resize',resize);resize();

// 视频采用 object-fit:cover，手部关键点也按同样裁切映射到手机画面。
function screenPoint(point){
  const vw=video.videoWidth||1,vh=video.videoHeight||1,scale=Math.max(innerWidth/vw,innerHeight/vh);
  return {x:point.x*scale-(vw*scale-innerWidth)/2,y:point.y*scale-(vh*scale-innerHeight)/2};
}
function key(hand,name){const index={wrist:0,thumb_tip:4,index_finger_mcp:5,index_finger_tip:8,middle_finger_mcp:9,middle_finger_tip:12,ring_finger_tip:16,pinky_finger_mcp:17,pinky_finger_tip:20};return hand?.keypoints?.find(p=>p.name===name)||hand?.keypoints?.[index[name]]}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}

function showTutorial(){
  $('welcome').classList.add('hidden');$('tutorial').classList.remove('hidden');showStep(0);
}
function showStep(step){
  state.tutorialStep=step;document.querySelectorAll('.tutorial-card').forEach((card,index)=>card.classList.toggle('active',index===step));
}
function nextTutorial(){
  if(state.tutorialStep<1)showStep(state.tutorialStep+1);else startExperience();
}
$('enterGarden').addEventListener('click',showTutorial);
$('tutorial').addEventListener('pointerdown',event=>{guideStartX=event.clientX});
$('tutorial').addEventListener('pointerup',event=>{const movement=guideStartX===null?0:event.clientX-guideStartX;if(Math.abs(movement)<14||movement>42)nextTutorial();guideStartX=null});

async function startExperience(){
  $('tutorial').classList.add('hidden');
  try{
    video.srcObject=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});
    await video.play();
    if(!window.ml5)throw new Error('ml5 missing');
    const handPose=await window.ml5.handPose({flipped:true,maxHands:1});
    handPose.detectStart(video,readHands);
  }catch(error){console.warn(error);state.demo=true;}
}

function readHands(hands){
  const hand=hands?.[0];if(!hand)return;
  const wrist=key(hand,'wrist'),indexBase=key(hand,'index_finger_mcp'),pinkyBase=key(hand,'pinky_finger_mcp'),palm=key(hand,'middle_finger_mcp');
  const tips=['index_finger_tip','middle_finger_tip','ring_finger_tip','pinky_finger_tip'].map(name=>key(hand,name));
  if(!(wrist&&indexBase&&pinkyBase&&palm&&tips.every(Boolean)))return;
  // 以手掌宽度归一化四根手指的平均长度：握拳约 1，张开手掌通常大于 1.55。
  const palmWidth=distance(indexBase,pinkyBase)||1;
  const openness=tips.reduce((sum,tip)=>sum+distance(wrist,tip),0)/4/palmWidth;
  const point=screenPoint(palm),expanding=openness-state.lastOpenness>.075,ready=performance.now()-state.lastBurst>550;
  state.hand=point;
  if(openness<1.28)state.armed=true;
  // 两种触发都可用：完整的“收→张”，或手指在镜头前明显展开，避免因握拳识别不稳定而无法使用。
  if(ready&&openness>1.42&&(state.armed||expanding)){burst(point.x,point.y);state.armed=false;state.lastBurst=performance.now();}
  state.lastOpenness=openness;
}

// 每次爆破先长出 32 条“枝”，枝条边生长边释放小方块，所以不是一帧就消失的普通粒子。
function burst(x,y){
  for(let i=0;i<32;i++){const angle=Math.random()*Math.PI*2,length=55+Math.random()*Math.min(innerWidth,innerHeight)*.42;rays.push({x,y,angle,length,progress:0,life:1,color:Math.random()<.18?'#fff7b8':Math.random()<.55?'#dff2ff':'#368aff'});}
  for(let i=0;i<94;i++){const angle=Math.random()*Math.PI*2,speed=1.3+Math.random()*5.2;sparks.push({x,y,px:x,py:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life:1,size:1+Math.random()*2.5,color:Math.random()<.12?'#fff7b8':Math.random()<.5?'#dff2ff':'#3a8eff'});}
}

function drawRays(){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=rays.length-1;i>=0;i--){const ray=rays[i];ray.progress+=.032;ray.life-=.012;if(ray.life<=0){rays.splice(i,1);continue}const reach=ray.length*Math.min(1,ray.progress*1.35),endX=ray.x+Math.cos(ray.angle)*reach,endY=ray.y+Math.sin(ray.angle)*reach;ctx.globalAlpha=Math.min(1,ray.life*1.3);ctx.strokeStyle=ray.color;ctx.lineWidth=1.1+ray.life*1.2;ctx.shadowBlur=12;ctx.shadowColor=ray.color;ctx.beginPath();ctx.moveTo(ray.x,ray.y);ctx.lineTo(endX,endY);ctx.stroke();if(ray.progress<.8&&Math.random()<.28){ctx.fillStyle=ray.color;ctx.fillRect(endX-1.5,endY-1.5,3,3)}}ctx.restore();
}
function drawSparks(){
  ctx.save();ctx.globalCompositeOperation='lighter';
  for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.px=p.x;p.py=p.y;p.vy+=.055;p.x+=p.vx;p.y+=p.vy;p.vx*=.985;p.vy*=.985;p.life-=.017;if(p.life<=0){sparks.splice(i,1);continue}ctx.globalAlpha=p.life;ctx.strokeStyle=p.color;ctx.lineWidth=p.size;ctx.shadowBlur=8;ctx.shadowColor=p.color;ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();}ctx.restore();
}
function drawHandMarker(){
  if(!state.hand)return;ctx.save();ctx.globalCompositeOperation='lighter';ctx.strokeStyle='#cceeff';ctx.lineWidth=1;ctx.shadowBlur=16;ctx.shadowColor='#2786ff';ctx.beginPath();ctx.arc(state.hand.x,state.hand.y,12,0,Math.PI*2);ctx.stroke();ctx.restore();
}
function draw(){ctx.clearRect(0,0,innerWidth,innerHeight);drawRays();drawSparks();drawHandMarker();requestAnimationFrame(draw)}draw();

// 无摄像头时可点击画面预览爆破，实际提交用手掌“收→张”触发。
canvas.addEventListener('pointerdown',event=>{if(state.demo)burst(event.clientX,event.clientY)});
