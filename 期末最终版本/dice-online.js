const el=id=>document.getElementById(id);
let party,me,guests=[],players=[],role=-1,rolling=false,timer,shakeOn=false,lastShake=0,shownCount=3;
el('join-button').onclick=async()=>{
  const room=el('room').value.trim().toLowerCase();
  if(!/^[a-z0-9_-]{1,16}$/.test(room)){el('connection').textContent='영문·숫자·_·- 1~16자 · 房间号请用 1–16 位英文、数字、下划线或连字符';return;}
  el('join-button').disabled=true;el('connection').textContent='연결 중 · 连接中…';
  try{
    ({p5party:party}=await import('https://esm.sh/p5.party@latest'));
    await party.connect('wss://demoserver.p5party.org','family-crystal-dice-v1',room);
    me=await party.loadMyShared({id:crypto.randomUUID(),joined:Date.now(),round:0,points:[],count:3,rolling:false});
    guests=party.loadGuestShareds();
    el('join').hidden=true;el('game').hidden=false;el('room-name').textContent=`방 · 房间 ${room}`;el('connection').textContent='연결됨 · 已连接';
    timer=setInterval(render,150);render();
  }catch(error){console.error(error);el('connection').textContent='연결 실패, 인터넷을 확인해 주세요 · 连接失败，请检查网络后重试';el('join-button').disabled=false;}
};
function render(){
  if(!me)return;
  players=[...guests].filter(p=>p.id&&Number.isFinite(p.joined)).sort((a,b)=>a.joined-b.joined||String(a.id).localeCompare(String(b.id)));
  role=players.findIndex(p=>p.id===me.id);
  el('presence').textContent=`${players.length} / 2 명 · 人在线`;
  if(role<0||role>1){el('roll').disabled=true;el('count').disabled=true;el('result').textContent=role>1?'방이 가득 찼어요 · 房间已满，请换一个房间号':'연결 확인 중 · 正在确认连接…';return;}
  const other=players[1-role],same=players.length===2&&players[0].round===players[1].round;
  const points=p=>Array.isArray(p?.points)?p.points:[];
  const both=same&&points(players[0]).length>0&&points(players[1]).length>0;
  const count=Number(players[0].count)||3;
  if(count!==shownCount&&!rolling){shownCount=count;el('count').value=String(count);window.resetDiceVisual?.();}
  el('count').disabled=role!==0||rolling||(players.length===2&&!same)||players.some(p=>p.rolling||points(p).length>0);
  el('scores').replaceChildren(...[0,1].map(i=>{const p=players[i],row=document.createElement('p'),values=points(p);row.textContent=`플레이어 · 玩家 ${i+1}${p?.id===me.id?'（나 · 我）':''}：${!p?'입장 대기 · 等待加入':values.length?values.join(' + ')+' = '+values.reduce((a,b)=>a+b,0):'굴리기 전 · 等待掷骰'}`;return row;}));
  el('roll').disabled=!window.canRoll();
  el('again').hidden=!(both||(other&&points(me).length&&other.round>me.round));
  if(!other)el('result').textContent=points(me).length?'가족을 기다려요 · 已掷骰，等待家人加入':'가족을 기다리며 먼저 굴려도 돼요 · 等待家人加入，也可以先掷骰';
  else if(!same)el('result').textContent=me.round>other.round?'상대방을 기다려요 · 等待对方准备下一局':'다음 판을 준비해 주세요 · 请准备下一局';
  else if(both){const a=points(me).reduce((x,y)=>x+y,0),b=points(other).reduce((x,y)=>x+y,0);el('result').textContent=a===b?'무승부! · 平局！':a>b?'이겼어요! · 你赢了！':'상대방 승리! · 对方获胜！';}
  else el('result').textContent=points(me).length?'상대방을 기다려요 · 等待对方掷骰':'주사위를 굴려요 · 可以掷骰了';
}
window.canRoll=()=>!!window.diceVisualReady&&!!me&&role>=0&&role<2&&players.length>=1&&(players.length===1||players[0].round===players[1].round)&&!(me.points||[]).length&&!rolling;
window.submitDice=points=>{if(!me)return;me.points=points;me.rolling=false;rolling=false;el('status').textContent='';render();};
el('count').onchange=()=>{if(role!==0||el('count').disabled)return;me.count=Number(el('count').value);shownCount=me.count;window.resetDiceVisual();render();};
el('roll').onclick=()=>{if(!window.canRoll())return;window.rollDiceVisual();rolling=true;me.rolling=true;render();};
// A drag starts inside the 3D canvas; the visual invokes this before moving the dice.
window.beginDiceDrag=()=>{rolling=true;me.rolling=true;render();};
el('again').onclick=()=>{if(!me||rolling)return;me.round+=1;me.points=[];window.resetDiceVisual();render();};
el('shake').onclick=async()=>{try{if(!window.DeviceMotionEvent)throw Error();if(typeof DeviceMotionEvent.requestPermission==='function'&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error();if(!shakeOn){window.addEventListener('devicemotion',e=>{const a=e.acceleration;if(a&&Math.hypot(a.x||0,a.y||0,a.z||0)>18&&performance.now()-lastShake>1800){lastShake=performance.now();el('roll').click();}});shakeOn=true;}el('status').textContent='흔들기 켜짐 · 手机摇晃已开启';}catch{el('status').textContent='센서를 허용하거나 버튼을 눌러 주세요 · 无法使用摇晃，请允许传感器或点击掷骰';}};
window.addEventListener('pagehide',()=>{clearInterval(timer);if(me)party.disconnect();});
