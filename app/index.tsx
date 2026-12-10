import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { iconSize, layout, radius, spacing, useTheme } from '@/core/theme';
import { bookRoutes } from '@/features/books';
import { sharingRoutes } from '@/features/expense-sharing';
import { trackerRoutes } from '@/features/expense-tracker';
import { habitRoutes } from '@/features/habits';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { Icon, type IconName } from '@/shared/components/Icon';
import { Screen } from '@/shared/components/Screen';

interface Utility {
  title: string;
  description: string;
  icon: IconName;
  href: string;
}

const UTILITIES: readonly Utility[] = [
  {
    title: 'Books',
    description: 'Track what you are reading and how far along you are.',
    icon: 'book-open-page-variant-outline',
    href: bookRoutes.library,
  },
  {
    title: 'Expense Sharing',
    description: 'Split costs with friends: groups and the people in them.',
    icon: 'account-group-outline',
    href: sharingRoutes.home,
  },
  {
    title: 'Expense Tracker',
    description: 'Record what you spend and earn, and keep to monthly budgets.',
    icon: 'wallet-outline',
    href: trackerRoutes.home,
  },
  {
    title: 'Habits',
    description: 'Build routines: tick off today and keep your streaks going.',
    icon: 'checkbox-marked-circle-outline',
    href: habitRoutes.today,
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <AppText accessibilityRole="header" variant="display">
            {Constants.expoConfig?.name}
          </AppText>
          <AppText variant="body" tone="secondary">
            Welcome. Your tools work offline and keep everything on this device.
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="label" tone="muted">
            Utilities
          </AppText>
          {UTILITIES.map((utility) => (
            <Card
              key={utility.title}
              onPress={() => router.push(utility.href)}
              accessibilityLabel={utility.title}
              accessibilityHint={`Opens ${utility.title}`}
            >
              <View style={styles.row}>
                <View style={[styles.iconTile, { backgroundColor: colors.primarySoft }]}>
                  <Icon name={utility.icon} size="lg" color="primary" />
                </View>
                <View style={styles.rowText}>
                  <AppText variant="cardTitle">{utility.title}</AppText>
                  <AppText variant="bodySmall" tone="secondary">
                    {utility.description}
                  </AppText>
                </View>
                <Icon name="chevron-right" size="lg" color="textMuted" />
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.huge,
    paddingBottom: spacing.xxxl,
    gap: spacing.xxxl,
  },
  heading: { gap: spacing.sm },
  section: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  iconTile: {
    width: iconSize.hero,
    height: iconSize.hero,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: spacing.xxs },
});
