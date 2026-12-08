// 가족이 한 기기에서 차례로 도전합니다. 家庭成员在同一设备轮流挑战。
const screens=['setup','ready','play','results'];
const el=id=>document.getElementById(id);
const show=id=>screens.forEach(name=>{el(name).hidden=name!==id;});
const video=el('video'), fog=el('fog'), effects=el('effects');
const fogCtx=fog.getContext('2d'), ctx=effects.getContext('2d');
let stream,model,hands=[],playing=false,detecting=false,player=0,total=4,score=0,scores=[],circles=[],popups=[],deadline=0,lastSpawn=0,previous=null,scoreTime=0,detectError='',cursor=null;
const circleLifetime=2500;
let detectionRun=0,detectionTimer=null,cameraPaused=false,pausedAt=0;

// ml5의 손 랜드마크를 계속 받아옵니다. 持续接收 ml5 手部关键点。
function detectHands(){
  if(!model||detecting)return;
  detecting=true;const run=++detectionRun;let received=false;
  detectionTimer=setTimeout(()=>{if(detecting&&run===detectionRun&&!received)detectError='손 인식 응답 없음 · 手部识别未返回结果';},20000);
  const receive=results=>{if(run!==detectionRun)return;received=true;clearTimeout(detectionTimer);detectionTimer=null;hands=Array.isArray(results)?results.filter(hand=>hand?.keypoints?.length>=21&&(!Number.isFinite(hand.confidence)||hand.confidence>=.5)):[];detectError='';};
  if(typeof model.detect==='function'){
    const loop=async()=>{if(!detecting||run!==detectionRun)return;try{const result=await model.detect(video);if(detecting&&run===detectionRun){receive(result);setTimeout(loop,140);}}catch(error){if(run===detectionRun){detecting=false;detectError=error.message||'识别失败';}}};loop();
  }else if(typeof model.detectStart==='function')model.detectStart(video,receive);
  else{detecting=false;detectError='손 인식 인터페이스 없음 · 手势识别接口不可用';}
}

async function startCamera(){
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('请使用 localhost 或 HTTPS');
  stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
  video.srcObject=stream;await video.play();if(!window.ml5)throw new Error('ml5 加载失败');
  // Match the official HandPose example: full model, raw camera coordinates.
  model=await ml5.handPose({flipped:false,maxHands:2,modelType:'full'});if(model.ready)await model.ready;
}

// 카메라와 ml5는 명시적인 사용자 동작 후 시작합니다. 点击后请求摄像头并加载 ml5。
el('start').onclick=async()=>{
  const button=el('start');button.disabled=true;el('error').textContent='';button.textContent='준비 중 · 正在准备';
  try{
    await startCamera();
    total=Number(el('players').value);scores=[];player=0;nextPlayer();
  }catch(error){
    console.error(error);if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;
    el('error').textContent='카메라와 인터넷을 확인해 주세요 · 请检查摄像头权限和网络，使用 localhost 或 HTTPS。 '+(error.message||'');
    button.disabled=false;button.textContent='다시 시도 · 重试';
  }
};
function nextPlayer(){show('ready');el('ready-title').textContent=`${player+1}번째 선수 · 玩家 ${player+1}`;}
el('begin').onclick=()=>{show('play');resize();paintFog();score=0;scoreTime=0;circles=[];popups=[];previous=null;cursor=null;cameraPaused=false;el('clean-camera-toggle').textContent='카메라 끄기 · 关闭摄像头';
  // 영상이 실제로 보인 뒤 인식을 시작합니다. 视频显示后再启动识别。
  if(!detecting)detectHands();
  deadline=performance.now()+60000;lastSpawn=0;playing=true;requestAnimationFrame(frame);};
