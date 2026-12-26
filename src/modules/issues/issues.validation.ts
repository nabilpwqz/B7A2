import { z } from 'zod';

export const createIssueSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title cannot be empty')
    .max(150, 'Title cannot exceed 150 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(20, 'Description must be at least 20 characters long'),
  type: z.enum(['bug', 'feature_request'], {
    errorMap: () => ({ message: "Type must be either 'bug' or 'feature_request'" }),
  }),
});

