import type { ApiErrorBody } from './models';

export const CONNECTION_ERROR = 'Brak połączenia z serwerem. Spróbuj ponownie.';

/** Odpowiedź backendu z kodem błędu (odpowiednik SonglyApiException). */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(status: number, body: ApiErrorBody | null) {
    super(body ? `${body.code}: ${body.message}` : `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  get code(): string | undefined {
    return this.body?.code;
  }
}

/** Sesja wygasła i nie dało się jej odświeżyć — użytkownik musi zalogować się ponownie. */
export class SessionExpiredError extends Error {
  constructor() {
    super('Sesja wygasła');
    this.name = 'SessionExpiredError';
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

export const hasErrorCode = (e: unknown, code: string) => isApiError(e) && e.code === code;

/**
 * Komunikat dla użytkownika: wiadomość z backendu, a gdy jej brak — `fallback (HTTP status)`;
 * błąd sieci daje komunikat o braku połączenia.
 */
export function errorMessage(e: unknown, fallback: string): string {
  if (isApiError(e)) return e.body?.message ?? `${fallback} (HTTP ${e.status})`;
  if (e instanceof SessionExpiredError) return 'Sesja wygasła. Zaloguj się ponownie.';
  return CONNECTION_ERROR;
}
