let playlist = [
  {
    title: "Midnight Drive",
    artist: "Neon Waves",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    duration: null,
  },
  {
    title: "Golden Hour",
    artist: "Solar Echo",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    duration: null,
  },
  {
    title: "City Lights",
    artist: "Urban Pulse",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    duration: null,
  },
  {
    title: "Ocean Breeze",
    artist: "Coastal Drift",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
    duration: null,
  },
  {
    title: "Starfall",
    artist: "Cosmic Lane",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3",
    duration: null,
  },
];

const REPEAT = { OFF: "off", ALL: "all", ONE: "one" };

const audio = document.getElementById("audio");
const trackTitle = document.getElementById("trackTitle");
const trackArtist = document.getElementById("trackArtist");
const albumArt = document.getElementById("albumArt");
const playBtn = document.getElementById("playBtn");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const shuffleBtn = document.getElementById("shuffleBtn");
const repeatBtn = document.getElementById("repeatBtn");
const muteBtn = document.getElementById("muteBtn");
const volumeSlider = document.getElementById("volumeSlider");
const progressBar = document.getElementById("progressBar");
const progressFill = document.getElementById("progressFill");
const progressThumb = document.getElementById("progressThumb");
const currentTimeEl = document.getElementById("currentTime");
const durationEl = document.getElementById("duration");
const playlistEl = document.getElementById("playlist");
const fileInput = document.getElementById("fileInput");

const iconPlay = playBtn.querySelector(".icon-play");
const iconPause = playBtn.querySelector(".icon-pause");
const iconVolume = muteBtn.querySelector(".icon-volume");
const iconMuted = muteBtn.querySelector(".icon-muted");
const repeatOneBadge = repeatBtn.querySelector(".repeat-one-badge");

let currentIndex = 0;
let isPlaying = false;
let isShuffle = false;
let repeatMode = REPEAT.OFF;
let shuffleOrder = [];
let shufflePosition = 0;
let isDragging = false;
let volumeBeforeMute = 0.8;

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function parseFileName(filename) {
  return filename.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Untitled";
}

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function isLastTrack() {
  if (playlist.length === 0) return true;
  if (isShuffle) {
    if (shuffleOrder.length !== playlist.length) buildShuffleOrder();
    return shufflePosition === playlist.length - 1;
  }
  return currentIndex === playlist.length - 1;
}

function buildShuffleOrder() {
  shuffleOrder = playlist.map((_, i) => i);
  for (let i = shuffleOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffleOrder[i], shuffleOrder[j]] = [shuffleOrder[j], shuffleOrder[i]];
  }
  const currentPos = shuffleOrder.indexOf(currentIndex);
  if (currentPos > 0) {
    [shuffleOrder[0], shuffleOrder[currentPos]] = [shuffleOrder[currentPos], shuffleOrder[0]];
  }
  shufflePosition = 0;
}

function getTrackIndex(offset) {
  if (playlist.length === 0) return 0;

  if (!isShuffle) {
    return (currentIndex + offset + playlist.length) % playlist.length;
  }

  if (shuffleOrder.length !== playlist.length) {
    buildShuffleOrder();
  }

  shufflePosition = (shufflePosition + offset + playlist.length) % playlist.length;
  return shuffleOrder[shufflePosition];
}

function renderPlaylist() {
  playlistEl.innerHTML = "";

  playlist.forEach((track, index) => {
    const li = document.createElement("li");
    li.className = "playlist-item" + (index === currentIndex ? " active" : "");
    li.dataset.index = String(index);

    const indexSpan = document.createElement("span");
    indexSpan.className = "playlist-item-index";
    indexSpan.textContent = index === currentIndex && isPlaying ? "▶" : String(index + 1);

    const info = document.createElement("div");
    info.className = "playlist-item-info";

    const titleEl = document.createElement("div");
    titleEl.className = "playlist-item-title";
    titleEl.textContent = track.title;

    const artistEl = document.createElement("div");
    artistEl.className = "playlist-item-artist";
    artistEl.textContent = track.artist;

    info.append(titleEl, artistEl);

    const durationSpan = document.createElement("span");
    durationSpan.className = "playlist-item-duration";
    durationSpan.textContent = track.duration ? formatTime(track.duration) : "—";

    li.append(indexSpan, info, durationSpan);
    li.addEventListener("click", () => loadTrack(index, true));
    playlistEl.appendChild(li);
  });
}

function updateNowPlaying() {
  const track = playlist[currentIndex];
  if (!track) {
    trackTitle.textContent = "—";
    trackArtist.textContent = "—";
    renderPlaylist();
    return;
  }
  trackTitle.textContent = track.title;
  trackArtist.textContent = track.artist;
  renderPlaylist();
}

