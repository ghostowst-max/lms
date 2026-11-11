import { Locale, LOCALES } from '@lms/shared';

export function hasLocale(value: string | undefined): value is Locale {
  return !!value && (LOCALES as readonly string[]).includes(value);
}
