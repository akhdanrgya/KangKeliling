import { View } from 'react-native';
import { Button, Notice } from './ui';

export const MapFailed = ({ onRetry }: { onRetry: () => void }) => (
  <View style={{ flex: 1, justifyContent: 'center' }}>
    <Notice
      title="Peta belum bisa dimuat"
      text="Peta butuh internet. Cek koneksimu, atau lihat pedagang lewat Katalog."
      action={<Button label="Muat ulang peta" onPress={onRetry} />}
    />
  </View>
);
