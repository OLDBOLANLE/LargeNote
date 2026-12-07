import { z } from 'zod';

// EMAIL
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email must be 254 characters or fewer')
  .pipe(z.email('Enter a valid email address'));

// USERNAME
const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must contain at least 3 characters')
  .max(30, 'Username must contain no more than 30 characters')
  .regex(/^[a-z0-9_]+$/, 'Username can contain only letters, numbers, and underscores');

// PHONE NUMBER
const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Enter a phone number with its country code, such as +2348012345678');

// REGISTRATION
export const registerSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  phoneNumber: phoneNumberSchema,

  password: z
    .string()
    .min(5, 'Password must contain at least 5 characters')
    .max(128, 'Password must contain no more than 128 characters'),
});

// LOGIN
export const loginSchema = z.object({
  email: emailSchema,

  password: z
    .string()
    .min(1, 'Enter your password')
    .max(128, 'Password must contain no more than 128 characters'),
});
