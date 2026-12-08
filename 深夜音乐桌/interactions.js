const descriptions={phone:['가족 연락','멀리 있는 가족과 연결해요. 이곳에는 방 코드와 메시지 기능을 넣을 수 있어요.'],wheel:['악마 룰렛','오늘 함께 할 작은 가족 미션을 정해요.'],dice:['주사위 대결','각자 자신의 주사위를 굴려 더 큰 숫자를 겨뤄요.'],clean:['함께 정리하기','휴대폰을 기울이거나 손짓으로 책상을 정리하는 협동 놀이예요.']};
const panel=document.getElementById('object-panel');
const loader=document.getElementById('intro-loading');
// 모델 로딩이 실패하면 안내를 가리지 않습니다. 模型加载失败时显示错误提示，不再一直遮挡画面。
const finishLoading=()=>{ if(window.__musicDeskModel||window.__musicDeskLoadError){setTimeout(()=>loader.classList.add('done'),850);return;} setTimeout(finishLoading,100); };
finishLoading();
// 只有带有游戏类型的按钮才绑定游戏，生态灯使用自己的点击处理。
document.querySelectorAll('.desk-object[data-object]').forEach(button=>button.addEventListener('click',()=>openGame(button.dataset.object)));
document.getElementById('close-panel').addEventListener('click',()=>panel.classList.remove('open'));

// 청소 상호작용: 종이 뭉치와 먼지 입자를 실제로 지웁니다.
// 清洁互动：真正移除纸团和灰尘粒子，而不只是显示说明文字。
let cleaned=false;
function cleanDesk(){
  if(cleaned)return;
  cleaned=true;
  const paper=window.__musicDeskModel?.getObjectByName('Crumpled_paper');
  if(paper){paper.visible=false;}
  panel.querySelector('h2').textContent='정리 완료 · 清洁完成';
  panel.querySelector('p').textContent='먼지와 종이 조각이 사라졌어요. 손을 흔들어 책상을 함께 정리했어요! · 灰尘和纸团已经消失。挥挥手一起整理桌面！';
}
window.addEventListener('deskgesture',event=>{if(event.detail==='wave')cleanDesk()});

