(() => {
  const button = document.getElementById('music-hand-toggle');
  const video = document.getElementById('music-hand-video');
  const status = document.getElementById('music-hand-status');
  const preview = document.querySelector('.music-hand-frame');
  const overlay = document.getElementById('music-hand-overlay');
  const context = overlay.getContext('2d');
  const inputFrame = document.createElement('canvas');
  const inputContext = inputFrame.getContext('2d', { willReadFrequently: true });
  const bones = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
  const fingers = [[8,6],[12,10],[16,14],[20,18]];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  let stream = null, starting = false, runId = 0, detectTimer = null, watchdog = null;
  let candidate = '', frames = 0, sent = '', neutralFrames = 0;

  function stopCamera() {
    runId++;
    starting = false;
    clearTimeout(detectTimer);
    clearTimeout(watchdog);
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    preview.hidden = true;
    context.clearRect(0, 0, overlay.width, overlay.height);
    candidate = sent = '';
    frames = neutralFrames = 0;
    button.disabled = false;
    button.textContent = '카메라 손짓 켜기 · 开启表情手势';
  }

  function drawSkeletons(hands) {
    if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
      overlay.width = video.videoWidth;
      overlay.height = video.videoHeight;
    }
    context.clearRect(0, 0, overlay.width, overlay.height);
    context.strokeStyle = '#fff';
    context.fillStyle = '#a8e9ff';
    context.lineWidth = 2;
    for (const { keypoints } of hands) {
      for (const [from, to] of bones) {
        context.beginPath();
        context.moveTo(keypoints[from].x, keypoints[from].y);
        context.lineTo(keypoints[to].x, keypoints[to].y);
        context.stroke();
      }
      for (const point of keypoints) {
        context.beginPath();
        context.arc(point.x, point.y, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function extended(p) {
    return fingers.map(([tip, joint]) => distance(p[0], p[tip]) > distance(p[0], p[joint]) * 1.1);
  }

  function classifyPair(a, b) {
    const scale = (distance(a[0], a[9]) + distance(b[0], b[9])) / 2;
    if (scale < 14) return '';

    const upright = p => {
      const rise = p[0].y - p[9].y;
      return rise > scale * .62 && Math.abs(p[0].x - p[9].x) < rise * .55 &&
        extended(p).filter(Boolean).length >= 3;
    };
    if (upright(a) && upright(b) && distance(a[9], b[9]) < scale * .88 &&
      distance(a[0], b[0]) < scale * 1.2 && distance(a[12], b[12]) < scale * .95) return '🙏';

    const thumbY = (a[4].y + b[4].y) / 2;
    const indexY = (a[8].y + b[8].y) / 2;
    if (Math.abs(a[9].x - b[9].x) > scale * .55 && distance(a[4], b[4]) < scale * .83 &&
      distance(a[8], b[8]) < scale * .85 && thumbY - indexY > scale * .32) return '❤️';
    return '';
  }

  function cross(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  function fingerHeart(p, scale) {
    const indexLength = distance(p[6], p[8]);
    const thumbLength = distance(p[3], p[4]);
    if (indexLength < scale * .25 || thumbLength < scale * .15 ||
      distance(p[4], p[8]) > scale * .56) return false;

    const thumbRootSide = cross(p[6], p[8], p[3]);
    const thumbTipSide = cross(p[6], p[8], p[4]);
    const indexRootSide = cross(p[3], p[4], p[6]);
    const indexTipSide = cross(p[3], p[4], p[8]);
    const allowance = scale * .15;
    // The two finger segments cross, allowing a small gap when a tip occludes the other.
    const onOppositeSides = (a, b, band) => a * b <= 0 || Math.min(Math.abs(a), Math.abs(b)) <= band;
    return Math.abs(thumbTipSide - thumbRootSide) > indexLength * thumbLength * .4 &&
      onOppositeSides(thumbRootSide, thumbTipSide, indexLength * allowance) &&
      onOppositeSides(indexRootSide, indexTipSide, thumbLength * allowance);
  }

  function classifySingle(p) {
    const scale = distance(p[0], p[9]);
    if (scale < 14) return '';
    const [index, ...others] = extended(p);
    if (others.filter(Boolean).length > 1) return '';

    const thumbX = p[4].x - p[2].x;
    const thumbY = p[4].y - p[2].y;
    if (!index && thumbY < -scale * .57 && Math.abs(thumbX) < -thumbY * .72 &&
      p[4].y < p[5].y - scale * .22) return '👍';

    const indexUp = p[5].y - p[8].y;
    if (index && indexUp > scale * .55 && Math.abs(p[8].x - p[5].x) < indexUp * .65 &&
      Math.abs(thumbX) > scale * .42 && Math.abs(thumbY) < Math.abs(thumbX) * .65 &&
      distance(p[4], p[8]) > scale * .62) return '😭';

    return fingerHeart(p, scale) ? '😊' : '';
  }

  function receive(results) {
    clearTimeout(watchdog);
    const hands = window.deskHandPose.validHands(results);
    drawSkeletons(hands);
    const gesture = hands.length === 2 ? classifyPair(hands[0].keypoints, hands[1].keypoints) :
      hands.length === 1 ? classifySingle(hands[0].keypoints) : '';
    if (gesture !== candidate) {
      candidate = gesture;
      frames = 0;
    }
    if (!gesture) {
      if (++neutralFrames >= 2) sent = '';
      status.textContent = hands.length ? '아래 손동작을 해 보세요 · 试试下方的手势' :
        '손을 화면에 보여 주세요 · 请把手放进画面';
      return;
    }
    neutralFrames = 0;
    if (++frames < 3 || sent === gesture) return;
    sent = gesture;
    status.textContent = `${gesture} 인식됨 · 已识别`;
    window.dispatchEvent(new CustomEvent('music-hand-reaction', { detail: gesture }));
  }

  function detect(tracker, run) {
    const loop = async () => {
      if (run !== runId) return;
      try {
        if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
          if (inputFrame.width !== video.videoWidth || inputFrame.height !== video.videoHeight) {
            inputFrame.width = video.videoWidth;
            inputFrame.height = video.videoHeight;
          }
          inputContext.drawImage(video, 0, 0);
          const results = await tracker.detect(inputFrame);
          if (run !== runId) return;
          receive(results);
        }
        detectTimer = setTimeout(loop, 60);
      } catch (error) {
        if (run !== runId) return;
        stopCamera();
        status.textContent = '인식 실패 · 手势识别失败：' + error.message;
      }
    };
    watchdog = setTimeout(() => {
      if (run !== runId) return;
      stopCamera();
      status.textContent = '손 인식 응답 없음 · 手部识别未返回结果，请重试';
    }, 20000);
    loop();
  }

  button.addEventListener('click', async () => {
    if (stream) {
      stopCamera();
      status.textContent = '카메라 꺼짐 · 摄像头已关闭';
      return;
    }
    if (starting) return;
    starting = true;
    button.disabled = true;
    const run = ++runId;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('请使用 localhost 或 HTTPS 打开页面');
      status.textContent = '카메라 연결 중 · 正在启动摄像头';
      const acquired = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false
      });
      if (run !== runId) {
        acquired.getTracks().forEach(track => track.stop());
        return;
      }
      stream = acquired;
      video.srcObject = stream;
      await video.play();
      if (run !== runId) return;
      preview.hidden = false;
      button.disabled = false;
      button.textContent = '카메라 끄기 · 关闭摄像头';
      status.textContent = '손 모델 로딩 중 · 手部模型加载中';
      const tracker = await window.deskHandPose.create();
      if (run !== runId) return;
      status.textContent = '손을 화면에 보여 주세요 · 请把手放进画面';
      detect(tracker, run);
    } catch (error) {
      if (run !== runId) return;
      stopCamera();
      const reasons = {
        NotAllowedError: '카메라 권한을 허용해 주세요 · 请允许摄像头权限',
        NotReadableError: '다른 카메라 페이지를 닫아 주세요 · 请关闭其他正在使用摄像头的页面'
      };
      status.textContent = reasons[error.name] || ('시작 실패 · 启动失败：' + error.message);
    } finally {
      if (run === runId) {
        starting = false;
        button.disabled = false;
      }
    }
  });
  addEventListener('pagehide', stopCamera);
})();
