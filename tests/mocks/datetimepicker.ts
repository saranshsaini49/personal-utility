/**
 * Jest stand-in for @react-native-community/datetimepicker (a native module).
 * Tests drive the Android dialog by calling the `onChange` passed to `open`.
 */
export const DateTimePickerAndroid = {
  open: jest.fn(),
  dismiss: jest.fn(),
};

export default function DateTimePicker() {
  return null;
}
