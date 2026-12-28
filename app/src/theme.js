import { Platform } from 'react-native';

export const colors = {
  bg: '#0F1312',
  surface: '#181E1C',
  raised: '#222A27',
  line: '#2C3632',
  text: '#EEF3F0',
  muted: '#9AA8A1',
  danger: '#FF8A7A',
};

export const accents = {
  amber: '#FFB454',
  mint: '#5FDDAE',
  coral: '#FF8066',
  ice: '#82C8FF',
};

// The native animation driver does not exist in the browser.
export const nativeDriver = Platform.OS !== 'web';
