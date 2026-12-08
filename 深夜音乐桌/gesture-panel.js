/*
  손 제스처 제어 · 手势控制
  ml5 HandPose 랜드마크로 6개의 간단한 몸 동작을 감지합니다.
  使用 ml5 HandPose 的手部关键点识别六种基础身体互动。
*/
(() => {
  const cameraButton = document.getElementById('gesture-enable');
  const stopButton = document.getElementById('gesture-stop');
  const video = document.getElementById('gesture-video');
  const canvas = document.getElementById('gesture-canvas');
  const state = document.getElementById('gesture-state');
  const action = document.getElementById('gesture-action');
  const empty = document.getElementById('gesture-empty');
  const context = canvas.getContext('2d');
  const panel = document.getElementById('gesture-window');
  const collapse = document.getElementById('gesture-collapse');
  collapse.addEventListener('click', () => {
    const hidden = panel.classList.toggle('is-collapsed');
    collapse.setAttribute('aria-expanded', String(!hidden));
    collapse.setAttribute('aria-label', hidden ? '카메라 창 펼치기' : '카메라 창 접기');
    collapse.title = hidden ? '카메라 창 펼치기' : '카메라 창 접기';
    collapse.textContent = hidden ? '‹' : '›';
  });

  let hands = [], pairHistory = [], wristHistory = [], lastAction = '', lastActionAt = 0;
  let pinchBaseline = null, pinchSmooth = null, panAnchor = null, zoomPose='', zoomFrames=0, lastZoom=0;
  let handPose=null, cameraStream=null, detectionRun=0, drawing=false, detectionReady=false, detectionTimer=null, lastDetectionAt=0;
  const defaultConnections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  let handConnections=defaultConnections;
  let ml5Loading=null;

  function loadHandLibrary(){
    if(window.ml5)return Promise.resolve(window.ml5);
    if(!ml5Loading){
      ml5Loading=new Promise((resolve,reject)=>{
        const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';
        script.onload=()=>window.ml5?resolve(window.ml5):reject(new Error('ml5 라이브러리가 없어요 · ml5 库没有加载成功'));
        script.onerror=()=>reject(new Error('ml5 라이브러리를 열 수 없어요 · 无法加载本地 ml5 文件'));
        document.head.append(script);
      }).catch(error=>{ml5Loading=null;throw error});
    }
    return ml5Loading;
  }

  function stopTracking(){
    detectionRun++;detectionReady=false;lastDetectionAt=0;hands=[];panAnchor=null;pinchBaseline=pinchSmooth=null;zoomPose='';zoomFrames=0;
    clearTimeout(detectionTimer);detectionTimer=null;
    if(handPose?.detectStop)try{handPose.detectStop()}catch(error){console.warn(error);}
    handPose=null;
    if(cameraStream)cameraStream.getTracks().forEach(track=>track.stop());
    cameraStream=null;video.srcObject=null;
    stopButton.hidden=true;
  }
  stopButton.addEventListener('click',()=>{stopTracking();empty.hidden=false;empty.textContent='카메라가 꺼졌어요';cameraButton.hidden=false;cameraButton.disabled=false;cameraButton.textContent='카메라 켜기';state.textContent='카메라 꺼짐';action.textContent='손 제스처를 사용하려면 카메라를 켜 주세요';});
  function failTracking(error){
    console.error(error);stopTracking();empty.hidden=false;
    const reasons={NotAllowedError:'카메라 권한을 허용해 주세요',NotFoundError:'카메라를 찾을 수 없어요',NotReadableError:'카메라가 다른 곳에서 사용 중일 수 있어요'};
    const reason=reasons[error.name]||error.message||'다시 시도해 주세요';
    empty.textContent=reason;state.textContent='시작 실패';action.textContent='오류를 확인하고 다시 시도해 주세요';
    cameraButton.disabled=false;cameraButton.hidden=false;cameraButton.textContent='다시 시도';
  }
  // 카메라 권한은 버튼 클릭 후에만 요청합니다.
  // 摄像头权限只在点击按钮后请求。
  cameraButton.addEventListener('click', async () => {
    const run=++detectionRun;
    try {
      cameraButton.disabled = true;
      cameraButton.textContent = '연결 중';
      state.textContent='카메라 연결 중';
      action.textContent='카메라 권한을 허용해 주세요';
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('localhost 또는 HTTPS로 열어 주세요 · 请使用 localhost 或 HTTPS');
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false
      });
      if(run!==detectionRun){acquired.getTracks().forEach(track=>track.stop());return;}
      cameraStream=acquired;stopButton.hidden=false;
      video.srcObject = cameraStream;
      await video.play();
      if(run!==detectionRun)return;
      empty.hidden = true;
      resizeCanvas();
      video.addEventListener('resize', resizeCanvas);
      state.textContent='손 인식 도구 로딩 중';
      const library=await loadHandLibrary();
      if(run!==detectionRun)return;
      // CPU 백엔드는 3D 장면과 GPU 리소스를 덜 경쟁합니다.
      if(library.tf?.setBackend){
        const switched=await library.tf.setBackend('cpu');
        if(!switched)throw new Error('CPU 손 인식을 시작할 수 없어요 · CPU 手势识别启动失败');
        await library.tf.ready();
      }
      if(run!==detectionRun)return;
      // maxHands: 2가 없으면 두 손을 동시에 찾지 못할 수 있습니다.
      // 没有 maxHands: 2 时，模型可能只追踪一只手，双开门便不会触发。
      state.textContent = '모델 로딩 중';
      action.textContent='손 인식 모델을 불러오는 중';
      const loadedModel = await library.handPose({ flipped: false, maxHands: 2, runtime:'tfjs', modelType:'lite' });
      if (loadedModel.ready) await loadedModel.ready;
      if(run!==detectionRun)return;
      handPose=loadedModel;
      const connections=typeof handPose.getConnections==='function'?handPose.getConnections():null;
      handConnections=Array.isArray(connections)&&connections.length?connections:defaultConnections;
      empty.hidden = true;
      cameraButton.hidden = true;
      stopButton.hidden = false;
      if(typeof handPose.detect!=='function'&&typeof handPose.detectStart!=='function')throw new Error('손 인식 인터페이스가 없어요 · 手势识别接口不可用');
      state.textContent='인식 시작 중';action.textContent='손 인식을 시작하는 중';
      if(!drawing){drawing=true;drawLoop();}
      detectionTimer=setTimeout(()=>{if(run===detectionRun&&!detectionReady)failTracking(new Error('손 인식 응답 없음 · 手部识别没有返回，请检查网络后重试'));},20000);
      const receive=results=>{
        if(run!==detectionRun)return;
        try{
          clearTimeout(detectionTimer);detectionTimer=null;detectionReady=true;lastDetectionAt=performance.now();
          hands=(Array.isArray(results)?results:[]).filter(hand=>{
            const points=hand?.keypoints, confidence=hand?.confidence;
            return Array.isArray(points)&&points.length>=21&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))&&(!Number.isFinite(confidence)||confidence>=.75);
          }).sort((a,b)=>(wrist(a)?.x||0)-(wrist(b)?.x||0));
          rememberMovement();
        }catch(error){failTracking(error);}
      };
      if(typeof handPose.detect==='function'){
        const detectNext=async()=>{
          if(run!==detectionRun)return;
          try{const results=await handPose.detect(video);if(run!==detectionRun)return;receive(results);if(run===detectionRun)setTimeout(detectNext,140);}
          catch(error){if(run===detectionRun)failTracking(error);}
        };
        detectNext();
      }else handPose.detectStart(video,receive);
    } catch (error) {
      if(run===detectionRun)failTracking(error);
    }
  });

  const help = document.querySelector('.gesture-help');
  if (help) help.textContent = '왼손 펴기/쥐기: 확대/축소 · 오른손 이동: 회전';
  // 等待用户点击后再启动摄像头，避免与场景初始化同时占用资源。

  function resizeCanvas() {
    // Match the camera frame, not the small preview box; both layers use object-fit: contain.
    canvas.width = Math.max(1, video.videoWidth || 640);
    canvas.height = Math.max(1, video.videoHeight || 480);
  }

  // 좌표 두 개의 거리. 화면 크기가 달라도 비율로 판정합니다.
  // 两点间距离；所有阈值依照视频尺寸比例计算，适合电脑与手机。
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const wrist = hand => hand?.wrist || hand?.keypoints?.[0];
  const tip = (hand, name) => hand?.[name] || hand?.keypoints?.find(point => point.name === name);
  const handSize = hand => {
    const a = wrist(hand), b = tip(hand, 'middle_finger_tip');
    return a && b ? Math.max(distance(a, b), 30) : 30;
  };

  // 주먹: 손끝들이 손목 가까이 모입니다. 손바닥: 손끝들이 멀리 펼쳐집니다.
  // 握拳：指尖靠近手腕；张开：指尖远离手腕。
  function handShape(hand) {
    const base = wrist(hand); if (!base) return 'none';
    const names = ['index_finger_tip', 'middle_finger_tip', 'ring_finger_tip', 'pinky_finger_tip'];
    const average = names.reduce((sum, name) => sum + distance(base, tip(hand, name) || base), 0) / names.length;
    const size = handSize(hand);
    if (average < size * .66) return 'fist';
    if (average > size * .86) return 'palm';
    return 'none';
  }

  // 손목에서 손가락 관절과 끝까지의 거리를 비교합니다.
  // 比较手腕到指尖及第二关节的距离，判断手指是否伸直。
  function extendedFingers(hand) {
    const points=hand?.keypoints, base=wrist(hand);
    if(!base||!points||points.length<21)return 0;
    return [[8,6],[12,10],[16,14],[20,18]].filter(([end,joint])=>distance(base,points[end])>distance(base,points[joint])*1.12).length;
  }
  // ml5의 손 구분값을 사용합니다. 使用模型返回的左右手标签。
  function handedness(hand){
    const value=hand?.handedness;
    const label=Array.isArray(value)?(value[0]?.categoryName||value[0]?.label||value[0]):(value?.categoryName||value?.label||value||hand?.label||'');
    return typeof label==='string'?label.toLowerCase():'';
  }
  function getHand(side) {
    return hands.find(hand=>handedness(hand)===side);
  }

  // 최근 여러 프레임을 기록합니다. 한 프레임만 비교하면 손 순서가 바뀌거나
  // 추적이 흔들릴 때 동작을 놓치기 쉽습니다.
  // 记录连续多帧。只比较一帧容易因手部顺序变化或追踪抖动而漏判。
  function rememberMovement() {
    // 카드 고르기는 오른손 집기, 완료 표시는 왼손 엄지와 검지를 편 모양입니다.
    if(document.body.classList.contains('choosing-cards')&&window.cardHandState){
      const right=getHand('right'),left=getHand('left');
      const rp=right?.keypoints,lp=left?.keypoints;
      let rightPinch=null,leftEight=false;
      if(rp?.length>=21){const scale=Math.max(distance(rp[0],rp[9]),20);rightPinch=distance(rp[4],rp[8])<scale*.45;}
      if(lp?.length>=21){
        const extended=(end,joint)=>distance(lp[0],lp[end])>distance(lp[0],lp[joint])*1.1;
        const otherFingers=[[12,10],[16,14],[20,18]].filter(([end,joint])=>extended(end,joint)).length;
        const palmWidth=Math.max(distance(lp[5],lp[17]),20);
        leftEight=extended(8,6)&&otherFingers<=1&&distance(lp[4],lp[5])>palmWidth*.65;
      }
      window.cardHandState({rightPinch,leftEight});
    }
    // 두 손가락 사이의 변화를 손바닥 크기로 보정합니다.
    // 按掌心大小归一化拇指与食指距离，减少手离摄像头远近造成的影响。
    const hand=getHand('right');
    const base=hand&&wrist(hand), middle=hand&&(tip(hand,'middle_finger_mcp')||hand.keypoints?.[9]);
    // 오른손을 좌우로 움직여 책상 주위를 회전합니다. 右手左右移动旋转视角。
    if(hand&&base&&!document.body.classList.contains('choosing-cards')&&document.getElementById('game-screen').hidden){
      const point={x:1-base.x/Math.max(video.videoWidth,1)};
      if(panAnchor){
        const dx=point.x-panAnchor.x;
        if(Math.abs(dx)>.005){if(Math.abs(dx)<.12)window.dispatchEvent(new CustomEvent('deskorbit',{detail:{x:dx}}));panAnchor=point;}
      }else panAnchor=point;
    }else panAnchor=null;
    const left=getHand('left');
    const count=left?.keypoints?.length>=21?extendedFingers(left):-1;
    const pose=count>=4?'open':count>=0&&count<=1?'closed':'';
    if(pose&&pose===zoomPose)zoomFrames++;else{zoomPose=pose;zoomFrames=pose?1:0;}
    if(pose&&zoomFrames>=4&&performance.now()-lastZoom>250&&!document.body.classList.contains('choosing-cards')&&document.getElementById('game-screen').hidden){
      window.dispatchEvent(new CustomEvent('deskzoom',{detail:pose==='open'?1:-1}));
      action.textContent=pose==='open'?'왼손 펴기: 확대':'왼손 쥐기: 축소';lastZoom=performance.now();
    }
    if (hands.length >= 2) {
      pairHistory.push(distance(wrist(hands[0]), wrist(hands[1])));
      if (pairHistory.length > 9) pairHistory.shift();
    } else pairHistory = [];
    if (hands[0]) {
      wristHistory.push(wrist(hands[0]).x);
      if (wristHistory.length > 7) wristHistory.shift();
    } else wristHistory = [];
  }

  // 두 손이 모두 펼쳐진 상태에서 거리가 커지면 문을 엽니다.
  // 两只手都张开、且两手距离连续变大时打开双开门。
  function twoHandAction() {
    if (hands.length < 2 || pairHistory.length < 6) return '';
    if (handShape(hands[0]) !== 'palm' || handShape(hands[1]) !== 'palm') return '';
    const now = pairHistory.at(-1);
    const before = pairHistory[0];
    const screen = Math.max(video.videoWidth, video.videoHeight, 1);
    if (now > before + screen * .09) return 'open-house';
    if (now < screen * .19 && before > now + screen * .05) return 'clap';
    return '';
  }

  // 한 손의 손목이 좌우로 빠르게 이동하면 휘두르기로 처리합니다.
  // 单手手腕左右快速移动时视为挥手。
  function isWaving() {
    if (wristHistory.length < 6) return false;
    const span = Math.max(...wristHistory) - Math.min(...wristHistory);
    return span > Math.max(video.videoWidth * .12, 44);
  }

  // 동작의 이름, 물체 변화, 피드백을 화면에 반영합니다.
  // 将动作、物体变化和反馈显示在界面上。
  function trigger(kind) {
    const time = performance.now();
    if (kind === lastAction && time - lastActionAt < 900) return;
    lastAction = kind; lastActionAt = time;
    const messages = {
      fist: '주먹: 물체 잡기 · 握拳：抓住物体',
      palm: '손바닥: 물체 놓기 · 张开：释放物体',
      'open-house': '두 손: 집 열기 · 双手：打开房屋',
      clap: '박수: 장치 시작 · 拍手：启动机关',
      wave: '휘두르기: 먼지 지우기 · 挥手：清除灰尘'
    };
    action.textContent = messages[kind];
    document.body.dataset.gesture = kind;
    window.dispatchEvent(new CustomEvent('deskgesture', { detail: kind }));
    if (kind === 'open-house') document.body.classList.add('gesture-open');
    setTimeout(() => {
      if (document.body.dataset.gesture === kind) delete document.body.dataset.gesture;
      if (kind === 'open-house') document.body.classList.remove('gesture-open');
    }, kind === 'open-house' ? 2300 : 650);
  }

  function drawLoop() {
    requestAnimationFrame(drawLoop);
    if(detectionReady&&lastDetectionAt&&performance.now()-lastDetectionAt>2500){
      hands=[];panAnchor=null;zoomFrames=0;state.textContent='인식 응답 대기 중';action.textContent='손 인식이 느려지고 있어요';
    }
    const w = canvas.width, h = canvas.height;
    context.clearRect(0, 0, w, h);
    const pairAction = twoHandAction();
    let kind = pairAction;
    if (!kind && hands[0]) {
      const shape = handShape(hands[0]);
      kind = isWaving() ? 'wave' : shape;
    }
    // 감지한 모든 손의 뼈대를 표시합니다. 为识别到的每只手绘制骨架连线。
    hands.forEach(hand => drawLandmarks(hand, w / Math.max(video.videoWidth, 1), h / Math.max(video.videoHeight, 1)));
    if (kind && !document.body.classList.contains('choosing-cards') && !getHand('right') && !getHand('left')) trigger(kind);
    if(detectionReady&&(!lastDetectionAt||performance.now()-lastDetectionAt<=2500)){
      if(!hands.length){state.textContent='손이 감지되지 않음';action.textContent='왼손 펴기·쥐기: 확대·축소 / 오른손 좌우 이동: 회전';}
      else{
        const labels=hands.map(hand=>handedness(hand)==='left'?'왼손':handedness(hand)==='right'?'오른손':'손 구분 안 됨');
        const pointCount=hands.reduce((sum,hand)=>sum+(hand.keypoints?.length||0),0);
        state.textContent=`감지됨: ${labels.join(', ')} · ${pointCount}점`;
        if(!document.body.classList.contains('choosing-cards')){
          const l=getHand('left');
          const left=l&&zoomPose==='open'?'확대 중':l&&zoomPose==='closed'?'축소 중':'펴기·쥐기: 확대·축소';
          action.textContent=`왼손: ${left} / 오른손: 좌우 이동으로 회전`;
        }
      }
    }
  }

  function drawFinger(finger, xScale, yScale) {
    const x = finger.x * xScale, y = finger.y * yScale;
    context.beginPath(); context.arc(x, y, 10 * devicePixelRatio, 0, Math.PI * 2);
    context.fillStyle = '#ffdb72'; context.shadowColor = '#ffb13b'; context.shadowBlur = 16 * devicePixelRatio;
    context.fill(); context.shadowBlur = 0;
  }

  // 모든 관절 점을 그려서 사용자가 손 인식이 실제로 작동하는지 바로 확인합니다.
  // 绘制全部手部关节点，让使用者立刻确认模型是否真的识别到了手。
  function drawLandmarks(hand, xScale, yScale) {
    const points = hand.keypoints || [];
    context.strokeStyle = '#ff2020';
    context.shadowColor='#000000';context.shadowBlur=Math.max(2,canvas.width/200);
    context.lineWidth = Math.max(2,canvas.width/250);
    context.lineCap = 'round';
    handConnections.forEach(([from, to]) => {
      if (!points[from] || !points[to]) return;
      context.beginPath();
      context.moveTo(points[from].x * xScale, points[from].y * yScale);
      context.lineTo(points[to].x * xScale, points[to].y * yScale);
      context.stroke();
    });
    context.fillStyle = '#00ee00';
    points.forEach(point => {
      context.beginPath();
      context.arc(point.x * xScale, point.y * yScale, Math.max(3,canvas.width/160), 0, Math.PI * 2);
      context.fill();
    });
    context.shadowBlur=0;
  }
  window.addEventListener('pagehide',stopTracking);
})();
