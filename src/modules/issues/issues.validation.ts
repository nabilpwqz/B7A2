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

export const updateIssueSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title cannot be empty')
      .max(150, 'Title cannot exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(20, 'Description must be at least 20 characters long')
      .optional(),
    type: z
      .enum(['bug', 'feature_request'], {
        errorMap: () => ({ message: "Type must be either 'bug' or 'feature_request'" }),
      })
      .optional(),
    status: z
      .enum(['open', 'in_progress', 'resolved'], {
        errorMap: () => ({ message: "Status must be 'open', 'in_progress', or 'resolved'" }),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.type !== undefined ||
      data.status !== undefined,
    {
      message: 'At least one field (title, description, type, or status) must be provided for update',
    }
  );

export const getIssuesQuerySchema = z.object({
  sort: z.enum(['newest', 'oldest']).optional().default('newest'),
  type: z.enum(['bug', 'feature_request']).optional(),
  status: z.enum(['open', 'in_progress', 'resolved']).optional(),
});

