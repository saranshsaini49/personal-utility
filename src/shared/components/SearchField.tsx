import { StyleSheet, TextInput, View } from 'react-native';

import { radius, spacing, touchTarget, typography, useTheme } from '@/core/theme';

import { Icon } from './Icon';
import { IconButton } from './IconButton';

interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  accessibilityLabel: string;
}

/** Rounded search input with a leading icon and a clear button once text is entered. */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
}: SearchFieldProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.surfaceMuted }]}>
      <Icon name="magnify" size="md" color="textMuted" />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="search"
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        cursorColor={colors.primary}
        style={[styles.input, typography.body, { color: colors.textPrimary }]}
      />
      {value.length > 0 ? (
        <IconButton
          icon="close"
          accessibilityLabel="Clear search"
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: touchTarget,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    gap: spacing.sm,
  },
  input: { flex: 1, paddingVertical: spacing.sm },
});
