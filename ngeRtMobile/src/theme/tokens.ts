export const colors = {
  background: '#FFFFFF',
  surface: '#F6F8F6',
  surfaceActive: '#EBF3EC',
  border: '#E2E8E2',
  borderStrong: '#C8D6C9',
  textPrimary: '#141A15',
  textSecondary: '#4A574D',
  textMuted: '#6E7B71',
  accent: '#15803D',
  accentPressed: '#166534',
  accentText: '#FFFFFF',
  danger: '#DC2626',
  dangerSurface: '#FEF2F2',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
} as const;

export const typography = {
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '600' as const,
  },
  sectionTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '500' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400' as const,
  },
} as const;
