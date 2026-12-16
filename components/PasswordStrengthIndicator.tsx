import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Check, Circle } from 'lucide-react-native';
import { evaluatePasswordStrength } from '../utils/passwordValidation';
import { useThemeStore } from '../stores/useThemeStore';

interface PasswordStrengthIndicatorProps {
  password: string;
}

export function PasswordStrengthIndicator({ password }: PasswordStrengthIndicatorProps) {
  const { colors, isDark } = useThemeStore();

  if (!password) return null;

  const strength = evaluatePasswordStrength(password);

  const rules = [
    { key: 'len', met: strength.checks.minLength, label: 'Ít nhất 8 ký tự' },
    { key: 'upper', met: strength.checks.hasUpper, label: 'Chữ hoa (A-Z)' },
    { key: 'lower', met: strength.checks.hasLower, label: 'Chữ thường (a-z)' },
    { key: 'num', met: strength.checks.hasNumber, label: 'Chữ số (0-9)' },
    { key: 'special', met: strength.checks.hasSpecial, label: 'Ký tự đặc biệt' },
    { key: 'space', met: strength.checks.noSpaces, label: 'Không khoảng trắng' },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.headerLabel, { color: colors.subText }]}>
          Độ mạnh mật khẩu:
        </Text>
        <Text style={[styles.strengthLabel, { color: strength.color }]}>
          {strength.label}
        </Text>
      </View>

      <View style={styles.barRow}>
        {[1, 2, 3, 4].map((step) => (
          <View
            key={step}
            style={[
              styles.barSegment,
              {
                backgroundColor:
                  step <= strength.score
                    ? strength.color
                    : isDark
                    ? '#282E33'
                    : '#E2E8F0',
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.rulesGrid}>
        {rules.map((rule) => (
          <View key={rule.key} style={styles.ruleItem}>
            {rule.met ? (
              <Check size={12} color="#10B981" />
            ) : (
              <Circle size={10} color={colors.mutedText} />
            )}
            <Text
              style={[
                styles.ruleText,
                { color: rule.met ? '#10B981' : colors.subText },
              ]}
            >
              {rule.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  strengthLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
  barRow: {
    flexDirection: 'row',
    gap: 6,
  },
  barSegment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
  },
  rulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ruleItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ruleText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
