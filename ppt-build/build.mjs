import fs from 'node:fs/promises';
import { Presentation, PresentationFile } from 'file:///C:/Program%20Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';

const out='C:/Users/miche/OneDrive/Desktop/大3/交互/Homework_template (1)/ppt-output';
const pics='C:/Users/miche/OneDrive/Pictures/Screenshots/';
const imageData={};
for(const name of ['스크린샷 2026-12-01 133627.png','스크린샷 2026-12-01 133714.png','스크린샷 2026-12-01 133641.png','스크린샷 2026-12-01 115401.png']){const bytes=await fs.readFile(pics+name);imageData[name]=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);}
for(const [name,path] of Object.entries({cards:'C:/Users/miche/AppData/Local/Temp/codex-clipboard-009d0b91-e03e-43b2-bb0b-ea465ce3ba02.png',clean:'C:/Users/miche/AppData/Local/Temp/codex-clipboard-17946f32-e858-415e-aadd-62ddcd104549.png',bin:'C:/Users/miche/AppData/Local/Temp/codex-clipboard-07ede215-3aab-42c9-ac51-e3879446ee75.png',wheel:'C:/Users/miche/AppData/Local/Temp/codex-clipboard-94ef2cbd-1c6b-42ae-a2f7-abee4e15b837.png',dice:'C:/Users/miche/OneDrive/Pictures/Screenshots/스크린샷 2026-12-01 133659.png'})){const bytes=await fs.readFile(path);imageData[name]=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);}
const deck=Presentation.create({slideSize:{width:1280,height:720}});
function box(slide,text,x,y,w,h,size,color='#f7ead7',bold=false){
  const s=slide.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
  s.text=text;s.text.style={fontFamily:'Malgun Gothic',fontSize:`${size}pt`,color,bold};return s;
}
function slide(title,kicker){const s=deck.slides.add();s.background.fill='#17141b';box(s,kicker,70,49,900,34,13,'#d9aa79',true);box(s,title,70,97,1080,76,32,'#fff4e4',true);return s;}
function image(s,name,x,y,w,h){s.images.add({blob:imageData[name],contentType:'image/png',position:{left:x,top:y,width:w,height:h},fit:'contain'});}
let s=slide('우리 가족의 작은 책상','가족을 위한 온라인 인터랙티브 공간');
box(s,'멀리 떨어져 있어도\n함께 머무르는 시간',70,250,500,150,30,'#f2d4ae',true);
image(s,'스크린샷 2026-12-01 133627.png',640,190,570,460);
s=slide('해외에 떨어져 사는 가족 네 명을 위해','디자인 배경과 목표');
box(s,'서로 다른 곳에 사는 가족 네 명이\n같은 공간에서 함께 쉬고 놀 수 있도록',84,240,1090,130,29,'#f8ead8',true);
box(s,'목표  가족이 일상 속 작은 활동을 함께 나누며\n서로의 거리를 가깝게 느낀다',84,410,1080,112,23,'#e3bd91');
s=slide('책상 위에서 놀이를 선택합니다','인터랙티브 책상');
image(s,'wheel',65,190,560,455);image(s,'bin',655,190,560,455);
s=slide('작은 생태 등과 대화','병 속 물고기');
box(s,'손짓으로 병을 확대하고\n함께 바라보며 이야기를 나눕니다.',84,230,1060,120,27,'#f8ead8',true);
box(s,'가족이 서로 다른 방식으로 실시간 소통하는 경험을 지향합니다.',84,405,1060,90,20,'#d6b99c');
box(s,'※ 이미지 및 실시간 기능 확인 필요',84,585,1000,40,14,'#d6b99c');
s=slide('함께 듣는 음악','소리 그림');
box(s,'좋아하는 음악을 함께 듣고\n손짓으로 곡을 바꿉니다.',70,205,490,100,23,'#f8ead8',true);
box(s,'사진을 불러오고 소리에 따라\n그림의 움직임이 달라집니다.\n\n가족마다 다른 색으로\n실시간 메시지를 나눕니다.',70,355,490,220,19,'#e3c7a7');
image(s,'스크린샷 2026-12-01 133714.png',650,175,530,480);
s=slide('오늘의 가족 미션','카드 뽑기');
box(s,'책상 위 룰렛을 눌러\n오늘의 카드를 선택합니다.',70,230,505,100,24,'#f8ead8',true);
box(s,'손을 움직여 카드를 고르고\n집는 동작으로 뽑습니다.\n\n미션을 마치면 카드를 눌러\n완료 표시를 남깁니다.',70,365,500,200,19,'#e3c7a7');
image(s,'cards',640,170,555,480);
s=slide('가족이 함께하는 주사위','주사위 놀이');
box(s,'주사위를 굴리고\n나온 숫자를 비교합니다.',70,230,500,110,24,'#f8ead8',true);
box(s,'온라인 연결과 결과 동기화는\n실제 기기에서 확인이 필요합니다.',70,400,500,110,19,'#e3c7a7');
image(s,'dice',640,170,555,480);
s=slide('함께하는 청소 게임','반응 속도 놀이');
box(s,'카메라 앞에서 손을 움직여\n화면의 김을 닦습니다.',70,205,500,95,23,'#f8ead8',true);
box(s,'제한 시간 안에 원을 터치해\n더 많은 점수를 얻은 사람이 이깁니다.\n\n손 인식 안정성은 추가 테스트가 필요합니다.',70,350,510,200,19,'#e3c7a7');
image(s,'clean',625,170,590,450);
s=slide('가족과 함께하는 일상','기대하는 변화');
box(s,'함께 듣고, 이야기하고,\n작은 미션을 수행하는 시간',84,232,1050,130,29,'#f8ead8',true);
box(s,'떨어져 지내는 가족이 같은 경험을 공유하며\n서로에게 더 가까워지는 계기를 만듭니다.',84,422,1050,120,22,'#e3bd91');
await fs.mkdir(out,{recursive:true});
for(let i=0;i<deck.slides.items.length;i++){const blob=await deck.export({slide:deck.slides.items[i],format:'png',scale:1});await fs.writeFile(`${out}/preview-${i+1}.png`,new Uint8Array(await blob.arrayBuffer()));}
await (await PresentationFile.exportPptx(deck)).save(`${out}/family-presentation-with-photos.pptx`);
console.log('done');