function resize(){const w=innerWidth,h=innerHeight;fog.width=effects.width=w;fog.height=effects.height=h;}
window.addEventListener('resize',()=>{if(playing){resize();paintFog();previous=null;}});
// 반투명 안개와 물방울을 그리고, 손이 지난 곳을 지웁니다.
// 绘制半透明水雾和水珠，再擦除手经过的区域。
function paintFog(){
  fogCtx.globalCompositeOperation='source-over';
  fogCtx.clearRect(0,0,fog.width,fog.height);
  // 얇은 김 위에 크기가 다른 물방울을 그립니다.
  // 在较透明的雾层上画出大小不同的水珠，擦拭时一起消失。
  const haze=fogCtx.createLinearGradient(0,0,fog.width,fog.height);
  haze.addColorStop(0,'rgba(221,218,214,.54)');
  haze.addColorStop(.48,'rgba(231,227,219,.46)');
  haze.addColorStop(1,'rgba(197,198,200,.54)');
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
function wipe(x,y){fogCtx.globalCompositeOperation='destination-out';fogCtx.lineCap='round';fogCtx.lineJoin='round';fogCtx.lineWidth=Math.max(75,Math.min(innerWidth,innerHeight)*.17);fogCtx.strokeStyle='rgba(0,0,0,.55)';fogCtx.fillStyle='rgba(0,0,0,.55)';fogCtx.beginPath();fogCtx.arc(x,y,fogCtx.lineWidth/2,0,Math.PI*2);fogCtx.fill();if(previous){fogCtx.beginPath();fogCtx.moveTo(previous.x,previous.y);fogCtx.lineTo(x,y);fogCtx.stroke();}fogCtx.globalCompositeOperation='source-over';previous={x,y};}
// 손가락이 펴졌는지 판단하고 손바닥과 손끝을 화면 좌표로 변환합니다.
// 判断手指是否伸直，并将手掌和指尖坐标转换到屏幕。
function openHandPoints(){
  if(!video.videoWidth||!video.videoHeight)return [];
  const scale=Math.max(innerWidth/video.videoWidth,innerHeight/video.videoHeight);
  const dx=(innerWidth-video.videoWidth*scale)/2,dy=(innerHeight-video.videoHeight*scale)/2;
  return hands.flatMap(hand=>{
    const points=hand.keypoints||[],wrist=points[0];
    if(points.length<21||!wrist)return [];
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    // 손가락 끝과 중간 관절을 비교합니다. 比较四根手指的指尖与中间关节。
    const fingers=[[8,6],[12,10],[16,14],[20,18]];
    const extended=fingers.filter(([tip,joint])=>distance(wrist,points[tip])>distance(wrist,points[joint])*1.1).length;
    if(extended<3)return [];
    const palm=[0,5,9,13,17].map(i=>points[i]);
    const x=palm.reduce((sum,p)=>sum+p.x,0)/palm.length;
    const y=palm.reduce((sum,p)=>sum+p.y,0)/palm.length;
    const center={x:(video.videoWidth-x)*scale+dx,y:y*scale+dy};
    return [{center,touch:[center]}];
  });
}
// 손이 감지되는 즉시 관절을 표시해 인식 여부를 확인합니다.
// 只要检测到手就显示关节点，即使张手判断尚未通过。
function drawDetectedHands(){
  if(!video.videoWidth||!video.videoHeight)return;
  const scale=Math.max(innerWidth/video.videoWidth,innerHeight/video.videoHeight);
  const dx=(innerWidth-video.videoWidth*scale)/2,dy=(innerHeight-video.videoHeight*scale)/2;
  // 흰색 관절과 연결선. 使用清晰的白色手部骨架。
  ctx.save();ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.fillStyle='#fff';
  const paths=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]];
  for(const hand of hands){const points=hand.keypoints||[];for(const path of paths){ctx.beginPath();path.forEach((index,i)=>{const p=points[index];if(!p)return;const x=(video.videoWidth-p.x)*scale+dx,y=p.y*scale+dy;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();}for(const p of points){ctx.beginPath();ctx.arc((video.videoWidth-p.x)*scale+dx,p.y*scale+dy,5,0,Math.PI*2);ctx.fill();}}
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
function frame(now){if(!playing)return;if(cameraPaused){requestAnimationFrame(frame);return;}const remaining=Math.max(0,Math.ceil((deadline-now)/1000));el('timer').textContent=remaining;el('player-label').textContent=`선수 · 玩家 ${player+1}`;el('score').textContent=`${score} 점`;
  // 지난 원은 충돌 검사 전에 제거하므로 놓치면 점수가 오르지 않습니다.
  // 先移除超时圆圈，错过不计分。
  circles=circles.filter(c=>now<c.expires);
  if(now<deadline&&now-lastSpawn>850&&circles.length<10){spawnCircle(now);lastSpawn=now;}
  const openHands=openHandPoints(),hand=openHands[0]?.center;el('tracking').hidden=false;
  el('tracking').textContent=detectError?`인식 오류 · 识别错误：${detectError}`:hand?'손 인식됨 · 已识别张开的手':hands.length?'손을 펴 주세요 · 检测到手，请张开手掌':'손을 찾지 못했어요 · 未识别到手';
  // 손바닥의 위치를 부드럽게 따라가는 가상 커서입니다.
  // 手掌中心控制网页内的虚拟鼠标，并平滑移动。
  if(hand){
    if(!cursor)cursor={x:hand.x,y:hand.y};
    cursor.x+=(hand.x-cursor.x)*.35;cursor.y+=(hand.y-cursor.y)*.35;
    wipe(cursor.x,cursor.y);
    circles=circles.filter(c=>{if(now<deadline&&Math.hypot(cursor.x-c.x,cursor.y-c.y)<c.r+20){score++;scoreTime=now-(deadline-60000);popups.push({x:c.x,y:c.y,r:c.r,t:now});return false;}return true;});
  }else{previous=null;cursor=null;}
  ctx.clearRect(0,0,effects.width,effects.height);for(const c of circles){const life=Math.max(0,(c.expires-now)/circleLifetime);ctx.save();ctx.globalAlpha=Math.min(1,life*4);ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,Math.PI*2);ctx.fillStyle=c.color;ctx.fill();ctx.strokeStyle='#fff5df';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(c.x,c.y,c.r+6,-Math.PI/2,-Math.PI/2+life*Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.restore();}
  drawDetectedHands();
  if(cursor){ctx.save();ctx.beginPath();ctx.arc(cursor.x,cursor.y,16,0,Math.PI*2);ctx.fillStyle='rgba(255,232,184,.35)';ctx.fill();ctx.strokeStyle='#fff2cf';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.arc(cursor.x,cursor.y,4,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.restore();}
  // 리듬 게임처럼 커지고 빛나며 사라집니다. 像音游判定一样放大发光后消失。
  popups=popups.filter(p=>now-p.t<800);for(const p of popups){const progress=(now-p.t)/800;ctx.save();ctx.globalAlpha=1-progress;ctx.shadowColor='#ffe5a0';ctx.shadowBlur=24;ctx.beginPath();ctx.arc(p.x,p.y,p.r*(1+progress*.9),0,Math.PI*2);ctx.fillStyle='#fff1bd';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff9df';ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#fff2ca';ctx.font='bold 30px sans-serif';ctx.fillText('+1',p.x,p.y-progress*35);ctx.restore();}
  if(now>=deadline){playing=false;scores.push({player:player+1,score,time:scoreTime});player++;if(player<total)nextPlayer();else finish();return;}requestAnimationFrame(frame);
}
// 점수가 같으면 마지막 점수를 먼저 얻은 사람이 앞섭니다.
// 同分时，较早达到最终分数者排名靠前。
function finish(){show('results');const ranking=el('ranking');ranking.replaceChildren();scores.slice().sort((a,b)=>b.score-a.score||a.time-b.time).forEach((entry,index)=>{const row=document.createElement('p');const name=document.createElement('span');const value=document.createElement('span');name.textContent=total===1?'나의 점수 · 我的成绩':`${index+1}. 선수 · 玩家 ${entry.player}`;value.textContent=`${entry.score} 점`;row.append(name,value);ranking.append(row);});stopCamera();}
function stopCamera(){detectionRun++;clearTimeout(detectionTimer);if(model?.detectStop)model.detectStop();detecting=false;if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;model=null;video.srcObject=null;hands=[];}
el('clean-camera-toggle').onclick=async()=>{const button=el('clean-camera-toggle');if(!cameraPaused){cameraPaused=true;pausedAt=performance.now();stopCamera();el('tracking').hidden=false;el('tracking').textContent='카메라 꺼짐 · 摄像头已关闭，游戏暂停';button.textContent='카메라 켜기 · 开启摄像头';return;}button.disabled=true;try{await startCamera();const pauseDuration=performance.now()-pausedAt;deadline+=pauseDuration;circles.forEach(circle=>circle.expires+=pauseDuration);popups.forEach(popup=>popup.t+=pauseDuration);cameraPaused=false;detectHands();button.textContent='카메라 끄기 · 关闭摄像头';}catch(error){stopCamera();el('tracking').textContent='시작 실패 · 摄像头或手势模型启动失败：'+(error.message||'');}finally{button.disabled=false;}};
document.querySelectorAll('.leave').forEach(button=>button.onclick=()=>{playing=false;stopCamera();location.href='index.html';});
el('restart').onclick=()=>{show('setup');el('start').disabled=false;el('start').textContent='카메라 켜고 시작 · 开启摄像头';};
window.addEventListener('pagehide',()=>{playing=false;stopCamera();});
