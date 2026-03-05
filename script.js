// 変数の初期化
let audioCtx = null;
let isAlarmRinging = false;
let snoozeCount = 0;
let alarmTimeStr = null;
let currentInterval = null;

// DOM要素の取得
const timeDisplay = document.getElementById('current-time');
const alarmInput = document.getElementById('alarm-time');
const setBtn = document.getElementById('set-btn');
const stopBtn = document.getElementById('stop-btn');
const snoozeBtn = document.getElementById('snooze-btn');
const statusMsg = document.getElementById('status-msg');
const setupPanel = document.getElementById('setup-panel');
const ringingPanel = document.getElementById('ringing-panel');
const snoozeCountDisplay = document.getElementById('snooze-count');

// 時計の更新ループ
setInterval(() => {
  const now = new Date();
  const hs = ("0" + now.getHours()).slice(-2);
  const ms = ("0" + now.getMinutes()).slice(-2);
  const ss = ("0" + now.getSeconds()).slice(-2);
  timeDisplay.innerText = `${hs}:${ms}:${ss}`;

  // アラーム時間のチェック
  const currentTimeStr = `${hs}:${ms}`;
  if (alarmTimeStr === currentTimeStr && !isAlarmRinging && ss === "00") {
    startAlarmRinging();
  }
}, 1000);

// アラームセット
setBtn.addEventListener('click', () => {
  if (!alarmInput.value) {
    alert("時間を設定してください！");
    return;
  }
  alarmTimeStr = alarmInput.value;
  statusMsg.innerText = `🔥 警告: ${alarmTimeStr} に爆音アラームが作動します！`;
  statusMsg.classList.add('active');
  snoozeCount = 0;
  
  // 初回だけAudioContextを初期化する（ブラウザのautoplay制限対策）
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
});

// ハードロックなディストーションサウンドを生成する関数
function makeDistortionCurve(amount) {
  let k = typeof amount === 'number' ? amount : 50,
    n_samples = 44100,
    curve = new Float32Array(n_samples),
    deg = Math.PI / 180,
    i = 0,
    x;
  for (; i < n_samples; ++i) {
    x = i * 2 / n_samples - 1;
    curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

// 超高速で鳴らす爆音ハードロックコード
function playHardRockChord() {
  if (!audioCtx) return;

  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const distortion = audioCtx.createWaveShaper();

  // 荒々しい波形
  o1.type = 'sawtooth';
  o2.type = 'square';

  // スヌーズ回数が増えるほど音が高くなり切迫感が増す
  const baseFreq = 82.41 + (snoozeCount * 20);
  o1.frequency.setValueAtTime(baseFreq, audioCtx.currentTime); 
  o2.frequency.setValueAtTime(baseFreq * 1.5, audioCtx.currentTime); // 完全5度のパワーコード

  // 激しいディストーション
  distortion.curve = makeDistortionCurve(400);
  distortion.oversample = '4x';

  // 基本音量（スヌーズするたびに爆音化）
  let vol = Math.min(1.0, 0.4 + (snoozeCount * 0.2));
  
  // アタックの強いリズム
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);

  o1.connect(distortion);
  o2.connect(distortion);
  distortion.connect(gain);
  gain.connect(audioCtx.destination);

  o1.start();
  o2.start();
  o1.stop(audioCtx.currentTime + 0.2);
  o2.stop(audioCtx.currentTime + 0.2);
}

// アラーム開始
function startAlarmRinging() {
  if (isAlarmRinging) return;
  isAlarmRinging = true;

  // UIの切り替え
  document.body.classList.add('ringing');
  setupPanel.classList.add('hidden');
  ringingPanel.classList.remove('hidden');

  // ブラウザの仕様で無効化されている場合は再開
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  } else if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }

  // とにかく速くてうるさいテンポ（スヌーズごとにさらに速くなる）
  let currentTempo = Math.max(60, 160 - (snoozeCount * 20)); // ms単位の間隔
  
  currentInterval = setInterval(playHardRockChord, currentTempo);
}

// 完全に止める
stopBtn.addEventListener('click', () => {
  isAlarmRinging = false;
  snoozeCount = 0;
  alarmTimeStr = null;
  
  if (currentInterval) clearInterval(currentInterval);
  
  // UIリセット
  document.body.classList.remove('ringing');
  setupPanel.classList.remove('hidden');
  ringingPanel.classList.add('hidden');
  snoozeCountDisplay.innerText = "0";
  statusMsg.innerText = 'アラームはセットされていません';
  statusMsg.classList.remove('active');
  alarmInput.value = "";
});

// スヌーズ機能
snoozeBtn.addEventListener('click', () => {
  if (!isAlarmRinging) return;
  
  // スヌーズ処理
  isAlarmRinging = false;
  snoozeCount++;
  snoozeCountDisplay.innerText = snoozeCount;
  
  if (currentInterval) clearInterval(currentInterval);
  
  document.body.classList.remove('ringing');
  setupPanel.classList.remove('hidden');
  ringingPanel.classList.add('hidden');
  
  // 音量が大きくなることを表示
  statusMsg.innerText = `⚠️ スヌーズ中... (音量レベル: ${snoozeCount + 1}) \n 記事での動作確認用に、「5秒後」にすぐ再始動します！`;
  statusMsg.classList.add('active');

  // 本来は5分後ですが、記事ですぐ確認できるように5秒後に再始動します
  setTimeout(() => {
    // もしその間に「完全に止める」ボタンが押されていなければ再開
    if (alarmTimeStr !== null) {
      startAlarmRinging();
    }
  }, 5000);
});
