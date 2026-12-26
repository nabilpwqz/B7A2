import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { sendError } from '../utils/response';

export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    sendError(res, StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication token is required');
    return;
  }

  // Handle both standard "token" and "Bearer token"
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();

  if (!token) {
    sendError(res, StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication token is missing');
    return;
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (err: unknown) {
    sendError(res, StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Invalid or expired authentication token');
  }
};

export const authorizeRole = (...allowedRoles: Array<'contributor' | 'maintainer'>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      sendError(res, StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication required');
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      sendError(
        res,
        StatusCodes.FORBIDDEN,
        'Forbidden',
        'You do not have permission to perform this action'
      );
      return;
    }

    next();
  };
};

