/** WebGL returns null when it can't allocate (e.g. context lost). Fail loudly instead. */
export function ensure<T>(value: T | null, what: string): T {
  if (value === null) throw new Error(`WebGL: failed to create ${what}`);
  return value;
}
