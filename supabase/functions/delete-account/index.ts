// Permanently deletes the caller's account. All user data cascades from auth.users.
import { admin, userClient } from '../_shared/clients.ts';
import { HttpError, serve } from '../_shared/http.ts';

serve(async (body, req) => {
  const { userId } = await userClient(req);
  if (body.confirm !== true) throw new HttpError(400, 'confirmation_required');
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
  return { deleted: true };
});
