export class IngestionError extends Error {
  public readonly code: string;
  public readonly context: Record<string, unknown>;

  constructor(message: string, code: string, context: Record<string, unknown> = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.context = context;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class UnpriceableError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "UNPRICEABLE", context);
  }
}

export class PublisherRejectedError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "PUBLISHER_REJECTED", context);
  }
}

export class SourceUnavailableError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "SOURCE_UNAVAILABLE", context);
  }
}

export class GradeParseError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "GRADE_PARSE_ERROR", context);
  }
}

export class DuplicateEntityError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "DUPLICATE_ENTITY", context);
  }
}

export class RateLimitError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "RATE_LIMITED", context);
  }
}

export class HammerWriteError extends IngestionError {
  constructor(message: string, context: Record<string, unknown> = {}) {
    super(message, "HAMMER_WRITE_FAILED", context);
  }
}
