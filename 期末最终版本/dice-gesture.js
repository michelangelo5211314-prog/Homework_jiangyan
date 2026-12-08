(() => {
  const game=document.getElementById('game'), diceView=document.getElementById('view');
  const section=document.createElement('section');
  section.className='dice-camera';
  section.innerHTML='<button type="button" class="secondary">손 제스처 켜기 · 开启手势掷骰</button><p role="status">손바닥을 펴고 움직인 뒤 멈춰 보세요 · 张开手掌移动托盘，停下来结算</p>';
  game.insertBefore(section,diceView.nextSibling);

  const preview=document.createElement('div');
  preview.className='dice-camera-view';
  preview.hidden=true;
  preview.innerHTML='<video playsinline muted autoplay></video><canvas></canvas>';
  diceView.append(preview);

  const button=section.querySelector('button'), status=section.querySelector('p');
  const video=preview.querySelector('video'), canvas=preview.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  const inputFrame=document.createElement('canvas');
  const inputCtx=inputFrame.getContext('2d',{willReadFrequently:true});
  const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  const fingers=[[8,6],[12,10],[16,14],[20,18]];
  const palmPoints=[0,5,9,13,17];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const stillTime=650;
  let stream=null, token=0, starting=false, gestureRolling=false, roundPending=false;
  let lastPalm=null, anchor=null, lastMoved=null, startedAt=0;
  let detectTimer=null, settleTimer=null, watchdog=null;

  function resetTracking(){
    lastPalm=null;
    anchor=null;
    lastMoved=null;
  }

  function settle(){
    clearTimeout(settleTimer);
    settleTimer=null;
    if(!gestureRolling)return;
    roundPending=!!window.endGestureDice?.();
    gestureRolling=false;
    resetTracking();
    status.textContent='멈췄어요 · 手掌停稳，正在结算';
  }

  function stop(){
    token++;
    starting=false;
    clearTimeout(detectTimer);
    clearTimeout(watchdog);
    settle();
    resetTracking();
    if(stream)stream.getTracks().forEach(track=>track.stop());
    stream=null;
    video.srcObject=null;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    preview.hidden=true;
    button.disabled=false;
    button.textContent='손 제스처 켜기 · 开启手势掷骰';
  }

  function draw(hands){
    if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){
      canvas.width=video.videoWidth;
      canvas.height=video.videoHeight;
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#ff6767';
    ctx.fillStyle='#83ffb2';
    ctx.lineWidth=3;
    for(const {keypoints:points} of hands){
      for(const [a,b] of connections){
        ctx.beginPath();
        ctx.moveTo(points[a].x,points[a].y);
        ctx.lineTo(points[b].x,points[b].y);
        ctx.stroke();
      }
      for(const point of points){
        ctx.beginPath();ctx.arc(point.x,point.y,4,0,Math.PI*2);ctx.fill();
      }
    }
  }

  function findPalm(hands){
    const palms=[];
    for(const {keypoints:p} of hands){
      if(fingers.filter(([tip,joint])=>distance(p[0],p[tip])>distance(p[0],p[joint])*1.1).length<3)continue;
      const center=palmPoints.reduce((sum,i)=>({x:sum.x+p[i].x,y:sum.y+p[i].y}),{x:0,y:0});
      palms.push({
        x:1-center.x/(5*video.videoWidth),
        y:center.y/(5*video.videoHeight),
        width:distance(p[5],p[17])
      });
    }
    return palms.reduce((best,palm)=>{
      if(!best)return palm;
      return (lastPalm?distance(lastPalm,palm)<distance(lastPalm,best):palm.width>best.width)?palm:best;
    },null);
  }

  function receive(results){
    clearTimeout(watchdog);
    const hands=window.deskHandPose.validHands(results);
    draw(hands);
    if(roundPending)return;
    const palm=findPalm(hands);
    if(!palm){
      if(!gestureRolling){
        resetTracking();
        status.textContent=hands.length?'손을 펴 주세요 · 请张开手掌':'손을 보여 주세요 · 请把手放进画面';
      }
      return;
    }
    const now=performance.now();
    if(!lastPalm||distance(lastPalm,palm)>.28){
      if(gestureRolling&&lastPalm){
        anchor={x:anchor.x+palm.x-lastPalm.x,y:anchor.y+palm.y-lastPalm.y};
        lastMoved=palm;
        startedAt=now;
      }
      lastPalm=palm;
      if(!gestureRolling){
        anchor=palm;
        status.textContent='손을 움직여 주세요 · 移动手掌开始摇骰';
      }
      return;
    }
    lastPalm=palm;

    if(!gestureRolling){
      if(distance(anchor,palm)<.025)return;
      if(!window.beginGestureDice?.()){
        anchor=palm;
        status.textContent='이번 판은 굴릴 수 없어요 · 当前回合无法摇骰';
        return;
      }
      gestureRolling=true;
      lastMoved=anchor;
      startedAt=now-65;
    }

    const dx=palm.x-lastMoved.x, dy=palm.y-lastMoved.y;
    if(Math.hypot(dx,dy)<.009)return;
    const dt=Math.max(.05,Math.min(.25,(now-startedAt)/1000));
    window.moveGestureDice?.({
      x:palm.x-anchor.x,
      y:palm.y-anchor.y,
      vx:dx/dt,
      vy:dy/dt
    });
    lastMoved=palm;
    startedAt=now;
    clearTimeout(settleTimer);
    settleTimer=setTimeout(settle,stillTime);
    status.textContent='손을 따라 흔드는 중 · 托盘随手掌移动，停稳结算';
  }

  function detect(tracker,run){
    const loop=async()=>{
      if(run!==token)return;
      try{
        if(video.readyState>=2 && video.videoWidth && video.videoHeight){
          if(inputFrame.width!==video.videoWidth||inputFrame.height!==video.videoHeight){
            inputFrame.width=video.videoWidth;
            inputFrame.height=video.videoHeight;
          }
          inputCtx.drawImage(video,0,0);
          const hands=await tracker.detect(inputFrame);
          if(run!==token)return;
          receive(hands);
        }
        detectTimer=setTimeout(loop,50);
      }catch(error){
        if(run!==token)return;
        stop();
        status.textContent='손 인식 실패 · 手势识别失败：'+error.message;
      }
    };
    watchdog=setTimeout(()=>{
      if(run!==token)return;
      stop();
      status.textContent='손 인식 응답 없음 · 手部识别未返回结果，请重试';
    },20000);
    loop();
  }

  button.addEventListener('click',async()=>{
    if(stream){
      stop();
      status.textContent='카메라 꺼짐 · 摄像头已关闭';
      return;
    }
    if(starting)return;
    starting=true;
    button.disabled=true;
    const run=++token;
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('请通过 HTTPS 或 localhost 打开');
      status.textContent='카메라 연결 중 · 正在启动摄像头';
      const acquired=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false
      });
      if(run!==token){acquired.getTracks().forEach(track=>track.stop());return;}
      stream=acquired;
      video.srcObject=stream;
      await video.play();
      if(run!==token)return;
      preview.hidden=false;
      button.disabled=false;
      button.textContent='카메라 끄기 · 关闭摄像头';
      status.textContent='손 모델 로딩 중 · 手部模型加载中';
      const tracker=await window.deskHandPose.create();
      if(run!==token)return;
      status.textContent='손을 보여 주세요 · 请把手放进画面';
      detect(tracker,run);
    }catch(error){
      if(run!==token)return;
      stop();
      const reasons={NotAllowedError:'카메라 권한을 허용해 주세요 · 请允许摄像头权限',NotReadableError:'다른 카메라 페이지를 닫아 주세요 · 请关闭其他正在使用摄像头的页面'};
      status.textContent=reasons[error.name]||('시작 실패 · 启动失败：'+error.message);
    }finally{
      if(run===token){starting=false;button.disabled=false;}
    }
  });
  addEventListener('dice-result',()=>{
    if(!roundPending)return;
    roundPending=false;
    if(stream)status.textContent='이번 판이 끝났어요 · 本轮掷骰已结束';
  });
  addEventListener('pagehide',stop);
})();
