import "../styles/MantraPractice.css";
import { navigate } from "astro:transitions/client";
import * as Select from "@radix-ui/react-select";
import shurangamaCTTB from "../data/ShurangamaCTTBTimings.json";
import shurangamaAlternate from "../data/ShurangamaAlternateTimings.json";
import masterHuaCuts from "../data/GreatCompassionMasterHuaTimings.json";
import reviewedCuts from "../data/GreatCompassionTimings.json";
import {
  useCallback,
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
} from "react";
import {
  List,
  Repeat,
  AudioLines,
  Square,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  RotateCw,
  Play,
  Pause,
  X,
  Settings,
  Check,
  ChevronDown,
  Minus,
  Plus,
} from "lucide-react";
import {
  mantraLines as shurangamaLines,
  shurangamaChinese,
} from "../data/MantraTextShurangama";
import {
  mantraLines as greatCompassionLines,
  greatCompassionChinese,
} from "../data/MantraTextGreatCompassion";
import { isChinese } from "@/i18n";
import { pageText } from "@/i18n/page-text";
import zh from "@/i18n/pages/MantraPractice";

const { tr } = pageText(isChinese ? zh : {});

const SHURANGAMA_TRACKS = [
  {
    id: "cttb",
    label: tr("CTTB Recording"),
    src: "/assets/audio/shurangama_mantra_CTTB.mp3",
  },
  {
    id: "hua",
    label: tr("Alternate Recording"),
    src: "/assets/audio/shurangama_mantra_alternate.mp3",
  },
] as const;

const SPEED_PRESETS = [0.5, 0.75, 1, 1.25] as const;
const FOLLOW_ANCHOR = 0.42;
const MIN_SPEED = 0.45;

const SECTION_BREAKS = [0, 187, 232, 363, 434]; // 0-indexed positions of section starts
const SECTION_NUMERALS = ["I", "II", "III", "IV", "V"] as const;

const MASTER_HUA_SRC = "/assets/audio/great_compassion_mantra_Master_Hua.mp3";
const MANTRAS = {
  shurangama: {
    title: tr("Shurangama Mantra"),
    lines: shurangamaLines,
    chinese: shurangamaChinese,
    sectionBreaks: SECTION_BREAKS,
    tracks: SHURANGAMA_TRACKS,
  },
  greatCompassion: {
    title: tr("Great Compassion Mantra"),
    lines: greatCompassionLines,
    chinese: greatCompassionChinese,
    sectionBreaks: [],
    tracks: [
      {
        id: "cttb",
        label: tr("CTTB"),
        src: "/assets/audio/great_compassion_mantra_HQ.mp3?v=2",
      },
      { id: "master-hua", label: tr("Master Hua"), src: MASTER_HUA_SRC },
    ],
  },
} as const;

type MantraId = keyof typeof MANTRAS;
type MantraTrack = (typeof MANTRAS)[MantraId]["tracks"][number];

function getSavedSpeed() {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("mantra-speed");
    const parsed = saved ? parseFloat(saved) : NaN;
    if (Number.isFinite(parsed))
      return Math.min(2, Math.max(MIN_SPEED, parsed));
  }
  return 1;
}

function playbackSource(src: string, speed: number) {
  const scale = speed < 0.625 ? 0.5 : speed < 0.875 ? 0.75 : 1;
  return {
    scale,
    rate: speed / scale,
    url: scale === 1 ? src : src.replace(".mp3", `-smooth-${scale * 100}.mp3`),
  };
}

function usePlaybackWakeLock(playing: boolean) {
  useEffect(() => {
    if (!playing || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined;
    let disposed = false;
    async function acquire() {
      if (document.hidden || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed || document.hidden || (lock && !lock.released)) {
          await next.release();
        } else {
          lock = next;
        }
      } catch {
        // Power saving or browser permissions can prevent a wake lock.
      }
    }
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
    };
  }, [playing]);
}

