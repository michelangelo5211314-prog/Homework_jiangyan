const scene = new THREE.Scene();

scene.background = new THREE.Color('#07140b');

scene.fog = new THREE.Fog('#07140b', 19, 42);



const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.1, 80);

camera.position.set(0, 4.1, 14);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });

renderer.setPixelRatio(1);

let pixelatedView = null;

function sizePixelCanvas(scale=.42) {

  renderer.setSize(Math.max(48,Math.floor(innerWidth*scale)),Math.max(48,Math.floor(innerHeight*scale)),false);

}

sizePixelCanvas();

renderer.outputColorSpace = THREE.SRGBColorSpace;

renderer.toneMapping = THREE.ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.22;

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.body.prepend(renderer.domElement);



const mat = (color, roughness = .82, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

const greenWall = mat('#102819'), deepWall = mat('#091b11'), wood = mat('#765b3a'), edgeWood = mat('#98784b');

const screenMat = new THREE.MeshBasicMaterial({ color: '#061009' });

const screenGlow = new THREE.PointLight('#a9ff8d', 0, 7, 1.7);

screenGlow.position.set(0, 3.5, -.12);

scene.add(screenGlow);



scene.add(new THREE.HemisphereLight('#a7b990', '#192115', 1.05));

const ceilingLight = new THREE.PointLight('#d7dca0', 13, 19, 1.8);

ceilingLight.position.set(3.8, 6.3, -2.7); scene.add(ceilingLight);

const deskLamp = new THREE.PointLight('#eddfa4', 8, 9, 2);

deskLamp.position.set(4.25, 4.4, -1.1); scene.add(deskLamp);

const roomFill = new THREE.DirectionalLight('#6c9467', .95);

roomFill.position.set(-5, 7, 4); scene.add(roomFill);

const frontFill = new THREE.DirectionalLight('#8ea77b', .55);

frontFill.position.set(0, 6, 10); scene.add(frontFill);



function box(w,h,d, material, x,y,z, cast=true) {

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);

  mesh.position.set(x,y,z); mesh.castShadow=cast; mesh.receiveShadow=true; scene.add(mesh); return mesh;

}

function cylinder(radiusTop,radiusBottom,height,material,x,y,z,segments=16) {

  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radiusTop,radiusBottom,height,segments),material);

  mesh.position.set(x,y,z); mesh.castShadow=true; mesh.receiveShadow=true; scene.add(mesh); return mesh;

}

function tube(points, radius, material) {

  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));

  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,48,radius,8,false),material);

  mesh.castShadow=true; scene.add(mesh); return mesh;

}

function addDust() {

  const positions=[];

  for(let i=0;i<280;i++) positions.push((Math.random()-.5)*16,Math.random()*7,(Math.random()-.5)*15);

  const geometry=new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));

  const points=new THREE.Points(geometry,new THREE.PointsMaterial({color:'#b4c68d',size:.022,transparent:true,opacity:.38}));

  scene.add(points); return points;

}



// Small, enclosed computer room

box(18,.2,20,mat('#101c12'),0,-.12,-2,false);

box(18,8,.25,greenWall,0,4,-7.8,false);

box(.25,8,20,deepWall,-9,4,-2,false);

box(.25,8,20,greenWall,9,4,-2,false);

box(18,.2,20,mat('#0c1a10'),0,8,-2,false);

// Wall boards and old shelves

box(5.3,.16,.55,wood,-5.4,4.9,-7.15);

box(5.7,.13,.52,edgeWood,-5.4,3.15,-7.13);

box(4.8,.12,.55,wood,5.7,5.25,-7.12);

for(let i=0;i<9;i++) {

  const x=-7.75+i*.58;

  box(.42,.9+(i%3)*.21,.42,i%2?mat('#4b5034'):mat('#313e29'),x,4.35,-7.28);

  box(.3,.04,.04,mat('#8c8954'),x,4.6,-7.04,false);

}

for(let i=0;i<6;i++) {

  const x=3.8+i*.57;

  box(.42,.56+(i%2)*.3,.38,mat(i%2?'#514d32':'#333c29'),x,5.65,-7.3);

}

// Big workbench with thick wooden surface, apron and legs

box(12,.32,4.4,wood,0,2.05,-.35);

box(12,.12,4.42,edgeWood,0,2.26,-.35);

box(11.8,.72,.18,mat('#493a27'),0,1.65,1.72);

for(const x of [-5.25,5.25]) for(const z of [-1.75,1.25]) box(.28,1.66,.3,mat('#4a3926'),x, .82,z);

