/* 作品/音源选择、ml5.js 语音指令、p5.party 房间同步。 */
(() => {
  const $=id=>document.getElementById(id);
  const { artworks,ArtworkCanvas }=window.GalleryArt;
  const { AudioEngine,tracks }=window.GallerySound;
  const canvas=new ArtworkCanvas($('art-canvas'));
  const audio=new AudioEngine();
  const artDialog=$('art-dialog'),soundDialog=$('sound-dialog'),roomDialog=$('room-dialog');
  const fileInput=$('audio-file'),play=$('play-toggle'),sourceName=$('source-name'),notice=$('notice');
  const voiceButton=$('voice'),voiceStatus=$('voice-status');
  const roomInput=$('room-code'),roomSubmit=$('room-action'),roomStatus=$('room-status');
  const memberId=Array.from(crypto.getRandomValues(new Uint32Array(2)),n=>n.toString(36)).join('-');
  roomInput.value=`art-${memberId.slice(0,6)}`;

  let chosenArt=artworks[0],chosenTrack=null,voiceModel=null,voiceLoad=null,voiceRunning=false;
  let voiceSequence=0,lastCommandAt=-Infinity,lastCommand='',sourceRequest=0;
  const clamp=value=>Math.min(1,Math.max(0,value));
  const defaultVoiceText='ml5.js 识别英文 go 和 stop，控制画面流动。';
  const defaultRoomText='用相同房间码加入。同一房间的画面按最响的音量加速，房间只交换音量数值。';

  function say(message){
    notice.textContent=message;
    const status=$('sound-status');
    status.textContent=message;status.hidden=!message||!soundDialog.open;
  }
  function timeout(promise,ms){
    let timer;
    return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('连接超时')),ms);})]).finally(()=>clearTimeout(timer));
  }
  function toggleDialog(dialog){ if(!dialog.open)dialog.showModal(); }
  $('open-art').addEventListener('click',()=>toggleDialog(artDialog));
  $('open-sound').addEventListener('click',()=>{ $('sound-status').hidden=true;toggleDialog(soundDialog); });
  $('room-chip').addEventListener('click',()=>toggleDialog(roomDialog));
  for(const dialog of [artDialog,soundDialog,roomDialog]){
    dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const bounds=dialog.getBoundingClientRect();
      if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
    });
  }

  function setArtwork(artwork){
    chosenArt=artwork;
    $('artist').textContent=artwork.artist;$('art-title').textContent=artwork.title;
    $('open-art').setAttribute('aria-label',`${artwork.title}，点击选择其他作品`);
    for(const button of $('art-list').children)button.setAttribute('aria-pressed',String(button.dataset.art===artwork.id));
    canvas.select(artwork);
  }
  for(const item of artworks){
    const button=document.createElement('button');button.type='button';button.className='art-choice';button.dataset.art=item.id;
    const image=document.createElement('img');image.src=item.src;image.alt='';
    const title=document.createElement('span'),strong=document.createElement('b'),author=document.createElement('small');
    strong.textContent=item.title;author.textContent=item.artist;title.append(strong,author);button.append(image,title);
    button.addEventListener('click',()=>{setArtwork(item);artDialog.close();});
    $('art-list').append(button);
  }
  setArtwork(chosenArt);

  function refreshAudio(){
    const {active,pausedMusic}=audio;
    sourceName.textContent=active?.label??(pausedMusic?`${pausedMusic.label} · 暂停`:'未选择');
    const label=active?.kind==='mic'?'关闭麦克风':active?.kind==='music'?'暂停音乐':pausedMusic?'继续音乐':'播放示例音乐';
    play.textContent=active?'Ⅱ':'▶';play.title=label;play.setAttribute('aria-label',label);
    for(const button of $('tracks').children)button.setAttribute('aria-pressed',String(button.dataset.track===chosenTrack?.id&&Boolean(active||pausedMusic)));
  }

  async function chooseMusic(input){
    const request=++sourceRequest;
    stopVoice();
    say('正在准备音乐…');
    chosenTrack=input instanceof File?null:input;
    try{
      const started=await audio.playMusic(input);
      if(request!==sourceRequest||!started)return;
      soundDialog.close();say('');
    }catch(error){
      if(request===sourceRequest)say('无法播放这段音频。可以试试 MP3、WAV 或内置音乐。');
    }finally{if(request===sourceRequest)refreshAudio();}
  }
  for(const track of tracks){
    const button=document.createElement('button');button.type='button';button.className='track';button.dataset.track=track.id;
    const note=document.createElement('span');note.className='note';note.textContent='♪';note.setAttribute('aria-hidden','true');
    button.append(note,document.createTextNode(track.title));
    button.addEventListener('click',()=>chooseMusic(track));$('tracks').append(button);
  }

  $('file-pick').addEventListener('click',()=>fileInput.click());
  fileInput.addEventListener('change',()=>{const file=fileInput.files[0];fileInput.value='';if(file)chooseMusic(file);});
  $('live').addEventListener('click',async()=>{
    if(audio.active?.kind==='mic'){soundDialog.close();return;}
    const request=++sourceRequest;
    say('请允许使用麦克风…');chosenTrack=null;
    try{
      const live=await audio.startMic(()=>{stopVoice();refreshAudio();say('麦克风已断开。');});
      if(request!==sourceRequest||!live)return;
      soundDialog.close();say('现场声音已连接。');
    }catch(error){
      if(request===sourceRequest)say(error.name==='NotAllowedError'?'麦克风权限未开启。':error.message||'麦克风未能开启。');
    }finally{if(request===sourceRequest)refreshAudio();}
  });
  play.addEventListener('click',async()=>{
    if(audio.active?.kind==='music'){audio.pause();say('音乐已暂停。');}
    else if(audio.active?.kind==='mic'){sourceRequest++;audio.stop();stopVoice();say('麦克风已关闭。');}
    else if(audio.pausedMusic){try{await audio.resume();say('');}catch{say('无法继续播放音乐。');}}
    else {await chooseMusic(chosenTrack??tracks[0]);return;}
    refreshAudio();
  });

  function showVoice(text){
    voiceButton.textContent=voiceRunning?'关闭语音指令':'开启语音指令';
    voiceButton.setAttribute('aria-pressed',String(voiceRunning));
    voiceStatus.textContent=text;
  }
  function stopVoice(){
    voiceSequence++;
    if(voiceRunning)voiceModel?.classifyStop();
    voiceRunning=false;lastCommand='';lastCommandAt=-Infinity;canvas.paused=false;
    voiceButton.disabled=false;
    showVoice(defaultVoiceText);
  }
  function loadML5(){
    if(window.ml5)return Promise.resolve();
    if(voiceLoad)return voiceLoad;
    voiceLoad=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';
      script.onload=resolve;script.onerror=()=>{script.remove();reject(new Error('ml5.js 未加载'));};
      document.head.appendChild(script);
    }).catch(error=>{voiceLoad=null;throw error;});
    return voiceLoad;
  }
  voiceButton.addEventListener('click',async()=>{
    if(voiceRunning){stopVoice();return;}
    if(audio.active?.kind!=='mic'){
      showVoice('先选择「现场声音」，再开启语音指令。');return;
    }
    const token=++voiceSequence;
    voiceButton.disabled=true;showVoice('正在加载 ml5.js 语音模型…');
    try{
      await timeout(loadML5(),16000);
      if(token!==voiceSequence)return;
      if(!voiceModel){
        const model=await timeout(Promise.resolve(window.ml5.soundClassifier('SpeechCommands18w',{probabilityThreshold:.78})),21000);
        await timeout(Promise.resolve(model.ready),21000);
        voiceModel=model;
      }
      if(token!==voiceSequence)return;
      voiceRunning=true;voiceButton.disabled=false;showVoice('语音指令已开启。说 go 继续，说 stop 暂停画面。');
      await voiceModel.classifyStart((first,second)=>{
        if(token!==voiceSequence||!voiceRunning)return;
        if(first instanceof Error){stopVoice();showVoice('语音模型暂时不可用，音量动效仍可使用。');return;}
        const result=(Array.isArray(first)?first:second)?.[0];
        const command=result?.label?.toLowerCase(),now=performance.now();
        if(!['go','stop'].includes(command)||(result.confidence??0)<.78||command===lastCommand||now-lastCommandAt<550)return;
        lastCommand=command;lastCommandAt=now;
        canvas.paused=command==='stop';
        showVoice(`已识别 ${command}。${canvas.paused?'画面暂停。':'画面继续。'}`);
        say(canvas.paused?'语音指令暂停了画面，说 go 继续。':'画面继续。');
      });
    }catch(error){
      if(token===voiceSequence){stopVoice();showVoice('语音模型未能启动。请检查网络或麦克风权限。');}
    }finally{if(token===voiceSequence)voiceButton.disabled=false;}
  });

  let room=null,shared=null,roomPhase='offline',packetId=0,lastSend=0,lastSent=-1,lastCheck=0,remoteLevel=0,people=0;
  const seen=new Map();
  function updateRoom(now,local){
    if(!shared){remoteLevel=0;return;}
    const next=Math.round(local*1000)/1000;
    if(now-lastSend>480||(now-lastSend>68&&Math.abs(next-lastSent)>=.017)){
      shared.volume={id:memberId,sequence:++packetId,value:next};lastSend=now;lastSent=next;
    }
    remoteLevel=0;
    const present=new Set(),guests=room.guestShareds;
    for(const guest of guests){
      const value=guest?.volume;
      if(!value||value.id===memberId||typeof value.id!=='string'||!Number.isFinite(value.sequence)||!Number.isFinite(value.value))continue;
      present.add(value.id);
      const previous=seen.get(value.id);
      if(!previous||previous.sequence!==value.sequence)seen.set(value.id,{sequence:value.sequence,level:clamp(value.value),at:now});
      const peer=seen.get(value.id);
      if(now-peer.at<1500)remoteLevel=Math.max(remoteLevel,peer.level);
    }
    for(const id of seen.keys())if(!present.has(id))seen.delete(id);
    const count=Math.max(1,guests.length);
    if(count!==people){people=count;$('presence').textContent=`房间 · ${people} 人`;}
  }
  function leave(message=defaultRoomText){
    const connection=room;room=shared=null;roomPhase='offline';remoteLevel=0;seen.clear();people=0;
    try{connection?.disconnect();}catch{}
    $('room-chip').classList.remove('online');$('presence').textContent='单人';$('level-label').textContent='音量';
    roomSubmit.textContent='加入';roomInput.disabled=false;roomSubmit.disabled=false;$('copy-room').hidden=true;roomStatus.textContent=message;
  }
  $('room-form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(roomPhase==='connected'){leave('已离开房间。');return;}
    if(roomPhase==='connecting')return;
    const code=roomInput.value.trim().toLowerCase();
    if(!/^[a-z0-9_-]{3,16}$/.test(code)){roomStatus.textContent='房间码需要 3–16 位字母、数字、横线或下划线。';return;}
    roomPhase='connecting';roomSubmit.disabled=roomInput.disabled=true;roomStatus.textContent='正在连接 p5.party…';
    try{
      const connection=new window.p5party.Room('wss://demoserver.p5party.org','art-sound-mobile-v1',code);
      room=connection;
      await timeout(connection.whenConnected,12000);
      const record=connection.myGuestRecord;
      await timeout(record.whenLoaded,6000);
      await timeout(record.initData({volume:{id:memberId,sequence:0,value:0}}),6000);
      if(room!==connection)return;
      shared=record.shared;roomPhase='connected';packetId=0;lastSend=-1e4;lastSent=-1;
      roomSubmit.textContent='离开';roomSubmit.disabled=false;roomInput.value=code;$('copy-room').hidden=false;
      $('room-chip').classList.add('online');$('level-label').textContent='房间音量';
      roomStatus.textContent='已加入。请朋友打开同一页面，输入这个房间码。';
      updateRoom(performance.now(),audio.level());
    }catch(error){if(roomPhase==='connecting')leave('未能加入房间。检查网络后可重试。');}
  });
  $('copy-room').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(roomInput.value);roomStatus.textContent='已复制房间码。';}
    catch{roomStatus.textContent=`房间码 ${roomInput.value}`;}
  });

  let time=0,local=0,displayed=0,lastPercent=-1,lastSpeed='';
  function tick(now){
    const dt=time?Math.min(.06,(now-time)/1000):1/60;time=now;
    const incoming=audio.level();local+=(incoming-local)*(1-Math.exp(-dt*(incoming>local?22:9)));
    if(now-lastCheck>=55){lastCheck=now;updateRoom(now,local);}
    const target=Math.max(local,remoteLevel);
    displayed+=(target-displayed)*(1-Math.exp(-dt*(target>displayed?20:7.5)));
    const speed=canvas.render(displayed,dt);
    const percent=Math.round(displayed*100);
    if(percent!==lastPercent){$('level-fill').style.width=`${percent}%`;$('level-value').textContent=`${percent}%`;$('meter').setAttribute('aria-valuenow',String(percent));lastPercent=percent;}
    const label=`${speed.toFixed(2)}×`;
    if(label!==lastSpeed){$('speed-value').textContent=label;lastSpeed=label;}
    requestAnimationFrame(tick);
  }
  refreshAudio();requestAnimationFrame(tick);
  window.addEventListener('pagehide',()=>{sourceRequest++;audio.stop();stopVoice();leave();});
})();
