const { Engine, Bodies, Body, Composite } = Matter;
let engine, grains = [], active = false, last;
let waveFront = 0, waveSweep = false, wavePhase = 0;
let waveBaseOffset = 0, waveSettleFromOffset = 0, waveSettleStartedAt = -1;
let bubbles = [];
let wetHighLine = [], wetBandStartedAt = -10000, wasReceding = false;
let clearWave = false, clearStartedAt = 0, clearStartFront = 0;
let cleanWetStartedAt = -1;
let cargoCurrentY = -40;
let cargoHasEntered = false;
let cargoLeaving = false, cargoUpwardVelocity = 0, cargoExitX = null;
let bubbleNodes=[], rippleNodes=[], waterLayerNodes=[], sandTriangles=[];
let weatherMode='sunny', rainDrops=[], rainMarks=[];
let activeAmbientSound=null;
const ambientAudios={};
let memoRecord={id:'',mood:'',today:'',hobby:'',friend:'',date:'',timestamp:0,sticker:'',image:''};
let memoRecords=[],editingRecordId=null;
let memoBottleCurrentY=-110,memoBottleHasEntered=false,memoBottleLeaving=false,memoBottleUpwardVelocity=0,memoBottleKept=false,memoBottleKeptX=null;
let strokeLength = 0;
let grainCursor = 0;
const MAX_GRAINS = 10000;

function setup() {
  createCanvas(windowWidth, windowHeight); pixelDensity(1);
  engine = Engine.create(); engine.gravity.x = 0; engine.gravity.y = 0;
  for (let i=0;i<3200;i++) grains.push(newGrain(random(width),random(height*.3,height)));
  makeBubbles();
  makeBubbleNodes();
  makeWaterLayers();
  makeWaterRows();
  makeSandTriangles();
  makeRainDrops();
  const b=createButton('↓  Download PDF'); b.id('download-pdf'); b.position(width-140,18); b.mousePressed(downloadPDF);
  document.getElementById('clear-wave').addEventListener('click', startClearWave);
  setupMemoBottle();
  document.getElementById('weather-sunny').addEventListener('click',()=>setWeather('sunny'));
  document.getElementById('weather-rainy').addEventListener('click',()=>setWeather('rainy'));
  ambientAudios.ocean=document.getElementById('ocean-audio');
  ambientAudios.rain=document.getElementById('rain-audio');
  for(const button of document.querySelectorAll('.sound-button'))button.addEventListener('click',()=>toggleAmbientSound(button.dataset.sound,button));
  window.__sceneReady=true;
  if(window.hideLoadingWhenReady)window.hideLoadingWhenReady();
}

function newGrain(x,y) {
  const body=Bodies.circle(x,y,1,{isStatic:true}); Composite.add(engine.world,body);
  return {body,size:random(1.5,3.3),alpha:random(100,210),ink:false,fadeStart:null,bornAt:0};
}

function claimGrain(){
  const count=grains.length;
  for(let step=0;step<count;step++){
    const i=(grainCursor+step)%count;
    if(!grains[i].ink){grainCursor=(i+1)%count;return grains[i];}
  }
  // Expand in batches so a long note can use fresh particles without stopping.
  if(grains.length<MAX_GRAINS){
    const oldLength=grains.length, add=Math.min(500,MAX_GRAINS-oldLength);
    for(let i=0;i<add;i++)grains.push(newGrain(random(width),random(height*.3,height)));
    grainCursor=oldLength+1;
    return grains[oldLength];
  }
  // At the hard cap, reuse only the oldest mark to keep drawing responsive.
  let oldest=0;
  for(let i=1;i<grains.length;i++)if(grains[i].bornAt<grains[oldest].bornAt)oldest=i;
  grainCursor=(oldest+1)%grains.length;
  return grains[oldest];
}

function draw() {
  clear();
  updateWave(); updateBubbleMotion(); Engine.update(engine);
  drawSandTriangles(); drawWetSand(); drawWater();
  updateMemoBottle();
  drawWeatherEffects();
  updateGrains(); drawGrains();
}