// 물건을 누르면 각각의 놀이로 이동합니다. 点击桌上物体进入对应互动。
function openGame(kind){
  if(kind==='phone'){location.href='music-room/index.html';return;}
  if(kind==='clean'){location.href='clean-game.html';return;}
  if(kind==='dice'){location.href='dice-online.html';return;}
  const game=document.getElementById('game-screen'),title=document.getElementById('game-title'),body=document.getElementById('game-content');
  const views={
    dice:['주사위 대결','<p>차례대로 흔들거나 눌러 주사위를 굴려요<br>轮流摇晃手机或点击骰子，点数大的人获胜</p><div class="dice-pair"><button data-roll="1"><span class="die-face">⚀</span><small>선수 · 玩家 1</small></button><button data-roll="2"><span class="die-face">⚀</span><small>선수 · 玩家 2</small></button></div><p id="game-result" aria-live="polite">선수 1부터 시작해요 · 玩家 1 先掷</p><button id="enable-shake" type="button">흔들기 켜기 · 开启摇晃</button><p id="shake-status" class="shake-status">한 기기에서 번갈아 플레이 · 两人同一设备轮流玩</p>'],
    wheel:['오늘의 가족 미션','<div class="card-stage"><p class="card-hint">오른손 엄지와 검지를 모아 선택 · 왼손으로 숫자 8을 만들어 완료<br>卡牌从左向右依次亮起，右手捏合选牌；左手比“八”标记完成</p><div class="card-result" aria-live="polite"><span>✦</span><p>오늘의 카드를 골라 주세요<br>请选择今天的卡牌</p></div><div class="card-deck" aria-label="任务卡牌"></div><div class="hand-cursor" hidden>✦</div></div>'],
    phone:['가족에게 한마디','<p>가족에게 전할 말을 적어 보세요 · 写下想对家人说的话</p><textarea id="family-note" placeholder="오늘도 고마워요 · 今天也谢谢你"></textarea><button id="save-note">저장 · 保存</button><p id="note-result"></p>'],
    clean:['함께 정리하기','<p>손을 흔들거나 버튼을 눌러요 · 挥手或点击按钮整理桌面</p><button id="clean-now">정리하기 · 整理</button><p id="clean-result"></p>']
  };
  title.textContent=views[kind][0];body.innerHTML=views[kind][1];game.hidden=false;
  if(kind==='dice'){
    const rolls=[0,0],buttons=[...body.querySelectorAll('[data-roll]')];let turn=0,rolling=false,lastShake=0;
    function roll(i){
      if(rolling||i!==turn)return;
      rolling=true;const button=buttons[i],face=button.querySelector('.die-face');button.classList.add('rolling');
      let ticks=0;const animation=setInterval(()=>{face.textContent=['⚀','⚁','⚂','⚃','⚄','⚅'][Math.floor(Math.random()*6)];if(++ticks<12)return;
        clearInterval(animation);rolls[i]=1+Math.floor(Math.random()*6);face.textContent=['⚀','⚁','⚂','⚃','⚄','⚅'][rolls[i]-1];button.classList.remove('rolling');rolling=false;
        if(i===0){turn=1;body.querySelector('#game-result').textContent='선수 2 차례 · 轮到玩家 2';}
        else{turn=-1;body.querySelector('#game-result').textContent=rolls[0]===rolls[1]?'무승부 · 平局':`선수 ${rolls[0]>rolls[1]?1:2} 승리 · 玩家 ${rolls[0]>rolls[1]?1:2} 获胜`;}
      },75);
    }
    buttons.forEach((button,i)=>button.addEventListener('click',()=>roll(i)));
    const shakeButton=body.querySelector('#enable-shake'),status=body.querySelector('#shake-status');
    shakeButton.onclick=async()=>{
      if(!window.DeviceMotionEvent){status.textContent='이 기기는 흔들기를 지원하지 않아요 · 设备不支持摇晃，请点击骰子';return;}
      try{
        if(typeof DeviceMotionEvent.requestPermission==='function'&&await DeviceMotionEvent.requestPermission()!=='granted')throw new Error('denied');
        const shake=event=>{if(game.hidden||!body.contains(shakeButton)){window.removeEventListener('devicemotion',shake);return;}const a=event.acceleration;if(!a)return;const strength=Math.hypot(a.x||0,a.y||0,a.z||0),now=performance.now();if(strength>18&&now-lastShake>1800&&turn>=0){lastShake=now;roll(turn);}};
        window.addEventListener('devicemotion',shake);shakeButton.hidden=true;status.textContent='흔들어서 굴려요 · 摇晃手机掷骰';
      }catch(error){status.textContent='센서 권한이 필요해요 · 需要传感器权限，也可以点击骰子';}
    };
  }
  game.classList.toggle('card-game',kind==='wheel');
  if(kind==='wheel')setupCards(body);
  if(kind==='phone')body.querySelector('#save-note').onclick=()=>{body.querySelector('#note-result').textContent=body.querySelector('#family-note').value||'메시지를 적어 주세요 · 请先写下内容';};
  if(kind==='clean')body.querySelector('#clean-now').onclick=()=>{cleanDesk();body.querySelector('#clean-result').textContent='정리 완료 · 整理完成';};
}
document.getElementById('game-back').addEventListener('click',()=>{document.getElementById('game-screen').hidden=true;document.body.classList.remove('choosing-cards')});

