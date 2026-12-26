import { Response } from 'express';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: string | Record<string, unknown> | Array<unknown>;
}

export const sendSuccess = <T>(
  res: Response,
  statusCode: number,
  message: string,
  data?: T
): Response => {
  const body: ApiResponse<T> = {
    success: true,
    message,
  };

  if (data !== undefined) {
    body.data = data;
  }

  return res.status(statusCode).json(body);
};

export const sendError = (
  res: Response,
  statusCode: number,
  message: string,
  errors?: string | Record<string, unknown> | Array<unknown>
): Response => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors: errors ?? message,
  });
};

