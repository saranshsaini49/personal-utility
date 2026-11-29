export interface ColorPalette {
  background: string;
  surface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  /** Text and icons drawn on top of `accent`. */
  onAccent: string;
  success: string;
  danger: string;
}

export const lightColors: ColorPalette = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  border: '#DDE1E8',
  textPrimary: '#14171F',
  textSecondary: '#5B6270',
  accent: '#3D5AFE',
  onAccent: '#FFFFFF',
  success: '#1E8E5A',
  danger: '#C62828',
};

export const darkColors: ColorPalette = {
  background: '#0E1014',
  surface: '#181B22',
  border: '#2B303B',
  textPrimary: '#F2F4F8',
  textSecondary: '#9AA1B0',
  accent: '#8C9EFF',
  onAccent: '#0E1014',
  success: '#5FD39B',
  danger: '#FF8A80',
};
