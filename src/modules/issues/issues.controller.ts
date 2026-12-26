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
    try {
      const issueId = parseInt(req.params.id, 10);
      if (isNaN(issueId)) {
        throw new AppError(StatusCodes.BAD_REQUEST, 'Invalid issue ID', 'Issue ID must be an integer');
      }

      const issue = await issuesService.getIssueById(issueId);
      // Using exact message spelling from specification: "Issue retrived successfully"
      sendSuccess(res, StatusCodes.OK, 'Issue retrived successfully', issue);
    } catch (error) {
      next(error);
    }
  }

  async updateIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication token required');
      }

      const issueId = parseInt(req.params.id, 10);
      if (isNaN(issueId)) {
        throw new AppError(StatusCodes.BAD_REQUEST, 'Invalid issue ID', 'Issue ID must be an integer');
      }

      const updatedIssue = await issuesService.updateIssue(issueId, req.body, req.user);
      sendSuccess(res, StatusCodes.OK, 'Issue updated successfully', updatedIssue);
    } catch (error) {
      next(error);
    }
  }

  async deleteIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError(StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authentication token required');
      }

      const issueId = parseInt(req.params.id, 10);
      if (isNaN(issueId)) {
        throw new AppError(StatusCodes.BAD_REQUEST, 'Invalid issue ID', 'Issue ID must be an integer');
      }

      await issuesService.deleteIssue(issueId, req.user);
      sendSuccess(res, StatusCodes.OK, 'Issue deleted successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const issuesController = new IssuesController();

