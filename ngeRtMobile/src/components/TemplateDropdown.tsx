import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { TemplateItem } from '../types/letterTypes';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface TemplateDropdownProps {
  templates: TemplateItem[];
  selectedCode: string;
  onSelect: (code: string) => void;
}

export function TemplateDropdown({ templates, selectedCode, onSelect }: TemplateDropdownProps) {
  const [open, setOpen] = useState(false);
  const active = templates.find((t) => t.code === selectedCode) || templates[0];

  if (!active) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Jenis surat</Text>
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setOpen(true)}
        activeOpacity={0.75}
      >
        <View style={styles.triggerTextWrap}>
          <Text style={styles.triggerTitle}>{active.name}</Text>
          <Text style={styles.triggerDesc} numberOfLines={1}>
            {active.description}
          </Text>
        </View>
        <ChevronDown size={18} strokeWidth={1.5} color={colors.textSecondary} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.sheetTitle}>Pilih jenis surat</Text>
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
            >
              {templates.map((item) => {
                const isSelected = item.code === active.code;
                return (
                  <TouchableOpacity
                    key={item.code}
                    style={[styles.optionRow, isSelected && styles.optionRowActive]}
                    onPress={() => {
                      onSelect(item.code);
                      setOpen(false);
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.optionTextWrap}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleActive]}>
                        {item.name}
                      </Text>
                      <Text style={styles.optionDesc}>{item.description}</Text>
                    </View>
                    {isSelected ? (
                      <Check size={18} strokeWidth={1.5} color={colors.accent} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.xl,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
    marginBottom: spacing.xs + 2,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  triggerTextWrap: {
    flex: 1,
  },
  triggerTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  triggerDesc: {
    ...typography.meta,
    color: colors.textSecondary,
    marginTop: 2,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 26, 21, 0.35)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sheet: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  sheetTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: spacing.xs,
  },
  optionRowActive: {
    backgroundColor: colors.surfaceActive,
    borderColor: colors.accent,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    ...typography.body,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  optionTitleActive: {
    color: colors.accent,
  },
  optionDesc: {
    ...typography.meta,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
