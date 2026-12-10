import { isIsoDate } from '../dates';
import type { GroupInput, IsoDate } from '../models/group';
import { normalizeName } from '../models/person';

export const SHARING_LIMITS = {
  personNameMaxLength: 60,
  groupNameMaxLength: 80,
  descriptionMaxLength: 300,
} as const;

export type ValidationResult<T, E> = { ok: true; value: T } | { ok: false; errors: E };

export interface PersonFormErrors {
  name?: string;
}

/** Trims and collapses whitespace, then checks the name is present and not too long. */
export function validatePersonName(input: string): ValidationResult<string, PersonFormErrors> {
  const name = normalizeName(input);
  if (name.length === 0) {
    return { ok: false, errors: { name: 'Enter a name.' } };
  }
  if (name.length > SHARING_LIMITS.personNameMaxLength) {
    return {
      ok: false,
      errors: { name: `Keep the name under ${SHARING_LIMITS.personNameMaxLength} characters.` },
    };
  }
  return { ok: true, value: name };
}

/** Raw values as held by the group form. Dates come from the date picker, so they are ISO or null. */
export interface GroupFormValues {
  name: string;
  description: string;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
}

export type GroupFormErrors = Partial<Record<keyof GroupFormValues, string>>;

export const EMPTY_GROUP_FORM: GroupFormValues = {
  name: '',
  description: '',
  startDate: null,
  endDate: null,
};

export function validateGroup(
  values: GroupFormValues,
): ValidationResult<GroupInput, GroupFormErrors> {
  const errors: GroupFormErrors = {};
  const name = normalizeName(values.name);
  const description = values.description.trim();

  if (name.length === 0) {
    errors.name = 'Enter a group name.';
  } else if (name.length > SHARING_LIMITS.groupNameMaxLength) {
    errors.name = `Keep the name under ${SHARING_LIMITS.groupNameMaxLength} characters.`;
  }
  if (description.length > SHARING_LIMITS.descriptionMaxLength) {
    errors.description = `Keep the description under ${SHARING_LIMITS.descriptionMaxLength} characters.`;
  }
  if (values.startDate !== null && !isIsoDate(values.startDate)) {
    errors.startDate = 'Choose a valid start date.';
  }
  if (values.endDate !== null && !isIsoDate(values.endDate)) {
    errors.endDate = 'Choose a valid end date.';
  }
  // ISO dates compare correctly as strings.
  if (!errors.startDate && !errors.endDate && values.startDate && values.endDate) {
    if (values.endDate < values.startDate) {
      errors.endDate = 'The end date cannot be before the start date.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      name,
      description: description.length > 0 ? description : null,
      startDate: values.startDate,
      endDate: values.endDate,
    },
  };
}

/** Parses an Expo Router `[id]` param. Returns null for anything but a positive integer. */
export function parseId(param: string | string[] | undefined): number | null {
  const raw = Array.isArray(param) ? param[0] : param;
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}
