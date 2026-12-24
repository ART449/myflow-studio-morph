import { useRef, useEffect, useState } from 'react';
import { encodeWAV } from '../audioUtils.js';

function capture(stream, types, options = {}) {
  const mimeType = types.find(type => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { ...options, mimeType } : options);
  const chunks = [];
  const done = new Promise(resolve => {
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type }));
  });
  return { recorder, done };
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function useRecording() {
  const [phase, setPhase] = useState('idle');
  const [seconds, setSeconds] = useState(0);
  const active = useRef(null);
  const last = useRef(null);

  useEffect(() => () => {
    const take = active.current;
    if (!take) return;
    clearInterval(take.timer);
    for (const { recorder } of [take.video, take.audio]) {
      if (recorder.state !== 'inactive') recorder.stop();
    }
  }, []);

  function start(camera, mix) {
    if (active.current) return;
    if (!camera?.getVideoTracks().some(t => t.readyState === 'live') || !mix)
      throw new Error('Activa cámara y micrófono para grabar');
    const stream = new MediaStream([...camera.getVideoTracks(), ...mix.stream.getAudioTracks()]);
    const video = capture(stream, ['video/mp4', 'video/webm'], { videoBitsPerSecond: 2500000 });
    const audio = capture(mix.stream, ['audio/webm', 'audio/mp4', 'audio/ogg']);
    video.recorder.start();
    try { audio.recorder.start(); } catch (error) { video.recorder.stop(); throw error; }
    const began = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - began) / 1000)), 1000);
    active.current = { video, audio, timer, context: mix.context };
    last.current = null;
    setSeconds(0);
    setPhase('recording');
  }

  async function stop() {
    const take = active.current;
    if (!take || take.stopping) return;
    take.stopping = true;
    clearInterval(take.timer);
    setPhase('saving');
    try {
      for (const { recorder } of [take.video, take.audio]) {
        if (recorder.state !== 'inactive') recorder.stop();
      }
      const [video, audio] = await Promise.all([take.video.done, take.audio.done]);
      if (!video.size) throw new Error('Toma vacía. Vuelve a grabar.');
      let buffer = null;
      try { buffer = await take.context.decodeAudioData(await audio.arrayBuffer()); }
      catch (error) { console.warn('Audio sin decodificar', error); }
      const name = video.type.includes('mp4') ? 'myflow.mp4' : 'myflow.webm';
      last.current = { video, buffer, name };
      return last.current;
    } finally {
      active.current = null;
      setPhase('idle');
    }
  }

  async function shareVideo() {
    const { video, name } = last.current;
    const files = [new File([video], name, { type: video.type })];
    if (!navigator.canShare?.({ files })) return download(video, name);
    try { await navigator.share({ files, title: 'MyFlow STUDIO' }); }
    catch (error) { if (error.name !== 'AbortError') download(video, name); }
  }

  return {
    start, stop, shareVideo,
    isRecording: phase === 'recording',
    saving: phase === 'saving',
    recDisplay: Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
    getAudioBuffer: () => last.current?.buffer,
    downloadVideo: () => download(last.current.video, last.current.name),
    downloadWAV: () => download(encodeWAV(last.current.buffer), 'myflow.wav'),
  };
}
