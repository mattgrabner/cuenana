import { StrictMode, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AudioLines, Check, ChevronLeft, ChevronRight, Circle, Download, FilePenLine,
  FlipHorizontal2, ArrowUpRight, Maximize, Minimize, Moon, Pause, Play, RotateCcw,
  SlidersHorizontal, Square, Sun, Trash2, Video, VideoOff, X,
} from 'lucide-react';
import { ColorWheel } from './ColorWheel';
import { useCamera } from './useCamera';
import { supportsVoice, usePrompt, type Mode } from './usePrompt';
import './styles.css';

const sample = `The first time I spoke to a camera,
I forgot my own name.

So I put a note just below the lens.
It said, “Hi, I’m Alex.”

That was my first teleprompter.
This one holds a little more text.`;
const colors = { White: '#fffaf3', Lime: '#c8ef79', Blue: '#a8d8ff', Amber: '#ffd27d' };
const defaultAccent = '#ff8059';

function load(key: string, fallback: string) {
  try { return localStorage.getItem('cuelance-' + key) ?? fallback; }
  catch { return fallback; }
}

function time(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}

function Timer({ since }: { since: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - since) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [since]);
  return <time>{time(elapsed)}</time>;
}

function App() {
  const [script, setScript] = useState(() => load('script', sample));
  const [saved, setSaved] = useState(true);
  const [dark, setDark] = useState(() => load('theme', 'bright') === 'dark');
  const [accent, setAccent] = useState(() => {
    try {
      const old = document.cookie.match(/(?:^|; )cuelance-accent=%23([0-9a-f]{6})/i);
      return old ? '#' + old[1] : defaultAccent;
    } catch { return defaultAccent; }
  });
  const [size, setSize] = useState(32);
  const [font, setFont] = useState('inherit');
  const [color, setColor] = useState(colors.White);
  const [mirror, setMirror] = useState(true);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { video, camera, error, toggleCamera, record, take, review, setReview } = useCamera();
  const recording = camera.phase === 'recording';
  const counting = camera.phase === 'countdown';
  const busy = recording || counting || camera.phase === 'saving';
  const prompt = usePrompt(script, recording);
  const { cue, word, cues, seek, mode, playing, speed } = prompt;
  const count = cues.reduce((total, words) => total + words.length, 0);
  const followLabel = mode === 'timed' ? speed + ' wpm' : mode === 'voice' ? 'Voice' : 'Manual';
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    try { localStorage.setItem('cuelance-script', script); setSaved(true); }
    catch { setSaved(false); }
  }, [script]);
  useEffect(() => {
    try { localStorage.setItem('cuelance-theme', dark ? 'dark' : 'bright'); } catch { /* session only */ }
  }, [dark]);
  useEffect(() => {
    if (review) dialog.current?.showModal();
  }, [review]);
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement === stage.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (review || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if ('showPopover' in HTMLElement.prototype && document.querySelector(':popover-open')) return;
      if (event.key === 'Escape' && full && !document.fullscreenElement) setFull(false);
      if ((event.target as Element).matches('input,textarea,select,[role=slider]')) return;
      if (event.key === 'ArrowRight') seek(cue + 1);
      if (event.key === 'ArrowLeft') seek(cue - 1);
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    const active = el.querySelector('mark');
    el.scrollTop = active ? Math.max(0, active.offsetTop - el.clientHeight / 3) : 0;
  }, [cue, word, size, script, full, font]);

  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (full) setFull(false);
    else {
      try { await stage.current!.requestFullscreen(); }
      catch { setFull(true); } // iPhone and embedded browsers
    }
  }

  function toggleRecording() {
    prompt.pause();
    if (camera.phase === 'ready') {
      // Rehearsals can finish on the last word. Start a fresh take at the top.
      seek(cue === cues.length - 1 && word === cues[cue]?.length - 1 ? 0 : cue);
      stage.current?.scrollIntoView({ block: 'nearest' });
    }
    record();
  }

  function togglePlayback() {
    if (!playing) stage.current?.scrollIntoView({ block: 'nearest' });
    prompt.play();
  }

  function edit(value: string) {
    setScript(value);
    prompt.pause();
    seek(0);
  }

  return <div className={dark ? 'app dark' : 'app'} style={{ '--accent': accent } as CSSProperties}>
    <header inert={full}>
      <h1><AudioLines size={30} strokeWidth={2.6}/>cuenana</h1>
      <nav>
        {take && <button aria-label="Latest take" disabled={busy} onClick={() => { prompt.pause(); setReview(true); }}>
          <Play/> <span>Latest take</span>
        </button>}
        <button className="edit-link" disabled={busy} onClick={() => { editor.current?.focus(); editor.current?.scrollIntoView({ block: 'center' }); }}><FilePenLine/> Script</button>
        <button aria-label="Accent color" title="Accent color" popoverTarget="palette"><i className="spectrum"/></button>
        <button aria-label={dark ? 'Light mode' : 'Dark mode'} title="Switch theme" onClick={() => setDark(!dark)}>
          {dark ? <Sun/> : <Moon/>}
        </button>
      </nav>
      <div popover="auto" id="palette">
        <ColorWheel color={accent} onChange={value => {
          setAccent(value);
          try { document.cookie = 'cuelance-accent=' + encodeURIComponent(value) + '; Max-Age=31536000; Path=/; SameSite=Lax'; }
          catch { /* session only */ }
        }}/>
      </div>
    </header>
    <main>
      <section ref={stage} className={full ? 'stage full' : 'stage'} aria-label="Recording studio">
        <div className="view">
          <video ref={video} className={mirror ? 'mirror' : ''} muted playsInline hidden={camera.phase === 'off'}/>
          {camera.phase === 'off' && <svg className="wave" viewBox="0 -6 900 205" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 19 }, (_, i) => <path key={i} d={`M-5 ${94+i*2} C160 ${-100+i*9}, 230 ${330-i*12}, 450 95 C610 ${-18+i*11}, 710 ${-5+i*14},905 ${100-i*3}`}/>)}
          </svg>}
          <div className="prompt">
            <p ref={line} style={{ fontFamily: font, color, fontSize: size }}>
              {cues[cue]?.map((text, i) => <span key={i}>{i > 0 && ' '}{i === word ? <mark>{text}</mark> : text}</span>)
                ?? (!busy && 'Type or paste your script to begin.')}
            </p>
            <div className="next">{cues[cue + 1]?.join(' ')}</div>
          </div>
          {counting && <strong role="status" className="count">{camera.seconds}</strong>}
          {(error || prompt.notice || camera.phase === 'connecting') &&
            <div className="notice" role="status">{error || prompt.notice || 'Allow camera and microphone access in your browser.'}</div>}
        </div>
        <div className="deck">
          <div className="transport">
            <button title="Previous cue (←)" aria-label="Previous cue" disabled={!cue} onClick={() => seek(cue - 1)}><ChevronLeft/></button>
            {mode === 'timed' && <button aria-label={playing ? 'Pause prompt' : 'Play prompt'} title={playing ? 'Pause prompt' : 'Play prompt'}
              disabled={!count || counting} onClick={togglePlayback}>{playing ? <Pause/> : <Play/>}</button>}
            <button title="Next cue (→)" aria-label="Next cue" disabled={cue + 1 >= cues.length} onClick={() => seek(cue + 1)}><ChevronRight/></button>
            <input type="range" aria-label="Script position" min="0" max={Math.max(1,cues.length - 1)} disabled={cues.length < 2}
              value={cue} onChange={event => seek(Number(event.target.value))}/>
            <span>{count ? cue + 1 : 0} / {cues.length}</span>
            <button title="Restart script" aria-label="Restart script" onClick={() => seek(0)} disabled={!cue && word < 0}><RotateCcw/></button>
          </div>
          <div className="controls">
            <div className="status">
              {camera.phase === 'ready' ?
                <button aria-label="Turn off camera and microphone" title="Turn off camera and microphone" onClick={toggleCamera}><VideoOff/></button>
                : recording ? <i className="live"/> : null}
              {recording ? <Timer since={camera.since}/> : !busy && camera.phase !== 'connecting' && <span>{followLabel}</span>}
              {prompt.listening && <AudioLines aria-label="Following voice"/>}
            </div>
            {camera.phase === 'off' || camera.phase === 'connecting'
              ? <button className="primary" onClick={toggleCamera}>{camera.phase === 'off' ? <><Video/> Enable camera</> : 'Cancel'}</button>
              : <button className={recording ? 'primary stop' : 'primary'} disabled={camera.phase === 'saving'}
                  onClick={toggleRecording}>
                {recording ? <><Square fill="currentColor"/> Stop</> : counting ? 'Cancel' : camera.phase === 'saving' ? 'Saving…' : <><Circle fill="currentColor"/> Record</>}
              </button>}
            <div className="tools">
              <button title="Mirror preview" aria-label="Mirror preview" className="mirror-button" aria-pressed={mirror} onClick={() => setMirror(!mirror)}><FlipHorizontal2/></button>
              <button title="Prompt settings" aria-label="Prompt settings" popoverTarget="settings"><SlidersHorizontal/></button>
              <button title="Fullscreen" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={fullscreen}>{full ? <Minimize/> : <Maximize/>}</button>
            </div>
          </div>
        </div>
        <div id="settings" popover="auto">
          <div className="row"><strong>Prompt settings</strong><button popoverTarget="settings" aria-label="Close settings"><X/></button></div>
          <label>Follow<select value={mode} disabled={busy} onChange={e => prompt.setMode(e.target.value as Mode)}>
            <option value="manual">Manual</option><option value="timed">Timed</option>
            <option value="voice" disabled={!supportsVoice}>{supportsVoice ? 'Voice' : 'Voice unavailable'}</option>
          </select></label>
          {mode === 'timed' && <label>Speed<input type="range" min="60" max="240" step="5" value={speed} onChange={e => prompt.setSpeed(+e.target.value)}/>{speed} wpm</label>}
          {mode === 'voice' && <>
            <label>Language<select disabled={busy} value={prompt.language} onChange={e => prompt.setLanguage(e.target.value)}>
              {[...new Set([navigator.language, 'en-US', 'de-AT', 'ko-KR', 'ja-JP', 'fr-FR', 'es-ES'])].map(lang => <option key={lang}>{lang}</option>)}
            </select></label>
            <small>During recording, your browser may send audio to its speech service.</small>
          </>}
          <label>Size<input aria-label="Prompt size" type="range" min="18" max="48" value={size} onChange={e => setSize(+e.target.value)}/>{size} px</label>
          <label>Font<select value={font} onChange={e => setFont(e.target.value)}>
            <option value="inherit">System</option><option>Georgia</option><option>Arial</option>
          </select></label>
          <div className="row">Text color<div>{Object.entries(colors).map(([name,value]) =>
            <button key={name} aria-label={name} aria-pressed={color === value} onClick={() => setColor(value)}><i style={{ background: value }}/></button>)}</div></div>
          <label className="mobile-mirror">Mirror preview<input type="checkbox" checked={mirror} onChange={() => setMirror(!mirror)}/></label>
        </div>
        {take && review && <dialog ref={dialog} aria-label="Latest take" onClose={() => setReview(false)}
          onClick={e => { if (e.target === e.currentTarget) setReview(false); }}>
          <article>
            <div className="row"><strong>Latest take</strong><button aria-label="Close review" onClick={() => setReview(false)}><X/></button></div>
            <video src={take.url} controls playsInline/>
            <small>Download before reloading or finishing another take.</small>
            <a className="primary" href={take.url} download={take.name}><Download/> Download video</a>
          </article>
        </dialog>}
      </section>
      <aside inert={full}>
        <div className="row">
          <label htmlFor="script"><FilePenLine/> Script</label>
          <span>{count} {count === 1 ? 'word' : 'words'} · ~{time(Math.ceil(count * 60 / speed))}</span>
        </div>
        <textarea id="script" ref={editor} value={script} readOnly={busy} placeholder="Type or paste your script…" onChange={e => edit(e.target.value)}/>
        <div className="row">
          <span>{saved ? <><Check/> Saved on this device</> : 'Unable to save on this device'}</span>
          <button disabled={busy || !script} onClick={() => { if (confirm('Clear this script?')) { edit(''); editor.current?.focus(); } }}><Trash2/> Clear</button>
        </div>
      </aside>
    </main>
    <footer inert={full}><span>Made with 💛 in Vienna by <a href="mailto:hello@grabner.tech">Matthias Grabner</a></span>
      <a href="https://github.com/mattgrabner/cuenana" target="_blank" rel="noreferrer">GitHub <ArrowUpRight/></a>
    </footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
