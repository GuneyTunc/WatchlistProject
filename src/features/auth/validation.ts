import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,30}$/; // mirrors the profiles.username check constraint

export const emailSchema = z.string().trim().email();
export const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH);
export const usernameSchema = z.string().trim().toLowerCase().regex(USERNAME_PATTERN);
