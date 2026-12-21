import { Buffer } from 'node:buffer';
import { z } from 'zod';
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
} from '../services/auth/passwordService.js';

const passwordFieldSchema = z
  .string({ required_error: 'Password is required.' })
  .min(
    MIN_PASSWORD_LENGTH,
    `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  )
  .refine(
    (val) => Buffer.byteLength(val, 'utf8') <= MAX_PASSWORD_BYTES,
    `Password must not exceed ${MAX_PASSWORD_BYTES} bytes.`
  );

export const registerBodySchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must not exceed 100 characters.'),
    email: z
      .string({ required_error: 'Email address is required.' })
      .trim()
      .email('Please provide a valid email address.')
      .max(254, 'Email address must not exceed 254 characters.'),
    password: passwordFieldSchema,
    confirmPassword: z.string({ required_error: 'Confirm password is required.' }),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginBodySchema = z
  .object({
    email: z
      .string({ required_error: 'Email address is required.' })
      .trim()
      .email('Please provide a valid email address.')
      .max(254, 'Email address must not exceed 254 characters.'),
    password: z
      .string({ required_error: 'Password is required.' })
      .min(1, 'Password is required.')
      .max(256, 'Password input is too long.'),
  })
  .strict();

export const changePasswordBodySchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required.' })
      .min(1, 'Current password is required.')
      .max(256, 'Password input is too long.'),
    newPassword: passwordFieldSchema,
    confirmNewPassword: z.string({
      required_error: 'Confirm new password is required.',
    }),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

export const updateProfileBodySchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must not exceed 100 characters.'),
  })
  .strict();
