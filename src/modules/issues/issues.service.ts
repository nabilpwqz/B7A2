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

  /**
   * Question 4 (The Challenge 🚀)
   * Retrieve all issues with sorting and filtering using Raw SQL with NO JOINs.
   * Reporter details are retrieved in a separate batch query.
   */
  async getAllIssues(query: IGetIssuesQuery): Promise<IIssueWithReporter[]> {
    const { sort = 'newest', type, status } = query;

    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (type) {
      conditions.push(`type = $${paramIndex++}`);
      values.push(type);
    }

    if (status) {
      conditions.push(`status = $${paramIndex++}`);
      values.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderDirection = sort === 'oldest' ? 'ASC' : 'DESC';
    const orderByClause = `ORDER BY created_at ${orderDirection}, id ${orderDirection}`;

    const queryText = `
      SELECT id, title, description, type, status, reporter_id, created_at, updated_at
      FROM issues
      ${whereClause}
      ${orderByClause}
    `;

    // Query 1: Fetch filtered & sorted issues (Raw SQL, NO JOIN)
    const issuesResult = await pool.query(queryText, values);
    const issues: IIssue[] = issuesResult.rows;

    if (issues.length === 0) {
      return [];
    }

    // Query 2: Fetch reporters in a separate query (Raw SQL, NO JOIN)
    const uniqueReporterIds = Array.from(new Set(issues.map((i) => i.reporter_id)));

    const reportersResult = await pool.query(
      `SELECT id, name, role
       FROM users
       WHERE id = ANY($1::int[])`,
      [uniqueReporterIds]
    );

    const reporterMap = new Map<number, IReporterSummary>();
    for (const user of reportersResult.rows) {
      reporterMap.set(user.id, {
        id: user.id,
        name: user.name,
        role: user.role,
      });
    }

    // Combine issues and reporters in application logic
    return issues.map((issue) => {
      const reporter = reporterMap.get(issue.reporter_id) || {
        id: issue.reporter_id,
        name: 'Unknown',
        role: 'contributor',
      };

      return {
        id: issue.id,
        title: issue.title,
        description: issue.description,
        type: issue.type,
        status: issue.status,
        reporter,
        created_at: issue.created_at,
        updated_at: issue.updated_at,
      };
    });
  }

  /**
   * Retrieve single issue by ID with reporter details (Raw SQL, NO JOIN)
   */
  async getIssueById(id: number): Promise<IIssueWithReporter> {
    // Query 1: Fetch issue (Raw SQL, NO JOIN)
    const issueResult = await pool.query(
      `SELECT id, title, description, type, status, reporter_id, created_at, updated_at
       FROM issues
       WHERE id = $1`,
      [id]
    );

    if (issueResult.rows.length === 0) {
      throw new AppError(
        StatusCodes.NOT_FOUND,
        'Issue not found',
        'Issue with the specified ID does not exist'
      );
    }

    const issue: IIssue = issueResult.rows[0];

    // Query 2: Fetch reporter details in a separate query (Raw SQL, NO JOIN)
    const userResult = await pool.query(
      `SELECT id, name, role
       FROM users
       WHERE id = $1`,
      [issue.reporter_id]
    );

    const reporter: IReporterSummary = userResult.rows[0] || {
      id: issue.reporter_id,
      name: 'Unknown',
      role: 'contributor',
    };

    return {
      id: issue.id,
      title: issue.title,
      description: issue.description,
      type: issue.type,
      status: issue.status,
      reporter,
      created_at: issue.created_at,
      updated_at: issue.updated_at,
    };
  }

  /**
   * Update issue
   * - Maintainer: can update any issue, including workflow status
   * - Contributor: can update own issue only, and only if status is 'open'
   */
  async updateIssue(
    id: number,
    input: IUpdateIssueInput,
    user: JwtPayload
  ): Promise<IIssue> {
    // Check if issue exists (Raw SQL, NO JOIN)
    const issueResult = await pool.query(
      `SELECT id, title, description, type, status, reporter_id, created_at, updated_at
       FROM issues
       WHERE id = $1`,
      [id]
    );

    if (issueResult.rows.length === 0) {
      throw new AppError(
        StatusCodes.NOT_FOUND,
        'Issue not found',
        'Issue with the specified ID does not exist'
      );
    }

    const currentIssue: IIssue = issueResult.rows[0];

    // Permissions check
    if (user.role === 'contributor') {
      if (currentIssue.reporter_id !== user.id) {
        throw new AppError(
          StatusCodes.FORBIDDEN,
          'Forbidden',
          'You are not authorized to update this issue'
        );
      }

      if (currentIssue.status !== 'open') {
        throw new AppError(
          StatusCodes.CONFLICT,
          'Conflict',
          'Contributors can only update open issues'
        );
      }

      if (input.status !== undefined && input.status !== currentIssue.status) {
        throw new AppError(
          StatusCodes.FORBIDDEN,
          'Forbidden',
          'Contributors cannot change issue workflow status'
        );
      }
    }

    // Build dynamic update (Raw SQL)
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (input.title !== undefined) {
      updates.push(`title = $${paramIndex++}`);
      values.push(input.title);
    }

    if (input.description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(input.description);
    }

    if (input.type !== undefined) {
      updates.push(`type = $${paramIndex++}`);
      values.push(input.type);
    }

    if (input.status !== undefined && user.role === 'maintainer') {
      updates.push(`status = $${paramIndex++}`);
      values.push(input.status);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const updateQuery = `
      UPDATE issues
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, title, description, type, status, reporter_id, created_at, updated_at
    `;

    const updatedResult = await pool.query(updateQuery, values);
    return updatedResult.rows[0];
  }

  /**
   * Delete issue (Maintainer only)
   */
  async deleteIssue(id: number, user: JwtPayload): Promise<void> {
    if (user.role !== 'maintainer') {
      throw new AppError(
        StatusCodes.FORBIDDEN,
        'Forbidden',
        'Only maintainers can delete issues'
      );
    }

    // Check if issue exists (Raw SQL)
    const issueResult = await pool.query('SELECT id FROM issues WHERE id = $1', [id]);
    if (issueResult.rows.length === 0) {
      throw new AppError(
        StatusCodes.NOT_FOUND,
        'Issue not found',
        'Issue with the specified ID does not exist'
      );
    }

    // Delete issue (Raw SQL)
    await pool.query('DELETE FROM issues WHERE id = $1', [id]);
  }
}

export const issuesService = new IssuesService();