function setupMemoBottle(){
  const editor=document.getElementById('memo-editor'),view=document.getElementById('memo-view'),bottle=document.getElementById('memo-bottle');
  const closeView=()=>{view.hidden=true;bottle.classList.remove('is-open');};
  const closeEditor=()=>{editor.hidden=true;};
  const stickers=['🌊','🐚','🫧','☀️','🌙','💌','✨','🌼','🩵','🐳'];
  const emptyRecord=()=>({id:'',mood:'',today:'',hobby:'',friend:'',date:'',timestamp:Date.now(),sticker:stickers[Math.floor(Math.random()*stickers.length)],image:''});
  const recordTime=value=>{const date=new Date(Number(value)||Date.now());return `${date.toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric'})} · ${date.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})}`;};
  const hasRecord=record=>[record.mood,record.today,record.hobby,record.friend,record.image].some(value=>String(value||'').trim());
  const saveRecords=()=>{
    try{localStorage.setItem('beach-wish-records',JSON.stringify(memoRecords));localStorage.removeItem('beach-wish-memo');}
    catch(_){/* Keep this session's records in memory if browser storage is full. */}
    renderReviewList();
  };
  const newId=()=>window.crypto&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try{
    const saved=localStorage.getItem('beach-wish-records')||localStorage.getItem('beach-wish-memo');
    if(saved){
      let parsed;try{parsed=JSON.parse(saved);}catch(_){parsed={today:saved};}
      const items=Array.isArray(parsed)?parsed:[parsed&&typeof parsed==='object'?parsed:{today:String(parsed||saved)}];
      memoRecords=items.filter(item=>item&&typeof item==='object').map(item=>({ ...emptyRecord(),...item,id:item.id||newId(),timestamp:Number(item.timestamp)||Date.now(),sticker:item.sticker||stickers[Math.floor(Math.random()*stickers.length)] }));
      if(!memoRecords.length&&typeof parsed==='string')memoRecords.push({...emptyRecord(),id:newId(),today:parsed});
    }
  }catch(_){/* Ignore malformed or unavailable local storage. */}
  const updateReviewVisibility=()=>{document.getElementById('memo-review').hidden=!memoRecords.length;};
  const renderReviewList=()=>{
    const list=document.getElementById('memo-review-list');if(!list)return;
    list.replaceChildren();updateReviewVisibility();
    if(!memoRecords.length){const empty=document.createElement('p');empty.className='review-empty';empty.textContent='还没有保存的漂流瓶记录。';list.append(empty);return;}
    [...memoRecords].sort((a,b)=>(Number(b.timestamp)||0)-(Number(a.timestamp)||0)).forEach(record=>{
      const button=document.createElement('button');button.type='button';button.className='review-record';
      const time=document.createElement('time');time.dateTime=new Date(Number(record.timestamp)||Date.now()).toISOString();time.textContent=recordTime(record.timestamp);
      const summary=document.createElement('span');summary.textContent=`${record.sticker||'💌'}  ${record.mood||''} ${record.today||record.hobby||record.friend||'一段心情'}`.trim();
      button.append(time,summary);
      if(record.image){const image=document.createElement('img');image.src=record.image;image.alt='';image.style.cssText='float:right;width:34px;height:34px;object-fit:cover;border-radius:3px;margin-left:8px';button.append(image);}
      button.addEventListener('click',()=>{document.getElementById('memo-review-panel').hidden=true;openRecord(record);});list.append(button);
    });
  };
  const positionPanel=panel=>{
    const box=bottle.getBoundingClientRect(),panelWidth=Math.min(350,window.innerWidth-28);
    panel.style.left=Math.max(16,Math.min(window.innerWidth-panelWidth-16,box.left+box.width/2-panelWidth/2))+'px';
    panel.style.top=Math.max(16,Math.min(window.innerHeight-panel.offsetHeight-16,box.bottom+10))+'px';
  };
  const setImagePreview=src=>{
    const preview=document.getElementById('memo-photo-preview');preview.hidden=!src;preview.src=src||'';
    document.getElementById('memo-photo-remove').hidden=!src;
  };
  const openEditor=(record=null)=>{
    closeView();
    memoRecord=record?{...record}:{...emptyRecord()};editingRecordId=record?.id||null;
    const time=document.getElementById('memo-time');time.textContent=recordTime(memoRecord.timestamp);time.dateTime=new Date(Number(memoRecord.timestamp)||Date.now()).toISOString();
    document.getElementById('memo-today').value=memoRecord.today||'';
    document.getElementById('memo-hobby').value=memoRecord.hobby||'';
    document.getElementById('memo-friend').value=memoRecord.friend||'';
    document.querySelectorAll('#record-moods button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mood===memoRecord.mood)));
    document.getElementById('memo-view-sticker').textContent=memoRecord.sticker||'';
    setImagePreview(memoRecord.image||'');
    document.getElementById('memo-remove').hidden=!record;editor.hidden=false;positionPanel(editor);
  };
  const openRecord=record=>{
    memoRecord=record?{...record}:{...memoRecord};
    editor.hidden=true;
    const content=document.getElementById('memo-content');content.replaceChildren();
    const entries=[['오늘 기분',memoRecord.mood],['오늘은 무엇을 했나요?',memoRecord.today],['요즘 좋아하는 것은?',memoRecord.hobby],['멀리 있는 친구에게',memoRecord.friend]];
    entries.filter(([,value])=>String(value||'').trim()).forEach(([label,value])=>{
      const row=document.createElement('div');row.className='record-entry';
      const heading=document.createElement('strong');heading.textContent=label;
      const paragraph=document.createElement('p');paragraph.textContent=value;
      row.append(heading,paragraph);content.append(row);
    });
    if(memoRecord.image){const row=document.createElement('div');row.className='record-entry';const heading=document.createElement('strong');heading.textContent='사진';const image=document.createElement('img');image.src=memoRecord.image;image.alt='漂流瓶记录中的图片';row.append(heading,image);content.append(row);}
    document.getElementById('memo-view-sticker').textContent=memoRecord.sticker||'';
    const time=document.getElementById('memo-view-time');time.textContent=recordTime(memoRecord.timestamp);time.dateTime=new Date(Number(memoRecord.timestamp)||Date.now()).toISOString();
    document.getElementById('memo-date-intro').textContent='오늘의 마음과 순간을 담았어요.';
    view.hidden=false;positionPanel(view);
  };
  renderReviewList();
  document.querySelectorAll('#record-moods button').forEach(button=>button.addEventListener('click',()=>{
    memoRecord.mood=button.dataset.mood;
    document.querySelectorAll('#record-moods button').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  }));
  document.getElementById('memo-photo-input').addEventListener('change',event=>{
    const file=event.target.files&&event.target.files[0];if(!file)return;
    const url=URL.createObjectURL(file),image=new Image();
    image.onload=()=>{const max=720,scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);memoRecord.image=canvas.toDataURL('image/jpeg',.68);setImagePreview(memoRecord.image);URL.revokeObjectURL(url);};
    image.onerror=()=>URL.revokeObjectURL(url);image.src=url;
  });
  document.getElementById('memo-photo-remove').addEventListener('click',()=>{memoRecord.image='';setImagePreview('');document.getElementById('memo-photo-input').value='';});
  document.getElementById('memo-cancel').addEventListener('click',closeEditor);
  document.getElementById('memo-save').addEventListener('click',()=>{
    memoRecord.date=recordTime(memoRecord.timestamp);
    memoRecord.today=document.getElementById('memo-today').value.trim();
    memoRecord.hobby=document.getElementById('memo-hobby').value.trim();
    memoRecord.friend=document.getElementById('memo-friend').value.trim();
    if(!hasRecord(memoRecord))return;
    if(!memoRecord.id)memoRecord.id=newId();
    if(editingRecordId){const index=memoRecords.findIndex(record=>record.id===editingRecordId);if(index>=0)memoRecords[index]={...memoRecord};else memoRecords.push({...memoRecord});}
    else memoRecords.push({...memoRecord});
    saveRecords();editingRecordId=memoRecord.id;closeEditor();openRecord(memoRecord);
  });
  document.getElementById('memo-remove').addEventListener('click',()=>{
    if(editingRecordId)memoRecords=memoRecords.filter(record=>record.id!==editingRecordId);
    saveRecords();editingRecordId=null;memoRecord={...emptyRecord(),id:''};
    closeEditor();closeView();
  });
  document.getElementById('memo-review').addEventListener('click',()=>{const panel=document.getElementById('memo-review-panel');panel.hidden=!panel.hidden;});
  document.addEventListener('pointerdown',event=>{const panel=document.getElementById('memo-review-panel');if(!panel.hidden&&!panel.contains(event.target)&&event.target.id!=='memo-review')panel.hidden=true;});
  const activateBottle=()=>{
    memoBottleKept=true;memoBottleHasEntered=true;
    if(!memoBottleLeaving)memoBottleUpwardVelocity=-.04;
    memoBottleLeaving=true;
    memoBottleCurrentY=constrain(memoBottleCurrentY,54,height-54);
    memoBottleKeptX=width*.72+sin(millis()*.0011)*Math.min(width*.025,16);
    document.getElementById('memo-review-panel').hidden=true;
    bottle.classList.add('is-open');openEditor();
  };
  bottle.addEventListener('pointerenter',()=>bottle.classList.add('is-touched'));
  bottle.addEventListener('pointerleave',()=>bottle.classList.remove('is-touched'));
  bottle.addEventListener('focus',()=>bottle.classList.add('is-touched'));
  bottle.addEventListener('blur',()=>bottle.classList.remove('is-touched'));
  bottle.addEventListener('click',activateBottle);
  bottle.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();activateBottle();}});
  document.getElementById('memo-view-close').addEventListener('click',closeView);
  document.getElementById('memo-edit').addEventListener('click',()=>openEditor(memoRecord));
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeEditor();closeView();document.getElementById('memo-review-panel').hidden=true;}});
}