function useAudioPlayer() {
  const replayTimer = useRef<number | undefined>(undefined);
  const cancelReplay = () => window.clearTimeout(replayTimer.current);
  useEffect(() => () => window.clearTimeout(replayTimer.current), []);

  const [mantraId, setMantraId] = useState<MantraId>(() => {
    const param = new URLSearchParams(location.search).get("mantra");
    return (
      [param, localStorage.getItem("mantra-selected")].find(
        (value): value is MantraId => !!value && Object.hasOwn(MANTRAS, value),
      ) ?? "greatCompassion"
    );
  });
  const shurangamaRecording = usePreference("mantra-recording", "cttb");
  const compassionRecording = usePreference("practice-full-recording", "cttb");
  const [trackId, saveTrack] =
    mantraId === "shurangama" ? shurangamaRecording : compassionRecording;
  const tracks: readonly MantraTrack[] = MANTRAS[mantraId].tracks;
  const trackIndex = Math.max(
    0,
    tracks.findIndex((track) => track.id === trackId),
  );
  const track = tracks[trackIndex];
  // Leave half a second before the first line. Keep bookmarks and line
  // highlighting in source time, and start the playback clock at zero.
  const leadIn = track.src === MASTER_HUA_SRC ? masterHuaCuts[0][0] - 0.5 : 0;
  const resumeAfterRecordingChange = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<number>(() => getSavedSpeed());
  const audioRef = useRef<HTMLAudioElement>(null);

  // Keep position in original seconds across speed changes. Convert to playback
  // seconds at the controls so the clock advances once per second.
  const bookmarks = useRef(new Map<string, number>());
  const activeSource = useRef({ track: "", scale: 1 });
  const pendingPosition = useRef<number | null>(null);
  const { scale, rate, url } = playbackSource(track.src, speed);

  useEffect(() => {
    localStorage.setItem("mantra-speed", String(speed));
    const audio = audioRef.current;
    if (!audio) return;

    const previous = activeSource.current;
    const sameTrack = previous.track === track.src;
    const swap = !sameTrack || previous.scale !== scale;
    const resume = sameTrack
      ? !audio.paused
      : resumeAfterRecordingChange.current;
    if (swap) {
      pendingPosition.current = sameTrack
        ? (pendingPosition.current ?? audio.currentTime * previous.scale)
        : Math.max(leadIn, bookmarks.current.get(track.src) ?? 0);
      activeSource.current = { track: track.src, scale };
      resumeAfterRecordingChange.current = false;
      audio.src = url;
    }
    audio.preservesPitch = true;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    if (swap && resume) void audio.play().catch(() => {});
  }, [track.src, speed, scale, rate, url, leadIn]);

  const resetForSourceChange = () => {
    cancelReplay();
    bookmarks.current.set(
      track.src,
      pendingPosition.current ?? (audioRef.current?.currentTime ?? 0) * scale,
    );
    audioRef.current?.pause();
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  };

  const changeMantra = (id: MantraId) => {
    if (id === mantraId) return;
    resumeAfterRecordingChange.current = false;
    resetForSourceChange();
    setMantraId(id);
    localStorage.setItem("mantra-selected", id);
  };

  const setTrackIndex = (index: number) => {
    if (index === trackIndex) return;
    const nextTrack = tracks[index];
    if (!nextTrack) return;
    resumeAfterRecordingChange.current =
      !!audioRef.current && !audioRef.current.paused;
    resetForSourceChange();
    saveTrack(nextTrack.id);
  };

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (audio && pendingPosition.current === null) {
      setCurrentTime(Math.max(0, audio.currentTime * scale - leadIn));
    }
  };

  const handleLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio || audio.readyState < 1 || !Number.isFinite(audio.duration))
      return;
    audio.playbackRate = rate;
    setDuration(Math.max(0, audio.duration * scale - leadIn));
    const position = pendingPosition.current;
    pendingPosition.current = null;
    if (position)
      audio.currentTime = Math.min(audio.duration, position / scale);
  };

  const handleEnded = () => {
    setIsPlaying(false);
    if (audioRef.current) audioRef.current.currentTime = leadIn / scale;
    setCurrentTime(0);
  };

  const togglePlay = () => {
    cancelReplay();
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const seek = (position: number) => {
    cancelReplay();
    const sourceTime = position + leadIn;
    if (pendingPosition.current !== null) pendingPosition.current = sourceTime;
    else if (audioRef.current)
      audioRef.current.currentTime = sourceTime / scale;
    setCurrentTime(position);
  };

  const skip = (seconds: number) => {
    seek(Math.max(0, Math.min(duration, currentTime + seconds * speed)));
  };

  const replay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    seek(0);
    replayTimer.current = window.setTimeout(() => {
      void audio.play().catch(() => {});
    }, 500);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    seek(parseFloat(e.target.value) * speed);
  };

  return {
    mantraId,
    changeMantra,
    tracks,
    trackIndex,
    setTrackIndex,
    setIsPlaying,
    isPlaying,
    currentTime: currentTime / speed,
    duration: duration / speed,
    speed,
    seek,
    scale,
    setSpeed,
    audioRef,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleEnded,
    togglePlay,
    skip,
    replay,
    cancelReplay,
    handleSeek,
  };
}