function setPlayingState(playing) {
  isPlaying = playing;
  iconPlay.classList.toggle("hidden", playing);
  iconPause.classList.toggle("hidden", !playing);
  albumArt.classList.toggle("playing", playing);
  playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  renderPlaylist();
}

function updateRepeatUI() {
  repeatBtn.classList.toggle("active", repeatMode !== REPEAT.OFF);
  repeatBtn.classList.toggle("repeat-one", repeatMode === REPEAT.ONE);
  repeatOneBadge.classList.toggle("hidden", repeatMode !== REPEAT.ONE);

  const labels = {
    [REPEAT.OFF]: "Repeat off",
    [REPEAT.ALL]: "Repeat all",
    [REPEAT.ONE]: "Repeat one",
  };
  repeatBtn.setAttribute("aria-label", labels[repeatMode]);
  repeatBtn.setAttribute("aria-pressed", String(repeatMode !== REPEAT.OFF));
}

function loadTrack(index, autoplay = false) {
  if (playlist.length === 0) return;

  currentIndex = Math.max(0, Math.min(index, playlist.length - 1));

  if (isShuffle) {
    if (shuffleOrder.length !== playlist.length) {
      buildShuffleOrder();
    }
    shufflePosition = shuffleOrder.indexOf(currentIndex);
    if (shufflePosition === -1) {
      buildShuffleOrder();
      shufflePosition = shuffleOrder.indexOf(currentIndex);
    }
  }

  const track = playlist[currentIndex];
  audio.src = track.src;
  updateNowPlaying();
  progressFill.style.width = "0%";
  progressThumb.style.left = "0%";
  currentTimeEl.textContent = "0:00";
  durationEl.textContent = track.duration ? formatTime(track.duration) : "0:00";

  if (autoplay) {
    audio.play().then(() => setPlayingState(true)).catch(() => setPlayingState(false));
  } else {
    setPlayingState(false);
  }
}

function togglePlay() {
  if (playlist.length === 0) return;

  if (!audio.src) {
    loadTrack(currentIndex, true);
    return;
  }

  if (isPlaying) {
    audio.pause();
    setPlayingState(false);
  } else {
    audio.play().then(() => setPlayingState(true)).catch(() => setPlayingState(false));
  }
}

function playNext() {
  if (playlist.length === 0) return;

  if (repeatMode === REPEAT.ONE) {
    loadTrack(currentIndex, true);
    return;
  }

  if (isLastTrack() && repeatMode === REPEAT.OFF) {
    setPlayingState(false);
    return;
  }

  const nextIndex = getTrackIndex(1);
  loadTrack(nextIndex, isPlaying || repeatMode === REPEAT.ALL);
}

function playPrev() {
  if (playlist.length === 0) return;

  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }

  const prevIndex = getTrackIndex(-1);
  loadTrack(prevIndex, isPlaying);
}

function toggleShuffle() {
  isShuffle = !isShuffle;
  shuffleBtn.classList.toggle("active", isShuffle);
  shuffleBtn.setAttribute("aria-pressed", String(isShuffle));
  if (isShuffle) {
    buildShuffleOrder();
  }
}

function cycleRepeat() {
  const order = [REPEAT.OFF, REPEAT.ALL, REPEAT.ONE];
  repeatMode = order[(order.indexOf(repeatMode) + 1) % order.length];
  updateRepeatUI();
}

function addLocalFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(f.name));
  if (files.length === 0) return;

  const startIndex = playlist.length;
  files.forEach((file) => {
    const objectUrl = URL.createObjectURL(file);
    playlist.push({
      title: parseFileName(file.name),
      artist: "Local file",
      src: objectUrl,
      duration: null,
      objectUrl,
    });
  });

  if (isShuffle) buildShuffleOrder();
  renderPlaylist();

  if (!isPlaying && playlist.length === files.length) {
    loadTrack(0, true);
  } else if (!isPlaying) {
    loadTrack(startIndex, true);
  } else {
    renderPlaylist();
  }
}

function revokeLocalUrls() {
  playlist.forEach((track) => {
    if (track.objectUrl) URL.revokeObjectURL(track.objectUrl);
  });
}

function updateProgressUI(ratio) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  progressFill.style.width = `${pct}%`;
  progressThumb.style.left = `${pct}%`;
  progressBar.setAttribute("aria-valuenow", String(Math.round(pct)));
}

function seekToRatio(ratio) {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  audio.currentTime = ratio * audio.duration;
  updateProgressUI(ratio);
  currentTimeEl.textContent = formatTime(audio.currentTime);
}

