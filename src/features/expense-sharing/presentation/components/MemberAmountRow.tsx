import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { borderWidth, radius, spacing, touchTarget, typography, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Avatar } from '@/shared/components/Avatar';
import { Checkmark } from '@/shared/components/Checkmark';

import { initials, type PersonSummary } from '../../domain/models/person';

interface MemberAmountRowProps {
  person: PersonSummary;
  checked: boolean;
  onToggle: () => void;
  /** Can't be ticked: e.g. archived and not already on this expense. */
  locked?: boolean;
  lockedReason?: string;
  /** Inline input shown when ticked, e.g. an amount, a percentage or shares. */
  input?: {
    value: string;
    onChange: (text: string) => void;
    accessibilityLabel: string;
    prefix?: string;
    suffix?: string;
    keyboard: 'decimal-pad' | 'number-pad';
    error?: string;
    placeholder?: string;
  };
  /** Read-only result on the right, e.g. the computed share "₹333.34". */
  result?: string;
  disabled?: boolean;
}

/** One group member in the payer or split list: tick box, name, optional input and result. */
export function MemberAmountRow({
  person,
  checked,
  onToggle,
  locked = false,
  lockedReason,
  input,
  result,
  disabled = false,
}: MemberAmountRowProps) {
  const { colors } = useTheme();
  const name = person.isSelf ? `${person.name} (you)` : person.name;
  const inactive = disabled || locked;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={lockedReason ? `${name}, ${lockedReason}` : name}
          accessibilityState={{ checked, disabled: inactive }}
          disabled={inactive}
          onPress={onToggle}
          android_ripple={{ color: colors.surfaceMuted }}
          style={styles.toggle}
        >
          <Checkmark checked={checked} disabled={inactive} />
          <Avatar initials={initials(person.name)} colorSeed={person.id} />
          <View style={styles.name}>
            <AppText variant="body" numberOfLines={1} tone={locked ? 'muted' : 'primary'}>
              {name}
            </AppText>
            {lockedReason ? (
              <AppText variant="caption" tone="muted" numberOfLines={1}>
                {lockedReason}
              </AppText>
            ) : result && !input ? (
              <AppText variant="caption" tone="secondary" style={styles.tabular}>
                {result}
              </AppText>
            ) : null}
          </View>
        </Pressable>

        {checked && input ? (
          <View style={styles.inputColumn}>
            <View
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: input.error ? colors.danger : colors.border,
                  borderWidth: input.error ? borderWidth.thick : borderWidth.thin,
                },
              ]}
            >
              {input.prefix ? (
                <AppText variant="body" tone="muted">
                  {input.prefix}
                </AppText>
              ) : null}
              <TextInput
                accessibilityLabel={input.accessibilityLabel}
                accessibilityHint={input.error}
                value={input.value}
                onChangeText={input.onChange}
                keyboardType={input.keyboard}
                inputMode={input.keyboard === 'number-pad' ? 'numeric' : 'decimal'}
                placeholder={input.placeholder}
                placeholderTextColor={colors.textMuted}
                cursorColor={colors.primary}
                selectTextOnFocus
                maxLength={12}
                editable={!disabled}
                style={[styles.textInput, typography.body, { color: colors.textPrimary }]}
              />
              {input.suffix ? (
                <AppText variant="bodySmall" tone="muted">
                  {input.suffix}
                </AppText>
              ) : null}
            </View>
            {result ? (
              <AppText variant="caption" tone="secondary" style={styles.tabular}>
                {result}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>
      {checked && input?.error ? (
        <AppText
          variant="caption"
          tone="danger"
          style={styles.error}
          accessibilityLiveRegion="polite"
        >
          {input.error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggle: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
  },
  name: { flex: 1, gap: spacing.xxs },
  inputColumn: { alignItems: 'flex-end', gap: spacing.xxs },
  input: {
    width: touchTarget * 2 + spacing.xxxl,
    minHeight: touchTarget,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  textInput: { flex: 1, textAlign: 'right', paddingVertical: spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
  error: { textAlign: 'right' },
});
