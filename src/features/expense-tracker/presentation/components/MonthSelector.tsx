import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { IconButton } from '@/shared/components/IconButton';

import { addMonths, currentMonth, formatMonth, type YearMonth } from '../../domain/months';

interface MonthSelectorProps {
  month: YearMonth;
  onChange: (month: YearMonth) => void;
}

/** Previous / next month, with a shortcut back to the current month. */
export function MonthSelector({ month, onChange }: MonthSelectorProps) {
  const thisMonth = currentMonth();
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <IconButton
          icon="chevron-left"
          accessibilityLabel={`Previous month, ${formatMonth(addMonths(month, -1))}`}
          onPress={() => onChange(addMonths(month, -1))}
        />
        <AppText
          variant="sectionTitle"
          style={styles.label}
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          numberOfLines={1}
        >
          {formatMonth(month)}
        </AppText>
        <IconButton
          icon="chevron-right"
          accessibilityLabel={`Next month, ${formatMonth(addMonths(month, 1))}`}
          onPress={() => onChange(addMonths(month, 1))}
        />
      </View>
      {month !== thisMonth ? (
        <View style={styles.today}>
          <Button label="Back to this month" variant="text" onPress={() => onChange(thisMonth)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { flex: 1, textAlign: 'center' },
  today: { alignSelf: 'center' },
});
