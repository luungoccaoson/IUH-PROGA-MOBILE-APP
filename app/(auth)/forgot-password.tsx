import { LanguageSelector } from '../../components/LanguageSelector';
import { PasswordStrengthIndicator } from '../../components/PasswordStrengthIndicator';
import { translate, useTranslation } from '../../i18n';
import React, { useState, useEffect } from 'react';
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
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  KeyRound,
  Mail,
  Lock,
  Eye,
  EyeOff,
  RefreshCw,
  ArrowLeft,
  Sun,
  Moon,
  CheckCircle2,
  Send,
} from 'lucide-react-native';
import { authService } from '../../services/auth.service';
import { useThemeStore } from '../../stores/useThemeStore';
import { validateStrongPassword } from '../../utils/passwordValidation';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors, isDark, toggleTheme } = useThemeStore();
  const { t } = useTranslation();

  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendOtp = async (isResend = false) => {
    setErrorMsg('');
    setInfoMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Vui lòng nhập địa chỉ email hợp lệ đã đăng ký.');
      return;
    }

    try {
      if (isResend) {
        setResending(true);
      } else {
        setLoading(true);
      }
      const msg = await authService.forgotPassword(trimmedEmail);
      setInfoMsg(msg);
      setStep(2);
      setCooldown(45);
    } catch (err: any) {
      if (err.message === 'Network Error' || !err.response) {
        setErrorMsg(
          'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
        );
      } else {
        setErrorMsg(
          err.response?.data?.message ||
            'Không thể gửi mã OTP. Vui lòng kiểm tra lại email đã đăng ký.'
        );
      }
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrorMsg('Mã OTP phải gồm đúng 6 chữ số.');
      return;
    }

    const strongPwError = validateStrongPassword(newPassword, 'Mật khẩu mới');
    if (strongPwError) {
      setErrorMsg(strongPwError);
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Xác nhận mật khẩu mới không khớp.');
      return;
    }

    try {
      setLoading(true);
      await authService.resetPassword(
        email.trim().toLowerCase(),
        cleanOtp,
        newPassword
      );
      Alert.alert(
        t('Đặt lại mật khẩu thành công'),
        t('Vui lòng đăng nhập lại bằng mật khẩu mới.'),
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]
      );
    } catch (err: any) {
      if (err.message === 'Network Error' || !err.response) {
        setErrorMsg(
          'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.'
        );
      } else {
        setErrorMsg(
          err.response?.data?.message ||
            'Không thể đặt lại mật khẩu. Vui lòng kiểm tra lại mã OTP.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <StatusBar barStyle={colors.statusBar} />

      {/* Top Utility Bar */}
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
                    backgroundColor: isDark ? '#1D3B6A' : '#DEEBFF',
                    borderColor: isDark ? '#282E33' : '#B3D4FF',
                  },
                ]}
              >
                <KeyRound size={24} color={isDark ? '#579DFF' : '#0052CC'} />
              </View>
              <Text style={[styles.brandTitle, { color: colors.text }]}>PROGA</Text>
              <Text style={[styles.title, { color: colors.text }]}>
                {t('Khôi Phục Mật Khẩu')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.subText }]}>
                {step === 1
                  ? t('Nhập email đã đăng ký để nhận mã OTP 6 chữ số qua Gmail')
                  : t('Nhập mã OTP 6 chữ số và đặt mật khẩu mới mạnh hơn')}
              </Text>
            </View>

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

            {step === 1 ? (
              <View style={styles.form}>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.subText }]}>
                    {t('EMAIL ĐÃ ĐĂNG KÝ')}
                  </Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.inputBorder,
                      },
                    ]}
                  >
                    <Mail size={18} color={colors.subText} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder="developer@proga.vn"
                      placeholderTextColor={colors.mutedText}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (errorMsg) setErrorMsg('');
                      }}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.primary },
                    loading && styles.disabledBtn,
                  ]}
                  onPress={() => handleSendOtp(false)}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Send size={17} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>
                        {t('GỬI MÃ OTP QUA GMAIL')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.form}>
                {/* Target Email Pill */}
                <View
                  style={[
                    styles.emailBanner,
                    {
                      backgroundColor: isDark ? '#161A1D' : '#F4F5F7',
                      borderColor: colors.cardBorder,
                    },
                  ]}
                >
                  <Mail size={15} color={colors.primary} />
                  <Text
                    style={[styles.emailBannerText, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {email.trim().toLowerCase()}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setStep(1);
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                  >
                    <Text style={[styles.changeEmailText, { color: colors.primary }]}>
                      {t('Đổi email khác')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* OTP Input */}
                <View style={styles.inputGroup}>
                  <View style={styles.labelRow}>
                    <Text style={[styles.label, { color: colors.subText }]}>
                      {t('MÃ OTP (6 CHỮ SỐ)')}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleSendOtp(true)}
                      disabled={cooldown > 0 || resending || loading}
                      style={styles.resendBtn}
                    >
                      <RefreshCw
                        size={13}
                        color={
                          cooldown > 0 || resending
                            ? colors.mutedText
                            : colors.primary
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
                      style={[styles.otpInput, { color: colors.text }]}
                      placeholder="000000"
                      placeholderTextColor={colors.mutedText}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      maxLength={6}
                      value={otp}
                      onChangeText={(text) => {
                        setOtp(text.replace(/\D/g, '').slice(0, 6));
                        if (errorMsg) setErrorMsg('');
                      }}
                    />
                  </View>
                </View>

                {/* New Password */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.subText }]}>
                    {t('MẬT KHẨU MỚI')}
                  </Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.inputBorder,
                      },
                    ]}
                  >
                    <Lock size={18} color={colors.subText} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder={t('≥8 ký tự, Hoa, thường, số, ký tự đặc biệt')}
                      placeholderTextColor={colors.mutedText}
                      secureTextEntry={!showNewPw}
                      value={newPassword}
                      onChangeText={(text) => {
                        setNewPassword(text);
                        if (errorMsg) setErrorMsg('');
                      }}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPw((prev) => !prev)}
                      style={styles.eyeBtn}
                    >
                      {showNewPw ? (
                        <EyeOff size={16} color={colors.subText} />
                      ) : (
                        <Eye size={16} color={colors.subText} />
                      )}
                    </TouchableOpacity>
                  </View>
                  <PasswordStrengthIndicator password={newPassword} />
                </View>

                {/* Confirm New Password */}
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: colors.subText }]}>
                    {t('XÁC NHẬN MẬT KHẨU MỚI')}
                  </Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.inputBorder,
                      },
                    ]}
                  >
                    <Lock size={18} color={colors.subText} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder="••••••••"
                      placeholderTextColor={colors.mutedText}
                      secureTextEntry={!showNewPw}
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (errorMsg) setErrorMsg('');
                      }}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: colors.primary },
                    loading && styles.disabledBtn,
                  ]}
                  onPress={handleResetPassword}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <KeyRound size={17} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>
                        {t('ĐẶT LẠI MẬT KHẨU')}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={styles.backRow}
              onPress={() => router.back()}
            >
              <ArrowLeft size={15} color={colors.subText} />
              <Text style={[styles.backText, { color: colors.subText }]}>
                {t('Quay lại đăng nhập')}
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
    marginBottom: 20,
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
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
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
  emailBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  emailBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  changeEmailText: {
    fontSize: 11,
    fontWeight: '800',
  },
  inputGroup: {
    gap: 6,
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
  },
  resendText: {
    fontSize: 12,
    fontWeight: '700',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 48,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
  },
  eyeBtn: {
    padding: 4,
  },
  otpInputWrapper: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 54,
    justifyContent: 'center',
  },
  otpInput: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  primaryBtn: {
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
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 20,
    paddingVertical: 6,
  },
  backText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
