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
  const light=new THREE.PointLight(0xc8ed8b,.45,.5);light.position.y=.18;lamp.add(light);
  view.scene.add(lamp);
  const button=document.getElementById('lantern-entry');
  function follow(){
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
