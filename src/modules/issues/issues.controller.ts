import { Request, Response, NextFunction } from 'express';
import { StatusCodes } from 'http-status-codes';
import { issuesService } from './issues.service';
import { sendSuccess } from '../../utils/response';
import { AppError } from '../../utils/appError';

export class IssuesController {
  async createIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication token required');
      }

      const issue = await issuesService.createIssue(req.body, req.user.id);
      sendSuccess(res, StatusCodes.CREATED, 'Issue created successfully', issue);
    } catch (error) {
      next(error);
    }
  }

  async getAllIssues(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const issues = await issuesService.getAllIssues(req.query);
      // Using exact message spelling from specification: "Issues retrived successfully"
      sendSuccess(res, StatusCodes.OK, 'Issues retrived successfully', issues);
    } catch (error) {
      next(error);
    }
  }

  async getIssueById(req: Request, res: Response, next: NextFunction): Promise<void> {
}

export const issuesController = new IssuesController();
