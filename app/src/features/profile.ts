const DEFAULT_DISPLAY_NAME = /^Użytkownik \d{6}$/;

/** Nazwa nadana automatycznie przy rejestracji („Użytkownik 123456”). */
export function isDefaultDisplayName(name: string): boolean {
  return DEFAULT_DISPLAY_NAME.test(name);
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export function isValidPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX;
}
