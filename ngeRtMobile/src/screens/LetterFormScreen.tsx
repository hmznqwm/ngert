import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Eye, Save, Settings2, Share2 } from 'lucide-react-native';
import { FormInputField } from '../components/FormInputField';
import { PrimaryButton } from '../components/PrimaryButton';
import { TemplateDropdown } from '../components/TemplateDropdown';
import { fetchTemplates, generateLetter, resolvePdfDownloadUrl } from '../services/letterApi';
import { previewPdfFile, sharePdfFile } from '../services/shareService';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { GeneratedLetter, TemplateItem } from '../types/letterTypes';
import { RtProfile } from '../types/profileTypes';

interface LetterFormScreenProps {
  profile: RtProfile;
  onOpenProfile: () => void;
}

const indonesianMonths = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatIndonesianToday(): string {
  const now = new Date();
  return `${now.getDate()} ${indonesianMonths[now.getMonth()]} ${now.getFullYear()}`;
}

export function LetterFormScreen({ onOpenProfile }: LetterFormScreenProps) {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loadingTemplates, setLoadingTemplates] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [sharing, setSharing] = useState<boolean>(false);
  const [savedLetter, setSavedLetter] = useState<GeneratedLetter | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  async function loadTemplates() {
    setLoadingTemplates(true);
    setServerError(null);
    try {
      const list = await fetchTemplates();
      setTemplates(list);
      if (list.length > 0) {
        const initialTemplate = list[0];
        setSelectedCode(initialTemplate.code);
        if (initialTemplate.fields.some((f) => f.key === 'letterDate')) {
          setValues((prev) => ({
            ...prev,
            letterDate: prev.letterDate || formatIndonesianToday(),
          }));
        }
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Gagal terhubung ke server');
    } finally {
      setLoadingTemplates(false);
    }
  }

  const activeTemplate = useMemo(
    () => templates.find((t) => t.code === selectedCode) || templates[0],
    [templates, selectedCode]
  );

  function handleFieldChange(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (savedLetter) {
      setSavedLetter(null);
    }
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  async function handleSave() {
    if (!activeTemplate) return;
    setServerError(null);

    const nextErrors: Record<string, string> = {};
    for (const field of activeTemplate.fields) {
      if (field.required && !(values[field.key] || '').trim()) {
        nextErrors[field.key] = `${field.label} wajib diisi`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const letter = await generateLetter({
        templateCode: activeTemplate.code,
        fields: values,
      });
      setSavedLetter(letter);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Gagal menyimpan surat PDF');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleShare() {
    if (!savedLetter) return;
    setSharing(true);
    setServerError(null);
    try {
      const pdfUrl = resolvePdfDownloadUrl(savedLetter.pdfUrl);
      await sharePdfFile(pdfUrl, savedLetter.pdfFilename);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Gagal membagikan surat PDF');
    } finally {
      setSharing(false);
    }
  }

  async function handleViewLetter() {
    if (!savedLetter) return;
    setServerError(null);
    try {
      const pdfUrl = resolvePdfDownloadUrl(savedLetter.pdfUrl);
      await previewPdfFile(pdfUrl);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Gagal membuka surat PDF');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topBar}>
        <Image
          source={require('../../assets/topBarLogo.png')}
          style={styles.topBarLogo}
          resizeMode="contain"
          accessibilityLabel="ngeRt"
        />
        <TouchableOpacity
          style={styles.profileButton}
          onPress={onOpenProfile}
          activeOpacity={0.75}
          accessibilityLabel="Profil RT"
        >
          <Settings2 size={18} strokeWidth={1.5} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {loadingTemplates ? (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.loadingText}>Memuat daftar surat</Text>
        </View>
      ) : serverError && templates.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.errorBannerText}>{serverError}</Text>
          <View style={styles.retrySpacer}>
            <PrimaryButton label="Muat ulang" onPress={loadTemplates} variant="secondary" />
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.pageTitle}>Buat surat baru</Text>
          <Text style={styles.pageSubtitle}>
            Pilih jenis surat di bawah ini, isi data, lalu tekan simpan.
          </Text>

          <TemplateDropdown
            templates={templates}
            selectedCode={selectedCode}
            onSelect={(code) => {
              setSelectedCode(code);
              setFieldErrors({});
              setSavedLetter(null);
              const chosen = templates.find((t) => t.code === code);
              if (chosen?.fields.some((f) => f.key === 'letterDate')) {
                setValues((prev) => ({
                  ...prev,
                  letterDate: prev.letterDate || formatIndonesianToday(),
                }));
              }
            }}
          />

          {activeTemplate?.fields.map((field) => (
            <FormInputField
              key={field.key}
              field={field}
              value={values[field.key] || ''}
              onChange={handleFieldChange}
              error={fieldErrors[field.key]}
            />
          ))}

          {serverError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{serverError}</Text>
            </View>
          ) : null}

          <View style={styles.actionsGroup}>
            <PrimaryButton
              label="Simpan"
              onPress={handleSave}
              loading={submitting}
              icon={<Save size={18} strokeWidth={1.5} color={colors.accentText} />}
            />

            {savedLetter ? (
              <>
                <View style={styles.savedInfoCard}>
                  <Text style={styles.savedTitle}>
                    Tersimpan · {savedLetter.letterNumber}
                  </Text>
                  <Text style={styles.savedMeta}>
                    File PDF terkompresi dan otomatis terhapus dalam 24 jam
                  </Text>
                </View>

                <PrimaryButton
                  label="Bagikan"
                  onPress={handleShare}
                  variant="secondary"
                  loading={sharing}
                  icon={<Share2 size={18} strokeWidth={1.5} color={colors.textPrimary} />}
                />

                <PrimaryButton
                  label="Lihat surat"
                  onPress={handleViewLetter}
                  variant="secondary"
                  disabled={sharing}
                  icon={<Eye size={18} strokeWidth={1.5} color={colors.textPrimary} />}
                />
              </>
            ) : null}
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    height: 60,
    paddingHorizontal: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
  },
  topBarLogo: {
    width: 88,
    height: 32,
  },
  profileButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.xl,
    paddingBottom: spacing.xxxl + spacing.lg,
  },
  pageTitle: {
    ...typography.pageTitle,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  pageSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  actionsGroup: {
    marginTop: spacing.sm,
    gap: spacing.md,
  },
  savedInfoCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  savedTitle: {
    ...typography.label,
    color: colors.textPrimary,
  },
  savedMeta: {
    ...typography.meta,
    color: colors.textSecondary,
    marginTop: 2,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  loadingText: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorBannerText: {
    ...typography.label,
    color: colors.danger,
  },
  retrySpacer: {
    marginTop: spacing.lg,
  },
});
