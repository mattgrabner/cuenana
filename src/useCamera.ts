import { useEffect, useRef, useState } from 'react';

type Camera =
  | { phase: 'off' | 'connecting' | 'ready' | 'saving' }
  | { phase: 'countdown'; seconds: number }
  | { phase: 'recording'; since: number };

export function useCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [camera, setCamera] = useState<Camera>({ phase: 'off' });
  const [error, setError] = useState('');
  const [take, setTake] = useState<{ url: string; name: string }>();
  const [review, setReview] = useState(false);

  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);

  function stop() {
    const current = recorder.current;
    if (current && current.state !== 'inactive') {
      setCamera({ phase: 'saving' });
      current.stop();
    }
  }

  const connected = camera.phase !== 'off';
  useEffect(() => {
    if (!connected) return;
    const player = video.current!;
    let cancelled = false;
    let stream: MediaStream | undefined;
    function disconnect() {
      stream?.getTracks().forEach(track => track.stop());
      player.srcObject = null;
    }
    async function connect() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: 'user' } });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        for (const track of stream.getTracks()) {
          track.onended = () => {
            if (cancelled) return;
            setError('Camera or microphone disconnected. Reconnect to try again.');
            if (recorder.current) stop();
            else setCamera({ phase: 'off' });
          };
        }
        player.srcObject = stream;
        await player.play();
        if (!cancelled) setCamera({ phase: 'ready' });
      } catch (reason) {
        if (cancelled) return;
        setCamera({ phase: 'off' });
        setError(reason instanceof DOMException && reason.name === 'NotAllowedError'
          ? 'Allow camera and microphone access in your browser, then try again.'
          : 'Check that your camera and microphone are available, then try again.');
      }
    }
    void connect();
    return () => {
      cancelled = true;
      if (recorder.current) {
        recorder.current.onstop = null;
        if (recorder.current.state !== 'inactive') recorder.current.stop();
      }
      disconnect();
    };
  }, [connected]);

  useEffect(() => {
    if (camera.phase !== 'countdown') return;
    const timer = window.setTimeout(() => {
      if (camera.seconds > 1) {
        setCamera({ phase: 'countdown', seconds: camera.seconds - 1 });
        return;
      }
      try {
        const media = new MediaRecorder(video.current!.srcObject as MediaStream);
        const chunks: Blob[] = [];
        media.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
        media.onerror = () => setError('Recording interrupted. Check the take before downloading.');
        media.onstop = () => {
          recorder.current = null;
          setCamera({ phase: 'off' });
          if (!chunks.length) {
            setError('No video was captured. Please try again.');
            return;
          }
          const type = media.mimeType || chunks[0].type;
          const url = URL.createObjectURL(new Blob(chunks, { type }));
          setTake({ url, name: type.includes('mp4') ? 'cuenana.mp4' : 'cuenana.webm' });
          setReview(true);
        };
        media.start(1000);
        recorder.current = media;
        setCamera({ phase: 'recording', since: Date.now() });
      } catch {
        setCamera({ phase: 'ready' });
        setError('Recording failed to start. Try another browser.');
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [camera]);

  function toggleCamera() {
    setError('');
    if (connected) setCamera({ phase: 'off' });
    else if (!window.isSecureContext) setError('Open Cuenana over HTTPS or localhost to use your camera.');
    else if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      setError('Video recording is unavailable in this browser. You can still rehearse.');
    else setCamera({ phase: 'connecting' });
  }

  function record() {
    setError('');
    switch (camera.phase) {
      case 'ready': setCamera({ phase: 'countdown', seconds: 3 }); break;
      case 'countdown': setCamera({ phase: 'ready' }); break;
      case 'recording': stop(); break;
    }
  }

  return { video, camera, error, toggleCamera, record, take, review, setReview };
}