function formatTime(t: number) {
  if (!isFinite(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// Original recording seconds, indexed by printed line number minus one.
// Add reviewed intervals under the matching recording URL.
type Timing = readonly [start: number, end: number];
const timings: Record<string, Timing[]> = {
  [SHURANGAMA_TRACKS[0].src]: shurangamaCTTB.map(([a, b]): Timing => [a, b]),
  [SHURANGAMA_TRACKS[1].src]: shurangamaAlternate.map(
    ([a, b]): Timing => [a, b],
  ),
  [MASTER_HUA_SRC]: masterHuaCuts.map(([start, end]): Timing => [start, end]),
  [MANTRAS.greatCompassion.tracks[0].src]: reviewedCuts.map(
    ([start, end]): Timing => [start, end],
  ),
};

// Playback queries the current interval every animation frame, including
// immediately after seeking backwards or changing speed.
function lineAtTime(intervals: Timing[], seconds: number) {
  let low = 0;
  let high = intervals.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (intervals[mid][1] <= seconds) low = mid + 1;
    else high = mid;
  }
  return low < intervals.length && intervals[low][0] <= seconds ? low : -1;
}

function usePreference(key: string, initial: string) {
  const [value, set] = useState(() => localStorage.getItem(key) ?? initial);
  return [
    value,
    (next: string) => {
      localStorage.setItem(key, next);
      set(next);
    },
  ] as const;
}

// Each character stands above its own syllable, also when a line wraps.
function ChineseLine({ chinese, reading }: Record<string, string>) {
  const syllables = reading.trim().split(" ");
  return (
    <span className="mp-chinese" lang="zh-Hant">
      {[...chinese].map((character, i) => (
        <ruby key={i}>
          {character}
          <rt lang="zh-Latn">{syllables[i]}</rt>
        </ruby>
      ))}
    </span>
  );
}

function closePractice() {
  // Astro swaps pages in the same document, so document.referrer can be stale.
  // Astro starts at index zero and increments on each in-site navigation.
  const canReturn = history.state?.index > 0;

  if (canReturn) history.back();
  else void navigate("/", { history: "replace" });
}

// Cut the samples before playback so a delayed timer cannot leak the next
// syllable. A short PCM WAV lets the media element preserve pitch at any rate.
function clipWav(buffer: AudioBuffer, start: number, end: number) {
  const { sampleRate, numberOfChannels: channels } = buffer;
  const first = Math.round(start * sampleRate);
  const frames = Math.min(buffer.length, Math.round(end * sampleRate)) - first;
  const bytes = frames * channels * 2;
  const wav = new ArrayBuffer(44 + bytes);
  const view = new DataView(wav);
  const tag = (offset: number, name: string) =>
    new Uint8Array(wav, offset, 4).set(new TextEncoder().encode(name));
  tag(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, bytes, true);
  // The live recording has continuous room noise. Fade just the outer
  // edges of each clip to prevent clicks without interrupting sections.
  const fade = Math.round(sampleRate * 0.005);
  for (let c = 0; c < channels; c++) {
    const samples = buffer.getChannelData(c);
    for (let i = 0; i < frames; i++) {
      const value = Math.max(-1, Math.min(1, samples[first + i]));
      const gain = Math.min(1, i / fade, (frames - 1 - i) / fade);
      view.setInt16(
        44 + 2 * (i * channels + c),
        Math.round(value * gain * 32767),
        true,
      );
    }
  }
  return new Blob([wav], { type: "audio/wav" });
}

function useClip(src: string, speed: number) {
  const { url, scale, rate } = playbackSource(src, speed);
  const buffer = useRef<Promise<AudioBuffer> | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const request = useRef(0);
  const [time, setTime] = useState(-1);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  function stop() {
    request.current++;
    const player = audio.current;
    if (player) {
      player.onended = null;
      player.pause();
      URL.revokeObjectURL(player.src);
      audio.current = null;
    }
    setTime(-1);
    setLoading(false);
    setError(false);
  }
  useEffect(() => {
    buffer.current = null;
  }, [url]);
  useEffect(() => stop, [url, speed]);

  async function play(start: number, end: number, count: number) {
    stop();
    const id = request.current;
    setLoading(true);
    function fail() {
      if (id !== request.current) return;
      stop();
      buffer.current = null;
      setError(true);
    }
    try {
      const data = await (buffer.current ??= fetch(url)
        .then((r) => r.arrayBuffer())
        .then((bytes) =>
          new OfflineAudioContext(
            1,
            1,
            src === MASTER_HUA_SRC ? 22050 : 44100,
          ).decodeAudioData(bytes),
        ));
      if (id !== request.current) return;
      const player = new Audio(
        URL.createObjectURL(clipWav(data, start / scale, end / scale)),
      );
      audio.current = player;
      player.preservesPitch = true;
      player.defaultPlaybackRate = rate;
      player.playbackRate = rate;
      player.onended = () => {
        if (id !== request.current) return;
        if (--count <= 0) return stop();
        player.currentTime = 0;
        void player.play().catch(fail);
      };
      await player.play();
      if (id !== request.current) return;
      setLoading(false);
      function tick() {
        if (id !== request.current) return;
        setTime(start + player.currentTime * scale);
        requestAnimationFrame(tick);
      }
      tick();
    } catch {
      fail();
    }
  }
  return { time, play, stop, error, loading };
}

export function MantraPractice() {
  const p = useAudioPlayer();
  const id = p.mantraId;
  const mantra = MANTRAS[id];
  const gc = id === "greatCompassion";
  const [mode, setMode] = usePreference("practice-mode", "full");
  const study = mode === "lines";
  const groupSize = gc ? 6 : 5;
  const [lineRecording, setLineRecording] = usePreference(
    "practice-line-recording",
    "cttb",
  );
  const recording =
    gc && study
      ? (p.tracks.find((track) => track.id === lineRecording) ?? p.tracks[0])
      : p.tracks[p.trackIndex];
  const masterHua = recording.src === MASTER_HUA_SRC;
  const credits = tr(
    "The romanised texts and audio recordings are courtesy the Buddhist Text Translation Society and Dharma Realm Buddhist Association.",
  );
  const [script, setScript] = usePreference("mantra-script", "pinyin");
  const [characters, setCharacters] = usePreference("mantra-characters", "yes");
  // Only the Chinese site has the characters.
  const showCharacters = isChinese && characters === "yes";
  const [size, setSize] = usePreference("practice-size", "17");
  const [highlight, setHighlight] = usePreference("practice-highlight", "yes");
  const [follow, setFollow] = usePreference("practice-follow", "yes");
  const [savedRepeat, setRepeat] = usePreference("practice-repeat", "1");
  const repeat = savedRepeat === "21" ? "1" : savedRepeat;
  const lines = mantra.lines[script === "phonetic" ? "phonetic" : "pinyin"];
  const src = recording.src;
  const [preview, setPreview] = useState<Timing[]>();
  useEffect(() => {
    if (
      import.meta.env.DEV &&
      new URLSearchParams(location.search).get("timings") === "draft"
    ) {
      void import("../../scripts/mantra/draft.json").then(
        ({ default: draft }) => {
          if (
            MANTRAS.greatCompassion.tracks[0].src
              .split("?")[0]
              .endsWith("/" + draft.recording)
          ) {
            setPreview(
              draft.starts
                .slice(1)
                .map((end, i): Timing => [draft.starts[i], end]),
            );
          }
        },
      );
    }
  }, []);
  const times = (gc && !study && !masterHua && preview) || timings[src];
  // The alternate recording ends during line 552. Keep the remaining text
  // readable without inventing intervals for the missing audio.
  const expectedLines = src === SHURANGAMA_TRACKS[1].src ? 552 : lines.length;
  const timed = times?.length === expectedLines;
  const cttbSpeed = usePreference("practice-line-speed", "1");
  const masterSpeed = usePreference("practice-master-hua-speed", "1");
  const shurangamaSpeed = usePreference("practice-shurangama-line-speed", "1");
  const [lineSpeed, saveLineSpeed] = !gc
    ? shurangamaSpeed
    : masterHua
      ? masterSpeed
      : cttbSpeed;
  const speed = study ? Number(lineSpeed) : p.speed;
  const setSpeed = (value: number) =>
    study ? saveLineSpeed(String(value)) : p.setSpeed(value);
  const clip = useClip(src, Number(lineSpeed));
  usePlaybackWakeLock(p.isPlaying || clip.time >= 0);
  const pointerSelection = useRef(false);
  const settings = useRef<HTMLDialogElement>(null);
  const speeds = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  const key = id + (study ? "lines" : "full");
  const [manual, setManual] = useState(false);
  const [playingLine, setPlayingLine] = useState(-1);
  const active = !timed
    ? -1
    : study
      ? lineAtTime(times, clip.time)
      : playingLine;
  const [returnDirection, setReturnDirection] = useState<"up" | "down" | null>(
    null,
  );
  const hideReturn = useRef<number | undefined>(undefined);
  const scrolling = useRef(false);
  function manualScroll() {
    scrolling.current = true;
    setManual(true);
  }
  const showReturn = useCallback(
    (refresh = true) => {
      if (
        !scrolling.current ||
        follow !== "yes" ||
        active < 0 ||
        (!study && !p.isPlaying)
      )
        return;
      const box = reader.current!;
      const line = box.querySelector('[data-row="' + active + '"] .mp-line');
      if (!line) return;
      const bounds = box.getBoundingClientRect();
      const row = line.getBoundingClientRect();
      setReturnDirection(
        row.bottom <= bounds.top
          ? "up"
          : row.top >= bounds.bottom
            ? "down"
            : null,
      );
      if (!refresh) return;
      window.clearTimeout(hideReturn.current);
      hideReturn.current = window.setTimeout(
        () => setReturnDirection(null),
        3500,
      );
    },
    [active, follow, study, p.isPlaying],
  );
  useEffect(() => {
    if (!manual) scrolling.current = false;
    if (!manual || active < 0 || follow !== "yes" || (!study && !p.isPlaying))
      setReturnDirection(null);
    else if (returnDirection) showReturn(false);
  }, [manual, active, follow, study, p.isPlaying, returnDirection, showReturn]);
  useEffect(() => () => window.clearTimeout(hideReturn.current), []);
  const compassionProgress = usePreference(
    "practice-memorised-greatCompassion",
    "",
  );
  const shurangamaProgress = usePreference("practice-memorised-shurangama", "");
  const [progress, saveProgress] = gc ? compassionProgress : shurangamaProgress;
  const memorised = new Set(progress.split(",").filter(Boolean));
  const sectionKey = (i: number) =>
    `${i + 1}-${Math.min(i + groupSize, lines.length)}`;
  function markSection(i: number, checked: boolean) {
    const next = new Set(memorised);
    if (checked) next.add(sectionKey(i));
    else next.delete(sectionKey(i));
    saveProgress([...next].join(","));
  }
  const groups = study
    ? lines.map((_, i) => i).filter((i) => i % groupSize === 0)
    : gc
      ? []
      : SECTION_BREAKS;
  const label = (i: number) =>
    study
      ? tr("Lines {n}").replace(
          "{n}",
          `${i + 1}–${Math.min(i + groupSize, lines.length)}`,
        )
      : tr("Section {n}").replace("{n}", SECTION_NUMERALS[groups.indexOf(i)]);
  function jump(i: number, smooth = false) {
    const box = reader.current!;
    const row = box.querySelector<HTMLElement>('[data-row="' + i + '"]');
    if (row)
      box.scrollTo({
        top:
          i === 0
            ? 0
            : row.offsetTop - (smooth ? box.clientHeight * FOLLOW_ANCHOR : 0),
        behavior:
          smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "smooth"
            : "instant",
      });
  }
  useLayoutEffect(() => {
    const box = reader.current!;
    box.scrollTop = positions.current.get(key) ?? 0;
    setManual(false);
  }, [key]);
  function save() {
    positions.current.set(key, reader.current!.scrollTop);
    p.cancelReplay();
    clip.stop();
    p.audioRef.current?.pause();
  }
  // Follow the midpoint of each spoken line. Interpolating between midpoints
  // spreads movement over the audio instead of restarting a scroll on every cut.
  const pausedTime = p.isPlaying ? null : p.currentTime;
  useEffect(() => {
    if (!timed || study) return;
    const box = reader.current!;
    const column = box.querySelector<HTMLElement>(".mp-column")!;
    const rows = column.querySelectorAll<HTMLElement>("[data-row]");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const midpoints = times.map(([start, end]) => (start + end) / 2);
    let frame = 0;
    let position = box.scrollTop;
    let previous = performance.now();
    let lastLine = -2;
    function tick(now: number) {
      const t = (p.audioRef.current?.currentTime ?? 0) * p.scale;
      const i = t === 0 && !p.isPlaying ? -1 : lineAtTime(times, t);
      if (i !== lastLine) setPlayingLine(i);
      if (
        i >= 0 &&
        p.isPlaying &&
        !manual &&
        !scrolling.current &&
        follow === "yes"
      ) {
        const row = rows[i];
        if (reduced.matches) {
          column.style.transform = "";
          if (
            row.offsetTop < box.scrollTop ||
            row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight
          )
            jump(i, true);
        } else {
          const left = Math.max(0, i - Number(t < midpoints[i]));
          const right = Math.min(left + 1, midpoints.length - 1);
          const progress =
            left === right
              ? 0
              : Math.max(
                  0,
                  (t - midpoints[left]) / (midpoints[right] - midpoints[left]),
                );
          const top =
            rows[left].offsetTop +
            progress * (rows[right].offsetTop - rows[left].offsetTop);
          // Keep the start of a wrapped line in view until it finishes.
          // For very tall rows, leave enough room to read the ending.
          const headroom = Math.min(
            box.clientHeight * 0.3,
            box.clientHeight - row.offsetHeight,
          );
          const target = Math.max(
            0,
            Math.min(
              box.scrollHeight - box.clientHeight,
              top - box.clientHeight * FOLLOW_ANCHOR,
              row.offsetTop - headroom,
            ),
          );
          // Retain fractional pixels and ease speed changes between short and long lines.
          const elapsed = Math.min(64, now - previous);
          position += (target - position) * (1 - Math.exp(-elapsed / 180));
          box.scrollTop = position;
          // Native scrolling rounds to device pixels. Apply only the remainder
          // on the compositor so slow recitation still advances each frame.
          const remainder = box.scrollTop - position;
          column.style.transform =
            position > 0 ? `translate3d(0, ${remainder}px, 0)` : "";
        }
      }
      previous = now;
      lastLine = i;
      if (p.isPlaying) frame = requestAnimationFrame(tick);
    }
    tick(previous);
    return () => {
      cancelAnimationFrame(frame);
      column.style.transform = "";
    };
  }, [
    timed,
    times,
    study,
    p.audioRef,
    p.isPlaying,
    p.scale,
    pausedTime,
    manual,
    follow,
  ]);
  useEffect(() => {
    if (study && active >= 0 && !manual && follow === "yes") jump(active, true);
  }, [active, manual, follow, study]);
  function changeMode(next: string) {
    if (next === mode) return;
    const box = reader.current!;
    const visible = Array.from(
      box.querySelectorAll<HTMLElement>("[data-row]"),
    ).find((row) => row.offsetTop + row.offsetHeight > box.scrollTop);
    const firstVisit = !positions.current.has(id + next);
    save();
    setMode(next);
    if (firstVisit && active < 0 && visible)
      requestAnimationFrame(() => jump(Number(visible.dataset.row)));
    if (next === "lines" && active >= 0)
      requestAnimationFrame(() => jump(active, true));
  }
  const speedButton = (
    <button
      className="mp-speed-trigger"
      aria-label={tr("Playback speed ") + speed + "×"}
      onClick={() => speeds.current?.showModal()}
    >
      {speed}× <ChevronDown size={14} />
    </button>
  );
  const menuFocus = {
    onPointerUpCapture: () => {
      pointerSelection.current = true;
    },
    onKeyDownCapture: () => {
      pointerSelection.current = false;
    },
    onCloseAutoFocus: (event: Event) => {
      if (pointerSelection.current) event.preventDefault();
      pointerSelection.current = false;
    },
  };
  return (
    <main className="mp">
      <audio
        ref={p.audioRef}
        onPlay={() => p.setIsPlaying(true)}
        onPause={() => p.setIsPlaying(false)}
        onTimeUpdate={p.handleTimeUpdate}
        onLoadedMetadata={p.handleLoadedMetadata}
        onDurationChange={p.handleLoadedMetadata}
        onEnded={p.handleEnded}
      />
      <header>
        <div className="mp-row mp-title">
          <button aria-label={tr("Close practice")} onClick={closePractice}>
            <X />
          </button>
          <h1>
            <Select.Root
              value={id}
              onValueChange={(value) => {
                if (value !== id) {
                  save();
                  p.changeMantra(value as MantraId);
                }
              }}
            >
              <Select.Trigger
                aria-label={tr("Choose a mantra, currently ") + mantra.title}
              >
                <Select.Value />
                <Select.Icon asChild>
                  <ChevronDown size={19} />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  {...menuFocus}
                  className="mp-mantra-menu"
                  position="popper"
                  align="center"
                  sideOffset={6}
                  collisionPadding={8}
                >
                  <Select.Viewport>
                    {Object.entries(MANTRAS).map(([value, m]) => (
                      <Select.Item key={value} value={value}>
                        <Select.ItemText>{m.title}</Select.ItemText>
                        <Select.ItemIndicator>
                          <Check size={16} />
                        </Select.ItemIndicator>
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
          </h1>
          <button
            aria-label={tr("Settings")}
            onClick={() => settings.current?.showModal()}
          >
            <Settings size={21} />
          </button>
        </div>
        <div className="mp-modes">
          {["full", "lines"].map((m, i) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => changeMode(m)}
            >
              {i ? tr("Line by line") : tr("Full recitation")}
            </button>
          ))}
        </div>
        {study ? (
          <div className="mp-study">
            <Select.Root
              value=""
              onValueChange={(value) => {
                setManual(true);
                jump(Number(value));
              }}
            >
              <Select.Trigger
                className="mp-choice"
                aria-label={tr("Jump to section")}
              >
                <List size={16} />
                {tr(" Sections")}{" "}
                <Select.Icon asChild>
                  <ChevronDown size={13} />
                </Select.Icon>
              </Select.Trigger>
              <Select.Portal>
                <Select.Content
                  {...menuFocus}
                  className="mp-mantra-menu mp-sections-menu"
                  position="popper"
                  align="start"
                  sideOffset={4}
                  collisionPadding={8}
                >
                  <Select.Viewport>
                    {groups.map((i) => (
                      <Select.Item
                        key={i}
                        value={String(i)}
                        textValue={label(i)}
                      >
                        <Select.ItemText>
                          {label(i)}
                          {memorised.has(sectionKey(i)) && (
                            <span className="sr-only">{tr("memorised")}</span>
                          )}
                        </Select.ItemText>
                        {memorised.has(sectionKey(i)) && (
                          <Check
                            className="mp-memorised"
                            size={15}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        )}
                      </Select.Item>
                    ))}
                  </Select.Viewport>
                </Select.Content>
              </Select.Portal>
            </Select.Root>
            {timed ? (
              <>
                {speedButton}
                {clip.time >= 0 || clip.loading ? (
                  <button className="mp-stop" onClick={clip.stop}>
                    <Square size={12} fill="currentColor" />
                    {tr("Stop")}
                  </button>
                ) : (
                  <Select.Root value={repeat} onValueChange={setRepeat}>
                    <Select.Trigger
                      className="mp-choice"
                      aria-label={tr("Repeat")}
                    >
                      <Repeat size={16} />
                      <Select.Value>
                        {repeat === "1"
                          ? tr("Once")
                          : repeat === "Infinity"
                            ? "∞"
                            : repeat + "×"}
                      </Select.Value>
                      <Select.Icon asChild>
                        <ChevronDown size={13} />
                      </Select.Icon>
                    </Select.Trigger>
                    <Select.Portal>
                      <Select.Content
                        {...menuFocus}
                        className="mp-mantra-menu mp-sections-menu"
                        position="popper"
                        align="end"
                        sideOffset={4}
                        collisionPadding={8}
                      >
                        <Select.Viewport>
                          {[1, 3, 7, Infinity].map((n) => (
                            <Select.Item key={n} value={String(n)}>
                              <Select.ItemText>
                                {tr("Repeat ")}
                                {isFinite(n) ? n + "×" : "∞"}
                              </Select.ItemText>
                            </Select.Item>
                          ))}
                        </Select.Viewport>
                      </Select.Content>
                    </Select.Portal>
                  </Select.Root>
                )}
              </>
            ) : (
              <small>{tr("Reading only")}</small>
            )}
          </div>
        ) : (
          <>
            <div className="mp-controls">
              <button
                aria-label={tr("Back 10 seconds")}
                onClick={() => p.skip(-10)}
              >
                <RotateCcw />
                10
              </button>
              <button
                className="mp-play"
                aria-label={p.isPlaying ? tr("Pause") : tr("Play")}
                onClick={p.togglePlay}
              >
                {p.isPlaying ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )}
              </button>
              <button
                aria-label={tr("Forward 10 seconds")}
                onClick={() => p.skip(10)}
              >
                <RotateCw />
                10
              </button>
            </div>
            <input
              type="range"
              aria-label={tr("Playback position")}
              min={0}
              max={p.duration}
              step=".01"
              style={{
                backgroundSize:
                  (p.duration ? (100 * p.currentTime) / p.duration : 0) +
                  "% 3px, 100% 3px",
              }}
              value={p.currentTime}
              onChange={p.handleSeek}
            />
            <div className="mp-row">
              <small>{formatTime(p.currentTime)}</small>
              {speedButton}
              <small>{formatTime(p.duration)}</small>
            </div>
          </>
        )}
        {gc && !study && !masterHua && preview && (
          <small>{tr("Draft timings · Local preview")}</small>
        )}
        {clip.error && (
          <small role="alert">
            {tr("Unable to play this line. Please try again.")}
          </small>
        )}
      </header>
      <div
        className="mp-reader"
        tabIndex={0}
        ref={reader}
        onScroll={() => showReturn()}
        onWheel={manualScroll}
        onTouchMove={manualScroll}
        onPointerDown={(e) => {
          if (
            e.clientX >=
            e.currentTarget.getBoundingClientRect().left +
              e.currentTarget.clientWidth
          )
            manualScroll();
        }}
        onKeyDown={(e) => {
          if (
            [
              "ArrowUp",
              "ArrowDown",
              "PageUp",
              "PageDown",
              "Home",
              "End",
            ].includes(e.key) ||
            (e.key === " " && e.target === e.currentTarget)
          )
            manualScroll();
        }}
      >
        <div className="mp-column" style={{ fontSize: size + "px" }}>
          {lines.map((line, i) => {
            const playable = study && timed && i < times.length;
            const Row = playable ? "button" : "div";
            return (
              <div key={i} data-row={i}>
                {groups.includes(i) && (
                  <div className={study ? "mp-group" : "mp-section"}>
                    {study ? (
                      <label title={tr("Mark as memorised")}>
                        <input
                          type="checkbox"
                          aria-label={label(i) + tr(" memorised")}
                          checked={memorised.has(sectionKey(i))}
                          onChange={(event) =>
                            markSection(i, event.target.checked)
                          }
                        />
                        {label(i)}
                      </label>
                    ) : (
                      SECTION_NUMERALS[groups.indexOf(i)]
                    )}
                    {playable && (
                      <button
                        onClick={() =>
                          clip.play(
                            times[i][0],
                            times[
                              Math.min(i + groupSize - 1, times.length - 1)
                            ][1],
                            Number(repeat),
                          )
                        }
                      >
                        <span className="mp-mini-play">
                          <Play size={12} fill="currentColor" />
                        </span>{" "}
                        {tr("Play section")}
                      </button>
                    )}
                  </div>
                )}
                {study &&
                  timed &&
                  i === times.length - 1 &&
                  times.length < lines.length && (
                    <p>
                      {tr("The alternate recording ends during line ")}
                      {times.length}
                      {tr(". Choose CTTB in Settings to hear the full ending.")}
                    </p>
                  )}
                <Row
                  className="mp-line"
                  aria-current={
                    i === active && highlight === "yes" ? true : undefined
                  }
                  onClick={
                    playable
                      ? () => clip.play(...times[i], Number(repeat))
                      : undefined
                  }
                >
                  <small>{i + 1}</small>
                  {showCharacters ? (
                    <ChineseLine chinese={mantra.chinese[i]} reading={line} />
                  ) : (
                    <span>{line}</span>
                  )}
                  {playable &&
                    (i === active ? (
                      <AudioLines size={17} />
                    ) : (
                      <Play size={15} strokeWidth={1.6} />
                    ))}
                </Row>
              </div>
            );
          })}
          {!study && (
            <button
              className="mp-pill"
              onClick={() => {
                jump(0);
                p.replay();
                setManual(false);
              }}
            >
              {tr("Begin another recitation")}
            </button>
          )}
        </div>
      </div>
      {manual && returnDirection && active >= 0 && follow === "yes" && (
        <button
          className="mp-return"
          onClick={() => {
            setManual(false);
          }}
        >
          {returnDirection === "up" ? (
            <ArrowUp size={16} />
          ) : (
            <ArrowDown size={16} />
          )}{" "}
          {tr("Return to line {n}").replace("{n}", String(active + 1))}
        </button>
      )}
      <dialog
        ref={speeds}
        className="mp-speed"
        aria-label={tr("Playback speed")}
        onClick={(e) => {
          if (e.target === e.currentTarget) speeds.current?.close();
        }}
      >
        <section>
          <div className="mp-row">
            <strong>{tr("Playback speed")}</strong> <output>{speed}×</output>
            <button
              aria-label={tr("Close speed picker")}
              onClick={() => speeds.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="mp-presets">
            {SPEED_PRESETS.map((s) => (
              <button
                key={s}
                aria-pressed={speed === s}
                onClick={() => {
                  setSpeed(s);
                  speeds.current?.close();
                }}
              >
                {s}×
              </button>
            ))}
          </div>
          <div className="mp-row mp-adjust">
            <button
              disabled={speed <= MIN_SPEED}
              aria-label={tr("Slower")}
              onClick={() =>
                setSpeed(Math.max(MIN_SPEED, +(speed - 0.05).toFixed(2)))
              }
            >
              <Minus />
            </button>
            <input
              type="range"
              aria-label={tr("Speed")}
              min={MIN_SPEED}
              max="2"
              step=".05"
              value={speed}
              style={{
                backgroundSize:
                  ((speed - MIN_SPEED) / (2 - MIN_SPEED)) * 100 +
                  "% 3px, 100% 3px",
              }}
              onChange={(e) => setSpeed(Number(e.target.value))}
            />
            <button
              disabled={speed >= 2}
              aria-label={tr("Faster")}
              onClick={() => setSpeed(Math.min(2, +(speed + 0.05).toFixed(2)))}
            >
              <Plus />
            </button>
          </div>
        </section>
      </dialog>
      <dialog
        ref={settings}
        aria-label={tr("Settings")}
        onClick={(e) => {
          if (e.target === e.currentTarget) settings.current?.close();
        }}
      >
        <section>
          <div className="mp-row">
            <strong>{tr("Settings")}</strong>
            <button
              aria-label={tr("Close settings")}
              onClick={() => settings.current?.close()}
            >
              <X />
            </button>
          </div>
          {timed && (
            <>
              <label>
                <input
                  type="checkbox"
                  checked={highlight === "yes"}
                  onChange={(e) =>
                    setHighlight(e.target.checked ? "yes" : "no")
                  }
                />{" "}
                {tr("Highlight current line")}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={follow === "yes"}
                  onChange={(e) => setFollow(e.target.checked ? "yes" : "no")}
                />{" "}
                {tr("Follow recitation")}
              </label>
            </>
          )}
          {p.tracks.length > 1 && (
            <fieldset>
              <legend>{tr("Recording")}</legend>
              {p.tracks.map((track, index) => (
                <label key={track.id}>
                  <input
                    type="radio"
                    name="recording"
                    checked={recording.id === track.id}
                    onChange={() => {
                      scrolling.current = false;
                      setManual(false);
                      setPlayingLine(-1);
                      if (gc && study) setLineRecording(track.id);
                      else p.setTrackIndex(index);
                    }}
                  />{" "}
                  {track.label}
                </label>
              ))}
              {masterHua && (
                <small role="status">
                  {tr(
                    "Please listen to Venerable Master Hua’s recording attentively for learning. Kindly avoid playing it in the background.",
                  )}
                </small>
              )}
            </fieldset>
          )}
          {isChinese && (
            <label>
              <input
                type="checkbox"
                checked={characters === "yes"}
                onChange={(e) => setCharacters(e.target.checked ? "yes" : "no")}
              />{" "}
              {tr("Show Chinese characters")}
            </label>
          )}
          <fieldset>
            <legend>{tr("Romanisation")}</legend>
            <label>
              <input
                type="radio"
                checked={script === "pinyin"}
                onChange={() => setScript("pinyin")}
              />{" "}
              {tr("Pinyin")}
            </label>
            <p>
              {tr(
                "Standard Mandarin romanisation. Some characters have traditional recitation readings that differ from everyday pronunciation.",
              )}
            </p>
            <label>
              <input
                type="radio"
                checked={script === "phonetic"}
                onChange={() => setScript("phonetic")}
              />{" "}
              {tr("Recitation")}
            </label>
            <p>
              {tr("A pronunciation guide for readers unfamiliar with Pinyin.")}
            </p>
          </fieldset>
          <label>
            {tr("Text size · ")}
            {size}
            px
            <input
              type="range"
              min="15"
              max="32"
              value={size}
              style={{
                backgroundSize:
                  ((Number(size) - 15) / 17) * 100 + "% 3px, 100% 3px",
              }}
              onChange={(e) => setSize(e.target.value)}
            />
          </label>
          <p>{credits}</p>
        </section>
      </dialog>
    </main>
  );
}
