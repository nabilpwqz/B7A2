export type UserRole = 'contributor' | 'maintainer';

export interface IUser {
  id: number;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface IUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: Date | string;
  updated_at: Date | string;
}

export interface ISignupInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface ILoginInput {
  email: string;
  password: string;
}

export interface ILoginResponseData {
  token: string;
  user: IUserResponse;
}

