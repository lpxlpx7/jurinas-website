/*
 * The tree's bells: a real recording of sleigh bells being shaken, "Sleigh bells.wav" by The Midnite Wolf on
 * Wikimedia Commons (CC0, public domain), trimmed to one shake-shake and saved as public/audio/sleigh-bells.wav.
 * Played through Web Audio. Only one ring at a time: until it has died away, another tap does nothing.
 */

const CLIP = "audio/sleigh-bells.wav";
/** The clip's length in seconds, for timing before it has loaded. */
const CLIP_SECONDS = 1.55;
const VOLUME = 0.6;

let audio: AudioContext | null = null;
let bytes: Promise<ArrayBuffer | null> | null = null;
let clip: Promise<AudioBuffer | null> | null = null;
let busyUntil = 0;

const context = (): AudioContext | null => {
  if (audio) return audio;
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  audio = new Context();
  return audio;
};

/**
 * Downloads the clip ahead of time, so the first tap rings straight away. (Only the bytes: an audio context
 * can't start before the visitor has interacted with the page, so decoding waits for the first tap.)
 */
export const preloadBells = (): Promise<ArrayBuffer | null> => {
  bytes ??= fetch(CLIP)
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null)
    .then((data) => {
      if (!data) bytes = null; // let a later tap try again
      return data;
    });
  return bytes;
};

/** Decodes the clip once; later calls get the same result. */
const loadBells = (ac: AudioContext): Promise<AudioBuffer | null> => {
  clip ??= preloadBells()
    // decodeAudioData takes over the buffer it's given, so it gets a copy.
    .then((data) => (data ? ac.decodeAudioData(data.slice(0)) : null))
    .catch(() => null)
    .then((buffer) => {
      if (!buffer) clip = null;
      return buffer;
    });
  return clip;
};

/** Rings the bells unless they're still ringing. Returns how long it lasts in seconds, or null if it didn't ring. */
export const ringBells = (): number | null => {
  if (performance.now() < busyUntil) return null;
  const ac = context();
  if (!ac) return null;
  // Resuming has to happen during the tap itself, even if the clip is still on its way.
  void ac.resume();
  busyUntil = performance.now() + CLIP_SECONDS * 1000;
  void loadBells(ac).then((buffer) => {
    if (!buffer) { busyUntil = 0; return; }
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = VOLUME;
    source.connect(gain).connect(ac.destination);
    source.start();
    // Free again only once it has really finished (it may have started late, if it was still loading).
    busyUntil = performance.now() + buffer.duration * 1000;
    source.onended = () => gain.disconnect();
  });
  return CLIP_SECONDS;
};
