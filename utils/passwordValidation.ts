export interface PasswordChecks {
  minLength: boolean;
  hasLower: boolean;
  hasUpper: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  noSpaces: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  checks: PasswordChecks;
  isStrong: boolean;
}

export const STRONG_PASSWORD_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,100}$/;

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const checks: PasswordChecks = {
    minLength: password.length >= 8,
    hasLower: /[a-z]/.test(password),
    hasUpper: /[A-Z]/.test(password),
    hasNumber: /\d/.test(password),
    hasSpecial: /[^A-Za-z0-9\s]/.test(password),
    noSpaces: password.length > 0 && !/\s/.test(password),
  };

  if (!password) {
    return {
      score: 0,
      label: '',
      color: '#CBD5E1',
      checks,
      isStrong: false,
    };
  }

  const isStrong = STRONG_PASSWORD_REGEX.test(password);
  const passedCore = [
    checks.minLength,
    checks.hasLower && checks.hasUpper,
    checks.hasNumber,
    checks.hasSpecial,
  ].filter(Boolean).length;

  if (!checks.noSpaces || passedCore <= 1) {
    return { score: 1, label: 'Yếu', color: '#EF4444', checks, isStrong };
  }
  if (passedCore === 2) {
    return { score: 2, label: 'Trung bình', color: '#F59E0B', checks, isStrong };
  }
  if (passedCore === 3 || !isStrong) {
    return { score: 3, label: 'Khá tốt', color: '#0EA5E9', checks, isStrong };
  }
  return { score: 4, label: 'Mạnh', color: '#10B981', checks, isStrong };
}

export function validateStrongPassword(
  password: string,
  fieldLabel = 'Mật khẩu'
): string | null {
  if (!password) {
    return `Vui lòng nhập ${fieldLabel.toLowerCase()}.`;
  }
  if (/\s/.test(password)) {
    return `${fieldLabel} không được chứa khoảng trắng.`;
  }
  if (password.length < 8) {
    return `${fieldLabel} phải có ít nhất 8 ký tự.`;
  }
  if (password.length > 100) {
    return `${fieldLabel} không được vượt quá 100 ký tự.`;
  }
  if (!/[A-Z]/.test(password)) {
    return `${fieldLabel} phải có ít nhất 1 chữ cái viết hoa (A-Z).`;
  }
  if (!/[a-z]/.test(password)) {
    return `${fieldLabel} phải có ít nhất 1 chữ cái viết thường (a-z).`;
  }
  if (!/\d/.test(password)) {
    return `${fieldLabel} phải có ít nhất 1 chữ số (0-9).`;
  }
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return `${fieldLabel} phải có ít nhất 1 ký tự đặc biệt (ví dụ: !@#$%^&*).`;
  }
  return null;
}
