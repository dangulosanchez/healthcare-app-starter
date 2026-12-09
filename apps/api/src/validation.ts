import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid record ID.');
export const passwordInput = z.string().min(12, 'Use at least 12 characters for the demo password.').max(128);
export const credentialsInput = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter a password.').max(128),
});
