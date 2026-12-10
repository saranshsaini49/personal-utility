import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, radius, spacing, touchTarget, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';

import type { Category } from '../../domain/models/category';

interface CategoryPickerProps {
  label: string;
  categories: readonly Pick<Category, 'id' | 'name' | 'isArchived'>[];
  value: number | null;
  onChange: (id: number | null) => void;
  error?: string;
  disabled?: boolean;
  /** Adds a first chip that clears the selection, e.g. "All categories" in a filter. */
  noneLabel?: string;
  /** `scroll` keeps the chips on one line, for filters; `wrap` shows them all, for forms. */
  layout?: 'wrap' | 'scroll';
}

/** Single-choice chips. Each chip is a radio button, so the selection is announced. */
export function CategoryPicker({
  label,
  categories,
  value,
  onChange,
  error,
  disabled = false,
  noneLabel,
  layout = 'wrap',
}: CategoryPickerProps) {
  const { colors } = useTheme();

  const chip = (key: string, text: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityLabel={text}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={spacing.xs}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {selected ? <Icon name="check" size="sm" color="onPrimary" /> : null}
      <AppText
        variant="label"
        numberOfLines={1}
        style={[styles.chipText, { color: selected ? colors.onPrimary : colors.textPrimary }]}
      >
        {text}
      </AppText>
    </Pressable>
  );

  const chips = [
    ...(noneLabel ? [chip('none', noneLabel, value === null, () => onChange(null))] : []),
    ...categories.map((category) =>
      chip(
        String(category.id),
        category.isArchived ? `${category.name} (archived)` : category.name,
        category.id === value,
        () => onChange(category.id),
      ),
    ),
  ];

  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label}>
        {layout === 'scroll' ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            {chips}
          </ScrollView>
        ) : (
          <View style={styles.wrap}>{chips}</View>
        )}
      </View>
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size="sm" color="danger" />
          <AppText variant="caption" tone="danger" style={styles.messageText}>
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  scroll: { gap: spacing.sm, paddingVertical: spacing.xxs },
  chip: {
    minHeight: touchTarget - spacing.sm,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: borderWidth.thin,
  },
  chipText: { flexShrink: 1 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  messageText: { flex: 1 },
});
