(() => {
  const video=document.getElementById('hand-video'),canvas=document.getElementById('hand-overlay'),ctx=canvas.getContext('2d');
  const button=document.getElementById('lantern-camera-toggle'),view=document.getElementById('lantern-camera-view'),status=document.getElementById('hand-status');
  const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  let stream=null,model=null,active=false,loading=false,token=0,heartFrames=0,heartLatched=false,watchdog=null;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function stop(){token++;active=false;clearTimeout(watchdog);if(model?.detectStop)try{model.detectStop()}catch{}model=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;view.hidden=true;ctx.clearRect(0,0,canvas.width,canvas.height);heartFrames=0;heartLatched=false;button.disabled=false;button.textContent='카메라 켜기 · 开启摄像头';}
  function receive(hands){
    clearTimeout(watchdog);watchdog=null;hands=Array.isArray(hands)?hands.filter(h=>h?.keypoints?.length>=21&&(!Number.isFinite(h.confidence)||h.confidence>=.75)):[];
    canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#ff4040';ctx.fillStyle='#41ff42';ctx.lineWidth=3;
    for(const hand of hands){const p=hand.keypoints;for(const [a,b] of links){if(!p[a]||!p[b])continue;ctx.beginPath();ctx.moveTo(p[a].x,p[a].y);ctx.lineTo(p[b].x,p[b].y);ctx.stroke();}for(const point of p){ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fill();}}
    if(hands.length!==2){heartFrames=0;heartLatched=false;status.textContent=hands.length?'두 손을 보여 주세요 · 请将双手放进画面':'손을 찾지 못했어요 · 未识别到手';return;}
    const a=hands[0].keypoints,b=hands[1].keypoints,scale=(distance(a[0],a[9])+distance(b[0],b[9]))/2;
    if(scale<15){heartFrames=0;heartLatched=false;status.textContent='손을 가까이 보여 주세요 · 请把双手靠近摄像头';return;}
    const thumbs=distance(a[4],b[4]),indexes=distance(a[8],b[8]);
    const top=(a[8].y+b[8].y)/2,bottom=(a[4].y+b[4].y)/2;
    const isHeart=thumbs<scale*.8&&indexes<scale*.8&&(bottom-top)>scale*.35&&distance(a[9],b[9])>scale*.55;
    if(isHeart){heartFrames++;if(heartFrames>=3&&!heartLatched){heartLatched=true;window.dispatchEvent(new Event('lantern-heart-send'));status.textContent='하트 인식! · 比心成功！';}}
    else{heartFrames=0;heartLatched=false;status.textContent='두 손으로 하트를 만들어 주세요 · 请用双手比心';}
  }
  async function load(){if(window.ml5)return window.ml5;await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('ml5 로딩 실패 · ml5 加载失败'));document.head.append(script);});if(!window.ml5)throw Error('ml5 로딩 실패 · ml5 加载失败');return window.ml5;}
  button.addEventListener('click',async()=>{
    if(active||(loading&&stream)){stop();status.textContent='카메라 꺼짐 · 摄像头已关闭';return;}if(loading)return;loading=true;button.disabled=true;const run=++token;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS 또는 localhost로 열어 주세요 · 请通过 HTTPS 或 localhost 打开');
      status.textContent='카메라 연결 중 · 摄像头连接中';const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});if(run!==token){acquired.getTracks().forEach(t=>t.stop());return;}stream=acquired;video.srcObject=stream;await video.play();if(run!==token)return;view.hidden=false;button.disabled=false;button.textContent='카메라 끄기 · 关闭摄像头';
      status.textContent='손 모델 로딩 중 · 手部模型加载中';const ml=await load();if(run!==token)return;if(ml.tf?.setBackend){const ok=await ml.tf.setBackend('cpu');if(!ok)throw Error('CPU 손 인식 시작 실패');await ml.tf.ready();}if(run!==token)return;
      const loaded=await ml.handPose({maxHands:2,flipped:false,runtime:'tfjs',modelType:'lite'});if(loaded.ready)await loaded.ready;if(run!==token)return;model=loaded;active=true;status.textContent='손 인식 시작 중 · 正在启动识别';
      watchdog=setTimeout(()=>{if(active){stop();status.textContent='손 인식 응답 없음 · 手部识别没有返回结果';}},20000);
      if(typeof model.detect==='function'){const loop=async()=>{if(!active||run!==token)return;try{const result=await model.detect(video);if(active&&run===token){receive(result);setTimeout(loop,140);}}catch(error){stop();status.textContent='인식 실패 · 识别失败：'+error.message;}};loop();}
      else if(typeof model.detectStart==='function')model.detectStart(video,hands=>{if(active&&run===token)receive(hands)});
      else throw Error('손 인식 인터페이스가 없어요 · 手势识别接口不可用');
    }catch(error){if(run===token){stop();status.textContent=error.name==='NotAllowedError'?'카메라 권한을 허용해 주세요 · 请允许摄像头权限':'시작 실패 · 启动失败：'+(error.message||'请检查摄像头和网络');}}finally{loading=false;button.disabled=false;}
  });
  addEventListener('pagehide',stop);
})();
