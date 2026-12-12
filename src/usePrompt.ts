import { useEffect, useMemo, useState } from 'react';
import { advance, follow, splitCues, start } from './cues';

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const supportsVoice = Boolean(Recognition);
export type Mode = 'manual' | 'timed' | 'voice';

export function usePrompt(script: string, recording: boolean) {
  const cues = useMemo(() => splitCues(script), [script]);
  const [position, setPosition] = useState(start);
  const [mode, setMode] = useState<Mode>('timed');
  const [speed, setSpeed] = useState(140);
  const [playing, setPlaying] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState('');
  const [language, setLanguage] = useState(navigator.language);

  function seek(cue: number) {
    setPosition({ cue: Math.max(0, Math.min(cue, cues.length - 1)), word: -1 });
  }

  useEffect(() => {
    setPlaying(recording && mode === 'timed' && cues.length > 0);
    setNotice('');
    if (!recording || mode !== 'voice' || !cues.length) return;
    const speech = new Recognition();
    speech.continuous = true;
    speech.interimResults = true;
    speech.lang = language;
    speech.onstart = () => setListening(true);
    let previous = '';
    speech.onresult = ({ results }) => {
      const phrase = results[results.length - 1]?.[0]?.transcript.trim();
      // Interim and final results often repeat the same text within a result.
      const key = results.length + ':' + phrase;
      if (!phrase || key === previous) return;
      previous = key;
      setPosition(at => follow(cues, at, phrase));
    };
    speech.onerror = speech.onend = () => {
      setListening(false);
      setNotice('Voice follow stopped. Use the arrows to move.');
    };
    try { speech.start(); } catch { setNotice('Voice unavailable. Use the arrows to move.'); }
    return () => {
      speech.onstart = speech.onresult = speech.onend = speech.onerror = null;
      speech.abort();
      setListening(false);
    };
  }, [recording, mode, language, cues]);

  useEffect(() => {
    if (!playing) return;
    const next = advance(cues, position);
    const timer = window.setTimeout(() => {
      if (next) setPosition(next);
      else setPlaying(false);
    }, position.word < 0 ? 0 : 60000 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, position, cues, speed]);

  function play() {
    if (!playing && !advance(cues, position)) seek(0);
    setPlaying(!playing);
  }

  return { cues, ...position, seek, mode, setMode, speed, setSpeed, playing, play,
    language, setLanguage, listening, notice, pause: () => setPlaying(false) };
}
