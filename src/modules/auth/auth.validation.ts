import { z } from 'zod';

export const signupSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(1, 'Name cannot be empty'),
  email: z.string({ required_error: 'Email is required' }).trim().email('Invalid email address'),
  password: z.string({ required_error: 'Password is required' }).min(6, 'Password must be at least 6 characters long'),
  role: z.enum(['contributor', 'maintainer'], {
    errorMap: () => ({ message: "Role must be either 'contributor' or 'maintainer'" }),
  }).optional().default('contributor'),
});

export const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().email('Invalid email address'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password cannot be empty'),
});

