// Sonidos de aviso hechos en el navegador (sin archivos). Solo suenan con la app abierta.
import type { Sound } from '../supabase/functions/avisos/core';

const TONES: Record<Sound, [hz: number, at: number, length: number][]> = {
  campana: [[880, 0, 0.5], [1320, 0.12, 0.6]],
  monedas: [[988, 0, 0.09], [1319, 0.09, 0.35]],
  alerta: [[740, 0, 0.15], [740, 0.22, 0.15], [740, 0.44, 0.25]],
  silencio: [],
};
let audio: AudioContext | undefined;
export function play(sound: Sound) {
  if (!TONES[sound]?.length) return;
  audio ??= new AudioContext();
  void audio.resume();
  for (const [hz, at, length] of TONES[sound]) {
    const tone = audio.createOscillator(), volume = audio.createGain(), start = audio.currentTime + at;
    tone.frequency.value = hz;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length);
  }
}
