const update = (obj, changes) => ({ ...obj, ...changes });

const CIRCUMFERENCE = 2 * Math.PI * 90;
const WORK_MINUTES = 25;
const BREAK_MINUTES = 5;

const initialState = {
  workDuration: WORK_MINUTES * 60,
  breakDuration: BREAK_MINUTES * 60,
  timeLeft: WORK_MINUTES * 60,
  isRunning: false,
  isBreak: false,
  sessions: 0,
  timerId: null,
};

let state = { ...initialState };

const $time = document.getElementById("timeDisplay");
const $mode = document.getElementById("modeLabel");
const $progress = document.getElementById("progressRing");
const $btnStart = document.getElementById("btnStart");
const $btnReset = document.getElementById("btnReset");
const $sessionCount = document.getElementById("sessionCount");
const $presets = document.querySelectorAll(".preset");

let prevIsBreak = false;
let prevIsRunning = false;
let prevSessions = 0;
let prevButtonText = "";

function getTotalSeconds() {
  return state.isBreak ? state.breakDuration : state.workDuration;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function setProgress(percent) {
  const offset = CIRCUMFERENCE - (percent / 100) * CIRCUMFERENCE;
  $progress.style.strokeDashoffset = offset;
}

let audioCtx = null;
function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playChime() {
  const ctx = getAudioContext();
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + i * 0.15);
    osc.stop(ctx.currentTime + i * 0.15 + 0.4);
  });
}

function notify(title, body) {
  if (window.electronAPI) {
    window.electronAPI.showNotification({ title, body });
  }
}

function render() {
  $time.textContent = formatTime(state.timeLeft);

  const totalSeconds = getTotalSeconds();
  const percent = totalSeconds > 0 ? 100 - (state.timeLeft / totalSeconds) * 100 : 100;
  setProgress(percent);

  if (state.isBreak !== prevIsBreak) {
    prevIsBreak = state.isBreak;
    if (state.isBreak) {
      $mode.textContent = "休息";
      $progress.classList.add("break");
    } else {
      $mode.textContent = "专注";
      $progress.classList.remove("break");
    }
  }

  if (state.isRunning !== prevIsRunning) {
    prevIsRunning = state.isRunning;
    if (state.isRunning) {
      $btnStart.classList.add("pause");
    } else {
      $btnStart.classList.remove("pause");
    }
  }

  const buttonText = state.isRunning ? "暂停" : (state.timeLeft === totalSeconds ? "开始" : "继续");
  if (buttonText !== prevButtonText) {
    prevButtonText = buttonText;
    $btnStart.textContent = buttonText;
  }

  if (state.sessions !== prevSessions) {
    prevSessions = state.sessions;
    $sessionCount.textContent = state.sessions;
  }
}

function tick() {
  if (!state.isRunning) return;

  if (state.timeLeft <= 0) {
    switchMode();
    return;
  }

  state = update(state, { timeLeft: state.timeLeft - 1 });
  render();
}

function switchMode() {
  stopTimer();

  const wasBreak = state.isBreak;

  if (wasBreak) {
    state = update(state, {
      timeLeft: state.workDuration,
      isRunning: false,
      isBreak: false,
      sessions: state.sessions + 1,
    });
    playChime();
    notify("番茄完成！", "休息结束，开始新的专注时段。");
  } else {
    state = update(state, {
      timeLeft: state.breakDuration,
      isRunning: false,
      isBreak: true,
    });
    playChime();
    notify("休息时间！", "25分钟专注结束，休息一下吧。");
  }

  render();
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state = update(state, { timerId: null });
  }
}

function startTimer() {
  stopTimer();
  const id = setInterval(tick, 1000);
  state = update(state, { timerId: id, isRunning: true });
}

function toggleTimer() {
  if (state.isRunning) {
    stopTimer();
    state = update(state, { isRunning: false });
  } else {
    startTimer();
  }
  render();
}

function resetTimer() {
  stopTimer();
  const totalSeconds = getTotalSeconds();
  state = update(state, {
    timeLeft: totalSeconds,
    isRunning: false,
  });
  render();
}

function setPreset(workMin, breakMin) {
  stopTimer();
  state = update(state, {
    workDuration: workMin * 60,
    breakDuration: breakMin * 60,
    timeLeft: workMin * 60,
    isRunning: false,
    isBreak: false,
  });
  render();
}

$btnStart.addEventListener("click", toggleTimer);
$btnReset.addEventListener("click", resetTimer);

$presets.forEach((btn) => {
  btn.addEventListener("click", () => {
    const w = parseInt(btn.dataset.work);
    const b = parseInt(btn.dataset.break);
    setPreset(w, b);

    $presets.forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
  });
});

document.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    toggleTimer();
  }
});

render();
