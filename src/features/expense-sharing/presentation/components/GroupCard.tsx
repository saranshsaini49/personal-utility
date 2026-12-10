import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';

import { formatDateRange } from '../../domain/dates';
import type { GroupSummary } from '../../domain/models/group';

export function memberCountLabel(count: number): string {
  return count === 1 ? '1 member' : `${count} members`;
}

interface GroupCardProps {
  group: GroupSummary;
  onPress: (id: number) => void;
}

/** Name, member count and (when set) date range. Memoized for long lists. */
export const GroupCard = memo(function GroupCard({ group, onPress }: GroupCardProps) {
  const { colors } = useTheme();
  const dates = formatDateRange(group.startDate, group.endDate);
  const members = memberCountLabel(group.memberCount);

  return (
    <Card
      onPress={() => onPress(group.id)}
      accessibilityLabel={[group.name, members, dates].filter(Boolean).join(', ')}
      accessibilityHint="Opens the group"
    >
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: colors.primarySoft }]}>
          <Icon name="account-group-outline" size="lg" color="primary" />
        </View>
        <View style={styles.text}>
          <AppText variant="cardTitle" numberOfLines={1}>
            {group.name}
          </AppText>
          <View style={styles.meta}>
            <AppText variant="caption" tone="secondary">
              {members}
            </AppText>
            {dates ? (
              <>
                <AppText variant="caption" tone="muted">
                  ·
                </AppText>
                <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.dates}>
                  {dates}
                </AppText>
              </>
            ) : null}
          </View>
        </View>
        <Icon name="chevron-right" size="lg" color="textMuted" />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  tile: {
    width: iconSize.hero,
    height: iconSize.hero,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dates: { flexShrink: 1 },
});
