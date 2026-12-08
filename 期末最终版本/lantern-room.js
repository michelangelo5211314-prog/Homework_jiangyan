(() => {
  const $=id=>document.getElementById(id);
  const form=$('lantern-room-form'), roomStatus=$('lantern-room-status'), chatStatus=$('lantern-chat-status');
  const colorNames=['하늘','노랑','분홍','연두'];
  let room=null, shared=null, interval=null, id='', lastSent=0, mySlot=-1, sequence=0, reactionSequence=0;
  const seenMessages=new Set(), historyColors=['#80e2e8','#ffe1a3','#ffc7d5','#cdf3bf'];
  const seenReactions=new Map();
  const reactionKinds=new Set(['heart','peace','sad']);
  window.addEventListener('lantern-reaction-send',({detail:kind})=>{
    if(!shared||!room||!reactionKinds.has(kind))return;
    const reaction={kind,sequence:++reactionSequence,time:Date.now()};
    const previous=Array.isArray(shared.reactions)?shared.reactions:[];
    shared.reactions=[...previous,reaction].slice(-6);
    if(kind==='heart')shared.heart={sequence:reaction.sequence,time:reaction.time};
    update();
  });
  let lastSpark=0;
  window.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||!$('lantern-room-overlay').hidden||performance.now()-lastSpark<65)return;
    lastSpark=performance.now();const spark=document.createElement('span');spark.className='cursor-spark';spark.setAttribute('aria-hidden','true');
    spark.style.left=event.clientX+'px';spark.style.top=event.clientY+'px';document.body.append(spark);
    spark.addEventListener('animationend',()=>spark.remove(),{once:true});
  });
  $('history-toggle').addEventListener('click',()=>{
    const panel=$('history-panel'), expanded=panel.hidden;
    panel.hidden=!expanded;$('history-toggle').setAttribute('aria-expanded',String(expanded));
    $('history-toggle').textContent=expanded?'‹':'›';
    $('history-toggle').setAttribute('aria-label',expanded?'채팅 기록 접기':'채팅 기록 펼치기');
    $('history-toggle').title=expanded?'채팅 기록 접기':'채팅 기록 펼치기';
  });
  function addHistory(player,slot,message){
    if(!message||typeof message.text!=='string'||!Number.isFinite(message.time))return;
    const key=player.id+':'+(message.sequence??message.time);
    if(seenMessages.has(key))return;seenMessages.add(key);
    const line=document.createElement('div'),name=document.createElement('b'),content=document.createElement('span');
    line.className='history-line';line.style.setProperty('--fish-color',historyColors[slot]);
    name.textContent=colorNames[slot]+' 물고기'+(player.id===id?' · 나':'');
    content.textContent=message.text.slice(0,40);line.append(name,content);
    const list=$('history-list');list.append(line);while(list.children.length>100)list.firstElementChild.remove();list.scrollTop=list.scrollHeight;
  }
  function timeout(promise,ms){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('연결 시간 초과')),ms)})]).finally(()=>clearTimeout(timer));}
  function leave(){clearInterval(interval);interval=null;if(room)try{room.disconnect()}catch{}room=null;shared=null;mySlot=-1;seenMessages.clear();seenReactions.clear();$('history-list').replaceChildren();$('history-panel').hidden=true;$('history-toggle').setAttribute('aria-expanded','false');$('history-toggle').setAttribute('aria-label','채팅 기록 펼치기');$('history-toggle').title='채팅 기록 펼치기';$('history-toggle').textContent='›';window.dispatchEvent(new CustomEvent('lantern-players',{detail:[]}));}
  function update(){
    if(!room||!shared)return;
    const players=[...room.guestShareds].filter(p=>typeof p?.id==='string'&&Number.isFinite(p.joined));
    if(!players.some(p=>p.id===id))players.push(shared);
    players.sort((a,b)=>a.joined-b.joined||a.id.localeCompare(b.id));
    if(players.findIndex(p=>p.id===id)>=4){leave();$('lantern-chat').hidden=true;$('lantern-history').hidden=true;$('lantern-room-overlay').hidden=false;form.querySelector('button').disabled=false;roomStatus.textContent='방이 가득 찼어요. 최대 4명이에요.';return;}
    const slots=[null,null,null,null], records=new Map(), newReactions=[];
    for(const player of players.slice(0,4)){
      const wanted=Number.isInteger(player.fish)&&player.fish>=0&&player.fish<4?player.fish:0;
      const slot=slots[wanted]===null?wanted:slots.findIndex(value=>value===null);
      const message=player.message;
      const reactions=Array.isArray(player.reactions)?player.reactions.slice(-6):
        player.heart?[{...player.heart,kind:'heart'}]:[];
      let latest=seenReactions.get(player.id)||0;
      for(const reaction of reactions){
        if(!reactionKinds.has(reaction?.kind)||!Number.isSafeInteger(reaction.sequence)||
          reaction.sequence<=latest||!Number.isFinite(reaction.time)||
          Math.abs(Date.now()-reaction.time)>2400)continue;
        latest=reaction.sequence;
        newReactions.push({id:player.id,kind:reaction.kind,time:reaction.time});
      }
      seenReactions.set(player.id,latest);
      slots[slot]={id:player.id,message:message&&typeof message.text==='string'&&Number.isFinite(message.time)?{text:message.text.slice(0,40),time:message.time}:null};
      const messages=Array.isArray(player.messages)?player.messages:(message?[message]:[]);
      const archived=Array.isArray(player.history)?player.history:[];
      for(const entry of [...archived,...messages.map(m=>({...m,authorId:player.id,color:slot}))]){
        if(typeof entry?.authorId!=='string'||typeof entry.text!=='string'||!Number.isFinite(entry.time))continue;
        const authorId=entry.authorId, key=authorId+':'+(entry.sequence??entry.time);
        records.set(key,{authorId,text:entry.text.slice(0,40),time:entry.time,sequence:entry.sequence??entry.time,color:Number.isInteger(entry.color)&&entry.color>=0&&entry.color<4?entry.color:slot});
      }
      if(player.id===id)mySlot=slot;
    }
    const history=[...records.values()].sort((a,b)=>a.time-b.time||a.authorId.localeCompare(b.authorId)||a.sequence-b.sequence).slice(-100);
    history.forEach(entry=>addHistory({id:entry.authorId},entry.color,entry));
    if(JSON.stringify(shared.history||[])!==JSON.stringify(history))shared.history=history;
    $('lantern-presence').textContent=`${Math.min(players.length,4)} / 4명 · 내 물고기: ${colorNames[mySlot]}`;
    if(mySlot!==shared.fish)chatStatus.textContent='고른 색을 다른 가족이 사용 중이라 다른 색으로 배정됐어요.';
    window.dispatchEvent(new CustomEvent('lantern-players',{detail:slots}));
    newReactions.forEach(detail=>window.dispatchEvent(new CustomEvent('lantern-reaction',{detail})));
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(room)return;
    const code=$('lantern-room-code').value.trim().toLowerCase(), wanted=Number(form.querySelector('input[name="fish"]:checked').value);
    if(!/^[a-z0-9_-]{3,16}$/.test(code)){roomStatus.textContent='방 번호는 영문, 숫자, - 또는 _로 3~16자 입력해 주세요.';return;}
    const button=form.querySelector('button');button.disabled=true;roomStatus.textContent='연결하고 있어요…';
    try{
      if(!window.p5party?.Room)throw new Error('연결 도구를 불러오지 못했어요.');
      id=crypto.randomUUID();const connection=new window.p5party.Room('wss://demoserver.p5party.org','living-lantern-fish-v2',code);room=connection;
      await timeout(connection.whenConnected,12000);const record=connection.myGuestRecord;await timeout(record.whenLoaded,6000);
      await timeout(record.initData({id,joined:Date.now(),fish:wanted,message:null,messages:[],history:[],heart:null,reactions:[]}),6000);shared=record.shared;
      update();if(!room)return;
      $('lantern-room-overlay').hidden=true;$('lantern-chat').hidden=false;$('lantern-history').hidden=false;if($('lantern-camera'))$('lantern-camera').hidden=false;button.disabled=false;
      interval=setInterval(update,200);roomStatus.textContent='';
    }catch(error){leave();button.disabled=false;roomStatus.textContent='연결 실패: '+(error.message||'인터넷 연결을 확인해 주세요.');}
  });
  $('lantern-chat-form').addEventListener('submit',event=>{
    event.preventDefault();const text=$('lantern-chat-input').value.trim();if(!shared||!text)return;
    if(Date.now()-lastSent<1000){chatStatus.textContent='잠시 후 다시 보내 주세요.';return;}
    lastSent=Date.now();const message={text:text.slice(0,40),time:lastSent,sequence:++sequence};
    shared.message=message;shared.messages=[...(Array.isArray(shared.messages)?shared.messages:[]),message].slice(-30);
    $('lantern-chat-input').value='';chatStatus.textContent='보냈어요!';update();
  });
  addEventListener('pagehide',leave);
})();
