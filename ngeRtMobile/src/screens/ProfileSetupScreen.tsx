import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ArrowLeft, Save } from 'lucide-react-native';
import { FormInputField } from '../components/FormInputField';
import { ImageUploadField } from '../components/ImageUploadField';
import { PrimaryButton } from '../components/PrimaryButton';
import { saveProfile } from '../services/profileApi';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { TemplateField } from '../types/letterTypes';
import { RtProfile } from '../types/profileTypes';

interface ProfileSetupScreenProps {
  initialProfile: RtProfile | null;
  onSaved: (profile: RtProfile) => void;
  onCancel?: () => void;
}

const profileFields: TemplateField[] = [
  {
    key: 'rtNumber',
    label: 'Nomor RT',
    fieldType: 'text',
    placeholder: 'Contoh: 005',
    required: true,
  },
  {
    key: 'rwNumber',
    label: 'Nomor RW',
    fieldType: 'text',
    placeholder: 'Contoh: 004',
    required: true,
  },
  {
    key: 'villageName',
    label: 'Kelurahan / Desa',
    fieldType: 'text',
    placeholder: 'Contoh: Dinoyo',
    required: true,
  },
  {
    key: 'districtName',
    label: 'Kecamatan',
    fieldType: 'text',
    placeholder: 'Contoh: Lowokwaru',
    required: true,
  },
  {
    key: 'cityName',
    label: 'Kabupaten / Kota',
    fieldType: 'text',
    placeholder: 'Contoh: Kota Malang',
    required: true,
  },
  {
    key: 'chairpersonName',
    label: 'Nama Ketua RT',
    fieldType: 'text',
    placeholder: 'Contoh: Suryanto',
    required: true,
  },
  {
    key: 'rwChairpersonName',
    label: 'Nama Ketua RW (opsional)',
    fieldType: 'text',
    placeholder: 'Kosongkan jika tidak memakai Mengetahui Ketua RW',
    required: false,
  },
  {
    key: 'secretariatAddress',
    label: 'Alamat sekretariat (opsional)',
    fieldType: 'multiline',
    placeholder: 'Contoh: Jl. MT Haryono No. 10',
    required: false,
  },
  {
    key: 'letterSeriesCode',
    label: 'Kode nomor surat (opsional)',
    fieldType: 'text',
    placeholder: 'Default: RT005-RW004',
    required: false,
  },
];

export function ProfileSetupScreen({
  initialProfile,
  onSaved,
  onCancel,
}: ProfileSetupScreenProps) {
  const [values, setValues] = useState<Record<string, string>>({
    rtNumber: initialProfile?.rtNumber || '',
    rwNumber: initialProfile?.rwNumber || '',
    villageName: initialProfile?.villageName || '',
    districtName: initialProfile?.districtName || '',
    cityName: initialProfile?.cityName || '',
    chairpersonName: initialProfile?.chairpersonName || '',
    rwChairpersonName: initialProfile?.rwChairpersonName || '',
    secretariatAddress: initialProfile?.secretariatAddress || '',
    letterSeriesCode: initialProfile?.letterSeriesCode || '',
  });
  const [logoBase64, setLogoBase64] = useState<string>(initialProfile?.logoBase64 || '');
  const [signatureBase64, setSignatureBase64] = useState<string>(
    initialProfile?.signatureBase64 || ''
  );
  const [stampBase64, setStampBase64] = useState<string>(initialProfile?.stampBase64 || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);

  function handleChange(key: string, val: string) {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  async function handleSubmit() {
    setServerError(null);
    const nextErrors: Record<string, string> = {};
    for (const f of profileFields) {
      if (f.required && !(values[f.key] || '').trim()) {
        nextErrors[f.key] = `${f.label} wajib diisi`;
      }
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setServerError('Mohon lengkapi semua kolom wajib di atas sebelum menyimpan.');
      return;
    }

    setSaving(true);
    try {
      const saved = await saveProfile({
        rtNumber: values.rtNumber,
        rwNumber: values.rwNumber,
        villageName: values.villageName,
        districtName: values.districtName,
        cityName: values.cityName,
        chairpersonName: values.chairpersonName,
        rwChairpersonName: values.rwChairpersonName,
        secretariatAddress: values.secretariatAddress,
        letterSeriesCode: values.letterSeriesCode,
        logoBase64,
        signatureBase64,
        stampBase64,
      });
      onSaved(saved);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Gagal menyimpan profil wilayah');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topBar}>
        {onCancel ? (
          <TouchableOpacity style={styles.backBtn} onPress={onCancel} activeOpacity={0.75}>
            <ArrowLeft size={18} strokeWidth={1.5} color={colors.textPrimary} />
            <Text style={styles.backText}>Kembali</Text>
          </TouchableOpacity>
        ) : (
          <Image
            source={require('../../assets/topBarLogo.png')}
            style={styles.topBarLogo}
            resizeMode="contain"
            accessibilityLabel="ngeRt"
          />
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.pageTitle}>Profil wilayah RT / RW</Text>
        <Text style={styles.pageSubtitle}>
          Isi data wilayah dan penandatangan satu kali untuk mengisi kop surat secara otomatis.
        </Text>

        {profileFields.map((field) => (
          <FormInputField
            key={field.key}
            field={field}
            value={values[field.key] || ''}
            onChange={handleChange}
            error={errors[field.key]}
          />
        ))}

        <Text style={styles.sectionHeading}>Aset surat opsional</Text>
        <Text style={styles.sectionSubheading}>
          Tidak wajib diisi. Foto kertas putih atau latar polos akan dibersihkan otomatis.
        </Text>

        <ImageUploadField
          label="Logo kop surat"
          helperText="Tampil di sebelah kiri atas kop surat"
          assetType="logo"
          value={logoBase64}
          onChange={setLogoBase64}
        />

        <ImageUploadField
          label="Tanda tangan Ketua RT"
          helperText="Foto tanda tangan di atas kertas putih"
          assetType="signature"
          value={signatureBase64}
          onChange={setSignatureBase64}
        />

        <ImageUploadField
          label="Stempel RT / RW"
          helperText="Foto cap stempel di atas kertas putih"
          assetType="stamp"
          value={stampBase64}
          onChange={setStampBase64}
        />

        {serverError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{serverError}</Text>
          </View>
        ) : null}

        <PrimaryButton
          label="Simpan profil"
          onPress={handleSubmit}
          loading={saving}
          icon={<Save size={18} strokeWidth={1.5} color={colors.accentText} />}
        />
      </ScrollView>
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
    backgroundColor: colors.background,
  },
  topBarLogo: {
    width: 88,
    height: 32,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.textPrimary,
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
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  sectionSubheading: {
    ...typography.meta,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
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
});
