// Use microphone loudness to control jump height, not the dice score.
(() => {
  const game=document.getElementById('game'), anchor=document.getElementById('status');
  const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='소리로 굴리기 · 用声音掷骰';
  const info=document.createElement('p');info.setAttribute('role','status');info.textContent='버튼을 누른 뒤 소리를 내 보세요. 클수록 높이 뛰어요 · 点击后发出声音，音量越大跳得越高';
  const meter=document.createElement('meter');meter.min=0;meter.max=1;meter.value=0;meter.setAttribute('aria-label','음량 · 音量');meter.style.width='100%';meter.hidden=true;
  game.insertBefore(button,anchor);game.insertBefore(info,anchor);game.insertBefore(meter,anchor);
  let stream=null,context=null,run=0;
  function cleanup(){run++;if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;if(context)context.close().catch(()=>{});context=null;meter.hidden=true;button.disabled=false;}
  button.addEventListener('click',async()=>{
    if(!window.canRoll?.()){info.textContent='이번 판에서는 더 이상 굴릴 수 없어요 · 当前不能掷骰，请确认房间和回合';return;}
    button.disabled=true;info.textContent='마이크 권한을 허용해 주세요 · 请允许麦克风权限';
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('localhost 또는 HTTPS가 필요해요 · 请通过 HTTPS 或 localhost 打开');
      const token=++run;
      stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
      if(token!==run){stream.getTracks().forEach(track=>track.stop());stream=null;return;}
      const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)throw new Error('브라우저에서 오디오를 지원하지 않아요 · 浏览器不支持音频');
      context=new AudioContext();await context.resume();const analyser=context.createAnalyser();analyser.fftSize=1024;context.createMediaStreamSource(stream).connect(analyser);
      const samples=new Float32Array(analyser.fftSize),start=performance.now();let peak=0;meter.hidden=false;
      info.textContent='지금 소리를 내 주세요! · 现在发出声音！';
      function sample(now){
        if(token!==run)return;
        analyser.getFloatTimeDomainData(samples);let sum=0;for(const value of samples)sum+=value*value;
        const level=Math.min(1,Math.sqrt(sum/samples.length)*5);peak=Math.max(peak,level);meter.value=level;
        if(now-start<1100){requestAnimationFrame(sample);return;}
        const rolled=window.rollDiceWithVolume?.(peak);cleanup();
        info.textContent=rolled?`음량 ${Math.round(peak*100)}% · 音量 ${Math.round(peak*100)}%，声音越大跳得越高`:'이번 판은 이미 끝났어요 · 当前回合已结束';
      }
      requestAnimationFrame(sample);
    }catch(error){console.error(error);cleanup();info.textContent=(error.name==='NotAllowedError'?'마이크 권한을 허용해 주세요 · 请允许麦克风权限':error.message||'마이크를 시작할 수 없어요 · 麦克风启动失败');}
  });
  addEventListener('pagehide',cleanup);
})();
