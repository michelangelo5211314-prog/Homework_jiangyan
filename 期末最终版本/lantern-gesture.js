(() => {
  const button=document.getElementById('lantern-camera-toggle');
  const view=document.getElementById('lantern-camera-view');
  const status=document.getElementById('hand-status');
  const video=document.getElementById('hand-video');
  const canvas=document.getElementById('hand-overlay');
  if(!button||!view||!status||!video||!canvas)return;
  const ctx=canvas.getContext('2d');
  const inputFrame=document.createElement('canvas');
  const inputCtx=inputFrame.getContext('2d',{willReadFrequently:true});
  const boneLinks=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  const fingers=[[8,6],[12,10],[16,14],[20,18]];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const labels={heart:'하트 · 比心 ❤️',peace:'브이 · 剪刀手 ✌️',sad:'슬픔 · 伤心 😭'};
  let stream=null, token=0, starting=false, detectTimer=null, watchdog=null;
  let pose='', frames=0, lastSent=-Infinity;

  function stop(){
    token++;
    starting=false;
    clearTimeout(detectTimer);
    clearTimeout(watchdog);
    if(stream)stream.getTracks().forEach(track=>track.stop());
    stream=null;
    video.srcObject=null;
    view.hidden=true;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    pose='';
    frames=0;
    lastSent=-Infinity;
    button.disabled=false;
    button.textContent='카메라 켜기 · 开启摄像头';
  }

  function draw(hands){
    if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){
      canvas.width=video.videoWidth;
      canvas.height=video.videoHeight;
    }
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#ff6767';
    ctx.fillStyle='#80ffad';
    ctx.lineWidth=3;
    for(const {keypoints:points} of hands){
      for(const [a,b] of boneLinks){
        ctx.beginPath();ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y);ctx.stroke();
      }
      for(const point of points){
        ctx.beginPath();ctx.arc(point.x,point.y,3,0,Math.PI*2);ctx.fill();
      }
    }
  }

  function extended(points){
    return fingers.map(([tip,joint])=>distance(points[0],points[tip])>distance(points[0],points[joint])*1.1);
  }

  function classify(hands){
    if(hands.length===1){
      const points=hands[0].keypoints;
      const size=distance(points[0],points[9]);
      const [index,middle,ring,pinky]=extended(points);
      return size>=14&&index&&middle&&!ring&&!pinky&&distance(points[8],points[12])>size*.27?'peace':'';
    }
    if(hands.length!==2)return '';
    const [left,right]=hands.map(hand=>hand.keypoints).sort((a,b)=>a[9].x-b[9].x);
    const size=(distance(left[0],left[9])+distance(right[0],right[9]))/2;
    if(size<14)return '';

    const palmGap=right[9].x-left[9].x;
    const indexY=(left[8].y+right[8].y)/2, thumbY=(left[4].y+right[4].y)/2;
    if(palmGap>size*.55&&distance(left[4],right[4])<size*.83&&
       distance(left[8],right[8])<size*.85&&thumbY-indexY>size*.32)return 'heart';

    const uprightInward=(points,direction)=>{
      const axisY=points[0].y-points[9].y;
      const axisX=points[9].x-points[0].x;
      const thumbInward=(points[4].x-points[17].x)*direction>size*.05;
      const tiltInward=axisX*direction>size*.15;
      return axisY>size*.55&&Math.abs(axisX)<axisY*.85&&
        extended(points).filter(Boolean).length>=3&&(thumbInward||tiltInward);
    };
    return palmGap>=size*.55&&palmGap<=size*2.8&&Math.abs(left[9].y-right[9].y)<size*.7&&
      uprightInward(left,1)&&uprightInward(right,-1)?'sad':'';
  }

  function receive(results){
    clearTimeout(watchdog);
    const hands=window.deskHandPose.validHands(results);
    draw(hands);
    const next=classify(hands);
    if(next!==pose){
      pose=next;
      frames=0;
    }
    if(!pose){
      status.textContent=hands.length?'아래의 손동작을 해 보세요 · 试试下方的手势':'손을 보여 주세요 · 请把手放进画面';
      return;
    }
    frames++;
    const now=performance.now();
    if(frames<3)return;
    status.textContent=labels[pose];
    if(now-lastSent>=500){
      lastSent=now;
      window.dispatchEvent(new CustomEvent('lantern-reaction-send',{detail:pose}));
    }
  }

  function detect(tracker,run){
    const loop=async()=>{
      if(run!==token)return;
      try{
        if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
          if(inputFrame.width!==video.videoWidth||inputFrame.height!==video.videoHeight){
            inputFrame.width=video.videoWidth;
            inputFrame.height=video.videoHeight;
          }
          inputCtx.drawImage(video,0,0);
          const results=await tracker.detect(inputFrame);
          if(run!==token)return;
          receive(results);
        }
        detectTimer=setTimeout(loop,60);
      }catch(error){
        if(run!==token)return;
        stop();
        status.textContent='인식 실패 · 识别失败：'+error.message;
      }
    };
    watchdog=setTimeout(()=>{
      if(run!==token)return;
      stop();
      status.textContent='손 인식 응답 없음 · 手部识别未返回结果';
    },20000);
    loop();
  }

  button.addEventListener('click',async()=>{
    if(stream){stop();status.textContent='카메라 꺼짐 · 摄像头已关闭';return;}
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
      view.hidden=false;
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
  addEventListener('pagehide',stop);
})();