function updateMemoBottle(){
  const bottle=document.getElementById('memo-bottle');
  if(!bottle)return;
  if(!clearWave&&!memoBottleHasEntered&&!memoBottleKept){bottle.style.display='none';return;}
  const elapsed=millis()-clearStartedAt,retreatStarts=3650,x=memoBottleKept&&memoBottleKeptX!==null?memoBottleKeptX:width*.72+sin(millis()*.0011)*Math.min(width*.025,16);
  if(clearWave&&!memoBottleHasEntered&&!memoBottleKept){memoBottleHasEntered=true;memoBottleLeaving=false;memoBottleCurrentY=-115;memoBottleUpwardVelocity=0;}
  if(memoBottleKept&&!memoBottleHasEntered)memoBottleHasEntered=true;
  if(!memoBottleHasEntered){bottle.style.display='none';return;}
  const targetY=Math.min(height*.52,Math.max(42,shoreY(x)-58));
  if(memoBottleKept){
    memoBottleLeaving=true;
    const dt=Math.min(deltaTime,50);
    memoBottleUpwardVelocity+=(0-memoBottleUpwardVelocity)*(1-Math.exp(-dt/900));
    memoBottleCurrentY+=memoBottleUpwardVelocity*dt;
    memoBottleCurrentY=Math.max(memoBottleCurrentY,54);
  }else if(clearWave&&elapsed<retreatStarts){
    const follow=1-Math.exp(-Math.min(deltaTime,50)/560);
    memoBottleCurrentY+=(targetY-memoBottleCurrentY)*follow;
  }else{
    if(!memoBottleLeaving){memoBottleLeaving=true;memoBottleUpwardVelocity=-Math.max(.09,(memoBottleCurrentY+70)/1800*.52);}
    const dt=Math.min(deltaTime,50);
    memoBottleUpwardVelocity-=.00007*dt;memoBottleCurrentY+=memoBottleUpwardVelocity*dt;
  }
  if(memoBottleLeaving&&memoBottleCurrentY<-125&&!memoBottleKept){memoBottleHasEntered=false;memoBottleLeaving=false;memoBottleCurrentY=-115;memoBottleUpwardVelocity=0;bottle.style.display='none';return;}
  bottle.style.display='inline';bottle.style.pointerEvents=memoBottleLeaving?'none':'all';
  const tilt=-8+sin(millis()*.0009)*1.2;
  bottle.setAttribute('transform',`translate(${x} ${memoBottleCurrentY}) rotate(${tilt}) scale(.4 .48)`);
  bottle.setAttribute('aria-label',hasMemoRecord()?'열어서 오늘의 기록 보기':'열어서 오늘의 기록 남기기');
}

