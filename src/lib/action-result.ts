export type FieldErrors = Record<string, string[]>;

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: FieldErrors };

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function err(
  error: string,
  fieldErrors?: FieldErrors,
): ActionResult<never> {
  if (fieldErrors) {
    return { ok: false, error, fieldErrors };
  }
  return { ok: false, error };
}
