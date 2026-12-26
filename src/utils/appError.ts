export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errors?: string | Record<string, unknown> | Array<unknown>;

  constructor(statusCode: number, message: string, errors?: string | Record<string, unknown> | Array<unknown>) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors ?? message;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

