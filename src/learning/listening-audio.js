import {listeningCues} from './listening-cues.js';

export function listeningAudio() {
  let context, buffer, active;
  let useSystem = true;
  const speech = globalThis.speechSynthesis;
  const voice = () => speech?.getVoices().find(item => item.localService && /^en-US\b/i.test(item.lang));
  const url = new URL('./listening-audio.mp3',import.meta.url);

  function stop() {
    active?.abort();
    active = null;
  }

  function speak(lines,rate,volume,signal,model) {
    return new Promise((resolve,reject) => {
      const finish = error => {
        clearTimeout(timer);
        signal.removeEventListener('abort',cancel);
        if (error) reject(error);
        else resolve();
      };
      const cancel = () => {finish('cancelled'); speech.cancel();};
      const timer = setTimeout(() => {finish('timeout'); speech.cancel();},6000);
      signal.addEventListener('abort',cancel,{once:true});
      const say = index => {
        if (signal.aborted) return;
        if (index === lines.length) {finish(); return;}
        const utterance = new SpeechSynthesisUtterance(lines[index]);
        utterance.voice = model;
        utterance.lang = model.lang;
        utterance.volume = volume;
        utterance.rate = rate;
        utterance.onend = () => say(index + 1);
        utterance.onerror = () => finish('speech');
        speech.speak(utterance);
      };
      say(0);
    });
  }

  async function prepare(signal) {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    context ??= new Audio();
    await context.resume();
    signal.throwIfAborted();
    if (!buffer) {
      const response = await fetch(url,{signal});
      if (!response.ok) throw Error('Audio unavailable');
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      signal.throwIfAborted();
      buffer = decoded;
    }
    return buffer;
  }

  async function recorded(lines,slow,volume,signal) {
    const audio = await prepare(signal);
    signal.throwIfAborted();
    return new Promise((resolve,reject) => {
      const sources = [];
      const gain = context.createGain();
      gain.gain.value = volume;
      gain.connect(context.destination);
      const finish = () => {
        signal.removeEventListener('abort',cancel);
        gain.disconnect();
      };
      const cancel = () => {
        sources.forEach(source => {source.onended = null; source.stop();});
        finish();
        reject(signal.reason);
      };
      signal.addEventListener('abort',cancel,{once:true});
      let when = context.currentTime + .03;
      for (const line of lines) {
        const [start,duration] = listeningCues[line][Number(slow)];
        const source = context.createBufferSource();
        sources.push(source);
        source.buffer = audio;
        source.connect(gain);
        source.start(when,start,duration);
        when += duration + .22;
      }
      sources.at(-1).onended = () => {finish(); resolve();};
    });
  }

  async function play(lines,slow,volume) {
    stop();
    const request = active = new AbortController();
    const {signal} = request;
    const rate = slow ? .75 : 1;
    try {
      const model = useSystem && globalThis.SpeechSynthesisUtterance && voice();
      if (model) {
        try {await speak(lines,rate,volume,signal,model); return 'system';}
        catch {signal.throwIfAborted(); useSystem = false;}
      }
      useSystem = false;
      const deadline = new AbortController();
      const recording = AbortSignal.any([signal,deadline.signal]);
      const duration = lines.reduce((total,line) => total + listeningCues[line][Number(slow)][1] + .22,0);
      const timeout = setTimeout(() => deadline.abort(),4000 + duration * 1000);
      let cancel;
      try {
        await Promise.race([
          new Promise((_,reject) => {
            cancel = () => reject(recording.reason);
            recording.addEventListener('abort',cancel,{once:true});
          }),
          recorded(lines,slow,volume,recording),
        ]);
      } finally {
        clearTimeout(timeout);
        recording.removeEventListener('abort',cancel);
      }
      return 'recorded';
    } catch {
      return signal.aborted ? 'cancelled' : 'unavailable';
    } finally {
      if (active === request) active = null;
    }
  }

  function dispose() {
    stop();
    if (context) void context.close().catch(() => {});
  }
  return {play,stop,dispose};
}
