/**
 * Type-safe Result utility for modeling operations that can succeed or fail.
 */

export type Ok<T> = {
  readonly ok: true;
  readonly value: T;
  readonly error?: never;
};

export type Err<E> = {
  readonly ok: false;
  readonly error: E;
  readonly value?: never;
};

export type Result<T, E = Error> = Ok<T> | Err<E>;

/**
 * Creates a successful Result wrapping a value.
 */
export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

/**
 * Creates a failed Result wrapping an error.
 */
export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}
