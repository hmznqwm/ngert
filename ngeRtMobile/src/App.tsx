import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from './components/PrimaryButton';
import { LetterFormScreen } from './screens/LetterFormScreen';
import { ProfileSetupScreen } from './screens/ProfileSetupScreen';
import { cleanupExpiredLocalLetters } from './services/localDatabase';
import { fetchProfile } from './services/profileApi';
import { colors, spacing, typography } from './theme/tokens';
import { RtProfile } from './types/profileTypes';

export default function App() {
  const [loading, setLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<RtProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadInitialProfile();
  }, []);

  async function loadInitialProfile() {
    setLoading(true);
    setLoadError(null);
    try {
      await cleanupExpiredLocalLetters();
      const data = await fetchProfile();
      setProfile(data);
      setEditingProfile(!data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal menyiapkan database lokal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="dark" backgroundColor={colors.background} />
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.statusText}>Menyiapkan aplikasi ngeRt</Text>
          </View>
        ) : loadError ? (
          <View style={styles.centered}>
            <Text style={styles.errorText}>{loadError}</Text>
            <View style={styles.retryWrap}>
              <PrimaryButton label="Coba lagi" onPress={loadInitialProfile} variant="secondary" />
            </View>
          </View>
        ) : editingProfile || !profile ? (
          <ProfileSetupScreen
            initialProfile={profile}
            onSaved={(saved) => {
              setProfile(saved);
              setEditingProfile(false);
            }}
            onCancel={profile ? () => setEditingProfile(false) : undefined}
          />
        ) : (
          <LetterFormScreen
            profile={profile}
            onOpenProfile={() => setEditingProfile(true)}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  statusText: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  errorText: {
    ...typography.label,
    color: colors.danger,
    textAlign: 'center',
  },
  retryWrap: {
    marginTop: spacing.lg,
  },
});
