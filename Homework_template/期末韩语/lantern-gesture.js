(() => {
  const video = document.getElementById('hand-video');
  const canvas = document.getElementById('hand-overlay');
  const ctx = canvas.getContext('2d');
  const status = document.getElementById('hand-status');
  const retry = document.getElementById('hand-retry');
  const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  let stream, model, active=false, starting=false, baseline=null, smooth=null;
  let ml5Loading=null;
  function loadML5(){
    if(window.ml5)return Promise.resolve();
    if(!ml5Loading)ml5Loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://unpkg.com/ml5@1/dist/ml5.min.js';
      script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('手势模型加载失败，请检查网络'));};document.head.append(script);
    }).catch(error=>{ml5Loading=null;throw error;});
    return ml5Loading;
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function draw(hands){
    canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const points=hands[0]?.keypoints||[];
    ctx.strokeStyle='#78ef88';ctx.lineWidth=Math.max(2,canvas.width/250);
    for(const [a,b] of links){if(!points[a]||!points[b])continue;ctx.beginPath();ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y);ctx.stroke();}
    ctx.fillStyle='#ff655f';for(const p of points){ctx.beginPath();ctx.arc(p.x,p.y,Math.max(3,canvas.width/120),0,Math.PI*2);ctx.fill();}
    const hand=hands.length===1?hands[0]:null, p=hand?.keypoints;
    if(!p||p.length<21){baseline=smooth=null;status.textContent=hands.length>1?'한 손만 보여 주세요 · 请只出示一只手':'손을 보여 주세요 · 请将手放入画面';return;}
    const palm=distance(p[0],p[9]);
    if(palm<15){baseline=smooth=null;status.textContent='손을 가까이 보여 주세요 · 请把手靠近摄像头';return;}
    const gap=distance(p[4],p[8])/palm;
    smooth=smooth===null?gap:smooth*.7+gap*.3;
    if(baseline===null)baseline=smooth;
    const change=smooth-baseline;
    if(Math.abs(change)>.12){window.dispatchEvent(new CustomEvent('lantern-zoom',{detail:change>0?1:-1}));baseline=smooth;status.textContent=change>0?'손가락 벌리기 · 放大':'손가락 모으기 · 缩小';}
    else status.textContent='손 인식 중 · 已识别手部';
  }
  async function detect(){
    while(active){
      try{const hands=await model.detect(video);if(!active)break;draw(hands||[]);await new Promise(resolve=>requestAnimationFrame(resolve));}
      catch(error){console.error(error);status.textContent='인식 오류 · 识别失败：'+(error.message||'请重试');retry.hidden=false;active=false;}
    }
  }
  async function start(){
    if(starting||active)return;starting=true;retry.hidden=true;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('请使用 localhost 或 HTTPS 打开并允许摄像头');
      if(stream)stream.getTracks().forEach(track=>track.stop());
      status.textContent='카메라 연결 중 · 正在连接摄像头';
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
      video.srcObject=stream;await video.play();
      status.textContent='손 모델 로딩 중 · 手部模型加载中';
      await loadML5();
      if(!model){model=ml5.handPose({maxHands:2});if(model.ready)await model.ready;}
      active=true;detect();
    }catch(error){
      console.error(error);if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;model=null;
      const reasons={NotAllowedError:'摄像头权限未允许',NotFoundError:'没有找到摄像头',NotReadableError:'摄像头可能正被其他程序占用',OverconstrainedError:'摄像头不支持当前设置',SecurityError:'浏览器阻止摄像头访问'};
      status.textContent='시작 실패 · 启动失败：'+(reasons[error.name]||error.message||'请检查网络和摄像头权限');retry.hidden=false;
    }
    finally{starting=false;}
  }
  retry.addEventListener('click',start);
  addEventListener('pagehide',()=>{active=false;if(stream)stream.getTracks().forEach(track=>track.stop());});
  if(document.getElementById('lantern-room-overlay'))addEventListener('lantern-joined',start);
  else start();
})();
