// Plays a `Mix` (lib/soundscape.ts): one looping buffer per voice, each through its own volume. A voice's buffer is made when it is first
// heard. Everything else is the volumes moving.
import { VOICES, type Mix, type Voice } from './soundscape';
import { makeLoop, SOUND_RATE } from './soundTextures';

/** Time constants of a volume change, and of fading out when stopped, seconds. */
const EASE_S = 0.5;
const STOP_S = 0.15;
const MASTER = 0.8;
/** Each voice at full, against the others: all loops are equally loud, but a snap or a chirp should sit under the wind and water. */
const LEVEL: Mix = { wind: 0.8, leaves: 0.5, birds: 0.35, crickets: 0.22, water: 0.7, fire: 0.9, knapping: 0.3, pounding: 0.6, hooves: 0.8 };

export type SoundEngine = { play: (mix: Mix) => void; close: () => void };

/** Call as a click is handled: browsers stay silent until one. */
export function startSound(): SoundEngine {
  const audio = new AudioContext();
  void audio.resume();
  const master = audio.createGain();
  master.gain.value = MASTER;
  master.connect(audio.destination);
  const gains = new Map<Voice, GainNode>();
  const voice = (name: Voice): GainNode => {
    let gain = gains.get(name);
    if (gain) return gain;
    const loop = makeLoop(name);
    const buffer = audio.createBuffer(1, loop.length, SOUND_RATE);
    buffer.getChannelData(0).set(loop);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    gain = audio.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(master);
    source.start();
    gains.set(name, gain);
    return gain;
  };
  // A hidden tab makes no noise.
  const visibility = () => void (document.hidden ? audio.suspend() : audio.resume());
  document.addEventListener('visibilitychange', visibility);
  return {
    play: (mix) => {
      for (const name of VOICES) if (mix[name] > 0 || gains.has(name)) voice(name).gain.setTargetAtTime(mix[name] * LEVEL[name], audio.currentTime, EASE_S);
    },
    close: () => {
      document.removeEventListener('visibilitychange', visibility);
      master.gain.setTargetAtTime(0, audio.currentTime, STOP_S);
      setTimeout(() => void audio.close(), STOP_S * 5000);
    },
  };
}