function hasMemoRecord(){return Object.values(memoRecord).some(value=>String(value||'').trim());}

function setWeather(mode){
  weatherMode=mode;
  document.body.classList.toggle('weather-rainy',mode==='rainy');
  document.getElementById('weather-sunny').setAttribute('aria-pressed',mode==='sunny');
  document.getElementById('weather-rainy').setAttribute('aria-pressed',mode==='rainy');
}

function toggleAmbientSound(kind,button){
  const audio=ambientAudios[kind];
  if(!audio)return;
  if(activeAmbientSound===kind){
    audio.pause();
    activeAmbientSound=null;
    button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label',kind==='ocean'?'播放海浪声':'播放雨声');
    return;
  }
  for(const otherButton of document.querySelectorAll('.sound-button'))otherButton.setAttribute('aria-pressed','false');
  for(const otherAudio of Object.values(ambientAudios))otherAudio.pause();
  activeAmbientSound=kind;
  audio.volume=kind==='ocean'?.16:.12;
  button.setAttribute('aria-pressed','true');
  button.setAttribute('aria-label',kind==='ocean'?'关闭海浪声':'关闭雨声');
  audio.play().catch(()=>{
    activeAmbientSound=null;
    button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label',kind==='ocean'?'播放海浪声':'播放雨声');
  });
}

function makeRainDrops(){
  rainDrops=[];
  for(let i=0;i<64;i++)rainDrops.push({x:random(width),y:random(-height,height),length:random(7,15),speed:random(3.4,7.2),slant:random(-1.8,1.8),depth:random(12,Math.max(28,height*.22))});
}

function drawWeatherEffects(){
  const now=millis();
  if(weatherMode==='rainy'){
    stroke(82,112,124,52);strokeWeight(.8);strokeCap(ROUND);
    for(const drop of rainDrops){
      line(drop.x,drop.y,drop.x+drop.slant,drop.y+drop.length);
      drop.y+=drop.speed;
      if(drop.y+drop.length>=shoreY(drop.x)+drop.depth){
        rainMarks.push({x:drop.x+random(-2,2),y:shoreY(drop.x)+drop.depth,size:random(2.5,5.5),bornAt:now,duration:random(6500,10500)});
        if(rainMarks.length>420)rainMarks.splice(0,rainMarks.length-420);
        drop.x=random(width);drop.y=random(-90,-12);drop.length=random(7,15);drop.speed=random(3.4,7.2);drop.slant=random(-1.8,1.8);drop.depth=random(12,Math.max(28,height*.22));
      }
    }
  }
  noStroke();
  for(let i=rainMarks.length-1;i>=0;i--){
    const mark=rainMarks[i],age=now-mark.bornAt,life=constrain(1-age/mark.duration,0,1);
    if(life<=0){rainMarks.splice(i,1);continue;}
    fill(73,62,48,34*life);ellipse(mark.x,mark.y,mark.size*1.45,mark.size*.82);
    fill(52,72,68,20*life);ellipse(mark.x-.3,mark.y-.3,mark.size*.48,mark.size*.32);
  }
}

function makeSandTriangles(){
  sandTriangles=[];
  const count=Math.max(55,Math.round(width*height/11500));
  for(let i=0;i<count;i++){
    const x=random(8,width-8), y=random(height*.38,height-8);
    sandTriangles.push({x,y,size:random(2.2,5.2),angle:random(TWO_PI),tone:random(3)});
  }
}

function drawSandTriangles(){
  noStroke();
  for(const grain of sandTriangles){
    if(grain.y<shoreY(grain.x)+36)continue;
    const shade=grain.tone<1?color(120,94,64,19):grain.tone<2?color(255,238,193,24):color(157,122,77,17);
    fill(shade);
    const a=grain.angle,s=grain.size;
    triangle(
      grain.x+cos(a)*s,grain.y+sin(a)*s,
      grain.x+cos(a+2.1)*s*.72,grain.y+sin(a+2.1)*s*.72,
      grain.x+cos(a+4.2)*s*.72,grain.y+sin(a+4.2)*s*.72
    );
  }
}

