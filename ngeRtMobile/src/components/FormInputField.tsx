import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { TemplateField } from '../types/letterTypes';
import { colors, radius, spacing, typography } from '../theme/tokens';

interface FormInputFieldProps {
  field: TemplateField;
  value: string;
  onChange: (key: string, value: string) => void;
  error?: string;
}

export function FormInputField({ field, value, onChange, error }: FormInputFieldProps) {
  if (field.fieldType === 'select' && field.options && field.options.length > 0) {
    const useColumn = field.options.some((opt) => opt.length > 14);
    return (
      <View style={styles.wrapper}>
        <Text style={styles.label}>
          {field.label}
          {field.required ? ' *' : ''}
        </Text>
        <View style={[styles.optionsRow, useColumn && styles.optionsColumn]}>
          {field.options.map((option) => {
            const active = value === option;
            return (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionPill,
                  useColumn && styles.optionPillFull,
                  active && styles.optionPillActive,
                ]}
                onPress={() => onChange(field.key, option)}
                activeOpacity={0.75}
              >
                <Text style={[styles.optionText, active && styles.optionTextActive]}>
                  {option}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  const isMultiline = field.fieldType === 'multiline';
  const keyboardType = field.fieldType === 'number' ? 'numeric' : 'default';

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>
        {field.label}
        {field.required ? ' *' : ''}
      </Text>
      <TextInput
        style={[
          styles.input,
          isMultiline && styles.inputMultiline,
          error ? styles.inputError : null,
        ]}
        value={value}
        onChangeText={(text) => onChange(field.key, text)}
        placeholder={field.placeholder}
        placeholderTextColor={colors.textMuted}
        multiline={isMultiline}
        numberOfLines={isMultiline ? 3 : 1}
        keyboardType={keyboardType}
        textAlignVertical={isMultiline ? 'top' : 'center'}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
    marginBottom: spacing.xs + 2,
  },
  input: {
    minHeight: 44,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    ...typography.body,
    color: colors.textPrimary,
  },
  inputMultiline: {
    minHeight: 88,
    paddingTop: spacing.md,
  },
  inputError: {
    borderColor: colors.danger,
  },
  optionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionsColumn: {
    flexDirection: 'column',
  },
  optionPill: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionPillFull: {
    flex: 0,
    width: '100%',
  },
  optionPillActive: {
    backgroundColor: colors.surfaceActive,
    borderColor: colors.accent,
  },
  optionText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  optionTextActive: {
    color: colors.accent,
    fontWeight: '500',
  },
  errorText: {
    ...typography.meta,
    color: colors.danger,
    marginTop: spacing.xs,
  },
});
