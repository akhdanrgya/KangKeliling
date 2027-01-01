import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { MAP_HTML, type KangMapProps, type MapEvent } from './map-html';
import { MapFailed } from './map-failed';

export function KangMap({ onSelect, ...state }: KangMapProps) {
  const web = useRef<WebView<object>>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const json = JSON.stringify(state);

  useEffect(() => {
    if (status === 'ready') web.current?.injectJavaScript(`window.kang(${json});true;`);
  }, [status, json]);

  const restart = () => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  };

  if (status === 'failed') return <MapFailed onRetry={restart} />;
  return (
    <WebView<object>
      key={attempt}
      ref={web}
      style={StyleSheet.absoluteFill}
      originWhitelist={['*']}
      source={{ html: MAP_HTML, baseUrl: 'https://kangkeliling.app' }}
      onMessage={(event) => {
        const message: MapEvent = JSON.parse(event.nativeEvent.data);
        if (message.type === 'select') onSelect(message.id);
        else setStatus(message.type);
      }}
      onShouldStartLoadWithRequest={(request) => {
        // Tautan atribusi peta dibuka di browser, bukan di dalam peta.
        if (request.navigationType !== 'click') return true;
        Linking.openURL(request.url);
        return false;
      }}
      onContentProcessDidTerminate={restart}
      onRenderProcessGone={restart}
      onError={() => setStatus('failed')}
    />
  );
}
