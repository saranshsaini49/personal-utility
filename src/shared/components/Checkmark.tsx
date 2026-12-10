import { Icon } from './Icon';

/** Visual checkbox state for a selectable row. The row itself carries the checkbox role. */
export function Checkmark({ checked, disabled = false }: { checked: boolean; disabled?: boolean }) {
  return (
    <Icon
      name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
      size="lg"
      color={disabled ? 'onDisabled' : checked ? 'primary' : 'textMuted'}
    />
  );
}