for(const x of [-3.8,-1.1,1.7,4.1]) {

  box(1.25,.12,.025,mat('#aa8b58'),x,1.76,1.825,false);

  cylinder(.045,.045,.04,mat('#d1b779'),x,1.76,1.86,12);

}

// Center CRT monitor. Its face points toward the viewer at positive Z.

const crtBody=box(3.25,2.52,1.05,mat('#b9b39a'),0,3.68,-1.55);

box(2.88,2.13,.14,mat('#77735f'),0,3.72,-.995);

const screen=new THREE.Mesh(new THREE.PlaneGeometry(2.63,1.73),screenMat);

screen.position.set(0,3.79,-.916); scene.add(screen);

// CRT glass bevel / lower chin and indicator details

box(3.04,.25,.07,mat('#a49e83'),0,2.46,-.925);

cylinder(.055,.055,.035,mat('#c7b88b'),1.2,2.46,-.86,16);

const led=new THREE.Mesh(new THREE.SphereGeometry(.045,12,10),mat('#827952'));

led.position.set(1.36,2.46,-.86); scene.add(led);

box(.72,.28,.63,mat('#a59e82'),0,2.27,-1.48);

box(1.36,.12,.76,mat('#aaa48b'),0,2.13,-1.28);

// Screen texture: idle darkness, then an old green terminal wakes up

const terminal=document.createElement('canvas'); terminal.width=512; terminal.height=336;

const tx=terminal.getContext('2d');

const terminalTexture=new THREE.CanvasTexture(terminal);

terminalTexture.colorSpace=THREE.SRGBColorSpace;

screenMat.map=terminalTexture;

screenMat.color.set('#ffffff');

let desktopHasLoaded=false;

