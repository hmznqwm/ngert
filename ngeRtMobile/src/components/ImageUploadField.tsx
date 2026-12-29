import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { processProfileImage } from '../services/profileApi';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { ProfileAssetType } from '../types/profileTypes';

interface ImageUploadFieldProps {
  label: string;
  helperText: string;
  assetType: ProfileAssetType;
  value: string;
  onChange: (base64: string) => void;
}

export function ImageUploadField({
  label,
  helperText,
  assetType,
  value,
  onChange,
}: ImageUploadFieldProps) {
  const [removeBg, setRemoveBg] = useState<boolean>(true);
  const [processing, setProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePickImage() {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Izin akses galeri diperlukan untuk memilih gambar');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      base64: true,
      quality: 0.85,
    });

    if (picked.canceled || !picked.assets?.[0]?.base64) {
      return;
    }

    setProcessing(true);
    try {
      const processed = await processProfileImage(
        picked.assets[0].base64,
        assetType,
        removeBg
      );
      onChange(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.helper}>{helperText}</Text>
        </View>
        {value ? (
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={() => onChange('')}
            activeOpacity={0.75}
          >
            <Trash2 size={16} strokeWidth={1.5} color={colors.danger} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Hapus background otomatis</Text>
        <Switch
          value={removeBg}
          onValueChange={setRemoveBg}
          trackColor={{ false: colors.borderStrong, true: colors.accent }}
          thumbColor={colors.background}
        />
      </View>

      {value ? (
        <View style={styles.previewBox}>
          <Image source={{ uri: value }} style={styles.previewImage} resizeMode="contain" />
        </View>
      ) : null}

      <TouchableOpacity
        style={styles.uploadButton}
        onPress={handlePickImage}
        disabled={processing}
        activeOpacity={0.8}
      >
        {processing ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <>
            <ImagePlus size={18} strokeWidth={1.5} color={colors.textPrimary} />
            <Text style={styles.uploadText}>
              {value ? 'Ganti gambar' : 'Pilih dari galeri'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
  helper: {
    ...typography.meta,
    color: colors.textSecondary,
    marginTop: 2,
  },
  clearBtn: {
    padding: spacing.xs,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  switchLabel: {
    ...typography.meta,
    color: colors.textSecondary,
  },
  previewBox: {
    marginTop: spacing.md,
    backgroundColor: colors.surfaceActive,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    height: 88,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  uploadButton: {
    marginTop: spacing.md,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
  },
  uploadText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  errorText: {
    ...typography.meta,
    color: colors.danger,
    marginTop: spacing.sm,
  },
});
