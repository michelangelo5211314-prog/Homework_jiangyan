// 가족이 한 기기에서 차례로 도전합니다. 家庭成员在同一设备轮流挑战。
const screens=['setup','ready','play','results'];
const el=id=>document.getElementById(id);
const show=id=>screens.forEach(name=>{el(name).hidden=name!==id;});
const video=el('video'), fog=el('fog'), effects=el('effects');
const fogCtx=fog.getContext('2d'), ctx=effects.getContext('2d');
const inputFrame=document.createElement('canvas');
const inputCtx=inputFrame.getContext('2d',{willReadFrequently:true});
let stream, model, hands=[], player=0, total=4, score=0, scores=[];
let circles=[], popups=[], deadline=0, lastSpawn=0, scoreTime=0, playing=false;
let cursor=null, trackedPalm=null, lastPaintFrame=0, lastDetection=0, detectError='';
let cameraRun=0, detectionRun=0, detectionTimer=null, inference=null;
let cameraPaused=false, pausedAt=0;
const circleLifetime=2500;

function resetBrush(){
  cursor=null;
  trackedPalm=null;
  lastPaintFrame=0;
}

// Keep the camera frame at its native dimensions, independent of the cropped preview.
function detectHands(){
  if(!model)return;
  const tracker=model, run=++detectionRun;
  const loop=async()=>{
    if(run!==detectionRun)return;
    try{
      // A previous round may still have one inference in flight on the same model.
      if(inference)await inference.catch(()=>{});
      if(run!==detectionRun)return;
      if(video.readyState>=2 && video.videoWidth && video.videoHeight){
        if(inputFrame.width!==video.videoWidth || inputFrame.height!==video.videoHeight){
          inputFrame.width=video.videoWidth;
          inputFrame.height=video.videoHeight;
        }
        inputCtx.drawImage(video,0,0);
        const pending=tracker.detect(inputFrame);
        inference=pending;
        const results=await pending.finally(()=>{if(inference===pending)inference=null;});
        if(run!==detectionRun)return;
        hands=window.deskHandPose.validHands(results);
        lastDetection=performance.now();
        detectError='';
      }
      detectionTimer=setTimeout(loop,55);
    }catch(error){
      if(run!==detectionRun)return;
      hands=[];
      lastDetection=0;
      detectError=error.message||'识别失败';
      resetBrush();
    }
  };
  detectError='';
  loop();
}

function stopDetection(){
  detectionRun++;
  clearTimeout(detectionTimer);
  detectionTimer=null;
  hands=[];
  lastDetection=0;
  resetBrush();
}

async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('请使用 localhost 或 HTTPS');
  const run=++cameraRun;
  const acquired=await navigator.mediaDevices.getUserMedia({
    video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false
  });
  if(run!==cameraRun){
    acquired.getTracks().forEach(track=>track.stop());
    return false;
  }
  stream=acquired;
  video.srcObject=stream;
  await video.play();
  const tracker=await window.deskHandPose.create();
  if(run!==cameraRun)return false;
  model=tracker;
  return true;
}

// 카메라와 ml5는 명시적인 사용자 동작 후 시작합니다. 点击后请求摄像头并加载 ml5。
el('start').onclick=async()=>{
  const button=el('start');button.disabled=true;el('error').textContent='';button.textContent='준비 중 · 正在准备';
  try{
    if(!await startCamera())return;
    total=Number(el('players').value);scores=[];player=0;nextPlayer();
  }catch(error){
    console.error(error);stopCamera();
    const reasons={NotAllowedError:'카메라 권한을 허용해 주세요 · 请允许摄像头权限',NotReadableError:'다른 카메라 페이지를 닫아 주세요 · 请关闭其他正在使用摄像头的页面'};
    el('error').textContent=reasons[error.name]||('시작 실패 · 启动失败：'+(error.message||''));
    button.disabled=false;button.textContent='다시 시도 · 重试';
  }
};
function nextPlayer(){show('ready');el('ready-title').textContent=`${player+1}번째 선수 · 玩家 ${player+1}`;}
el('begin').onclick=()=>{
  show('play');
  resize();
  paintFog();
  score=0;scoreTime=0;circles=[];popups=[];
  resetBrush();
  cameraPaused=false;
  el('clean-camera-toggle').textContent='카메라 끄기 · 关闭摄像头';
  deadline=performance.now()+60000;
  lastSpawn=0;
  playing=true;
  detectHands();
  requestAnimationFrame(frame);
};