function drawMonitorDesktop(power) {

  tx.fillStyle='#07130c';

  tx.fillRect(0,0,512,336);

  for(let y=5;y<336;y+=6){tx.fillStyle=`rgba(145,208,128,${.025+power*.035})`;tx.fillRect(0,y,512,1);}

  tx.globalAlpha=.55+power*.4;



  if(dayView.classList.contains('open')) {

    tx.fillStyle='#0a160e'; tx.fillRect(62,35,388,266);

    tx.strokeStyle='#a8d7c9'; tx.lineWidth=4; tx.strokeRect(62,35,388,266);

    tx.fillStyle='#b7e99f'; tx.font='bold 18px monospace'; tx.fillText(document.getElementById('dayNumber').textContent,82,78);

    tx.font='11px monospace'; tx.fillText(document.getElementById('dayPrompt').textContent,82,101);

    tx.drawImage(dayCanvas,82,115,348,158);

  } else if(archiveApp.classList.contains('open')) {

    tx.fillStyle='#0a160e'; tx.fillRect(62,35,388,266);

    tx.strokeStyle='#a8d7c9'; tx.lineWidth=4; tx.strokeRect(62,35,388,266);

    tx.font='bold 15px monospace'; tx.fillStyle='#b7e99f'; tx.fillText('SAVED NOTES',82,66);

    Object.keys(entries).sort().reverse().slice(0,8).forEach((date,index)=>{

      tx.fillStyle='#d9dfd2'; tx.font='12px monospace'; tx.fillText(`${date}  ·  SAVED`,82,96+index*23);

    });

  } else if(calendarApp.classList.contains('open')) {

    const x=62,y=35,w=388,h=266;

    tx.fillStyle='#0a160e'; tx.fillRect(x,y,w,h);

    tx.strokeStyle='#a8d7c9'; tx.lineWidth=4; tx.strokeRect(x,y,w,h);

    tx.fillStyle='#a8d7c9'; tx.fillRect(x,y,w,28);

    tx.fillStyle='#07130c'; tx.font='bold 13px monospace';

    tx.fillText(`${visibleMonth.getFullYear()}.${String(visibleMonth.getMonth()+1).padStart(2,'0')}`,x+16,y+19);

    const start=new Date(visibleMonth.getFullYear(),visibleMonth.getMonth(),1).getDay();

    const total=new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()+1,0).getDate();

    const cellW=46,cellH=31,gridX=x+31,gridY=y+58;

    tx.font='10px monospace'; tx.fillStyle='#8bb6a5';

    ['S','M','T','W','T','F','S'].forEach((weekday,index)=>tx.fillText(weekday,gridX+index*cellW+10,y+47));

    for(let day=1;day<=total;day++) {

      const index=start+day-1,col=index%7,row=Math.floor(index/7);

      const cellX=gridX+col*cellW,cellY=gridY+row*cellH;

      const dateKey=`${visibleMonth.getFullYear()}-${String(visibleMonth.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;

      if(entries[dateKey]) {

        tx.shadowColor='#f0bd6c';tx.shadowBlur=9;tx.strokeStyle='#f0bd6c';tx.strokeRect(cellX,cellY,30,23);tx.shadowBlur=0;

        tx.fillStyle='#f0bd6c';

      } else tx.fillStyle='#d9dfd2';

      tx.font='11px monospace';tx.fillText(String(day),cellX+8,cellY+15);

    }

  } else {

    tx.fillStyle='#07130c'; tx.fillRect(0,0,512,336);

    tx.fillStyle='#203827'; tx.fillRect(22,22,46,52); tx.fillRect(82,22,46,52);

    tx.fillStyle='#a8d7c9'; tx.fillRect(32,32,26,24); tx.fillRect(92,32,26,24);

    tx.fillStyle='#d9dfd2'; tx.font='9px monospace'; tx.fillText('CALENDAR',20,88); tx.fillText('ARCHIVE',82,88);

  }

  tx.globalAlpha=1;

}

function paintTerminal(power, scrollProgress) {

  if(scrollProgress>=.68)desktopHasLoaded=true;

  if(desktopHasLoaded) {

    drawMonitorDesktop(power);

    terminalTexture.needsUpdate=true;

    return;

  }

  tx.fillStyle=`rgb(${Math.round(4+power*8)},${Math.round(13+power*31)},${Math.round(8+power*16)})`;

  tx.fillRect(0,0,512,336);

  for(let y=5;y<336;y+=6){ tx.fillStyle=`rgba(145,208,128,${power*.045})`; tx.fillRect(0,y,512,1); }

  if(scrollProgress>.32 && scrollProgress<.68) {

    const alpha=THREE.MathUtils.clamp(Math.min((scrollProgress-.32)*10,(.68-scrollProgress)*10),0,1);

    tx.fillStyle=`rgba(154,220,142,${alpha*.9})`; tx.font='bold 20px monospace';

    tx.fillText('SYSTEM BOOT',34,66);

    tx.font='14px monospace'; tx.fillText('MEMORY CHECK  :  OK',34,102);

    tx.fillText('LOADING DESKTOP',34,132);

    tx.strokeStyle=`rgba(151,214,139,${alpha*.65})`; tx.strokeRect(34,153,410,12);

    tx.fillStyle=`rgba(155,223,143,${alpha*.8})`; tx.fillRect(37,156,404*THREE.MathUtils.clamp((scrollProgress-.32)/.36,0,1),6);

    if(Math.floor(performance.now()/420)%2===0) tx.fillText('_',34+Math.floor((performance.now()/420)%18)*11,208);

  }

  if(power>.05 && scrollProgress>=.68){ tx.fillStyle=`rgba(176,230,153,${power*.55})`; tx.fillRect(458,18,8,3); }

  terminalTexture.needsUpdate=true;

}



// Keyboard, mouse, two speakers and a tower

box(3.25,.18,1.18,mat('#b9b39a'),0,2.37,1.03);

for(let r=0;r<5;r++) for(let c=0;c<15;c++) {

  box(.15,.035,.13,mat((r+c)%7===0?'#77765f':'#88836a'),-1.39+c*.198,2.48, .65+r*.17);

}

const mouse=new THREE.Mesh(new THREE.SphereGeometry(.19,18,14),mat('#c4bea5'));

mouse.scale.set(.75,.42,1.12); mouse.position.set(2.25,2.49,1.02); scene.add(mouse);

for(const x of [-2.35,2.9]) {

  box(.82,1.34,.85,mat('#aaa48b'),x,3.07,-1.18);

  cylinder(.3,.3,.08,mat('#383c2e'),x,3.1,-.735,24);

  cylinder(.095,.095,.085,mat('#77745c'),x,3.1,-.68,20);

}

box(1.35,2.9,1.6,mat('#85816a'),3.98,3.65,-1.55);

box(1.08,2.4,.08,mat('#383d30'),3.98,3.7,-.72);

box(.55,.07,.08,mat('#aea57f'),3.98,4.5,-.66);

for(let i=0;i<8;i++) box(.035,.12,.04,mat('#777961'),3.62+i*.1,3.45,-.64,false);

// Secondary workstation and equipment on the left

box(2.2,1.35,.9,mat('#333a2b'),-5.55,3.18,-2.15);

box(1.86,1.02,.12,mat('#c0baa0'),-5.55,3.27,-1.66);

box(1.63,.81,.035,mat('#182b1c'),-5.55,3.3,-1.575);

box(2.8,.19,1.2,mat('#b2aa8c'),-5.45,2.45,-.1);

for(let i=0;i<12;i++) box(.13,.035,.1,mat('#77765e'),-6.55+i*.19,2.56,-.38);

box(1.35,.15,1.25,mat('#55533c'),-2.85,2.43,-.2);

box(1.13,.12,1.03,mat('#282f24'),-2.85,2.56,-.2);

// Loose circuit boards, books, floppy disks and cups

for(let i=0;i<15;i++) {

  const x=-5.4+(i*1.13)%10.4, z=-2.4+((i*7)%23)*.15;

  const board=box(.62+(i%3)*.12,.09,.44+(i%2)*.13,mat(['#48563a','#394b34','#676043'][i%3]),x,2.52+(i%4)*.095,z);

  board.rotation.y=(i%2?-.12:.18);

  box(.14,.08,.13,mat('#a39761'),x+.06,2.61+(i%4)*.095,z+.03,false);

  for(let k=0;k<3;k++) box(.04,.035,.04,mat('#b0a46c'),x-.2+k*.15,2.61+(i%4)*.095,z-.11,false);

}

for(let i=0;i<5;i++) box(1.15,.12,.78,mat(i%2?'#5a4930':'#3b3829'),-7.3+i*.65,2.43,-3.5+(i%2)*.55);

cylinder(.2,.22,.42,mat('#77704e'),-3.9,2.69,.55,20);

cylinder(.17,.17,.03,mat('#302e22'),-3.9,2.91,.55,20);

// Desk lamp at right

cylinder(.36,.45,.12,mat('#242a20'),4.22,2.45,-.65,24);

cylinder(.06,.06,1.35,mat('#252b20'),4.22,3.15,-.65,12).rotation.z=-.18;

tube([[4.0,3.8,-.65],[3.7,4.25,-.65],[3.35,4.45,-.65]],.055,mat('#1b241a'));

const shade=new THREE.Mesh(new THREE.CylinderGeometry(.25,.48,.36,24,1,true),mat('#252b20'));

shade.position.set(3.35,4.35,-.65); shade.rotation.z=Math.PI; scene.add(shade);

const lampBulb=new THREE.PointLight('#f0dfa0',0,5,2); lampBulb.position.set(3.35,4.05,-.65);scene.add(lampBulb);

// A cluttered chair in the foreground

const chair=mat('#55422e');

const chairX=3.4;

const seat=box(2.15,.25,1.65,chair,chairX,1.38,4.2); seat.rotation.x=-.1;

const back=box(2.05,1.72,.23,chair,chairX,2.55,4.92); back.rotation.x=-.11;

for(const x of [chairX-1.02,chairX+1.02]) cylinder(.055,.055,1.12,mat('#b0a179'),x,1.85,4.35,12).rotation.z=x<chairX?-.35:.35;

cylinder(.1,.12,1.2,mat('#49402e'),chairX,.77,4.2,12);

for(let i=0;i<5;i++) { const a=i*Math.PI*2/5; tube([[chairX,.25,4.2],[chairX+Math.cos(a)*.65,.16,4.2+Math.sin(a)*.65]],.045,mat('#48402e')); }

// Thick old cables spilling off the desk

const cableMat=mat('#171d15');

tube([[-3.8,2.12,1.7],[-3.2,1.3,2.7],[-1.6,.16,3.5],[.8,.11,5.2],[2.7,.12,5.5]],.035,cableMat);

tube([[1.4,2.12,1.7],[2.5,1.3,2.8],[3.3,.13,3.2],[5.1,.13,5.2]],.045,cableMat);

tube([[5.3,1.9,-.3],[6,1.1,.8],[4.8,.14,2.1],[5.8,.13,4.4]],.03,mat('#4a4932'));

for(let i=0;i<6;i++) {

  const x=-6.5+i*2.2;

  box(.65,.12,.5,mat(i%2?'#55513b':'#343a2d'),x,.16,6.3+(i%3)*.4);

  box(.12,.045,.08,mat('#b34b32'),x+.2,.24,6.3+(i%3)*.4,false);

}

const dust=addDust();



let progress=0, targetProgress=0, lit=0;

const cameraStart=new THREE.Vector3(0,4.1,14);

const cameraEnd=new THREE.Vector3(.05,3.8,5.8);

const lookStart=new THREE.Vector3(0,2.65,-.8);

const lookEnd=new THREE.Vector3(0,3.55,-1.0);

const memo=document.getElementById('memo');

let projectedScreenBounds=null;

const scrollHint=document.getElementById('scrollHint');

const scrollHintText=document.getElementById('scrollHintText');

let scrollHintTimer=null;

function typeScrollHint() {

  if(scrollHintTimer!==null)clearInterval(scrollHintTimer);

  const message='SCROLL TO EXPLORE\n스크롤하여 둘러보기';

  let index=0;

  scrollHintText.textContent='';

  scrollHint.classList.add('typing');

  scrollHintTimer=setInterval(()=>{

    scrollHintText.textContent=message.slice(0,++index);

    if(index>=message.length) {

      clearInterval(scrollHintTimer);

      scrollHintTimer=null;

      scrollHint.classList.remove('typing');

    }

  },65);

}

const notesKey='midterm-calendar-saves';

let entries={};

try { entries=JSON.parse(localStorage.getItem(notesKey)||'{}'); } catch(_) { entries={}; }

let visibleMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);

let selectedDate='';

const calendarApp=document.getElementById('calendarApp');

const archiveApp=document.getElementById('archiveApp');

const dayView=document.getElementById('dayView');

const dayCanvas=document.getElementById('dayCanvas');

const pen=dayCanvas.getContext('2d');

let isDrawing=false, hasInk=false;

function setupPen(){pen.lineCap='round';pen.lineJoin='round';pen.lineWidth=5;pen.strokeStyle='#b8f09b';}

setupPen();



document.getElementById('openCalendar').addEventListener('click',()=>openApp(calendarApp));

document.getElementById('openArchive').addEventListener('click',()=>{renderArchive();openApp(archiveApp);});

document.getElementById('calendarBack').addEventListener('click',closeApps);

document.getElementById('archiveBack').addEventListener('click',closeApps);

document.getElementById('prevMonth').addEventListener('click',()=>{visibleMonth.setMonth(visibleMonth.getMonth()-1);renderCalendar();});

document.getElementById('nextMonth').addEventListener('click',()=>{visibleMonth.setMonth(visibleMonth.getMonth()+1);renderCalendar();});

document.getElementById('dayBack').addEventListener('click',closeDay);

document.getElementById('saveDay').addEventListener('click',()=>saveDay());

document.getElementById('clearDay').addEventListener('click',clearDay);

dayCanvas.addEventListener('pointerdown',event=>{

  event.preventDefault(); dayCanvas.setPointerCapture(event.pointerId); isDrawing=true;

  const p=penPoint(event); pen.beginPath(); pen.moveTo(p.x,p.y); pen.lineTo(p.x+.1,p.y+.1); pen.stroke(); hasInk=true;

  document.getElementById('dayStatus').textContent='未保存 · 点击 + 保存';

});

dayCanvas.addEventListener('pointermove',event=>{

  if(!isDrawing)return; event.preventDefault(); const p=penPoint(event); pen.lineTo(p.x,p.y); pen.stroke();

});

for(const name of ['pointerup','pointercancel','lostpointercapture'])dayCanvas.addEventListener(name,()=>{isDrawing=false;});

renderCalendar();



function openApp(app) {

  document.getElementById('desktopPage').style.display='none';

  calendarApp.classList.remove('open'); archiveApp.classList.remove('open');

  app.classList.add('open');

}

function closeApps() {

  calendarApp.classList.remove('open'); archiveApp.classList.remove('open');

  document.getElementById('desktopPage').style.display='block';

}

function renderCalendar() {

  const year=visibleMonth.getFullYear(), month=visibleMonth.getMonth();

  document.getElementById('monthLabel').textContent=`${year}.${String(month+1).padStart(2,'0')}`;

  const grid=document.getElementById('calendarGrid'); grid.replaceChildren();

  const start=new Date(year,month,1).getDay(), total=new Date(year,month+1,0).getDate();

  grid.style.gridTemplateRows=`repeat(${Math.ceil((start+total)/7)},minmax(0,1fr))`;

  for(let i=0;i<start;i++){const empty=document.createElement('span');empty.className='date-cell empty';grid.append(empty);}

  for(let day=1;day<=total;day++){

    const dateKey=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;

    const cell=document.createElement('button'); cell.type='button'; cell.className='date-cell';

    const inner=document.createElement('span'); inner.className='date-card-inner';

    const front=document.createElement('span'); front.className='date-face date-face-front'; front.textContent=day;

    const back=document.createElement('span'); back.className='date-face date-face-back';

    const backNumber=document.createElement('span'); backNumber.className='date-back-number'; backNumber.textContent=day;

    const backLabel=document.createElement('span'); backLabel.className='date-back-label'; backLabel.textContent=entries[dateKey]?'NOTE':'OPEN';

    back.append(backNumber,backLabel); inner.append(front,back); cell.append(inner);

    cell.setAttribute('aria-label',`打开 ${dateKey} 的记事卡`);

    if(entries[dateKey])cell.classList.add('has-note');

    if(dateKey===todayKey())cell.classList.add('today');

    cell.addEventListener('click',()=>openDay(dateKey));

    grid.append(cell);

  }

}

function openDay(dateKey) {

  selectedDate=dateKey;

  const date=new Date(`${dateKey}T12:00:00`);

  document.getElementById('dayNumber').textContent=String(date.getDate()).padStart(2,'0');

  document.getElementById('dayPrompt').textContent=`${date.getFullYear()} / ${String(date.getMonth()+1).padStart(2,'0')}`;

  clearDayCanvas();

  const saved=entries[dateKey];

  if(typeof saved==='string'&&saved.startsWith('data:image/')){

    const img=new Image(); img.onload=()=>{pen.drawImage(img,0,0,dayCanvas.width,dayCanvas.height);}; img.src=saved; hasInk=true;

  }

  document.getElementById('dayStatus').textContent=saved?'已保存 · 可以继续画':'画完后点击 + 保存';

  dayView.classList.add('open');

  const card=document.getElementById('dayCard'); card.style.animation='none'; void card.offsetWidth; card.style.animation='';

}

function closeDay() { dayView.classList.remove('open'); }

function saveDay() {

  if(!hasInk){document.getElementById('dayStatus').textContent='先写一点内容';return;}

  const previous=entries[selectedDate];

  entries[selectedDate]=dayCanvas.toDataURL('image/png');

  try {

    localStorage.setItem(notesKey,JSON.stringify(entries));

  } catch(error) {

    if(previous===undefined)delete entries[selectedDate];

    else entries[selectedDate]=previous;

    document.getElementById('dayStatus').textContent=`保存失败：${error.message}`;

    return;

  }

  document.getElementById('dayStatus').textContent='已保存';

  renderCalendar(); renderArchive();

}

function clearDayCanvas(){pen.clearRect(0,0,dayCanvas.width,dayCanvas.height);hasInk=false;}

function clearDay() {

  clearDayCanvas();

  const previous=entries[selectedDate];

  if(previous===undefined){

    document.getElementById('dayStatus').textContent='已清除，可以重新画';

    return;

  }

  delete entries[selectedDate];

  try {

    localStorage.setItem(notesKey,JSON.stringify(entries));

  } catch(error) {

    entries[selectedDate]=previous;

    document.getElementById('dayStatus').textContent=`删除失败：${error.message}`;

    if(typeof previous==='string'&&previous.startsWith('data:image/')){

      const image=new Image();

      image.onload=()=>{pen.drawImage(image,0,0,dayCanvas.width,dayCanvas.height);hasInk=true;};

      image.src=previous;

    }

    return;

  }

  document.getElementById('dayStatus').textContent='已删除，可以重新画';

  renderCalendar();

  renderArchive();

}

function penPoint(event){const rect=dayCanvas.getBoundingClientRect();return{x:(event.clientX-rect.left)*dayCanvas.width/rect.width,y:(event.clientY-rect.top)*dayCanvas.height/rect.height};}

function saveTextPreview(value){return typeof value==='string'&&!value.startsWith('data:image/')?value:'';}

function renderArchive() {

  const list=document.getElementById('archiveList'); list.replaceChildren();

  const dates=Object.keys(entries).sort().reverse();

  if(!dates.length){const empty=document.createElement('div');empty.className='archive-item';empty.textContent='NO SAVE FILES YET';list.append(empty);return;}

  for(const date of dates){const button=document.createElement('button');button.type='button';button.className='archive-item';

    const value=entries[date];

    if(typeof value==='string'&&value.startsWith('data:image/')){const thumb=document.createElement('img');thumb.className='archive-thumb';thumb.src=value;thumb.alt='';button.append(thumb);}

    button.append(document.createTextNode(`${date}${saveTextPreview(value)?`  ·  ${saveTextPreview(value)}`:'  ·  SAVED'}`));

    button.addEventListener('click',()=>openDay(date));list.append(button);}

}

function todayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

addEventListener('keydown',event=>{if(event.key==='Escape'){if(dayView.classList.contains('open'))closeDay();else closeApps();}});



const sparkLayer=document.getElementById('cursorSpark');

let lastSpark=0;

addEventListener('pointermove',event=>{

  if(!memo.classList.contains('visible') || performance.now()-lastSpark<38)return;

  lastSpark=performance.now();

  const spark=document.createElement('i'); spark.className='spark';

  spark.style.left=`${event.clientX-2}px`; spark.style.top=`${event.clientY-2}px`;

  spark.style.setProperty('--dx',`${Math.round((Math.random()-.5)*24)}px`);

  spark.style.setProperty('--dy',`${Math.round((Math.random()-.5)*24)}px`);

  sparkLayer.append(spark); setTimeout(()=>spark.remove(),520);

});



function projectScreen() {

  const corners=[new THREE.Vector3(-1.315,4.655,-.9),new THREE.Vector3(1.315,4.655,-.9),new THREE.Vector3(-1.315,2.925,-.9),new THREE.Vector3(1.315,2.925,-.9)];

  camera.updateMatrixWorld();

  const points=corners.map(v=>v.project(camera));

  const xs=points.map(p=>(p.x*.5+.5)*innerWidth), ys=points.map(p=>(-.5*p.y+.5)*innerHeight);

  const left=Math.min(...xs),top=Math.min(...ys),right=Math.max(...xs),bottom=Math.max(...ys);

  projectedScreenBounds={left,top,right,bottom};

  memo.style.left=`${left}px`; memo.style.top=`${top}px`; memo.style.width=`${right-left}px`; memo.style.height=`${bottom-top}px`;

  memo.style.setProperty('--ui-scale',String(THREE.MathUtils.lerp(.45,1,progress)));

}

addEventListener('pointerdown',event=>{

  if(event.button!==0 || !projectedScreenBounds || event.target.closest('button, input, textarea, select, a, canvas'))return;

  const {left,top,right,bottom}=projectedScreenBounds;

  const width=right-left,height=bottom-top;

  const edgeX=Math.max(12,width*.08),edgeY=Math.max(12,height*.08);

  const x=event.clientX,y=event.clientY;

  const insideComputer=x>=left-edgeX&&x<=right+edgeX&&y>=top-edgeY&&y<=bottom+edgeY;

  const onEdge=x<=left+edgeX||x>=right-edgeX||y<=top+edgeY||y>=bottom-edgeY;

  if(!insideComputer||!onEdge)return;

  targetProgress=targetProgress>.5?0:1;

  event.preventDefault();

},{passive:false});

function animate() {

  requestAnimationFrame(animate);

  progress=THREE.MathUtils.lerp(progress,targetProgress,.045);

  const nextPixelatedView=progress<=.67;

  if(nextPixelatedView!==pixelatedView) {

    pixelatedView=nextPixelatedView;

    sizePixelCanvas(pixelatedView ? .08 : .42);

  }

  const glowTarget=THREE.MathUtils.clamp((progress-.35)/.35,0,1);

  lit=THREE.MathUtils.lerp(lit,glowTarget,.055);

  camera.position.lerpVectors(cameraStart,cameraEnd,progress);

  const target=new THREE.Vector3().lerpVectors(lookStart,lookEnd,progress);

  camera.lookAt(target);

  screenGlow.intensity=lit*2.5; lampBulb.intensity=lit>0.6?4:0;

  led.material.color.set(lit>.18?'#b3ff85':'#827952');

  dust.rotation.y+=.00013;

  paintTerminal(lit,progress);

  projectScreen();

  const farView=progress<=.08;

  if(farView&&!document.body.classList.contains('far-view'))typeScrollHint();

  document.body.classList.toggle('far-view',farView);

  memo.classList.toggle('visible',farView||progress>.67);

  renderer.render(scene,camera);

}

animate();

function mouseWheel(event) {
  if(roloOverlay.classList.contains("open"))return;

  if(!Number.isFinite(event.deltaY)||event.deltaY===0)return;

  const direction=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?innerHeight:1);

  targetProgress=THREE.MathUtils.clamp(targetProgress+direction*.00065,0,1);

  event.preventDefault();

}

addEventListener('wheel',mouseWheel,{passive:false});

let touchY=null;

renderer.domElement.addEventListener('touchstart',event=>{touchY=event.touches[0].clientY;},{passive:true});

renderer.domElement.addEventListener('touchmove',event=>{const y=event.touches[0].clientY;targetProgress=THREE.MathUtils.clamp(targetProgress+(touchY-y)*.004,0,1);touchY=y;event.preventDefault();},{passive:false});

addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();pixelatedView=null;});


// Oversized, independently layered text archive (not clipped to the CRT screen).
const roloOverlay=document.getElementById('rolodexOverlay');
const roloTabs=document.getElementById('roloTabs');
const roloTitle=document.getElementById('roloTitle');
const roloText=document.getElementById('roloText');
const roloStatus=document.getElementById('roloStatus');
const roloKey='night-studio-rolodex-v1';
let roloCards=[];let roloIndex=0;
try{const saved=JSON.parse(localStorage.getItem(roloKey)||'[]');if(Array.isArray(saved))roloCards=saved.filter(x=>x&&typeof x==='object');}catch(e){}
if(!roloCards.length)roloCards=[{title:'WELCOME',text:'欢迎来到你的像素文字档案。\n\n点击上方分类标签切换卡片。\n点击 + NEW CARD 新建记录。\n点击 SAVE 保存。\n滚动鼠标滚轮也可以翻阅卡片。'}];
function roloPersist(){try{localStorage.setItem(roloKey,JSON.stringify(roloCards));roloStatus.textContent='SAVED ✓';}catch(e){roloStatus.textContent='SAVE FAILED';}}
function roloCommit(){const c=roloCards[roloIndex];if(!c)return;c.title=roloTitle.value;c.text=roloText.value;roloPersist();}
function roloRender(){const c=roloCards[roloIndex];roloTitle.value=c.title||'';roloText.value=c.text||'';document.querySelector('.rolo-head strong').textContent='INDEX / '+String(roloIndex+1).padStart(3,'0');roloTabs.replaceChildren();const start=Math.max(0,Math.min(roloIndex-2,roloCards.length-5));roloCards.slice(start,start+5).forEach((card,j)=>{const idx=start+j;const btn=document.createElement('button');btn.type='button';btn.className='rolo-tab'+(idx===roloIndex?' active':'');btn.style.setProperty('--x',(j%3)*33+'%');btn.style.setProperty('--y',Math.floor(j/3)*50+'px');btn.style.zIndex=idx===roloIndex?'8':String(5-j);btn.textContent=(card.title||'UNTITLED').slice(0,17);btn.addEventListener('click',()=>roloGo(idx));roloTabs.append(btn);});roloStatus.textContent=(roloIndex+1)+' / '+roloCards.length;}
function roloGo(index){roloCommit();roloIndex=(index+roloCards.length)%roloCards.length;roloRender();}
function roloOpen(){roloOverlay.classList.add('open');roloOverlay.setAttribute('aria-hidden','false');roloRender();}
function roloClose(){roloCommit();roloOverlay.classList.remove('open');roloOverlay.setAttribute('aria-hidden','true');}
document.getElementById('openRolodex').addEventListener('click',roloOpen);
document.getElementById('roloClose').addEventListener('click',roloClose);
document.getElementById('roloPrev').addEventListener('click',()=>roloGo(roloIndex-1));
document.getElementById('roloNext').addEventListener('click',()=>roloGo(roloIndex+1));
document.getElementById('roloSave').addEventListener('click',()=>{roloCommit();roloRender();});
document.getElementById('roloNew').addEventListener('click',()=>{roloCommit();roloCards.push({title:'NEW NOTE',text:''});roloIndex=roloCards.length-1;roloPersist();roloRender();roloTitle.focus();roloTitle.select();});
document.getElementById('roloDelete').addEventListener('click',()=>{if(!confirm('删除当前卡片？'))return;roloCards.splice(roloIndex,1);if(!roloCards.length)roloCards.push({title:'NEW NOTE',text:''});roloIndex=Math.min(roloIndex,roloCards.length-1);roloPersist();roloRender();});
roloOverlay.addEventListener('wheel',e=>{e.stopPropagation();if(e.target===roloText)return;e.preventDefault();if(Math.abs(e.deltaY)>5)roloGo(roloIndex+(e.deltaY>0?1:-1));},{passive:false});
roloOverlay.addEventListener('pointerdown',e=>e.stopPropagation());
roloOverlay.addEventListener('click',e=>{if(e.target===roloOverlay)roloClose();});
addEventListener('keydown',e=>{if(!roloOverlay.classList.contains('open'))return;if(e.key==='Escape'){e.stopImmediatePropagation();roloClose();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();roloCommit();}},true);
