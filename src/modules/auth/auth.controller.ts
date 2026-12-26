import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { authService } from './auth.service';
import { sendSuccess } from '../../utils/response';

export class AuthController {
  async signup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await authService.signup(req.body);
      sendSuccess(res, StatusCodes.CREATED, 'User registered successfully', user);
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await authService.login(req.body);
      sendSuccess(res, StatusCodes.OK, 'Login successful', result);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();