// 손가락 위치와 집기 동작으로 카드를 고릅니다. 用食指位置与捏合动作选择卡牌。
function setupCards(body){
  document.body.classList.add('choosing-cards');
  const tasks=[['각자의 자리에서 함께 차 마시기','各自在家一起喝杯茶'],['서로의 하루를 들어주기','听听彼此今天的故事'],['가족에게 칭찬 한마디','对家人说一句赞美'],['좋아하는 노래 함께 듣기','一起听一首喜欢的歌'],['추억 사진을 서로 보내기','互相发送一张旧照片'],['가족에게 따뜻한 음성 메시지 보내기','给家人发一段温暖的语音'],['각자의 동네를 산책하며 풍경 나누기','各自在附近散步，分享看到的风景']];
  for(let i=tasks.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tasks[i],tasks[j]]=[tasks[j],tasks[i]]}
  const deck=body.querySelector('.card-deck'),result=body.querySelector('.card-result');
  tasks.forEach((task,i)=>{
    const card=document.createElement('button');card.className='task-card';card.type='button';card.setAttribute('aria-label',`${i+1}번 카드 · 第 ${i+1} 张牌`);card.innerHTML='<span>✦</span><small>OUR LITTLE MOMENT</small><span>✦</span>';
    card.addEventListener('click',()=>choose(card,task));deck.append(card);
  });
  let selected=false,scanIndex=0,rightFrames=0,rightReleased=0,armed=false,leftFrames=0,leftArmed=false;
  const cards=[...deck.querySelectorAll('.task-card')];
  function highlight(){cards.forEach((card,i)=>card.classList.toggle('hand-hover',!selected&&i===scanIndex));}
  highlight();
  const scanTimer=setInterval(()=>{
    if(!deck.isConnected||document.getElementById('game-screen').hidden||!document.body.classList.contains('choosing-cards')){clearInterval(scanTimer);return;}
    if(!selected){scanIndex=(scanIndex+1)%cards.length;highlight();}
  },800);
  function choose(card,task){
    if(selected)return;selected=true;clearInterval(scanTimer);highlight();card.classList.add('chosen');
    result.classList.add('revealed');result.setAttribute('role','button');result.tabIndex=0;
    result.setAttribute('aria-label','완료 표시 · 点击标记完成');
    result.innerHTML=`<span>오늘의 미션 · 今日任务</span><p>${task[0]}<br><small>${task[1]}</small></p><small class="completion-hint">왼손으로 8을 만들거나 카드를 눌러요 · 左手比“八”或点击卡片标记完成</small><span class="completion-check" aria-hidden="true">✓</span>`;
  }
  // 미션을 마치면 카드를 눌러 완료 표시. 完成任务后点击卡片显示对勾。
  function markCompleted(){if(!selected)return;result.classList.add('completed');result.setAttribute('aria-label','완료됨 · 已完成');const hint=result.querySelector('.completion-hint');if(hint)hint.textContent='완료했어요 · 已完成';}
  result.addEventListener('click',markCompleted);
  result.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();markCompleted();}});
  window.cardHandState=detail=>{
    if(!document.body.classList.contains('choosing-cards')||document.getElementById('game-screen').hidden)return;
    if(!selected){
      if(detail.rightPinch===false){rightReleased++;rightFrames=0;if(rightReleased>=2)armed=true;}
      else if(detail.rightPinch===true){rightReleased=0;rightFrames++;if(armed&&rightFrames>=3){armed=false;cards[scanIndex]?.click();}}
      else{rightFrames=rightReleased=0;armed=false;}
    }
    if(selected&&!result.classList.contains('completed')){
      if(!detail.leftEight){leftArmed=true;leftFrames=0;}
      else if(leftArmed&&++leftFrames>=4)markCompleted();
    }
  };
}
// 휴지통으로 카메라를 이동합니다. 将镜头移动到垃圾桶，不打开游戏。
document.getElementById('trash-button').addEventListener('click',()=>{
  const model=window.__musicDeskModel,view=window.__musicDeskView;
  if(!model||!view?.controls)return;
  const bin=model.getObjectByName('Paper_waste_bin')||model.getObjectByName('Paper waste bin')||model.getObjectByName('Open_wastebasket')||model.getObjectByName('Open wastebasket');
  if(!bin)return;
  // 바닥의 그룹 원점 대신 휴지통 모델의 중심을 바라봅니다.
  // 对准垃圾桶模型中心，而不是位于地面的组原点。
  const basket=model.getObjectByName('Open_wastebasket')||model.getObjectByName('Open wastebasket');
  const target=bin.getWorldPosition(view.controls.target.clone());
  if(basket?.geometry){
    basket.geometry.computeBoundingBox();
    if(basket.geometry.boundingBox)basket.localToWorld(basket.geometry.boundingBox.getCenter(target));
  }
  const offset=view.camera.position.clone().sub(view.controls.target).normalize().multiplyScalar(1.1);
  view.controls.target.copy(target);
  view.camera.position.copy(target).add(offset);
  view.controls.update();
});
document.getElementById('lantern-focus').addEventListener('click',()=>{
  const view=window.__musicDeskView,lamp=window.__livingLantern;
  if(!view?.controls||!lamp)return;
  const target=lamp.getWorldPosition(view.controls.target.clone());target.y+=.12;
  const offset=view.camera.position.clone().sub(view.controls.target).normalize().multiplyScalar(.75);
  view.controls.target.copy(target);view.camera.position.copy(target).add(offset);view.controls.update();
});

// 손목 이동에 맞춰 카메라와 초점을 함께 이동합니다. 用手腕移动来平移视角。
window.addEventListener('deskpan',event=>{
  if(document.body.classList.contains('choosing-cards'))return;
  const view=window.__musicDeskView;if(!view?.controls)return;
  const offset=view.camera.position.clone().sub(view.controls.target);
  const right=offset.clone().cross(view.camera.up).normalize();
  const delta=right.multiplyScalar(-event.detail.x*1.4).add(view.camera.up.clone().multiplyScalar(event.detail.y*1.4));
  view.camera.position.add(delta);view.controls.target.add(delta);view.controls.update();
});

