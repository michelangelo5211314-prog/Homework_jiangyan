(() => {
  const button=document.getElementById('music-hand-toggle'), video=document.getElementById('music-hand-video');
  const status=document.getElementById('music-hand-status'), frame=document.querySelector('.music-hand-frame');
  let stream=null, model=null, active=false, loading=false, history=[], lastSwipe=0;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function update(hands){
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
    if(!window.ml5){await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('手势模型加载失败，请检查网络'));document.head.append(script);});}
    const instance=window.ml5.handPose({maxHands:2});if(instance.ready)await instance.ready;return instance;
  }
  async function detect(){
    while(active){try{const hands=await model.detect(video);if(!active)break;update(hands||[]);await new Promise(resolve=>requestAnimationFrame(resolve));}catch(error){status.textContent='손 인식 실패 · 手势识别失败：'+(error.message||'请重试');stop();}}
  }
  function stop(){active=false;history=[];if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;video.srcObject=null;frame.hidden=true;button.textContent='카메라 손짓 켜기 · 开启手势切歌';}
  button.addEventListener('click',async()=>{
    if(active){stop();return;}if(loading)return;loading=true;button.disabled=true;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('请使用 localhost 或 HTTPS 打开页面');
      status.textContent='카메라 연결 중 · 正在启动摄像头';
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});video.srcObject=stream;await video.play();frame.hidden=false;
      status.textContent='손 모델 로딩 중 · 手势模型加载中';model=model||await loadModel();active=true;button.textContent='카메라 끄기 · 关闭摄像头';detect();
    }catch(error){stop();status.textContent='시작 실패 · 启动失败：'+(error.message||'请检查摄像头权限和网络');}
    finally{loading=false;button.disabled=false;}
  });
  addEventListener('pagehide',stop);
})();