function resize(){
  const width=innerWidth, height=innerHeight;
  if(fog.width===width&&fog.height===height)return;
  if(playing){
    const previousFog=document.createElement('canvas');
    previousFog.width=fog.width;
    previousFog.height=fog.height;
    previousFog.getContext('2d').drawImage(fog,0,0);
    for(const item of [...circles,...popups]){
      item.x*=width/fog.width;
      item.y*=height/fog.height;
    }
    fog.width=width;
    fog.height=height;
    fogCtx.drawImage(previousFog,0,0,width,height);
    resetBrush();
  }else{
    fog.width=width;
    fog.height=height;
  }
  effects.width=width;
  effects.height=height;
}
window.addEventListener('resize',()=>{if(playing)resize();});
// 반투명 안개와 물방울을 그리고, 손이 지난 곳을 지웁니다.
// 绘制半透明水雾和水珠，再擦除手经过的区域。
function paintFog(){
  fogCtx.globalCompositeOperation='source-over';
  fogCtx.clearRect(0,0,fog.width,fog.height);
  // 얇은 김 위에 크기가 다른 물방울을 그립니다.
  // 在较透明的雾层上画出大小不同的水珠，擦拭时一起消失。
  const haze=fogCtx.createLinearGradient(0,0,fog.width,fog.height);
  haze.addColorStop(0,'rgba(221,218,214,.72)');
  haze.addColorStop(.48,'rgba(231,227,219,.63)');
  haze.addColorStop(1,'rgba(197,198,200,.71)');
  fogCtx.fillStyle=haze;fogCtx.fillRect(0,0,fog.width,fog.height);
  const glow=fogCtx.createRadialGradient(fog.width*.45,fog.height*.38,0,fog.width*.45,fog.height*.38,fog.width*.6);
  glow.addColorStop(0,'rgba(255,243,220,.16)');glow.addColorStop(1,'rgba(230,225,220,0)');
  fogCtx.fillStyle=glow;fogCtx.fillRect(0,0,fog.width,fog.height);
  const count=Math.min(1800,Math.round(fog.width*fog.height/1100));
  for(let i=0;i<count;i++){
    const x=Math.random()*fog.width,y=Math.random()*fog.height,r=.4+Math.random()*1.8;
    fogCtx.beginPath();fogCtx.ellipse(x,y,r*.72,r,0,0,Math.PI*2);
    fogCtx.fillStyle='rgba(239,244,245,.13)';fogCtx.fill();
    fogCtx.strokeStyle='rgba(255,255,255,.16)';fogCtx.lineWidth=.5;fogCtx.stroke();
    fogCtx.beginPath();fogCtx.arc(x-r*.2,y-r*.35,Math.max(.6,r*.17),0,Math.PI*2);
    fogCtx.fillStyle='rgba(255,255,255,.28)';fogCtx.fill();
  }
}
// The same crop and mirror transform drives the skeleton, brush, and hit tests.
function projectVideo(){
  const {videoWidth,videoHeight}=video;
  if(!videoWidth||!videoHeight)return null;
  const scale=Math.max(fog.width/videoWidth,fog.height/videoHeight);
  const dx=(fog.width-videoWidth*scale)/2, dy=(fog.height-videoHeight*scale)/2;
  return point=>({x:(videoWidth-point.x)*scale+dx,y:point.y*scale+dy});
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fingers=[[8,6],[12,10],[16,14],[20,18]];
const palmLandmarks=[0,5,9,13,17];
const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];

function openPalm(hand,project){
  const points=hand.keypoints, wrist=points[0];
  const extended=fingers.filter(([tip,joint])=>distance(wrist,points[tip])>distance(wrist,points[joint])*1.1).length;
  if(extended<3)return null;
  const palm=palmLandmarks.map(i=>project(points[i]));
  const width=distance(palm[1],palm[4]);
  const minSize=Math.min(fog.width,fog.height);
  return {
    x:palm.reduce((sum,point)=>sum+point.x,0)/palm.length,
    y:palm.reduce((sum,point)=>sum+point.y,0)/palm.length,
    radius:Math.max(16,minSize*.035,Math.min(minSize*.12,width*.78))
  };
}

