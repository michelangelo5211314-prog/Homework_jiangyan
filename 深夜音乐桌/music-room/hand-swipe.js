(() => {
  const button=document.getElementById('music-hand-toggle'), video=document.getElementById('music-hand-video');
  const status=document.getElementById('music-hand-status'), frame=document.querySelector('.music-hand-frame');
  const overlay=document.getElementById('music-hand-overlay'),ctx=overlay.getContext('2d');
  const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  let stream=null, model=null, active=false, loading=false, history=[], lastSwipe=0, resultTimer=null, runId=0;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function update(hands){
    hands=Array.isArray(hands)?hands.filter(hand=>hand?.keypoints?.length>=21&&(!Number.isFinite(hand.confidence)||hand.confidence>=.75)):[];
    overlay.width=video.videoWidth||640;overlay.height=video.videoHeight||480;ctx.clearRect(0,0,overlay.width,overlay.height);
    ctx.strokeStyle='#fff';ctx.fillStyle='#fff';ctx.lineWidth=3;
    for(const hand of hands){const points=hand.keypoints||[];for(const [a,b] of links){if(!points[a]||!points[b])continue;ctx.beginPath();ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y);ctx.stroke();}for(const point of points){ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fill();}}
    const p=hands.length===1?hands[0]?.keypoints:null, now=performance.now();
    if(!p||p.length<21){history=[];status.textContent='손을 보여 주세요 · 请把一只手放进画面';return;}
    const fingers=[[8,6],[12,10],[16,14],[20,18]].filter(([tip,joint])=>distance(p[0],p[tip])>distance(p[0],p[joint])*1.1).length;
    if(fingers<4){history=[];status.textContent='손을 펴 주세요 · 请张开手掌';return;}
    const x=1-p[0].x/Math.max(video.videoWidth,1);
    history.push({x,time:now});history=history.filter(point=>now-point.time<650);
    const delta=x-history[0].x;
    if(Math.abs(delta)>.18&&now-lastSwipe>1500){
      window.dispatchEvent(new CustomEvent('music-swipe',{detail:delta<0?1:-1}));
      lastSwipe=now;history=[];status.textContent=delta<0?'다음 곡 · 下一首':'이전 곡 · 上一首';
    }else status.textContent='손 인식 중 · 已识别张开的手';
  }
  async function loadModel(){
    if(!window.ml5){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('ml5 库加载失败'));document.head.append(script);});}
    const instance=await window.ml5.handPose({maxHands:2,flipped:false});if(instance.ready)await instance.ready;return instance;
  }
  function stop(){runId++;active=false;history=[];clearTimeout(resultTimer);resultTimer=null;if(model?.detectStop)try{model.detectStop()}catch{};model=null;if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,overlay.width,overlay.height);frame.hidden=true;button.textContent='카메라 손짓 켜기 · 开启手势切歌';}
  button.addEventListener('click',async()=>{
    if(active||(loading&&stream)){stop();status.textContent='카메라 꺼짐 · 摄像头已关闭';return;}if(loading)return;loading=true;button.disabled=true;const run=++runId;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('请使用 localhost 或 HTTPS 打开页面');
      status.textContent='카메라 연결 중 · 正在启动摄像头';
      const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});if(run!==runId){acquired.getTracks().forEach(track=>track.stop());return;}stream=acquired;video.srcObject=stream;await video.play();if(run!==runId)return;frame.hidden=false;button.disabled=false;button.textContent='카메라 끄기 · 关闭摄像头';
      status.textContent='손 모델 로딩 중 · 手势模型加载中';const loaded=await loadModel();if(run!==runId)return;model=loaded;if(typeof model.detectStart!=='function'&&typeof model.detect!=='function')throw new Error('手势识别接口不可用');active=true;
      status.textContent='손 인식 시작 중 · 正在启动手部识别';
      resultTimer=setTimeout(()=>{if(active){stop();status.textContent='손 인식 응답 없음 · 手部识别没有返回，请检查网络后重试';}},20000);
      const receive=hands=>{if(!active||run!==runId)return;clearTimeout(resultTimer);resultTimer=null;try{update(hands||[])}catch(error){stop();status.textContent='손 인식 실패 · 手势识别失败：'+error.message;}};
      if(typeof model.detect==='function'){
        const loop=async()=>{if(!active||run!==runId)return;try{const hands=await model.detect(video);if(active&&run===runId){receive(hands);setTimeout(loop,140)}}catch(error){if(run===runId){stop();status.textContent='손 인식 실패 · 手势识别失败：'+error.message;}}};loop();
      }else model.detectStart(video,receive);
    }catch(error){if(run===runId){stop();status.textContent='시작 실패 · 启动失败：'+(error.message||'请检查摄像头权限和网络');}}
    finally{loading=false;button.disabled=false;}
  });
  addEventListener('pagehide',stop);
})();
