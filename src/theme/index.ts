import { useColorScheme } from 'react-native';
import { useSettings } from '@/store/settings';

const palette = {
  light: {
    background: '#F7F7FA',
    surface: '#FFFFFF',
    surfaceAlt: '#EEEEF3',
    text: '#14141A',
    textMuted: '#5E5E6E',
    border: '#DCDCE4',
    primary: '#E2463F',
    primaryText: '#FFFFFF',
    accent: '#F5A524',
    success: '#1E9E5A',
    danger: '#C62828',
    overlay: 'rgba(0,0,0,0.45)',
  },
  dark: {
    background: '#0E0E13',
    surface: '#18181F',
    surfaceAlt: '#24242D',
    text: '#F2F2F5',
    textMuted: '#A1A1B0',
    border: '#2E2E39',
    primary: '#FF5A52',
    primaryText: '#FFFFFF',
    accent: '#F7B53B',
    success: '#3CCB7F',
    danger: '#FF6B6B',
    overlay: 'rgba(0,0,0,0.6)',
  },
};

export type Colors = typeof palette.light;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 };
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 };

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  const scheme = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return { scheme, colors: palette[scheme], spacing, radius, fontSize };
}
