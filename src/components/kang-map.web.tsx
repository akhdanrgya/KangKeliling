import { useEffect, useRef, useState } from 'react';
import { MAP_HTML, type KangMapProps, type MapEvent } from './map-html';
import { MapFailed } from './map-failed';

export function KangMap({ onSelect, ...state }: KangMapProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const json = JSON.stringify(state);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || typeof event.data !== 'string') return;
      const message: MapEvent = JSON.parse(event.data);
      if (message.type === 'select') onSelect(message.id);
      else setStatus(message.type);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onSelect]);

  useEffect(() => {
    if (status === 'ready') frame.current?.contentWindow?.postMessage({ kang: JSON.parse(json) }, '*');
  }, [status, json]);

  if (status === 'failed') return <MapFailed onRetry={() => setStatus('loading')} />;
  return (
    <iframe
      ref={frame}
      title="Peta pedagang keliling"
      srcDoc={MAP_HTML}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
    />
  );
}
