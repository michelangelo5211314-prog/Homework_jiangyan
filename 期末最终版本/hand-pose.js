(() => {
  const vendor = new URL('vendor/', document.currentScript.src);
  let libraryPromise;

  function loadLibrary() {
    if (typeof window.ml5?.handPose === 'function') return Promise.resolve(window.ml5);
    libraryPromise ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/ml5@1.4.0/dist/ml5.min.js';
      script.onload = () => {
        if (typeof window.ml5?.handPose === 'function') resolve(window.ml5);
        else reject(new Error('本地 ml5.js 版本缺少 HandPose'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('本地 ml5.js 加载失败'));
      };
      document.head.append(script);
    }).catch(error => {
      libraryPromise = undefined;
      throw error;
    });
    return libraryPromise;
  }

  async function create() {
    if (!/^https?:$/.test(location.protocol)) {
      throw new Error('请通过项目的 localhost 地址打开，浏览器需要从本地服务器读取模型');
    }
    const ml5 = await loadLibrary();
    const model = await ml5.handPose({
      runtime: 'tfjs',
      modelType: 'lite',
      maxHands: 2,
      flipHorizontal: false,
      detectorModelUrl: new URL('handpose/detector/model.json', vendor).href,
      landmarkModelUrl: new URL('handpose/landmark/model.json', vendor).href
    });
    await model.ready;
    return model;
  }

  // HandPose already filters out detections that fail its model threshold.
  function validHands(results) {
    return Array.isArray(results) ? results.filter(hand => {
      const points = hand?.keypoints;
      return Array.isArray(points) && points.length >= 21 &&
        points.every(point => Number.isFinite(point?.x) && Number.isFinite(point?.y));
    }) : [];
  }

  window.deskHandPose = { create, validHands };
})();
