import { StatusCodes } from 'http-status-codes';
import { pool } from '../../config/database';
import { AppError } from '../../utils/appError';
import { hashPassword, comparePassword } from '../../utils/password';
import { signToken } from '../../utils/jwt';
import { ISignupInput, ILoginInput, ILoginResponseData, IUserResponse } from './auth.interface';

export class AuthService {
  /**
   * Register a new user
   */
  async signup(input: ISignupInput): Promise<IUserResponse> {
    const { name, email, password, role = 'contributor' } = input;

    // Check if user already exists (Raw SQL)
    const existingUserResult = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUserResult.rows.length > 0) {
      throw new AppError(
        StatusCodes.BAD_REQUEST,
        'Email already registered',
        'A user with this email address already exists'
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Insert new user (Raw SQL)
    const insertResult = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [name, email.toLowerCase(), hashedPassword, role]
    );

    const newUser = insertResult.rows[0];
    return {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      created_at: newUser.created_at,
      updated_at: newUser.updated_at,
    };
  }

}

export const authService = new AuthService();
