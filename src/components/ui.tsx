import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, MAX_WIDTH } from '@/lib/theme';

const textStyles = StyleSheet.create({
  title: { fontFamily: font.sound, fontSize: 34, lineHeight: 36, color: color.navy },
  heading: { fontFamily: font.sound, fontSize: 24, lineHeight: 26, color: color.navy },
  sound: { fontFamily: font.sound, fontSize: 20, lineHeight: 22, color: color.orange },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.navy },
  bold: { fontFamily: font.bold, fontSize: 15, lineHeight: 22, color: color.navy },
  small: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.slate },
});

export function Txt({ as = 'body', style, ...props }: TextProps & { as?: keyof typeof textStyles }) {
  return <Text {...props} style={[textStyles[as], style]} />;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'dark' | 'quiet' | 'danger';
  busy?: boolean;
  grow?: boolean;
};
export function Button({ label, onPress, kind = 'primary', busy, grow }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [s.button, s[kind], grow && { flex: 1 }, pressed && { opacity: 0.75 }]}>
      {busy ? (
        <ActivityIndicator color={kind === 'dark' ? color.paper : color.navy} />
      ) : (
        <Txt
          as="bold"
          style={{ color: kind === 'dark' ? color.paper : kind === 'danger' ? color.danger : color.navy }}>
          {label}
        </Txt>
      )}
    </Pressable>
  );
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt as="bold">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={color.slate}
        {...props}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[s.input, focused && s.inputFocused, props.multiline && { minHeight: 88, textAlignVertical: 'top' }, style]}
      />
      {hint ? <Txt as="small">{hint}</Txt> : null}
    </View>
  );
}

export function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={[s.choice, selected && s.choiceSelected]}>
      <Txt as="bold" style={{ fontSize: 14, color: selected ? color.paper : color.navy }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  return children ? (
    <Txt as="bold" accessibilityRole="alert" style={{ color: color.danger }}>
      {children}
    </Txt>
  ) : null;
}

/** Kerangka layar formulir: bisa digulir dan tidak tertutup papan ketik. */
export function FormScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top + 44}
      style={{ flex: 1, backgroundColor: color.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.form, { paddingBottom: insets.bottom + 32 }]}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Keadaan kosong, memuat, dan gagal. */
export function Notice({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={s.notice}>
      <Txt as="heading">{title}</Txt>
      {text ? <Txt style={{ color: color.slate }}>{text}</Txt> : null}
      {action ? <View style={{ marginTop: 12, alignSelf: 'flex-start' }}>{action}</View> : null}
    </View>
  );
}

export const Loading = () => (
  <View style={{ flex: 1, minHeight: 160, alignItems: 'center', justifyContent: 'center' }}>
    <ActivityIndicator size="large" color={color.orange} accessibilityLabel="Memuat" />
  </View>
);

const s = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 18, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: color.orange },
  dark: { backgroundColor: color.navy },
  quiet: { backgroundColor: color.mist },
  danger: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color.danger },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: color.line,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: font.body,
    fontSize: 16,
    color: color.navy,
  },
  inputFocused: { borderColor: color.navy },
  choice: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: color.paper,
    borderWidth: 1.5,
    borderColor: color.line,
  },
  choiceSelected: { backgroundColor: color.navy, borderColor: color.navy },
  form: { padding: 20, gap: 18, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  notice: { padding: 24, gap: 6, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
});
