(() => {
  const $=id=>document.getElementById(id);
  const form=$('lantern-room-form'), roomStatus=$('lantern-room-status'), chatStatus=$('lantern-chat-status');
  let room=null, shared=null, interval=null, id='', lastSent=0;
  const timeout=(promise,ms)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error('连接超时')),ms))]);
  function leave(){clearInterval(interval);interval=null;if(room)try{room.disconnect()}catch{}room=null;shared=null;window.dispatchEvent(new CustomEvent('lantern-players',{detail:[]}));}
  function update(){
    if(!room||!shared)return;
    const players=[...room.guestShareds].filter(p=>typeof p?.id==='string'&&Number.isFinite(p.joined));
    if(!players.some(p=>p.id===id))players.push(shared);
    players.sort((a,b)=>a.joined-b.joined||a.id.localeCompare(b.id));
    const index=players.findIndex(player=>player.id===id);
    if(index>=4){leave();$('lantern-chat').hidden=true;$('lantern-room-overlay').hidden=false;form.querySelector('button').disabled=false;roomStatus.textContent='방이 가득 찼어요 · 房间已满（最多 4 人）';return;}
    $('lantern-presence').textContent=`${Math.min(players.length,4)} / 4 명 · 人在线`;
    window.dispatchEvent(new CustomEvent('lantern-players',{detail:players.slice(0,4).map(player=>({id:player.id,message:player.message&&typeof player.message.text==='string'&&Number.isFinite(player.message.time)?{text:player.message.text.slice(0,40),time:player.message.time}:null}))}));
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(room)return;
    const code=$('lantern-room-code').value.trim().toLowerCase();
    if(!/^[a-z0-9_-]{3,16}$/.test(code)){roomStatus.textContent='영문·숫자 3–16자 · 房间号请用 3–16 位英文或数字';return;}
    const button=form.querySelector('button');button.disabled=true;roomStatus.textContent='연결 중 · 连接中…';
    try{
      if(!window.p5party?.Room)throw new Error('联机组件加载失败');
      id=crypto.randomUUID();const connection=new window.p5party.Room('wss://demoserver.p5party.org','living-lantern-room-v1',code);room=connection;
      await timeout(connection.whenConnected,12000);const record=connection.myGuestRecord;await timeout(record.whenLoaded,6000);
      await timeout(record.initData({id,joined:Date.now(),message:null}),6000);shared=record.shared;
      update();if(!room)return;
      $('lantern-room-overlay').hidden=true;$('lantern-chat').hidden=false;button.disabled=false;
      window.dispatchEvent(new Event('lantern-joined'));
      interval=setInterval(update,200);roomStatus.textContent='';
    }catch(error){leave();button.disabled=false;roomStatus.textContent='연결 실패 · 连接失败：'+(error.message||'请检查网络');}
  });
  $('lantern-chat-form').addEventListener('submit',event=>{
    event.preventDefault();const text=$('lantern-chat-input').value.trim();if(!shared||!text)return;
    if(Date.now()-lastSent<1000){chatStatus.textContent='잠시 후 보내 주세요 · 请稍后再发';return;}
    lastSent=Date.now();shared.message={text:text.slice(0,40),time:lastSent};$('lantern-chat-input').value='';chatStatus.textContent='보냈어요 · 已发送';update();
  });
  addEventListener('pagehide',leave);
})();
