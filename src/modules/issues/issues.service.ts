import { StatusCodes } from 'http-status-codes';
import { pool } from '../../config/database';
import { AppError } from '../../utils/appError';
import { JwtPayload } from '../../utils/jwt';
import {
  ICreateIssueInput,
  IGetIssuesQuery,
  IIssue,
  IIssueWithReporter,
  IReporterSummary,
  IUpdateIssueInput,
} from './issues.interface';

export class IssuesService {
  /**
   * Create a new issue (reporter_id comes from authenticated token)
   */
  async createIssue(input: ICreateIssueInput, reporterId: number): Promise<IIssue> {
    const { title, description, type } = input;

    // Verify reporter exists (Raw SQL, no JOIN)
    const userResult = await pool.query('SELECT id FROM users WHERE id = $1', [reporterId]);
    if (userResult.rows.length === 0) {
      throw new AppError(StatusCodes.UNAUTHORIZED, 'Unauthorized', 'Authenticated user does not exist');
    }

    // Insert issue with default status 'open' (Raw SQL)
    const result = await pool.query(
      `INSERT INTO issues (title, description, type, status, reporter_id)
       VALUES ($1, $2, $3, 'open', $4)
       RETURNING id, title, description, type, status, reporter_id, created_at, updated_at`,
      [title, description, type, reporterId]
    );

    return result.rows[0];
}

export const issuesService = new IssuesService();
