// 나의 모델 url로 교체
const URL = "https://teachablemachine.withgoogle.com/models/QJL1bnH-p/";
let video;
let model, maxPredictions;
let btn;
let poseData = null;
let label = "ready";
let pg; // 모델에 넣을 화면 (티처블머신과 같은 200×200, 좌우반전)

function setup() {
createCanvas(windowWidth, windowHeight);
video = createCapture(VIDEO);
video.hide();
pg = createGraphics(200, 200);
pg.pixelDensity(1); // 레티나 화면에서도 실제 200×200 픽셀로 (기본은 2배인 400×400이 됨)

btn = createButton("Start");
btn.position(20, 40);
btn.mousePressed(initiate);
}
// 비동기처리 함수 안에서만 await 쓸수있음 (이 작업 끝날때까지 기다리게 함)
// 모델 로드 완료되기전에 다음 코드 실행하는 것 예방하기 위함.
async function initiate() {
// 2. 모델 로드
const modelURL = URL + "model.json";
const metadataURL = URL + "metadata.json";
// load the model and metadata
// Refer to tmImage.loadFromFiles() in the API to support files from a file picker
// Note: the pose library adds a tmPose object to your window (window.tmPose)
model = await tmPose.load(modelURL, metadataURL);
maxPredictions = model.getTotalClasses();

// 3. 예측 시작
predictLoop();
}

function draw() {
background(0);
// 1. 카메라 원본을 비율 그대로, 화면 높이에 맞춰 크게 그리기 (좌우반전)
let k = min(width / video.width, height / video.height); // 확대 비율
let vw = video.width * k;
let vh = video.height * k;
push();
translate(width / 2, height / 2);
scale(-1, 1);
image(video, -vw / 2, -vh / 2, vw, vh);
pop();

// 2. 관절 그리기
// 관절 좌표는 pg(200×200) 기준 → 화면에 그려진 영상의 가운데 정사각형 크기로 키우기
// pg는 이미 좌우반전되어 있으므로 여기서는 뒤집지 않음
let size = min(video.width, video.height) * k;
push();
translate((width - size) / 2, (height - size) / 2);
scale(size / 200);

// 실제 인식 범위 표시 (모델이 보는 가운데 정사각형)
noFill();
stroke(0, 255, 255);
strokeWeight(2 / (size / 200)); // 확대돼도 선 굵기는 2픽셀로 유지
rect(0, 0, 200, 200);

// 포즈 키포인트/스켈레톤 그리기 (tmPose 도구를 p5의 2D context로 사용)
// ✅ pose → poseData, ctx → drawingContext
if (poseData) {
  // 이 신뢰도보다 낮은 관절은 무시함. 50%
  const minPartConfidence = 0.5;
  tmPose.drawKeypoints(poseData.keypoints, minPartConfidence, drawingContext);
  tmPose.drawSkeleton(poseData.keypoints, minPartConfidence, drawingContext);
}
pop();

// 라벨 출력
fill(255);
textAlign(CENTER);
textSize(300);
if (label === "Class 1") {
  //text("Class 1", width / 2, height / 2 + 150);
} else if (label === "Class 2") {
  text("Class 2", width / 2, height / 2 + 150);
} else if (label === "Class 3") {
  text("Class 3", width / 2, height / 2 + 150);
}
}

async function predictLoop() {
// 티처블머신이 학습한 화면과 똑같이 만들기
// 1. 영상 가운데를 정사각형으로 자르고  2. 좌우 뒤집어서  3. 200×200 pg에 그리기
let s = min(video.width, video.height);
pg.push();
pg.translate(200, 0);
pg.scale(-1, 1);
pg.image(
  video,
  0,
  0,
  200,
  200,
  (video.width - s) / 2,
  (video.height - s) / 2,
  s,
  s,
);
pg.pop();

// Prediction #1: run input through posenet
// estimatePose can take in an image, video or canvas html element
// 그냥 결과 객체이 있는 두개의 속성을 변수로 각각 저장하는것을..한번에 쓴 코드.
const { pose, posenetOutput } = await model.estimatePose(pg.elt); // video.elt 대신 pg.elt
/**
 * 이 외에도...
 * pose.keypoints : 17개 신체부위 좌표,신뢰도점수
 * pose.keypoints[0].part : nose, leftEye같은 부위 이름
 * pose.keypoints[0].position.x/y : 좌표
 * posenetOutput : 포즈넷 내부에서 만든 신경망 텐서 데이터
 */
// Prediction 2: run input through teachable machine classification model
const prediction = await model.predict(posenetOutput);
print(prediction);
// prediction 구조 : 배열 > 오브젝트 (클래스이름, 확률)
// [
//   {className: "Class 1", probability: 0.9999966621398926},
//   {className: "Class 2", probability: 0.000003364262738614343}
// ]

// 확률이 가장 큰 라벨 선택
let topLabel = "ready";
let topProb = 0;
for (let i = 0; i < prediction.length; i++) {
  if (prediction[i].probability > topProb) {
    topProb = prediction[i].probability;
    topLabel = prediction[i].className;
  }
}
label = topLabel;
poseData = pose;

// 다음 프레임
// 자바스크립트의 반복 실행 루프 만드는 함수
requestAnimationFrame(predictLoop);
}

