export class CanonViolationError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(`CANON_VIOLATION [${code}]: ${message}`);
    this.code = code;
    this.name = 'CanonViolationError';
  }
}

export function assertInvariant(condition: boolean, code: string, message: string): void {
  if (!condition) {
    throw new CanonViolationError(code, message);
  }
}
