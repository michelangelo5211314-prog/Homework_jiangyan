/*
  손 제스처 제어 · 手势控制
  ml5 HandPose 랜드마크로 6개의 간단한 몸 동작을 감지합니다.
  使用 ml5 HandPose 的手部关键点识别六种基础身体互动。
*/
(() => {
  const cameraButton = document.getElementById('gesture-enable');
  const video = document.getElementById('gesture-video');
  const canvas = document.getElementById('gesture-canvas');
  const state = document.getElementById('gesture-state');
  const action = document.getElementById('gesture-action');
  const empty = document.getElementById('gesture-empty');
  const context = canvas.getContext('2d');

  let hands = [], pairHistory = [], wristHistory = [], lastAction = '', lastActionAt = 0;
  let pinchBaseline = null, pinchSmooth = null;

  // 카메라 권한은 버튼 클릭 후에만 요청합니다.
  // 摄像头权限只在点击按钮后请求。
  cameraButton.addEventListener('click', async () => {
    try {
      cameraButton.disabled = true;
      cameraButton.textContent = '연결 중 · 连接中';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
      empty.hidden = true;
      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);
      if (!window.ml5) throw new Error('ml5 did not load');
      // maxHands: 2가 없으면 두 손을 동시에 찾지 못할 수 있습니다.
      // 没有 maxHands: 2 时，模型可能只追踪一只手，双开门便不会触发。
      const handPose = await ml5.handPose({ flipped: true, maxHands: 2 });
      state.textContent = '手部模型加载中…';
      if (handPose.ready) await handPose.ready;
      handPose.detectStart(video, results => {
        hands = (results || []).slice().sort((a, b) => (wrist(a)?.x || 0) - (wrist(b)?.x || 0));
        rememberMovement();
      });
      empty.hidden = true;
      cameraButton.hidden = true;
      drawLoop();
    } catch (error) {
      console.error(error);
      if (video.srcObject) video.srcObject.getTracks().forEach(track => track.stop());
      video.srcObject = null;
      empty.hidden = false;
      empty.textContent = '카메라 또는 손 인식을 시작할 수 없어요 · 摄像头或手势模型启动失败';
      cameraButton.disabled = false;
      cameraButton.textContent = '다시 시도 · 重试';
      state.textContent = '권한 필요 · 需要权限';
    }
  });

  const help = document.querySelector('.gesture-help');
  if (help) help.textContent = '拇指与食指分开放大，靠近缩小';
  // 已授权时自动启动；浏览器阻止时保留重试按钮。
  cameraButton.click();

  function resizeCanvas() {
    const box = video.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(box.width * devicePixelRatio));
    canvas.height = Math.max(1, Math.round(box.height * devicePixelRatio));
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
  function getHand(side) {
    return hands.find(hand=>String(hand.handedness?.label || hand.handedness || hand.label || '').toLowerCase()===side);
  }

  // 최근 여러 프레임을 기록합니다. 한 프레임만 비교하면 손 순서가 바뀌거나
  // 추적이 흔들릴 때 동작을 놓치기 쉽습니다.
  // 记录连续多帧。只比较一帧容易因手部顺序变化或追踪抖动而漏判。
  function rememberMovement() {
    // 두 손가락 사이의 변화를 손바닥 크기로 보정합니다.
    // 按掌心大小归一化拇指与食指距离，减少手离摄像头远近造成的影响。
    const hand=hands.length===1?hands[0]:null;
    const thumb=hand&&tip(hand,'thumb_tip'), index=hand&&tip(hand,'index_finger_tip');
    const base=hand&&wrist(hand), middle=hand&&(tip(hand,'middle_finger_mcp')||hand.keypoints?.[9]);
    if(thumb&&index&&base&&middle&&!document.body.classList.contains('choosing-cards')){
      const palm=distance(base,middle);
      if(palm>15){
        const gap=distance(thumb,index)/palm;
        pinchSmooth=pinchSmooth===null?gap:pinchSmooth*.7+gap*.3;
        if(pinchBaseline===null)pinchBaseline=pinchSmooth;
        const change=pinchSmooth-pinchBaseline;
        if(Math.abs(change)>.16){
          window.dispatchEvent(new CustomEvent('deskzoom',{detail:change>0?1:-1}));
          action.textContent=change>0?'两指分开：放大':'两指靠近：缩小';
          pinchBaseline=pinchSmooth;
        }
      }else{pinchBaseline=null;pinchSmooth=null;}
    }else{pinchBaseline=null;pinchSmooth=null;}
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
    const w = canvas.width, h = canvas.height;
    context.clearRect(0, 0, w, h);
    const pairAction = twoHandAction();
    let kind = pairAction;
    if (!kind && hands[0]) {
      const shape = handShape(hands[0]);
      kind = isWaving() ? 'wave' : shape;
      const finger = tip(hands[0], 'index_finger_tip');
      const thumb = tip(hands[0], 'thumb_tip');
      const base = wrist(hands[0]);
      const middleBase = tip(hands[0], 'middle_finger_mcp') || hands[0].keypoints?.[9];
      if (finger && thumb && base && middleBase && window.cardHandMove) {
        const palmWidth = Math.max(distance(base, middleBase), 20);
        // 화면 좌표는 거울처럼 표시하고, 집기는 손 크기에 비례합니다.
        // 将镜像食指坐标映射到屏幕；按手掌大小判断捏合。
        window.cardHandMove({x:Math.max(0,Math.min(1,finger.x/video.videoWidth)),y:Math.max(0,Math.min(1,finger.y/video.videoHeight)),pinch:distance(finger,thumb)<palmWidth*.48});
      }
      if (finger) drawFinger(finger, w / Math.max(video.videoWidth, 1), h / Math.max(video.videoHeight, 1));
    }
    // 감지한 모든 손의 뼈대를 표시합니다. 为识别到的每只手绘制骨架连线。
    hands.forEach(hand => drawLandmarks(hand, w / Math.max(video.videoWidth, 1), h / Math.max(video.videoHeight, 1)));
    if (kind && !document.body.classList.contains('choosing-cards') && !getHand('right') && !getHand('left')) trigger(kind);
    state.textContent = hands.length ? `손 ${hands.length}개 · ${hands.length} 只手` : '손을 보여 주세요 · 请出示手部';
    if (hands.length === 2 && !kind) action.textContent = '두 손을 펴고 좌우로 벌리세요 · 张开双手向两侧移动';
  }

  function drawFinger(finger, xScale, yScale) {
    const x = (video.videoWidth - finger.x) * xScale, y = finger.y * yScale;
    context.beginPath(); context.arc(x, y, 10 * devicePixelRatio, 0, Math.PI * 2);
    context.fillStyle = '#ffdb72'; context.shadowColor = '#ffb13b'; context.shadowBlur = 16 * devicePixelRatio;
    context.fill(); context.shadowBlur = 0;
  }

  // 모든 관절 점을 그려서 사용자가 손 인식이 실제로 작동하는지 바로 확인합니다.
  // 绘制全部手部关节点，让使用者立刻确认模型是否真的识别到了手。
  function drawLandmarks(hand, xScale, yScale) {
    const points = hand.keypoints || [];
    const links = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
      [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
      [13,17],[0,17],[17,18],[18,19],[19,20]];
    context.strokeStyle = '#ffe0a0';
    context.lineWidth = 2 * devicePixelRatio;
    context.lineCap = 'round';
    links.forEach(([from, to]) => {
      if (!points[from] || !points[to]) return;
      context.beginPath();
      context.moveTo((video.videoWidth - points[from].x) * xScale, points[from].y * yScale);
      context.lineTo((video.videoWidth - points[to].x) * xScale, points[to].y * yScale);
      context.stroke();
    });
    context.fillStyle = '#fff2b1';
    points.forEach(point => {
      context.beginPath();
      context.arc((video.videoWidth - point.x) * xScale, point.y * yScale, 2.5 * devicePixelRatio, 0, Math.PI * 2);
      context.fill();
    });
  }
})();
