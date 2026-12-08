import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// 화분 앞에 작은 입체 생태등을 놓고 버튼을 화면 좌표에 맞춥니다.
// 在盆栽前放置立体生态灯，并让点击区域跟随模型。
function installLantern(){
  const desk=window.__musicDeskModel,view=window.__musicDeskView;
  if(!desk||!view){requestAnimationFrame(installLantern);return;}
  const plant=desk.getObjectByName('Potted_plant')||desk.getObjectByName('Potted plant');
  if(!plant)return;
  const position=plant.getWorldPosition(new THREE.Vector3());
  const lamp=new THREE.Group();lamp.name='LivingLanternOnDesk';
  lamp.position.set(position.x-.20,position.y,position.z+.31);
  const bronze=new THREE.MeshStandardMaterial({color:0x755636,metalness:.68,roughness:.4});
  const glass=new THREE.MeshPhysicalMaterial({color:0xc1edbc,transparent:true,opacity:.35,roughness:.12,depthWrite:false,side:THREE.DoubleSide});
  const green=new THREE.MeshStandardMaterial({color:0x668c43,roughness:.9});
  function add(geometry,material,y){const mesh=new THREE.Mesh(geometry,material);mesh.position.y=y;mesh.castShadow=true;mesh.receiveShadow=true;lamp.add(mesh);return mesh;}
  add(new THREE.CylinderGeometry(.09,.1,.035,24),bronze,.018);
  add(new THREE.SphereGeometry(.077,24,16),glass,.12).scale.set(1,1.35,1);
  add(new THREE.CylinderGeometry(.047,.065,.03,24),bronze,.225);
  add(new THREE.CylinderGeometry(.067,.05,.025,24),bronze,.245);
  add(new THREE.SphereGeometry(.048,12,8),green,.07).scale.set(1,.42,1);
  for(let i=0;i<5;i++){const leaf=add(new THREE.SphereGeometry(.025,10,8),green,.09+i*.014);leaf.position.x=Math.cos(i*2.4)*.025;leaf.position.z=Math.sin(i*2.4)*.025;leaf.scale.set(1,.35,.6);leaf.rotation.y=i*2.4;}
  const fishGeometry=new THREE.SphereGeometry(1,20,12);
  function finGeometry(vertices){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();return geometry;}
  const tailGeometry=finGeometry([0,0,0,-.011,.006,0,-.009,0,0, 0,0,0,-.009,0,0,-.011,-.006,0]);
  const dorsalGeometry=finGeometry([-.003,.003,0,-.006,.009,0,.004,.003,0]);
  const eyeGeometry=new THREE.SphereGeometry(.00085,8,6),eyeMaterial=new THREE.MeshBasicMaterial({color:0x192b35});
  const fishColors=[0xf5bd67,0x71d2d6,0xf5a2b0];
  const fish=fishColors.map(color=>{
    const group=new THREE.Group(),material=new THREE.MeshStandardMaterial({color,roughness:.4,metalness:.12});
    const finMaterial=new THREE.MeshStandardMaterial({color,roughness:.55,side:THREE.DoubleSide});
    const body=new THREE.Mesh(fishGeometry,material);body.scale.set(.011,.0045,.0038);group.add(body);
    const tail=new THREE.Mesh(tailGeometry,finMaterial);tail.position.x=-.009;group.add(tail);group.userData.tail=tail;
    const dorsal=new THREE.Mesh(dorsalGeometry,finMaterial);group.add(dorsal);
    for(const side of [-1,1]){const eye=new THREE.Mesh(eyeGeometry,eyeMaterial);eye.position.set(.006,.001,side*.0034);group.add(eye);}
    lamp.add(group);return group;
  });
  const light=new THREE.PointLight(0xc8ed8b,.45,.5);light.position.y=.18;lamp.add(light);
  // Warm light below the long desk lamp, with a slow breathing rhythm.
  const strip=desk.getObjectByName('Warm_luminous_lamp_strip')||desk.getObjectByName('Warm luminous lamp strip');
  let warmLight=null;
  if(strip){warmLight=new THREE.PointLight(0xffb46b,1.1,1.15,2);warmLight.position.set(0,-.05,0);strip.add(warmLight);}
  view.scene.add(lamp);
  window.__livingLantern=lamp;
  document.getElementById('lantern-focus').disabled=false;
  const button=document.getElementById('lantern-entry');
  const restingY=lamp.position.y;
  function follow(){
    const time=performance.now()*.001;
    const lift=(button.matches(':hover')||button.matches(':focus-visible')) ? .018 : 0;
    lamp.position.y+=(restingY+lift-lamp.position.y)*.12;
    if(warmLight)warmLight.intensity=1.05+.28*Math.sin(time*.9);
    fish.forEach((swimmer,i)=>{const a=time*(.7+i*.13)+i*Math.PI*2/3;const radius=.026+i*.006;swimmer.position.set(Math.cos(a)*radius,.125+i*.018+Math.sin(time+i)*.004,Math.sin(a)*radius);swimmer.rotation.y=-a-Math.PI/2;swimmer.userData.tail.rotation.y=Math.sin(time*7+i)*.32;});
    const point=lamp.position.clone();point.y+=.12;point.project(view.camera);
    const rect=view.renderer.domElement.getBoundingClientRect();
    button.style.left=`${rect.left+(point.x+1)*rect.width/2}px`;
    button.style.top=`${rect.top+(1-point.y)*rect.height/2}px`;
    button.style.display=point.z>-1&&point.z<1?'block':'none';
    requestAnimationFrame(follow);
  }
  follow();
}
installLantern();