// 마우스 드래그처럼 카메라를 중심점 주위로 회전합니다.
window.addEventListener('deskorbit',event=>{
  if(document.body.classList.contains('choosing-cards'))return;
  if(window.__deskMouseActive||performance.now()<(window.__deskMouseUntil||0))return;
  const view=window.__musicDeskView;if(!view?.controls)return;
  const {camera,controls}=view,offset=camera.position.clone().sub(controls.target);
  if(offset.lengthSq()<1e-8)return;
  const up=camera.up.clone().normalize();
  offset.applyAxisAngle(up,-event.detail.x*2);
  camera.position.copy(controls.target).add(offset);controls.update();
});

// 두 손 간격으로 3D 카메라 거리를 조절합니다.
// 用双手之间的距离调整 3D 镜头远近。
window.addEventListener('deskzoom',event=>{
  if(document.body.classList.contains('choosing-cards'))return;
  if(window.__deskMouseActive||performance.now()<(window.__deskMouseUntil||0))return;
  const view=window.__musicDeskView;
  if(!view?.controls)return;
  const {camera,controls}=view;
  const offset=camera.position.clone().sub(controls.target);
  const next=Math.max(controls.minDistance,Math.min(controls.maxDistance,offset.length()*(event.detail>0?.96:1.04)));
  offset.setLength(next);
  camera.position.copy(controls.target).add(offset);
  controls.update();
});

// The buttons are anchored to real GLB groups, not fixed screen coordinates.
// They follow the object whenever the user rotates, zooms, or resizes the 3D desk.
const bindings={phone:'Face-up_phone',wheel:'Horizontal_roulette_wheel',dice:'Ivory_D6'};
const paperHotspot=document.querySelector('.desk-object.clean');
if(paperHotspot)paperHotspot.style.display='none';
const floating={};
function followObjects(){
  const model=window.__musicDeskModel,view=window.__musicDeskView;
  if(!model||!view){requestAnimationFrame(followObjects);return;}
  const rect=view.renderer.domElement.getBoundingClientRect();
  const time=performance.now()*.001;
  Object.entries(bindings).forEach(([key,name])=>{
    const object=model.getObjectByName(name),button=document.querySelector(`.desk-object.${key}`);
    if(!object||!button)return;
    if(!floating[key])floating[key]={y:object.position.y,rotation:object.rotation.y};
    const hovered=button.matches(':hover');
    const lift=(hovered?.018:.009)*Math.sin(time*1.7+Object.keys(bindings).indexOf(key));
    object.position.y=floating[key].y+lift;
    if(key==='dice')object.rotation.y=floating[key].rotation+time*.22;
    if(key==='wheel')object.rotation.y=floating[key].rotation-time*.11;
    const point=object.getWorldPosition(object.position.clone()).project(view.camera);
    const visible=point.z>-1&&point.z<1;
    button.style.left=`${rect.left+((point.x+1)*.5*rect.width)-32}px`;
    button.style.top=`${rect.top+((-point.y+1)*.5*rect.height)-32}px`;
    button.style.width='64px';button.style.height='64px';button.style.display=visible?'block':'none';
  });
  // 휴지통의 실제 기하 크기를 화면에 투영합니다. 将垃圾桶模型的包围范围投影到屏幕。
  const basket=model.getObjectByName('Open_wastebasket')||model.getObjectByName('Open wastebasket');
  const hotspot=document.querySelector('.trash-hotspot');
  const bin=model.getObjectByName('Paper_waste_bin')||model.getObjectByName('Paper waste bin');
  if(bin&&hotspot){
    if(!floating.trash)floating.trash={y:bin.position.y};
    const target=floating.trash.y+(hotspot.matches(':hover')?.025:0);
    bin.position.y+=(target-bin.position.y)*.12;
    bin.updateMatrixWorld(true);
  }
  if(basket?.geometry && hotspot){
    if(!basket.geometry.boundingBox)basket.geometry.computeBoundingBox();
    const box=basket.geometry.boundingBox;
    if(box){
      const coords=[];
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const p=basket.position.clone().set(x,y,z);basket.localToWorld(p);p.project(view.camera);coords.push(p);
      }
      const xs=coords.map(p=>rect.left+(p.x+1)*rect.width/2),ys=coords.map(p=>rect.top+(1-p.y)*rect.height/2);
      const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(30,Math.max(...xs)-left),height=Math.max(30,Math.max(...ys)-top);
      hotspot.style.left=`${left}px`;hotspot.style.top=`${top}px`;hotspot.style.width=`${width}px`;hotspot.style.height=`${height}px`;
      hotspot.style.display=coords.some(p=>p.z>-1&&p.z<1)?'block':'none';
    }
  }
  requestAnimationFrame(followObjects);
}
followObjects();
