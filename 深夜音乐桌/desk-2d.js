// 물건을 눌러 놀이를 선택합니다. 点击桌面物体进入互动。
const gameScreen=document.getElementById('game-screen');
const title=document.getElementById('game-title');
const content=document.getElementById('game-content');
document.querySelectorAll('[data-game]').forEach(button=>button.addEventListener('click',()=>openGame(button.dataset.game)));
document.getElementById('game-back').addEventListener('click',()=>{gameScreen.hidden=true});

function openGame(kind){
  gameScreen.hidden=false;
  if(kind==='wheel'){
    title.textContent='오늘의 가족 미션 · 今日家庭任务';
    content.innerHTML='<p>카드를 골라 주세요 · 请选择一张卡牌</p><div class="result" aria-live="polite">✦</div><div class="deck"></div>';
    const tasks=['함께 차 마시기 · 一起喝茶','서로의 하루 듣기 · 听听彼此的今天','서로 칭찬하기 · 互相夸奖','좋아하는 노래 듣기 · 一起听喜欢的歌','함께 산책하기 · 一起散步','추억 사진 보기 · 翻看旧照片'];
    for(let i=tasks.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[tasks[i],tasks[j]]=[tasks[j],tasks[i]];}
    tasks.forEach((task,i)=>{const button=document.createElement('button');button.textContent='✦';button.setAttribute('aria-label',`卡牌 ${i+1}`);button.addEventListener('click',()=>{content.querySelector('.result').textContent=task;});content.querySelector('.deck').append(button);});
  }else if(kind==='dice'){
    title.textContent='주사위 대결 · 骰子比大小';
    content.innerHTML='<p>두 사람이 번갈아 굴려요 · 两人轮流掷骰</p><div class="dice-pair"><button data-roll="0">⚀<small>玩家 1</small></button><button data-roll="1">⚀<small>玩家 2</small></button></div><p class="result"></p>';
    const rolls=[0,0];content.querySelectorAll('[data-roll]').forEach(button=>button.addEventListener('click',()=>{const i=Number(button.dataset.roll);rolls[i]=1+Math.floor(Math.random()*6);button.firstChild.textContent='⚀⚁⚂⚃⚄⚅'[rolls[i]-1];if(rolls.every(Boolean))content.querySelector('.result').textContent=rolls[0]===rolls[1]?'무승부 · 平局':`玩家 ${rolls[0]>rolls[1]?1:2} 获胜`; }));
  }else if(kind==='clean'){
    title.textContent='함께 정리하기 · 整理桌面';content.innerHTML='<p>종이 뭉치를 정리해요 · 整理桌上的纸团</p><button id="clean-paper">정리하기 · 整理</button><p class="result"></p>';
    document.getElementById('clean-paper').onclick=()=>{document.querySelectorAll('.paper').forEach(p=>p.hidden=true);content.querySelector('.result').textContent='정리 완료 · 整理完成';};
  }else{
    title.textContent='가족에게 한마디 · 家庭留言';content.innerHTML='<textarea placeholder="오늘도 고마워요 · 今天也谢谢你"></textarea><button id="show-note">확인 · 查看</button><p class="result"></p>';
    document.getElementById('show-note').onclick=()=>{content.querySelector('.result').textContent=content.querySelector('textarea').value;};
  }
}

// 사용자가 원할 때만 카메라를 켭니다. 仅在用户点击时请求摄像头权限。
document.getElementById('camera-toggle').addEventListener('click',async event=>{
  const status=document.getElementById('camera-status');
  try{const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});const video=document.getElementById('camera-video');video.srcObject=stream;await video.play();event.currentTarget.hidden=true;status.textContent='';}
  catch(error){status.textContent='카메라 권한을 확인해 주세요 · 请检查摄像头权限';}
});