function seekBy(seconds) {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + seconds));
  updateProgressUI(audio.currentTime / audio.duration);
  currentTimeEl.textContent = formatTime(audio.currentTime);
}

function getRatioFromEvent(event) {
  const rect = progressBar.getBoundingClientRect();
  const clientX = event.touches ? event.touches[0].clientX : event.clientX;
  return (clientX - rect.left) / rect.width;
}

function setVolume(value) {
  const vol = Math.max(0, Math.min(1, value));
  audio.volume = vol;
  volumeSlider.value = String(Math.round(vol * 100));
  iconVolume.classList.toggle("hidden", vol === 0);
  iconMuted.classList.toggle("hidden", vol > 0);
  if (vol > 0) volumeBeforeMute = vol;
}

function adjustVolume(delta) {
  setVolume(audio.volume + delta);
}

function toggleMute() {
  if (audio.volume > 0) {
    volumeBeforeMute = audio.volume;
    setVolume(0);
  } else {
    setVolume(volumeBeforeMute || 0.8);
  }
}

function jumpToTrack(number) {
  const index = number - 1;
  if (index >= 0 && index < playlist.length) {
    loadTrack(index, true);
  }
}

playBtn.addEventListener("click", togglePlay);
prevBtn.addEventListener("click", playPrev);
nextBtn.addEventListener("click", playNext);
shuffleBtn.addEventListener("click", toggleShuffle);
repeatBtn.addEventListener("click", cycleRepeat);
muteBtn.addEventListener("click", toggleMute);

volumeSlider.addEventListener("input", (e) => {
  setVolume(Number(e.target.value) / 100);
});

fileInput.addEventListener("change", (e) => {
  if (e.target.files?.length) {
    addLocalFiles(e.target.files);
    e.target.value = "";
  }
});

audio.addEventListener("loadedmetadata", () => {
  playlist[currentIndex].duration = audio.duration;
  durationEl.textContent = formatTime(audio.duration);
  renderPlaylist();
});

audio.addEventListener("timeupdate", () => {
  if (isDragging) return;
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    updateProgressUI(audio.currentTime / audio.duration);
    currentTimeEl.textContent = formatTime(audio.currentTime);
  }
});

audio.addEventListener("ended", () => {
  playNext();
});

progressBar.addEventListener("mousedown", (e) => {
  isDragging = true;
  progressBar.classList.add("dragging");
  seekToRatio(getRatioFromEvent(e));
});

progressBar.addEventListener("touchstart", (e) => {
  isDragging = true;
  progressBar.classList.add("dragging");
  seekToRatio(getRatioFromEvent(e));
}, { passive: true });

document.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  seekToRatio(getRatioFromEvent(e));
});

document.addEventListener("touchmove", (e) => {
  if (!isDragging) return;
  seekToRatio(getRatioFromEvent(e));
}, { passive: true });

document.addEventListener("mouseup", () => {
  isDragging = false;
  progressBar.classList.remove("dragging");
});

document.addEventListener("touchend", () => {
  isDragging = false;
  progressBar.classList.remove("dragging");
});

progressBar.addEventListener("keydown", (e) => {
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  if (e.key === "ArrowRight") {
    e.preventDefault();
    seekBy(5);
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    seekBy(-5);
  }
});

document.addEventListener("keydown", (e) => {
  if (isTypingTarget(e.target)) return;

  const key = e.key.toLowerCase();

  if (key === " " || key === "spacebar") {
    e.preventDefault();
    togglePlay();
    return;
  }

  if (key === "arrowleft") {
    e.preventDefault();
    seekBy(-5);
    return;
  }

  if (key === "arrowright") {
    e.preventDefault();
    seekBy(5);
    return;
  }

  if (key === "arrowup") {
    e.preventDefault();
    adjustVolume(0.05);
    return;
  }

  if (key === "arrowdown") {
    e.preventDefault();
    adjustVolume(-0.05);
    return;
  }

  if (key === "n") {
    e.preventDefault();
    playNext();
    return;
  }

  if (key === "p") {
    e.preventDefault();
    playPrev();
    return;
  }

  if (key === "s") {
    e.preventDefault();
    toggleShuffle();
    return;
  }

  if (key === "r") {
    e.preventDefault();
    cycleRepeat();
    return;
  }

  if (key === "m") {
    e.preventDefault();
    toggleMute();
    return;
  }

  if (/^[1-9]$/.test(key)) {
    e.preventDefault();
    jumpToTrack(Number(key));
  }
});

window.addEventListener("beforeunload", revokeLocalUrls);

updateRepeatUI();
setVolume(0.8);
loadTrack(0, false);
