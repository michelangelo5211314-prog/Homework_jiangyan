// 3D dice adapted from the supplied dice.html.
const ui={count:document.getElementById('count'),view:document.getElementById('view'),status:document.getElementById('status'),roll:document.getElementById('roll')};
try {
const T = window.THREE;
if(!T)throw new Error('3D 라이브러리를 불러오지 못했어요 · 3D 组件未加载');
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:true});}
catch(error){renderer=new T.WebGLRenderer({antialias:false,alpha:true});}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
renderer.setSize(640,480,false);
ui.view.append(renderer.domElement);
const canvas=renderer.domElement, scene=new T.Scene(), table=new T.Group();
scene.add(table,new T.HemisphereLight(0xe7dfff,0x6b59ad,2.2));
const lamp=new T.DirectionalLight(0xa8eaff,3);
lamp.position.set(-4,8,3);
scene.add(lamp);
const camera=new T.PerspectiveCamera(38,4/3,.1,100);
camera.position.set(0,10,8);
camera.lookAt(0,0,0);
function mesh(geometry,color,parent){
  const object=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.48}));
  parent.add(object);
  return object;
}
mesh(new T.CylinderGeometry(3.58,3.52,.28,96),0x292140,table).position.y=-.14;
const rim=mesh(new T.TorusGeometry(3.52,.12,12,96),0x936d9e,table);
rim.rotation.x=Math.PI/2;
const up=new T.Vector3(0,1,0);
let dice=[],phase='ready',pointer=null,lastX=0,tilt=0,until=0;
let gestureDrag=false, trayX=0, trayY=0, handPitch=0, handTilt=0, lastGestureKick=0;
function height(die){
  let lowest=Infinity;
  const vertex=new T.Vector3();
  for(let index=0;index<die.vertices.count;index++)
    lowest=Math.min(lowest,vertex.fromBufferAttribute(die.vertices,index).applyQuaternion(die.object.quaternion).y);
  return -lowest;
}
function build(){
  for(const {object} of dice){
    table.remove(object);
    object.traverse(child=>{child.geometry?.dispose();child.material?.map?.dispose();child.material?.dispose();});
  }
  dice=Array.from({length:Number(ui.count.value)},(_,index)=>{
    const geometry=new T.IcosahedronGeometry(.63,0);
    const object=mesh(geometry,[0x563bc7,0x247ba1,0x9145a6,0x4856c9,0x347e92][index],table);
    const vertices=(geometry.index?geometry.toNonIndexed():geometry).attributes.position;
    const faces=[];
    for(let i=0;i<vertices.count;i+=3){
      const corners=[0,1,2].map(offset=>new T.Vector3().fromBufferAttribute(vertices,i+offset));
      const normal=corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize();
      let face=faces.find(candidate=>candidate.normal.dot(normal)>.9999);
      if(!face){face={normal,center:new T.Vector3(),count:0};faces.push(face);}
      corners.forEach(corner=>face.center.add(corner));
      face.count+=3;
    }
    faces.forEach(({normal,center,count},faceIndex)=>{
      const label=document.createElement('canvas');
      label.width=label.height=128;
      const ctx=label.getContext('2d');
      ctx.fillStyle='#fff3ff';ctx.font='bold 76px "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(faceIndex+1,64,64);
      const map=new T.CanvasTexture(label);
      map.colorSpace=T.SRGBColorSpace;
      const decal=new T.Mesh(new T.PlaneGeometry(.32,.32),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
      decal.position.copy(center.divideScalar(count)).addScaledVector(normal,.003);
      decal.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
      object.add(decal);
    });
    const die={object,vertices,faces,velocity:new T.Vector3(),spin:new T.Vector3()};
    const angle=index*2*Math.PI/Number(ui.count.value);
    object.position.set(Math.cos(angle)*1.34,height(die),Math.sin(angle)*1.34);
    return die;
  });
}
function shake(power,volume=null){
  for(const die of dice){
    die.velocity.x+=power*(.6+Math.random()*.8);
    die.velocity.z+=(Math.random()-.5)*2;
    die.velocity.y=volume===null?2+Math.random()*3:2+Math.max(0,Math.min(1,volume))*4;
    die.spin.set((Math.random()-.5)*20,(Math.random()-.5)*20,(Math.random()-.5)*20);
  }
}
function start(volume=null,gesture=false){
  ui.roll.disabled=true;
  ui.status.textContent='주사위를 굴리는 중 · 骰子滚动中…';
  if(!gesture)shake((Math.random()-.5)*8,volume);
}
function release(duration=1750){
  pointer=null;gestureDrag=false;handTilt=handPitch=0;phase='rolling';until=performance.now()+duration;
}
canvas.onpointerdown=event=>{if(!window.canRoll()||phase!=='ready'||event.button!==0)return;pointer=event.pointerId;lastX=event.clientX;canvas.setPointerCapture(pointer);phase='dragging';start();window.beginDiceDrag();};
canvas.onpointermove=event=>{
  if(event.pointerId!==pointer)return;
  const delta=event.clientX-lastX;lastX=event.clientX;
  tilt=T.MathUtils.clamp(-delta*.012,-.24,.24);
  if(Math.abs(delta)>2)shake(T.MathUtils.clamp(-delta*.16,-4,4));
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=event=>{
  if(event.pointerId===pointer)release();
};
function settle(){
  const points=dice.map(die=>{
    const {object,faces}=die;
    const normals=faces.map(face=>face.normal.clone().applyQuaternion(object.quaternion));
    const index=normals.reduce((best,normal,i)=>normal.y>normals[best].y?i:best,0);
    const target=new T.Quaternion().setFromUnitVectors(normals[index],up).multiply(object.quaternion);
    die.target=target;
    return index+1;
  });
  phase='settling';until=performance.now()+420;
  return points;
}
function finish(points){phase='done';window.submitDice(points);window.dispatchEvent(new Event('dice-result'));}
let previous=performance.now(), pending=[];
renderer.setAnimationLoop(now=>{
  const dt=Math.min(.025,Math.max(0,(now-previous)/1000));previous=now;
  const follow=-Math.expm1(-dt*12);
  table.position.x+=(trayX-table.position.x)*follow;
  table.position.y+=(trayY-table.position.y)*follow;
  table.rotation.x+=(handPitch-table.rotation.x)*follow;
  table.rotation.z+=(tilt+handTilt-table.rotation.z)*follow;
  handTilt*=Math.exp(-dt*5);
  handPitch*=Math.exp(-dt*5);
  tilt*=Math.exp(-dt*5);
  if(phase==='dragging'||phase==='rolling'){
    for(const die of dice){
      const {object,velocity,spin}=die;
      velocity.y-=15*dt;
      velocity.x-=table.rotation.z*14*dt;
      velocity.z+=table.rotation.x*14*dt;
      velocity.x*=Math.exp(-dt*1.5);velocity.z*=Math.exp(-dt*1.5);
      object.position.addScaledVector(velocity,dt);
      const speed=spin.length();
      if(speed) object.rotateOnWorldAxis(spin.clone().divideScalar(speed),speed*dt);
      spin.multiplyScalar(Math.exp(-dt*1.6));
      const floor=height(die);
      if(object.position.y<floor){object.position.y=floor;velocity.y=Math.abs(velocity.y)*.38;}
      const radial=new T.Vector3(object.position.x,0,object.position.z);
      if(radial.length()>2.85){
        radial.normalize();object.position.x=radial.x*2.85;object.position.z=radial.z*2.85;
        velocity.addScaledVector(radial,-1.65*Math.max(0,velocity.dot(radial)));
      }
    }
    for(let first=0;first<dice.length;first++) for(let second=first+1;second<dice.length;second++){
      const left=dice[first],right=dice[second];
      const normal=right.object.position.clone().sub(left.object.position);
      const distance=normal.length();
      if(distance>.0001&&distance<.98){
        normal.divideScalar(distance);
        left.object.position.addScaledVector(normal,-(.98-distance)*.5);
        right.object.position.addScaledVector(normal,(.98-distance)*.5);
        const closing=left.velocity.clone().sub(right.velocity).dot(normal);
        if(closing>0){left.velocity.addScaledVector(normal,-.8*closing);right.velocity.addScaledVector(normal,.8*closing);}
      }
    }
    if(phase==='rolling'&&now>=until)pending=settle();
  }
  if(phase==='settling'){
    for(const die of dice){
      die.object.quaternion.slerp(die.target,now>=until?1:Math.min(1,dt*13));
      const floor=height(die);
      die.object.position.y=now>=until?floor:T.MathUtils.lerp(die.object.position.y,floor,Math.min(1,dt*12));
    }
    if(now>=until)finish(pending);
  }
  renderer.render(scene,camera);
});
window.resetDiceVisual=()=>{
  pointer=null;gestureDrag=false;tilt=handTilt=handPitch=trayX=trayY=0;
  phase='ready';
  build();
};
window.rollDiceVisual=()=>{if(window.canRoll()&&phase==='ready'){start();release();}};
window.rollDiceWithVolume=volume=>{if(!window.canRoll()||phase!=='ready')return false;start(volume);release();window.beginDiceDrag();return true;};
window.beginGestureDice=()=>{
  if(!window.canRoll()||phase!=='ready')return false;
  phase='dragging';
  gestureDrag=true;
  lastGestureKick=-Infinity;
  start(null,true);
  window.beginDiceDrag();
  return true;
};
window.moveGestureDice=({x,y,vx,vy})=>{
  if(!gestureDrag||phase!=='dragging')return;
  const clamp=T.MathUtils.clamp;
  trayX=clamp(x*4.2,-1.3,1.3);
  trayY=clamp(-y*3.0,-.85,.85);
  handTilt=clamp(-vx*.22,-.27,.27);
  handPitch=clamp(vy*.22,-.23,.23);
  const speed=Math.hypot(vx,vy);
  const now=performance.now();
  if(speed<.055||now-lastGestureKick<95)return;
  lastGestureKick=now;
  for(const die of dice){
    const {velocity,spin}=die;
    velocity.x=clamp(velocity.x-vx*2.3,-5,5);
    velocity.z=clamp(velocity.z-vy*2.3,-5,5);
    velocity.y=Math.max(velocity.y,clamp(1.3+speed*2.8,1.3,4.5));
    spin.x=clamp(spin.x-vy*10+(Math.random()-.5)*3,-18,18);
    spin.y=clamp(spin.y+(Math.random()-.5)*speed*8,-18,18);
    spin.z=clamp(spin.z+vx*10+(Math.random()-.5)*3,-18,18);
  }
};
window.endGestureDice=()=>{
  if(!gestureDrag||phase!=='dragging')return false;
  release(700);
  return true;
};
build();
window.diceVisualReady=true;
}catch(error){console.error(error);const message='3D 주사위판 로딩 실패 · 3D 骰盘加载失败：'+error.message;document.getElementById('status').textContent=message;const notice=document.createElement('p');notice.className='dice-error';notice.setAttribute('role','alert');notice.textContent=message;document.getElementById('view').append(notice);}
