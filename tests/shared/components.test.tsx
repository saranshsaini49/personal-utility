import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Platform, ToastAndroid, type AlertButton } from 'react-native';

import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { MessageView } from '@/shared/components/MessageView';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { SearchField } from '@/shared/components/SearchField';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { TextField } from '@/shared/components/TextField';
import { confirmDestructive, notify } from '@/shared/feedback';

describe('Button', () => {
  it('calls onPress when enabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('blocks presses and reports busy while busy, so a save cannot be submitted twice', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} busy />);

    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
  });

  it('blocks presses when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Delete" variant="destructive" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });
});

describe('TextField', () => {
  it('names optional fields "(optional)" for screen readers and shows the hint', async () => {
    await render(<TextField label="Author" optional hint="As printed on the cover." value="" />);

    expect(screen.getByLabelText('Author (optional)')).toBeOnTheScreen();
    expect(screen.getByText('Optional')).toBeOnTheScreen();
    expect(screen.getByText('As printed on the cover.')).toBeOnTheScreen();
  });

  it('marks required fields and replaces the hint with the error', async () => {
    await render(
      <TextField label="Title" required hint="The full title." error="Enter a title." value="" />,
    );

    expect(screen.getByText(' *')).toBeOnTheScreen();
    expect(screen.getByText('Enter a title.')).toBeOnTheScreen();
    expect(screen.queryByText('The full title.')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Title')).toHaveProp('accessibilityHint', 'Enter a title.');
  });
});

describe('SearchField', () => {
  it('shows a clear button only when there is text, and clears it', async () => {
    const onChangeText = jest.fn();
    const { rerender } = await render(
      <SearchField
        value=""
        onChangeText={onChangeText}
        placeholder="Search"
        accessibilityLabel="Search"
      />,
    );
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeOnTheScreen();

    await rerender(
      <SearchField
        value="dune"
        onChangeText={onChangeText}
        placeholder="Search"
        accessibilityLabel="Search"
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));

    expect(onChangeText).toHaveBeenCalledWith('');
  });
});

describe('ProgressBar', () => {
  it.each([
    [0.5, 50],
    [-1, 0],
    [3, 100],
    [Number.NaN, 0],
  ])('reports %p as %p%% to accessibility', async (value, now) => {
    await render(<ProgressBar value={value} accessibilityLabel="Progress" />);

    expect(screen.getByRole('progressbar')).toHaveProp('accessibilityValue', {
      min: 0,
      max: 100,
      now,
    });
  });
});

describe('MessageView', () => {
  it('renders a titled message with an action', async () => {
    const onAction = jest.fn();
    await render(
      <MessageView
        icon="bookshelf"
        title="Nothing here"
        message="Add something."
        actionLabel="Add"
        onAction={onAction}
      />,
    );

    expect(screen.getByRole('header', { name: 'Nothing here' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(onAction).toHaveBeenCalled();
  });
});

describe('feedback', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS });
    jest.restoreAllMocks();
  });

  it('notify shows a short Android toast', () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    const show = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => undefined);

    notify('Book added');

    expect(show).toHaveBeenCalledWith('Book added', ToastAndroid.SHORT);
  });

  it('confirmDestructive lists Cancel first and only runs onConfirm from the destructive button', () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const onConfirm = jest.fn();

    confirmDestructive({
      title: 'Delete?',
      message: 'Gone forever.',
      confirmLabel: 'Delete',
      onConfirm,
    });

    const [title, message, buttons, options] = alert.mock.calls[0]!;
    const [cancel, confirm] = buttons as AlertButton[];
    expect([title, message, options]).toEqual(['Delete?', 'Gone forever.', { cancelable: true }]);
    expect(cancel).toMatchObject({ text: 'Cancel', style: 'cancel' });
    expect(confirm).toMatchObject({ text: 'Delete', style: 'destructive' });
    expect(onConfirm).not.toHaveBeenCalled();

    confirm!.onPress!();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('SegmentedControl', () => {
  it('announces the selected segment and reports changes', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        accessibilityLabel="Filter"
        segments={[
          { value: 'active', label: 'Active' },
          { value: 'archived', label: 'Archived' },
        ]}
        value="active"
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Active' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Archived' })).not.toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Archived' }));
    expect(onChange).toHaveBeenCalledWith('archived');
  });
});

describe('DateField', () => {
  const open = jest.mocked(DateTimePickerAndroid.open);
  const format = (date: Date) => `${date.getDate()}/${date.getMonth() + 1}`;

  beforeEach(() => open.mockClear());

  it('opens the native picker and returns the chosen day at local midnight', async () => {
    const onChange = jest.fn();
    await render(
      <DateField
        label="Start date"
        value={null}
        onChange={onChange}
        formatValue={format}
        optional
      />,
    );

    await fireEvent.press(screen.getByLabelText('Start date (optional): not set'));
    const options = open.mock.calls[0]![0];
    expect(options.mode).toBe('date');
    await act(async () => {
      options.onChange?.(
        { type: 'set', nativeEvent: { timestamp: 0, utcOffset: 0 } },
        new Date(2026, 2, 1, 18, 45),
      );
    });

    expect(onChange).toHaveBeenCalledWith(new Date(2026, 2, 1));
  });

  it('ignores a dismissed dialog and clears a set value', async () => {
    const onChange = jest.fn();
    await render(
      <DateField
        label="End date"
        value={new Date(2026, 2, 8)}
        onChange={onChange}
        formatValue={format}
      />,
    );

    await fireEvent.press(screen.getByLabelText('End date: 8/3'));
    await act(async () => {
      open.mock.calls[0]![0].onChange?.({
        type: 'dismissed',
        nativeEvent: { timestamp: 0, utcOffset: 0 },
      });
    });
    expect(onChange).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear end date' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
