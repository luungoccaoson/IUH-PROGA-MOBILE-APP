import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Globe, Check, X, ChevronDown } from 'lucide-react-native';
import { languages, useLanguageStore } from '../stores/useLanguageStore';
import { useThemeStore } from '../stores/useThemeStore';
import { useTranslation } from '../i18n';

interface LanguageSelectorProps {
  compact?: boolean;
}

export function LanguageSelector({ compact = false }: LanguageSelectorProps) {
  const [visible, setVisible] = useState(false);
  const { language, setLanguage } = useLanguageStore();
  const { colors } = useThemeStore();
  const { t } = useTranslation();
  const currentLabel = languages.find(item => item.code === language)?.label;

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('Ngôn ngữ')}
        onPress={() => setVisible(true)}
        activeOpacity={0.75}
        style={[
          compact ? styles.compactTrigger : styles.trigger,
          { backgroundColor: colors.cardBg, borderColor: colors.cardBorder },
        ]}
      >
        <Globe size={compact ? 15 : 18} color={colors.primary} />
        {compact ? (
          <>
            <Text style={[styles.compactLabel, { color: colors.text }]} numberOfLines={1}>
              {currentLabel}
            </Text>
            <ChevronDown size={13} color={colors.subText} />
          </>
        ) : (
          <Text style={{ color: colors.text, flexShrink: 1 }}>
            {t('Ngôn ngữ')}: {currentLabel}
          </Text>
        )}
      </TouchableOpacity>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.cardBg }]}>
            <View style={styles.heading}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', flex: 1 }}>{t('Ngôn ngữ')}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('Đóng')} onPress={() => setVisible(false)} style={styles.close}>
                <X size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            {languages.map(item => (
              <TouchableOpacity key={item.code} accessibilityRole="radio" accessibilityState={{ checked: language === item.code }}
                onPress={() => { void setLanguage(item.code); setVisible(false); }}
                style={[styles.option, { borderColor: colors.cardBorder }]}>
                <Text style={{ color: colors.text, flex: 1 }}>{item.label}</Text>
                {language === item.code && <Check size={20} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, minHeight: 44 },
  compactTrigger: {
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
  compactLabel: { fontSize: 12, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 400, padding: 20, borderRadius: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  close: { padding: 10 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
});
