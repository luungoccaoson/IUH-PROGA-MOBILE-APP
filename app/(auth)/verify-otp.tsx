import { LanguageSelector } from '../../components/LanguageSelector';
import { translate, useTranslation } from '../../i18n';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ShieldCheck,
  Mail,
  Clock,
  RefreshCw,
  ArrowLeft,
  Sun,
  Moon,
  CheckCircle2,
} from 'lucide-react-native';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function VerifyOtpScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    challengeId?: string;
    mode?: string;
    otpEmail?: string;
    account?: string;
    expiresIn?: string;
    cooldown?: string;
  }>();

  const setAuth = useAuthStore((state) => state.setAuth);
  const { colors, isDark, toggleTheme } = useThemeStore();
  const { t } = useTranslation();

  const challengeId = typeof params.challengeId === 'string' ? params.challengeId : '';
  const isRegister = params.mode === 'register';
  const initialEmail =
    typeof params.otpEmail === 'string' && params.otpEmail ? params.otpEmail : '';
  const accountLabel = typeof params.account === 'string' ? params.account : '';
  const initialExpiresIn = Number(params.expiresIn) > 0 ? Number(params.expiresIn) : 300;
  const initialCooldown = Number(params.cooldown) > 0 ? Number(params.cooldown) : 45;

  const [otpEmail, setOtpEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(initialExpiresIn);
  const [cooldown, setCooldown] = useState(initialCooldown);

  const inputRef = useRef<any>(null);

  useEffect(() => {
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 250);
    return () => clearTimeout(focusTimer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleVerify = async () => {
    setErrorMsg('');
    setInfoMsg('');

    if (!challengeId) {
      setErrorMsg('Phiên xác thực OTP đã hết hạn. Vui lòng thử lại.');
      return;
    }

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg('Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }

    try {
      setLoading(true);
      const data = await authService.verifyOtp(challengeId, cleanOtp);
      if (data.user && data.accessToken) {
        await setAuth(data.user, data.accessToken, data.refreshToken);
        router.replace('/(tabs)');
        return;
      }
      setErrorMsg('Mã OTP không chính xác hoặc đã hết hạn.');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err.response?.data?.message || 'Mã OTP không chính xác hoặc đã hết hạn.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!challengeId || cooldown > 0 || resending) return;

    setErrorMsg('');
    setInfoMsg('');

    try {
      setResending(true);
      const { data, message } = await authService.resendOtp(challengeId);
      if (data.otpEmail) setOtpEmail(data.otpEmail);
      setRemainingSeconds(data.expiresInSeconds ?? 300);
      setCooldown(data.resendCooldownSeconds ?? 45);
      setOtp('');
      setInfoMsg(message);
      inputRef.current?.focus();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err.response?.data?.message || 'Không thể gửi lại mã OTP lúc này.'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle={colors.statusBar} />

      {/* Top Utility Bar (Matching Sprint 10 Auth Header) */}
      <View style={styles.topBar}>
        <LanguageSelector compact />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isDark ? t('Giao diện Sáng') : t('Giao diện Tối')}
          style={[
            styles.themeToggleBtn,
            {
              backgroundColor: colors.cardBg,
              borderColor: colors.cardBorder,
            },
          ]}
          onPress={toggleTheme}
          activeOpacity={0.75}
        >
          {isDark ? (
            <>
              <Sun size={15} color="#FBBF24" />
              <Text style={[styles.themeToggleText, { color: colors.text }]}>
                {t('Giao diện Sáng')}
              </Text>
            </>
          ) : (
            <>
              <Moon size={15} color="#6366F1" />
              <Text style={[styles.themeToggleText, { color: colors.text }]}>
                {t('Giao diện Tối')}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
            ]}
          >
            {/* Header */}
            <View style={styles.header}>
              <View
                style={[
                  styles.logoBox,
                  {
                    backgroundColor: isDark ? '#143A2B' : '#E3FCEF',
                    borderColor: isDark ? '#216E4E' : '#ABF5D1',
                  },
                ]}
              >
                <ShieldCheck size={24} color={isDark ? '#4BCE97' : '#00875A'} />
              </View>
              <Text style={[styles.brandTitle, { color: colors.text }]}>PROGA</Text>
              <Text style={[styles.title, { color: colors.text }]}>
                {t(isRegister ? 'Xác Thực OTP Đăng Ký' : 'Xác Thực OTP Đăng Nhập')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.subText }]}>
                {t('Nhập mã OTP 6 chữ số đã được gửi qua Gmail')}
              </Text>
            </View>

            {/* Email & Timer Banner */}
            <View
              style={[
                styles.emailBanner,
                {
                  backgroundColor: isDark ? '#161A1D' : '#F4F5F7',
                  borderColor: colors.cardBorder,
                },
              ]}
            >
              <View style={styles.emailLeft}>
                <Mail size={15} color={colors.primary} />
                <Text
                  style={[styles.emailText, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {otpEmail}
                </Text>
              </View>
              <View style={styles.timerBadge}>
                <Clock
                  size={13}
                  color={remainingSeconds <= 30 ? '#D93025' : colors.subText}
                />
                <Text
                  style={[
                    styles.timerText,
                    {
                      color: remainingSeconds <= 30 ? '#D93025' : colors.text,
                    },
                  ]}
                >
                  {remainingSeconds > 0 ? formatCountdown(remainingSeconds) : t('Hết hạn')}
                </Text>
              </View>
            </View>

            {!!accountLabel && accountLabel !== otpEmail && (
              <Text style={[styles.accountHint, { color: colors.subText }]}>
                {t('Tài khoản')}: {accountLabel}
              </Text>
            )}

            {!!infoMsg && (
              <View style={styles.infoBox}>
                <CheckCircle2 size={16} color="#006644" />
                <Text style={styles.infoText}>{translate(infoMsg)}</Text>
              </View>
            )}

            {!!errorMsg && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{translate(errorMsg)}</Text>
              </View>
            )}

            {/* OTP Input Form */}
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: colors.subText }]}>
                    {t('MÃ OTP (6 CHỮ SỐ)')}
                  </Text>
                  <TouchableOpacity
                    onPress={handleResend}
                    disabled={cooldown > 0 || resending || loading}
                    style={styles.resendBtn}
                  >
                    <RefreshCw
                      size={13}
                      color={
                        cooldown > 0 || resending ? colors.mutedText : colors.primary
                      }
                    />
                    <Text
                      style={[
                        styles.resendText,
                        {
                          color:
                            cooldown > 0 || resending
                              ? colors.mutedText
                              : colors.primary,
                        },
                      ]}
                    >
                      {resending
                        ? t('Đang gửi lại...')
                        : cooldown > 0
                        ? `${t('Gửi lại sau')} ${cooldown}s`
                        : t('Gửi lại mã OTP')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.otpInputWrapper,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.inputBorder,
                    },
                  ]}
                >
                  <TextInput
                    ref={inputRef}
                    style={[styles.otpInput, { color: colors.text }]}
                    placeholder="000000"
                    placeholderTextColor={colors.mutedText}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otp}
                    onChangeText={(text) => {
                      const digitsOnly = text.replace(/\D/g, '').slice(0, 6);
                      setOtp(digitsOnly);
                      if (errorMsg) setErrorMsg('');
                    }}
                    returnKeyType="done"
                    onSubmitEditing={handleVerify}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[
                  styles.verifyBtn,
                  { backgroundColor: colors.primary },
                  (loading || remainingSeconds <= 0) && styles.disabledBtn,
                ]}
                onPress={handleVerify}
                disabled={loading || remainingSeconds <= 0}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <ShieldCheck size={18} color="#FFFFFF" />
                    <Text style={styles.verifyBtnText}>
                      {t(
                        isRegister
                          ? 'XÁC THỰC & HOÀN TẤT ĐĂNG KÝ'
                          : 'XÁC THỰC & ĐĂNG NHẬP'
                      )}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.backRow}
              onPress={() => router.back()}
            >
              <ArrowLeft size={15} color={colors.subText} />
              <Text style={[styles.backText, { color: colors.subText }]}>
                {t(isRegister ? 'Quay lại đăng ký' : 'Quay lại đăng nhập')}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  themeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  themeToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
  },
  card: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 18,
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  emailBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  emailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  emailText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timerText: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  accountHint: {
    fontSize: 11,
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#E3FCEF',
    borderColor: '#ABF5D1',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  infoText: {
    color: '#006644',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  errorBox: {
    backgroundColor: '#FDEDEC',
    borderColor: '#FADBD8',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#D93025',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  form: {
    gap: 16,
  },
  inputGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  resendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  otpInputWrapper: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 58,
    justifyContent: 'center',
  },
  otpInput: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 12,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  verifyBtn: {
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
    shadowColor: '#579DFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 22,
    paddingVertical: 6,
  },
  backText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
