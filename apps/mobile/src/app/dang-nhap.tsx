import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Btn, Seal, T, styles } from '@/ui';

export default function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [invite, setInvite] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[styles.screen, { justifyContent: 'center', padding: 24 }]}>
      <View style={{ alignItems: 'center', gap: 10, marginBottom: 28 }}>
        <Seal ch="秀" size={84} />
        <T style={{ fontSize: 36, fontWeight: '700' }}>Xiu</T>
        <T style={{ fontSize: 20, fontStyle: 'italic', color: C.ink2 }}>Tiếng Trung, kiểu người Việt.</T>
      </View>
      {step === 'email' ? (
        <View style={{ gap: 12 }}>
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <TextInput style={styles.input} value={invite} onChangeText={setInvite} placeholder="Mã mời (không bắt buộc)" autoCapitalize="characters" />
          <Btn title={busy ? 'Đang gửi...' : 'Nhận mã đăng nhập'} disabled={busy || !email.includes('@')} onPress={async () => {
            setBusy(true);
            const { error } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
            setBusy(false);
            if (error) setMsg(error.message); else { setStep('code'); setMsg('Đã gửi mã 6 số tới email của bạn.'); }
          }} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <TextInput style={[styles.input, { textAlign: 'center', fontSize: 22, letterSpacing: 6 }]} value={code} onChangeText={setCode} placeholder="123456" keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} />
          <Btn title="Đăng nhập" disabled={busy || code.length < 6} onPress={async () => {
            setBusy(true);
            const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
            if (!error && invite.trim()) await supabase().rpc('redeem_invite', { p_code: invite.trim() });
            setBusy(false);
            if (error) setMsg('Mã chưa đúng hoặc đã hết hạn.');
          }} />
          <Btn kind="soft" title="Đổi email" onPress={() => setStep('email')} />
        </View>
      )}
      {!!msg && <T style={{ color: C.ink2, marginTop: 12, textAlign: 'center' }}>{msg}</T>}
    </KeyboardAvoidingView>
  );
}
