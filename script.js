const setCountInput = document.querySelector("#setCount");
const workSecondsInput = document.querySelector("#workSeconds");
const restSecondsInput = document.querySelector("#restSeconds");
const timeDisplay = document.querySelector("#timeDisplay");
const phaseLabel = document.querySelector("#phaseLabel");
const cycleInfo = document.querySelector("#cycleInfo");
const summaryText = document.querySelector("#summaryText");
const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");
const resetButton = document.querySelector("#resetButton");

// work.mp3 source: Pixabay / Poradovskyi-52868186
const workAudio = new Audio("audio/work.mp3");
// rest.mp3 source: Pixabay / do_what_you_want-47109921
const restAudio = new Audio("audio/rest.mp3");

workAudio.preload = "auto";
restAudio.preload = "auto";

const state = {
  isRunning: false,
  phase: "ready",
  secondsLeft: 60,
  intervalId: null,
  completedCycles: 0,
  maxCycles: 0,
  soundTimer: null,
  remainingMs: 60000,
  phaseEndTime: null,
};

function readConfig() {
  const setCount = Math.max(1, Number(setCountInput.value) || 5);
  const workSeconds = Math.max(10, Number(workSecondsInput.value) || 60);
  const restSeconds = Math.max(10, Number(restSecondsInput.value) || 60);
  const cycleSeconds = workSeconds + restSeconds;
  const totalSeconds = setCount * cycleSeconds;

  return {
    setCount,
    workSeconds,
    restSeconds,
    cycleSeconds,
    totalSeconds,
  };
}

function formatSeconds(seconds) {
  return String(Math.max(0, Math.ceil(seconds))).padStart(2, "0");
}

function updateSummary() {
  const config = readConfig();
  const totalMinutes = Math.floor(config.totalSeconds / 60);
  const totalRemainderSeconds = config.totalSeconds % 60;
  cycleInfo.textContent = `운동 ${config.workSeconds}초 / 휴식 ${config.restSeconds}초 / ${config.setCount}세트`;
  summaryText.textContent = totalRemainderSeconds > 0
    ? `총 ${totalMinutes}분 ${totalRemainderSeconds}초`
    : `총 ${totalMinutes}분`;

  if (!state.isRunning && state.phase === "ready") {
    state.remainingMs = config.workSeconds * 1000;
    syncSecondsFromRemaining();
    render();
  }
}

function render() {
  timeDisplay.textContent = formatSeconds(state.secondsLeft);

  if (state.phase === "work") {
    phaseLabel.textContent = `운동 ${state.completedCycles + 1}/${state.maxCycles}`;
  } else if (state.phase === "rest") {
    phaseLabel.textContent = `휴식 ${state.completedCycles + 1}/${state.maxCycles}`;
  } else if (state.phase === "done") {
    phaseLabel.textContent = "완료";
  } else {
    phaseLabel.textContent = "준비";
  }

  document.body.dataset.phase = state.phase;
}

function syncSecondsFromRemaining() {
  state.secondsLeft = Math.max(0, Math.ceil(state.remainingMs / 1000));
}

function stopSound() {
  if (state.soundTimer) {
    clearTimeout(state.soundTimer);
    state.soundTimer = null;
  }

  [workAudio, restAudio].forEach((audio) => {
    audio.pause();
    audio.currentTime = 0;
  });
}

function playPhaseSound(phase, durationSeconds) {
  stopSound();
  const audio = phase === "work" ? workAudio : restAudio;

  audio.loop = true;
  audio.currentTime = 0;
  audio.play().catch(() => {
    // Ignore missing-file or autoplay errors. Timer still runs.
  });

  state.soundTimer = window.setTimeout(() => {
    if (!audio.paused) {
      audio.pause();
      audio.currentTime = 0;
    }
    state.soundTimer = null;
  }, durationSeconds * 1000);
}

function finishTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.isRunning = false;
  state.phase = "done";
  state.secondsLeft = 0;
  state.remainingMs = 0;
  state.phaseEndTime = null;
  stopSound();
  render();
}

function beginPhase(phase, durationSeconds) {
  state.phase = phase;
  state.remainingMs = durationSeconds * 1000;
  state.phaseEndTime = performance.now() + state.remainingMs;
  syncSecondsFromRemaining();
  playPhaseSound(phase, durationSeconds);
  render();
}

function switchPhase() {
  const config = readConfig();

  if (state.phase === "work") {
    beginPhase("rest", config.restSeconds);
  } else if (state.phase === "rest") {
    state.completedCycles += 1;
    if (state.completedCycles >= state.maxCycles) {
      finishTimer();
      return;
    }

    beginPhase("work", config.workSeconds);
  }
}

function tick() {
  if (!state.phaseEndTime) {
    return;
  }

  state.remainingMs = state.phaseEndTime - performance.now();

  if (state.remainingMs <= 0) {
    switchPhase();
    return;
  }

  syncSecondsFromRemaining();
  render();
}

function startTimer() {
  if (state.isRunning) {
    return;
  }

  const config = readConfig();
  state.maxCycles = config.setCount;

  if (state.phase === "ready" || state.phase === "done") {
    state.completedCycles = 0;
    beginPhase("work", config.workSeconds);
  } else {
    state.phaseEndTime = performance.now() + state.remainingMs;
    syncSecondsFromRemaining();
    playPhaseSound(state.phase, Math.ceil(state.remainingMs / 1000));
    render();
  }

  state.isRunning = true;
  state.intervalId = window.setInterval(tick, 250);
}

function pauseTimer() {
  if (!state.isRunning) {
    return;
  }

  clearInterval(state.intervalId);
  state.intervalId = null;
  state.isRunning = false;
  if (state.phaseEndTime) {
    state.remainingMs = Math.max(0, state.phaseEndTime - performance.now());
    state.phaseEndTime = null;
    syncSecondsFromRemaining();
    render();
  }
  stopSound();
}

function resetTimer() {
  const config = readConfig();
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.isRunning = false;
  state.completedCycles = 0;
  state.phase = "ready";
  state.maxCycles = config.setCount;
  state.remainingMs = config.workSeconds * 1000;
  state.phaseEndTime = null;
  syncSecondsFromRemaining();
  stopSound();
  render();
}

startButton.addEventListener("click", startTimer);
pauseButton.addEventListener("click", pauseTimer);
resetButton.addEventListener("click", resetTimer);

[setCountInput, workSecondsInput, restSecondsInput].forEach((input) => {
  input.addEventListener("input", updateSummary);
});

updateSummary();
