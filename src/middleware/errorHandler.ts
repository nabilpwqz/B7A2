import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ZodError } from 'zod';
import { AppError } from '../utils/appError';
import { sendError } from '../utils/response';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void => {
  // Operational AppError
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.message, err.errors);
    return;
  }

  // Zod Validation Error
  if (err instanceof ZodError) {
    const errorMessages = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
    sendError(res, StatusCodes.BAD_REQUEST, 'Validation error', errorMessages);
    return;
  }

  // Express JSON parser body error
  if (err.type === 'entity.parse.failed' || err.status === 400) {
    sendError(res, StatusCodes.BAD_REQUEST, 'Invalid JSON payload', 'Malformed JSON in request body');
    return;
  }

  // PostgreSQL unique violation error (code 23505)
  if (err.code === '23505') {
    sendError(res, StatusCodes.BAD_REQUEST, 'Duplicate resource', err.detail || 'A record with this value already exists');
    return;
  }

  // General server error
  console.error('Unhandled Server Error:', err);
  sendError(
    res,
    StatusCodes.INTERNAL_SERVER_ERROR,
    'Internal server error',
    process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message || 'Internal server error'
  );
};

export const notFoundHandler = (req: Request, res: Response): void => {
  sendError(res, StatusCodes.NOT_FOUND, 'Route not found', `Endpoint ${req.method} ${req.originalUrl} does not exist`);
};