function eraseStroke(from,to){
  const moved=from.x!==to.x||from.y!==to.y;
  fogCtx.save();
  fogCtx.globalCompositeOperation='destination-out';
  fogCtx.lineCap='round';
  for(const [radius,color] of [[to.radius*1.15,'rgba(0,0,0,.3)'],[to.radius,'#000']]){
    fogCtx.beginPath();
    if(moved){
      fogCtx.moveTo(from.x,from.y);
      fogCtx.lineTo(to.x,to.y);
      fogCtx.lineWidth=radius*2;
      fogCtx.strokeStyle=color;
      fogCtx.stroke();
    }else{
      fogCtx.arc(to.x,to.y,radius,0,Math.PI*2);
      fogCtx.fillStyle=color;
      fogCtx.fill();
    }
  }
  fogCtx.restore();
}

function touchesCircle(circle,from,to){
  const dx=to.x-from.x, dy=to.y-from.y;
  const lengthSquared=dx*dx+dy*dy;
  const t=lengthSquared?Math.max(0,Math.min(1,((circle.x-from.x)*dx+(circle.y-from.y)*dy)/lengthSquared)):0;
  const x=from.x+t*dx, y=from.y+t*dy;
  return Math.hypot(circle.x-x,circle.y-y)<=circle.r+to.radius;
}

function moveBrush(palm,now){
  if(!palm){resetBrush();return;}
  const before=cursor;
  const jump=trackedPalm&&distance(trackedPalm,palm)>Math.max(110,Math.min(fog.width,fog.height)*.44);
  trackedPalm=palm;
  if(!before||jump){
    cursor=palm;
  }else{
    const blend=1-Math.exp(-Math.min(50,now-lastPaintFrame)/34);
    cursor={
      x:before.x+(palm.x-before.x)*blend,
      y:before.y+(palm.y-before.y)*blend,
      radius:before.radius+(palm.radius-before.radius)*blend
    };
    if(distance(before,cursor)<.35 && Math.abs(before.radius-cursor.radius)<.35)cursor=before;
  }
  lastPaintFrame=now;
  const from=before&&!jump?before:cursor;
  if(!before||jump||cursor!==before)eraseStroke(from,cursor);
  circles=circles.filter(circle=>{
    if(!touchesCircle(circle,from,cursor))return true;
    score++;
    scoreTime=now-(deadline-60000);
    popups.push({x:circle.x,y:circle.y,r:circle.r,t:now});
    return false;
  });
}

