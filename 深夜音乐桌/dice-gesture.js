(() => {
  const game=document.getElementById('game'), anchor=document.getElementById('status');
  const section=document.createElement('section');section.className='dice-camera';
  section.innerHTML='<button type="button" class="secondary">손 제스처 켜기 · 开启手势掷骰</button><div class="dice-camera-view" hidden><video playsinline muted></video><canvas></canvas></div><p role="status">손을 펴면 흔들고 주먹을 쥐면 멈춰요 · 张开手掌摇骰，握拳停止</p>';
  game.insertBefore(section,anchor);
  const button=section.querySelector('button'),view=section.querySelector('div'),video=section.querySelector('video'),canvas=section.querySelector('canvas'),ctx=canvas.getContext('2d'),status=section.querySelector('p');
  const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  let stream=null,model=null,active=false,loading=false,token=0,gestureRolling=false,pose='',frames=0,lastShake=0,missedAt=0,watchdog=null;
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function stop(){token++;active=false;clearTimeout(watchdog);if(gestureRolling){window.endGestureDice?.();gestureRolling=false;}if(model?.detectStop)try{model.detectStop()}catch{}model=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);view.hidden=true;button.disabled=false;button.textContent='손 제스처 켜기 · 开启手势掷骰';}
  function draw(hands){
    canvas.width=video.videoWidth||640;canvas.height=video.videoHeight||480;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#ff4545';ctx.fillStyle='#4cff4c';ctx.lineWidth=3;
    for(const hand of hands){const p=hand.keypoints||[];for(const [a,b] of links){if(!p[a]||!p[b])continue;ctx.beginPath();ctx.moveTo(p[a].x,p[a].y);ctx.lineTo(p[b].x,p[b].y);ctx.stroke();}for(const point of p){ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fill();}}
  }
  function receive(hands){
    clearTimeout(watchdog);watchdog=null;hands=Array.isArray(hands)?hands.filter(h=>h?.keypoints?.length>=21&&(!Number.isFinite(h.confidence)||h.confidence>=.55)):[];draw(hands);
    const p=hands[0]?.keypoints,now=performance.now();
    if(!p){pose='';frames=0;status.textContent='손을 찾지 못했어요 · 未识别到手';if(gestureRolling){if(!missedAt)missedAt=now;if(now-missedAt>2500){window.endGestureDice();gestureRolling=false;status.textContent='추적이 끊겨 멈췄어요 · 手部追踪中断，骰子已停止';}}return;}
    missedAt=0;const extended=[[8,6],[12,10],[16,14],[20,18]].filter(([a,b])=>distance(p[0],p[a])>distance(p[0],p[b])*1.1).length;
    const next=extended>=3?'open':extended<=1?'fist':'';
    if(next&&next===pose)frames++;else{pose=next;frames=next?1:0;}
    if(frames<3){status.textContent='손 인식 중 · 已识别手部，请保持动作';return;}
    if(next==='open'){
      if(!gestureRolling)gestureRolling=!!window.beginGestureDice?.();
      if(gestureRolling&&now-lastShake>250){window.moveGestureDice?.();lastShake=now;}
      status.textContent=gestureRolling?'손을 펴고 흔드는 중 · 已张手，正在摇骰':'이번 판은 굴릴 수 없어요 · 当前回合无法摇骰';
    }else if(next==='fist'&&gestureRolling){window.endGestureDice?.();gestureRolling=false;status.textContent='멈췄어요 · 已握拳，正在结算';}
    else if(next==='fist')status.textContent='손을 펴면 흔들어요 · 张开手掌开始摇骰';
  }
  async function load(){if(window.ml5)return window.ml5;await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';script.onload=resolve;script.onerror=()=>reject(new Error('ml5 로딩 실패 · ml5 加载失败'));document.head.append(script);});if(!window.ml5)throw new Error('ml5 로딩 실패 · ml5 加载失败');return window.ml5;}
  button.addEventListener('click',async()=>{
    if(active||(loading&&stream)){stop();status.textContent='카메라 꺼짐 · 摄像头已关闭';return;}if(loading)return;loading=true;button.disabled=true;const run=++token;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('HTTPS 또는 localhost로 열어 주세요 · 请通过 HTTPS 或 localhost 打开');
      status.textContent='카메라 연결 중 · 正在启动摄像头';
      const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});if(run!==token){acquired.getTracks().forEach(t=>t.stop());return;}stream=acquired;video.srcObject=stream;await video.play();if(run!==token)return;view.hidden=false;button.disabled=false;button.textContent='카메라 끄기 · 关闭摄像头';
      status.textContent='손 모델 로딩 중 · 手部模型加载中';const ml=await load();if(run!==token)return;const loaded=await ml.handPose({maxHands:2,flipped:false,modelType:'lite'});if(loaded.ready)await loaded.ready;if(run!==token)return;model=loaded;active=true;
      status.textContent='손 인식 시작 중 · 正在启动识别';watchdog=setTimeout(()=>{if(active){stop();status.textContent='손 인식 응답 없음 · 手部识别未返回结果，请重试';}},20000);
      if(typeof model.detect==='function'){
        const loop=async()=>{if(!active||run!==token)return;try{const hands=await model.detect(video);if(active&&run===token){receive(hands);setTimeout(loop,140);}}catch(error){stop();status.textContent='손 인식 실패 · 手势识别失败：'+error.message;}};loop();
      }else if(typeof model.detectStart==='function')model.detectStart(video,hands=>{if(active&&run===token)receive(hands)});
      else throw new Error('손 인식 인터페이스가 없어요 · 手势识别接口不可用');
    }catch(error){if(run===token){stop();status.textContent=error.name==='NotAllowedError'?'카메라 권한을 허용해 주세요 · 请允许摄像头权限':'시작 실패 · 启动失败：'+(error.message||'请检查摄像头和网络');}}finally{loading=false;button.disabled=false;}
  });
  addEventListener('pagehide',stop);
})();
