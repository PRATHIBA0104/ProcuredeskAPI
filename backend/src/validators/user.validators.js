const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const role = z.enum(['admin', 'manager', 'analyst', 'viewer']);

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  role,
  password,
});

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    role,
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const resetPasswordSchema = z.object({ newPassword: password });

const userIdParams = z.object({ id: objectId });

module.exports = { createUserSchema, updateUserSchema, resetPasswordSchema, userIdParams };
