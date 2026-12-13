// Voice recording for audio notices (for people who cannot read), with the browser's MediaRecorder.
import { useEffect, useRef, useState } from 'react';

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/aac'];
const pick = () => (typeof MediaRecorder === 'undefined' ? null : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '');

export type RecState = 'idle' | 'asking' | 'recording' | 'denied';

/** Records up to `maxSeconds`; onDone gets the finished recording. */
export function useRecorder(onDone: (blob: Blob) => void, maxSeconds = 180) {
  const [state, setState] = useState<RecState>('idle');
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number>(0);
  const cb = useRef(onDone);
  cb.current = onDone;

  const stop = () => {
    window.clearInterval(timer.current);
    if (rec.current?.state === 'recording') rec.current.stop();
  };
  useEffect(() => () => {
    window.clearInterval(timer.current);
    const r = rec.current;
    if (r) {
      r.ondataavailable = null;
      r.onstop = null;
      if (r.state === 'recording') r.stop();
      r.stream.getTracks().forEach((t) => t.stop());
    }
  }, []);

  async function start() {
    const type = pick();
    if (type === null) return;
    setState('asking');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState('denied');
      return;
    }
    const r = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32_000 } : undefined);
    const parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      setState('idle');
      const blob = new Blob(parts, { type: (r.mimeType || type || 'audio/webm').split(';')[0] });
      if (blob.size) cb.current(blob);
    };
    rec.current = r;
    r.start(1000);
    setSeconds(0);
    setState('recording');
    const began = Date.now();
    timer.current = window.setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(s);
      if (s >= maxSeconds) stop();
    }, 250);
  }

  return { supported: pick() !== null && !!navigator.mediaDevices?.getUserMedia, state, seconds, start, stop };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Storage contentType (no codec part) and file extension for an audio blob. */
export function audioKind(type: string): { contentType: string; ext: string } | null {
  const base = type.split(';')[0].trim().toLowerCase();
  const map: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/aac': 'aac' };
  const ext = map[base];
  if (!ext) return null;
  return { contentType: base === 'audio/x-m4a' ? 'audio/mp4' : base, ext };
}