function updateWave() {
  // 海岸线像真实潮水一样平滑涨落，沙滩始终留在浪线下方。
  waveSweep=true;
  wavePhase=millis()*.00048;
  const normalFront=height*(.30+sin(wavePhase)*.085);
  if(waveSettleStartedAt>=0){
    const settle=easeInOut((millis()-waveSettleStartedAt)/1400);
    waveBaseOffset=lerp(waveSettleFromOffset,0,settle);
    if(settle>=1){waveBaseOffset=0;waveSettleStartedAt=-1;}
  }
  waveFront=normalFront+waveBaseOffset;
  if(clearWave) {
    const elapsed=millis()-clearStartedAt, approach=3000, hold=650, retreat=2100;
    if(elapsed<approach) waveFront=lerp(clearStartFront,height+100,easeInOut(elapsed/approach));
    else if(elapsed<approach+hold) waveFront=height+100;
    else if(elapsed<approach+hold+retreat) waveFront=lerp(height+100,clearStartFront,easeInOut((elapsed-approach-hold)/retreat));
    else {
      waveFront=clearStartFront;
      waveBaseOffset=clearStartFront-normalFront;
      waveSettleFromOffset=waveBaseOffset;
      waveSettleStartedAt=millis();
      clearWave=false; cleanWetStartedAt=millis(); wetHighLine=[]; wasReceding=false;
    }
  }
  const receding=Math.cos(wavePhase)<0;
  if(receding&&!wasReceding) {
    wetBandStartedAt=millis();
    wetHighLine=[];
    for(let x=0;x<=width;x+=8) wetHighLine.push({x,y:shoreY(x)});
  }
  wasReceding=receding;
}

function drawWetSand() {
  if(clearWave){
    const elapsed=millis()-clearStartedAt, retreatStarts=3650;
    if(elapsed>=retreatStarts)drawWetArea(62);
    return;
  }
  if(cleanWetStartedAt>=0){
    const elapsed=millis()-cleanWetStartedAt, duration=3000, hold=250;
    if(elapsed<duration){
      const fade=constrain(1-Math.max(0,elapsed-hold)/(duration-hold),0,1);
      drawWetArea(62*fade);
      return;
    }
    cleanWetStartedAt=-1;
    wetHighLine=[];
    wetBandStartedAt=-10000;
  }
  const elapsed=millis()-wetBandStartedAt;
  const delay=300, fadeIn=1150, hold=1700, fadeOut=5200;
  if(elapsed<delay||elapsed>delay+fadeIn+hold+fadeOut||wetHighLine.length<2) return;
  const appear=constrain((elapsed-delay)/fadeIn,0,1);
  const fade=elapsed>delay+fadeIn+hold?constrain(1-(elapsed-delay-fadeIn-hold)/fadeOut,0,1):1;
  const alpha=78*appear*fade;
  // 连续的湿沙带跟着整条浪线展开，退潮后延迟显现并渐淡。
  noStroke(); fill(78,65,50,alpha); beginShape();
  for(let i=0;i<wetHighLine.length;i++) {
    const x=wetHighLine[i].x;
    vertex(x,shoreY(x)+13);
  }
  for(let i=wetHighLine.length-1;i>=0;i--) {
    const point=wetHighLine[i], lower=Math.max(shoreY(point.x)+23,point.y+52);
    vertex(point.x,lower);
  }
  endShape(CLOSE);
}

function drawWetArea(alpha){
  noStroke();fill(78,65,50,alpha);beginShape();
  for(let x=0;x<=width;x+=8)vertex(x,shoreY(x)+15);
  vertex(width,height);vertex(0,height);endShape(CLOSE);
}