function drawDetectedHands(visibleHands,project){
  if(!project)return;
  ctx.save();
  ctx.lineWidth=2;
  ctx.strokeStyle='rgba(255,255,255,.85)';
  ctx.fillStyle='#fff';
  for(const hand of visibleHands){
    const points=hand.keypoints.map(project);
    for(const [start,end] of connections){
      ctx.beginPath();
      ctx.moveTo(points[start].x,points[start].y);
      ctx.lineTo(points[end].x,points[end].y);
      ctx.stroke();
    }
    for(const point of points){
      ctx.beginPath();ctx.arc(point.x,point.y,3,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}
// 원 사이의 간격을 확보합니다. 随机生成时为圆圈保留间距，避免重叠。
function spawnCircle(now){
  const radius=24+Math.random()*10, gap=14;
  const minX=radius+12,maxX=innerWidth-radius-12;
  const minY=radius+85,maxY=innerHeight-radius-70;
  if(maxX<=minX||maxY<=minY)return;
  for(let attempt=0;attempt<40;attempt++){
    const x=minX+Math.random()*(maxX-minX),y=minY+Math.random()*(maxY-minY);
    if(circles.every(c=>Math.hypot(x-c.x,y-c.y)>=radius+c.r+gap)){
      const colors=['#ffcfb3','#ffe29a','#b5e5d4','#b9d7fa','#e6c1ed'];
      circles.push({x,y,r:radius,color:colors[Math.floor(Math.random()*colors.length)],expires:now+circleLifetime});return;
    }
  }
}
function frame(now){
  if(!playing)return;
  if(cameraPaused){requestAnimationFrame(frame);return;}
  const timeLeft=Math.max(0,Math.ceil((deadline-now)/1000));
  el('timer').textContent=timeLeft;
  el('player-label').textContent=`선수 · 玩家 ${player+1}`;
  circles=circles.filter(circle=>now<circle.expires);
  if(now<deadline&&now-lastSpawn>850&&circles.length<10){spawnCircle(now);lastSpawn=now;}
  const project=projectVideo();
  const visibleHands=now-lastDetection<420?hands:[];
  const palms=project?visibleHands.map(hand=>openPalm(hand,project)).filter(Boolean):[];
  const palm=palms.reduce((best,candidate)=>{
    if(!best)return candidate;
    return (trackedPalm?distance(trackedPalm,candidate)<distance(trackedPalm,best):candidate.radius>best.radius)?candidate:best;
  },null);
  el('tracking').textContent=detectError?`인식 오류 · 识别错误：${detectError}`:
    palm?'손바닥으로 닦는 중 · 正在擦拭，碰球 +1':
    visibleHands.length?'손을 펴 주세요 · 请张开手掌':'손을 보여 주세요 · 请将整只手放入画面';
  if(now<deadline)moveBrush(palm,now);
  el('score').textContent=`${score} 점`;
  ctx.clearRect(0,0,effects.width,effects.height);for(const c of circles){const life=Math.max(0,(c.expires-now)/circleLifetime);ctx.save();ctx.globalAlpha=Math.min(1,life*4);ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fillStyle=c.color;ctx.fill();ctx.strokeStyle='#fff5df';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(c.x,c.y,c.r+6,-Math.PI/2,-Math.PI/2+life*Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.restore();}
  drawDetectedHands(visibleHands,project);
  if(cursor){
    ctx.save();
    ctx.beginPath();
    ctx.arc(cursor.x,cursor.y,cursor.radius,0,Math.PI*2);
    ctx.strokeStyle='rgba(255,246,220,.9)';
    ctx.lineWidth=2;
    ctx.stroke();
    ctx.restore();
  }
  // 리듬 게임처럼 커지고 빛나며 사라집니다. 像音游判定一样放大发光后消失。
  popups=popups.filter(p=>now-p.t<800);for(const p of popups){const progress=(now-p.t)/800;ctx.save();ctx.globalAlpha=1-progress;ctx.shadowColor='#ffe5a0';ctx.shadowBlur=24;ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+progress*.9),0,Math.PI*2);ctx.fillStyle='#fff1bd';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff9df';ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#fff2ca';ctx.font='bold 30px sans-serif';ctx.fillText('+1',p.x,p.y-progress*35);ctx.restore();}
  if(now>=deadline){playing=false;stopDetection();scores.push({player:player+1,score,time:scoreTime});player++;if(player<total)nextPlayer();else finish();return;}requestAnimationFrame(frame);
}
// 점수가 같으면 마지막 점수를 먼저 얻은 사람이 앞섭니다.
// 同分时，较早达到最终分数者排名靠前。
function finish(){show('results');const ranking=el('ranking');ranking.replaceChildren();scores.slice().sort((a,b)=>b.score-a.score||a.time-b.time).forEach((entry,index)=>{const row=document.createElement('p');const name=document.createElement('span');const value=document.createElement('span');name.textContent=total===1?'나의 점수 · 我的成绩':`${index+1}. 선수 · 玩家 ${entry.player}`;value.textContent=`${entry.score} 점`;row.append(name,value);ranking.append(row);});stopCamera();}
function stopCamera(){
  cameraRun++;
  stopDetection();
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;
  model=null;
  video.srcObject=null;
}

el('clean-camera-toggle').onclick=async()=>{
  const button=el('clean-camera-toggle');
  if(!cameraPaused){
    cameraPaused=true;
    pausedAt=performance.now();
    stopCamera();
    ctx.clearRect(0,0,effects.width,effects.height);
    el('tracking').textContent='카메라 꺼짐 · 摄像头已关闭，游戏暂停';
    button.textContent='카메라 켜기 · 开启摄像头';
    return;
  }
  button.disabled=true;
  try{
    if(!await startCamera())return;
    const pauseDuration=performance.now()-pausedAt;
    deadline+=pauseDuration;
    lastSpawn+=pauseDuration;
    circles.forEach(circle=>circle.expires+=pauseDuration);
    popups.forEach(popup=>popup.t+=pauseDuration);
    cameraPaused=false;
    detectHands();
    button.textContent='카메라 끄기 · 关闭摄像头';
  }catch(error){
    stopCamera();
    el('tracking').textContent='시작 실패 · 摄像头或手势模型启动失败：'+(error.message||'');
  }finally{
    button.disabled=false;
  }
};
document.querySelectorAll('.leave').forEach(button=>button.onclick=()=>{playing=false;stopCamera();location.href='index.html';});
el('restart').onclick=()=>{show('setup');el('start').disabled=false;el('start').textContent='카메라 켜고 시작 · 开启摄像头';};
window.addEventListener('pagehide',()=>{playing=false;stopCamera();});
