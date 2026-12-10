import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { borderWidth, iconSize, radius, spacing, touchTarget, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';

interface HabitCheckRowProps {
  id: number;
  name: string;
  /** e.g. "🔥 5-day streak" text without emoji: "5-day streak". */
  caption: string;
  done: boolean;
  pending: boolean;
  onToggle: (id: number, done: boolean) => void;
  onOpen: (id: number) => void;
}

/** A habit in today's checklist: the large circle toggles completion, the text opens details. */
export const HabitCheckRow = memo(function HabitCheckRow({
  id,
  name,
  caption,
  done,
  pending,
  onToggle,
  onOpen,
}: HabitCheckRowProps) {
  const { colors } = useTheme();

  return (
    <Card
      style={[
        styles.card,
        done && { backgroundColor: colors.successSoft, borderColor: colors.successSoft },
      ]}
    >
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`${name}, ${done ? 'done today' : 'not done yet'}`}
          accessibilityHint={done ? 'Marks it not done' : 'Marks it done for today'}
          accessibilityState={{ checked: done, busy: pending, disabled: pending }}
          disabled={pending}
          onPress={() => onToggle(id, !done)}
          hitSlop={spacing.xs}
          style={[
            styles.check,
            done
              ? { backgroundColor: colors.success, borderColor: colors.success }
              : { borderColor: colors.textMuted, backgroundColor: colors.surface },
          ]}
        >
          {pending ? (
            <ActivityIndicator color={done ? colors.onPrimary : colors.primary} />
          ) : done ? (
            <Icon name="check" size="lg" color="onPrimary" />
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${caption}`}
          accessibilityHint="Opens the habit's history"
          onPress={() => onOpen(id)}
          style={styles.text}
        >
          <AppText
            variant="cardTitle"
            numberOfLines={2}
            tone={done ? 'secondary' : 'primary'}
            style={done && styles.doneText}
          >
            {name}
          </AppText>
          <AppText variant="caption" tone={done ? 'success' : 'muted'}>
            {caption}
          </AppText>
        </Pressable>
        <Icon name="chevron-right" size="lg" color="textMuted" />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  check: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: borderWidth.thick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs, minHeight: iconSize.hero, justifyContent: 'center' },
  doneText: { textDecorationLine: 'line-through' },
});