function drawWater() {
  // Water and foam stay as crisp SVG shapes; the p5 canvas remains transparent for sand writing.
  const svg=document.getElementById('water-vector');svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  document.getElementById('bubble-vector').setAttribute('viewBox',`0 0 ${width} ${height}`);
  const path=wavePath(0), foam=wavePath(3), edge=wavePath(6);
  let waterPath=`M -8 0 H ${width+8} V ${shoreY(width+8)}`;
  for(let x=width+8;x>=-8;x-=3)waterPath+=` L ${x} ${shoreY(x)}`;
  waterPath+=' Z';
  document.getElementById('water-fill').setAttribute('d',waterPath);
  const layerOffsets=[-190,-152,-114,-76,-38,0];
  waterLayerNodes.forEach((layer,i)=>layer.setAttribute('d',waterBandPath(layerOffsets[i],layerOffsets[i+1])));
  // Parallel wave rows repeat the shoreline rhythm; each row fades more into the sea.
  rippleNodes.forEach((row,i)=>{
    row.setAttribute('d',wavePath(-31-i*29));
    row.setAttribute('opacity',Math.max(.045,.34-i*.048));
  });
  // High resolution SVG strokes keep the water and foam crisp at any display size.
  const shadow=document.getElementById('foam-shadow'), middle=document.getElementById('foam-middle'), outline=document.getElementById('foam-edge');
  for(const el of [shadow,middle,outline]){el.setAttribute('fill','none');el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');}
  shadow.setAttribute('d',path);shadow.setAttribute('stroke','#e9fbf4');shadow.setAttribute('stroke-width',42);shadow.setAttribute('opacity','.56');
  middle.setAttribute('d',foam);middle.setAttribute('stroke','#ffffff');middle.setAttribute('stroke-width',27);middle.setAttribute('opacity','.94');
  outline.setAttribute('d',edge);outline.setAttribute('stroke','#ffffff');outline.setAttribute('stroke-width',13);outline.setAttribute('opacity','1');
  for(let i=0;i<bubbles.length;i++){
    const b=bubbles[i],el=bubbleNodes[i],p=b.body.position;
    el.setAttribute('cx',p.x);el.setAttribute('cy',p.y);el.setAttribute('r',b.size/2);
    el.setAttribute('opacity',p.y>3&&p.y<shoreY(p.x)-3?b.alpha/255:0);
  }
  const cargo=document.getElementById('wave-cargo');
  let cargoX=width*.55+sin(wavePhase*.75)*Math.min(width*.11,80);
  if(cargoLeaving&&cargoExitX!==null)cargoX=cargoExitX;
  const elapsed=millis()-clearStartedAt, retreatStarts=3650;
  const bob=sin(millis()*.0018)*2.2;
  const maxBuoyY=Math.max(30,shoreY(cargoX)-48);
  const waveTarget=Math.min(maxBuoyY,Math.max(30,Math.min(shoreY(cargoX)-48,height*.5)+bob));
  // Let the wave carry the buoy in, then ease it to a steady spot in the water.
  const settleTarget=Math.min(maxBuoyY,Math.max(30,Math.min(shoreY(cargoX)*.52,height*.5)+bob));
  let cargoOpacity=cargoHasEntered?1:0;
  if(clearWave){
    if(!cargoHasEntered){
      cargoHasEntered=true;
      cargoLeaving=false;
      cargoUpwardVelocity=0;
      cargoExitX=null;
      cargoOpacity=constrain(elapsed/650,0,1);
    }
    if(elapsed<retreatStarts){
      const follow=1-Math.exp(-Math.min(deltaTime,50)/520);
      cargoCurrentY+=(waveTarget-cargoCurrentY)*follow;
    }else{
      if(!cargoLeaving){
        cargoLeaving=true;
        cargoExitX=cargoX;
        cargoUpwardVelocity=-Math.max(.09,(cargoCurrentY+58)/1800*.52);
      }
      const dt=Math.min(deltaTime,50);
      cargoUpwardVelocity-=.00007*dt;
      cargoCurrentY+=cargoUpwardVelocity*dt;
    }
  }else if(cargoHasEntered){
    if(cargoLeaving){
      const dt=Math.min(deltaTime,50);
      cargoUpwardVelocity-=.00007*dt;
      cargoCurrentY+=cargoUpwardVelocity*dt;
    }else{
      const follow=1-Math.exp(-Math.min(deltaTime,50)/520);
      cargoCurrentY+=(settleTarget-cargoCurrentY)*follow;
    }
  }
  if(!cargoLeaving)cargoCurrentY=Math.min(cargoCurrentY,maxBuoyY);
  if(cargoLeaving&&cargoCurrentY<-48){
    cargoHasEntered=false;
    cargoLeaving=false;
    cargoUpwardVelocity=0;
    cargoExitX=null;
    cargoCurrentY=-40;
    cargoOpacity=0;
  }
  const cargoY=cargoHasEntered?cargoCurrentY:-40;
  cargo.setAttribute('transform',`translate(${cargoX} ${cargoY})`);
  cargo.setAttribute('opacity',cargoOpacity);

}

function makeWaterLayers(){
  const group=document.getElementById('water-layers');group.replaceChildren();waterLayerNodes=[];
  const colors=['#2b879b','#328fa2','#3b9bad','#4aabba','#63bac4'];
  for(const color of colors){
    const band=document.createElementNS('http://www.w3.org/2000/svg','path');
    band.setAttribute('fill',color);
    group.appendChild(band);waterLayerNodes.push(band);
  }
}

function waterBandPath(upperOffset,lowerOffset){
  let d=`M -8 ${shoreY(-8)+upperOffset}`;
  for(let x=-8;x<=width+8;x+=8)d+=` L ${x} ${shoreY(x)+upperOffset}`;
  for(let x=width+8;x>=-8;x-=8)d+=` L ${x} ${shoreY(x)+lowerOffset}`;
  return d+' Z';
}

function makeWaterRows(){
  const group=document.getElementById('water-ripples');group.replaceChildren();rippleNodes=[];
  for(let i=0;i<7;i++){
    const row=document.createElementNS('http://www.w3.org/2000/svg','path');
    row.setAttribute('fill','none');row.setAttribute('stroke',i<2?'#f0ffff':'#b8eef1');
    row.setAttribute('stroke-width',i<2?'8':'5');row.setAttribute('stroke-linecap','round');
    row.setAttribute('stroke-linejoin','round');row.setAttribute('vector-effect','non-scaling-stroke');
    group.appendChild(row);rippleNodes.push(row);
  }
}

function wavePath(offset=0){
  let d=`M -8 ${shoreY(-8)+offset}`;
  for(let x=0;x<=width+8;x+=3)d+=` L ${x} ${shoreY(x)+offset}`;
  return d;
}

function shoreY(x) {
  return waveFront+sin(x*.019+wavePhase*2)*18+sin(x*.052-wavePhase*1.3)*7+sin(x*.11+wavePhase)*2.5;
}

function makeBubbles() {
  for(const b of bubbles)Composite.remove(engine.world,b.body);
  bubbles=[];
  const columns=Math.max(7,Math.ceil(width/82));
  const spacing=width/columns;
  for(let col=0;col<columns;col++) {
    const anchor=(col+.5)*spacing;
    const clusterSize=Math.floor(random(2,5));
    for(let i=0;i<clusterSize;i++){
      const x=constrain(anchor+random(-spacing*.28,spacing*.28),8,width-8);
      const size=random(8,15),offset=random(14,74),speed=random(.25,.65),phase=random(TWO_PI);
      const body=Bodies.circle(x,Math.max(5,height*.3-offset+random(-16,16)),size/2,{
        density:.00035,friction:0,frictionAir:.035,restitution:.86
      });
      Composite.add(engine.world,body);
      bubbles.push({anchor:x,offset,size,speed,phase,wobble:random(2,6),alpha:random(85,130),drift:random(5,16),body});
    }
    const smallCount=floor(random(11,18));
    for(let i=0;i<smallCount;i++){
      const x=constrain(anchor+random(-spacing*.42,spacing*.42),5,width-5);
      const size=random(2.8,6.2),offset=random(10,78),speed=random(.4,1),phase=random(TWO_PI);
      const body=Bodies.circle(x,Math.max(4,height*.3-offset+random(-16,16)),size/2,{
        density:.0003,friction:0,frictionAir:.04,restitution:.9
      });
      Composite.add(engine.world,body);
      bubbles.push({anchor:x,offset,size,speed,phase,wobble:random(2,7),alpha:random(70,115),drift:random(7,20),body});
    }
  }
}

function updateBubbleMotion(){
  const time=millis()*.001;
  for(const b of bubbles){
    const body=b.body,p=body.position;
    const targetX=constrain(b.anchor+b.drift*sin(time*b.speed+b.phase),b.size/2+2,width-b.size/2-2);
    if(clearWave){
      // Keep each bubble at its original offset from the wave as the whole wave moves.
      const elapsed=millis()-clearStartedAt, approach=3000, hold=650, retreat=2100;
      const travel=height+100-clearStartFront;
      let waveShift;
      if(elapsed<approach)waveShift=travel*easeInOut(elapsed/approach);
      else if(elapsed<approach+hold)waveShift=travel;
      else waveShift=travel*(1-easeInOut((elapsed-approach-hold)/retreat));
      const cleanX=b.cleanStartX;
      const cleanY=b.cleanStartY+waveShift;
      Body.setVelocity(body,{
        x:constrain(cleanX-p.x,-6,6),
        y:constrain(cleanY-p.y,-6,6)
      });
      continue;
    }
    const targetY=shoreY(targetX)-b.offset+sin(time*b.speed*1.7+b.phase)*b.wobble;
    const vx=constrain(body.velocity.x*.965+(targetX-p.x)*.0025,-.32,.32);
    const vy=constrain(body.velocity.y*.965+(targetY-p.y)*.0025,-.32,.32);
    Body.setVelocity(body,{x:vx,y:vy});
    const radius=b.size/2;
    if(p.x<radius+1||p.x>width-radius-1){
      Body.setPosition(body,{x:constrain(p.x,radius+1,width-radius-1),y:p.y});
      Body.setVelocity(body,{x:-body.velocity.x*.45,y:body.velocity.y});
    }
    const maxY=shoreY(p.x)-radius-2;
    if(p.y<radius+1||p.y>maxY){
      Body.setPosition(body,{x:p.x,y:constrain(p.y,radius+1,maxY)});
      Body.setVelocity(body,{x:body.velocity.x,y:-body.velocity.y*.35});
    }
  }
}

function makeBubbleNodes(){
  const group=document.getElementById('wave-bubbles');group.replaceChildren();bubbleNodes=[];
  for(const b of bubbles){const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('fill','none');c.setAttribute('stroke',b.size>8?'#f7ffff':'#e9ffff');c.setAttribute('stroke-width',b.size>8?'1.45':'1.05');c.setAttribute('vector-effect','non-scaling-stroke');group.appendChild(c);bubbleNodes.push(c);}
}

function drawBubbles() {
  // Bubbles are SVG circles updated by drawWater, so their outlines remain sharp.
}

function updateGrains() {
  // 停笔后先保留片刻，再自然变浅；浪线经过时会更快冲淡。
  for(const g of grains) if(g.ink) {
    if(clearWave && millis()-clearStartedAt>3000) g.alpha=0;
    if(!active && g.fadeStart!==null) {
      const progress=constrain((millis()-g.fadeStart-9000)/36000,0,1);
      g.alpha=Math.min(g.alpha,255*(1-progress));
    }
    if(g.body.position.y<shoreY(g.body.position.x)+22) g.alpha-=.45;
    if(g.alpha<=0) { g.ink=false; g.alpha=random(100,210); g.fadeStart=null; }
  }
}

function easeInOut(t){t=constrain(t,0,1);return t*t*(3-2*t);}
function startClearWave(){
  if(clearWave)return;
  clearWave=true;clearStartedAt=millis();clearStartFront=waveFront;
  if(!memoBottleKept){memoBottleHasEntered=false;memoBottleLeaving=false;memoBottleCurrentY=-115;memoBottleUpwardVelocity=0;}
  if(!cargoHasEntered)cargoCurrentY=-40;
  for(const b of bubbles){b.cleanStartX=b.body.position.x;b.cleanStartY=b.body.position.y;}
  cleanWetStartedAt=-1;
  active=false;finishDrawing();wetHighLine=[];
  for(const g of grains)if(g.ink)g.fadeStart=null;
}

function drawGrains() {
  noStroke();
  const ctx=drawingContext;
  if(weatherMode==='rainy'){
    ctx.save();
    ctx.shadowColor='rgba(83,72,59,.38)';
    ctx.shadowBlur=2.2;
  }
  for(const g of grains) {
    const p=g.body.position;
    if(!g.ink || p.y<shoreY(p.x)+24) continue;
    fill(151,128,101,g.alpha); circle(p.x,p.y,g.size);
  }
  if(weatherMode==='rainy')ctx.restore();
}

function stamp(x,y,thickness=2.8) {
  // 水面和浪花区域不可写，字只能落在当前浪线下方的干沙上。
  // 白色泡沫以下的湿沙也能写；只排除浪花本身。
  if(y<shoreY(x)+24) return;
  for(let i=0;i<3;i++) {
    const g=claimGrain();
    g.ink=true; g.alpha=228; g.size=random(thickness*.68,thickness); g.fadeStart=null;g.bornAt=millis();
    Body.setPosition(g.body,{x:x+random(-1.8,1.8),y:y+random(-1.8,1.8)});
  }
}
function down(x,y) {
  if(y<58&&x>width-190)return;
  active=true;
  for(const g of grains) if(g.ink) g.fadeStart=null;
  last={x,y};strokeLength=0;stamp(x,y,2.8);
}
function move(x,y) {
  if(!active)return;
  const d=dist(last.x,last.y,x,y), n=max(1,floor(d/2));
  for(let i=1;i<=n;i++) {
    strokeLength+=d/n;
    const thickness=lerp(2.8,1.05,constrain(strokeLength/150,0,1));
    stamp(lerp(last.x,x,i/n),lerp(last.y,y,i/n),thickness);
  }
  last={x,y};
}
function mousePressed(){down(mouseX,mouseY);return false;}
function mouseDragged(){move(mouseX,mouseY);return false;}
function finishDrawing(){active=false;const endedAt=millis();for(const g of grains)if(g.ink&&g.fadeStart===null)g.fadeStart=endedAt;}
function mouseReleased(){finishDrawing();return false;}
function touchStarted(){down(touchX,touchY);return false;}
function touchMoved(){move(touchX,touchY);return false;}
function touchEnded(){finishDrawing();return false;}

async function downloadPDF() {
  const {jsPDF}=window.jspdf;
  const pdf=new jsPDF({orientation:width>height?'landscape':'portrait',unit:'px',format:[width,height]});
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d'), bg=document.getElementById('beach-illustration');
  const scale=Math.max(width/bg.naturalWidth,height/bg.naturalHeight), w=bg.naturalWidth*scale, h=bg.naturalHeight*scale;
  ctx.drawImage(bg,(width-w)/2,(height-h)/2,w,h);
  const waterImage=await svgElementToImage(document.getElementById('water-vector'));
  ctx.drawImage(waterImage,0,0,width,height);
  ctx.drawImage(document.querySelector('#defaultCanvas1'),0,0,width,height);
  const bubbleImage=await svgElementToImage(document.getElementById('bubble-vector'));
  ctx.drawImage(bubbleImage,0,0,width,height);
  pdf.addImage(canvas.toDataURL('image/jpeg',.94),'JPEG',0,0,width,height);
  pdf.save('wish-in-the-sand.pdf');
}
function svgElementToImage(svg){
  return new Promise((resolve,reject)=>{
    const clone=svg.cloneNode(true);clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    clone.setAttribute('width',width);clone.setAttribute('height',height);
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml;charset=utf-8'}));
    const image=new Image();image.onload=()=>{URL.revokeObjectURL(url);resolve(image);};
    image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('SVG export failed'));};image.src=url;
  });
}
function windowResized() {
  resizeCanvas(windowWidth,windowHeight);
  makeBubbles();
  makeBubbleNodes();
  makeSandTriangles();
  makeRainDrops();
  const b=document.getElementById('download-pdf');
  if(b){b.style.left=(width-140)+'px';b.style.top='18px';}
}
