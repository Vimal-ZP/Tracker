import { User, type Role, type UserDocument } from '../../models/User.js';
import type { TokenIdentity } from './tokenValidation.js';
import { AppError } from '../../utils/errors.js';
import { isDevAuthEnabled } from '../../config/env.js';

export async function resolveUserFromIdentity(identity: TokenIdentity): Promise<UserDocument> {
  let user = await User.findOne({
    entraTenantId: identity.entraTenantId,
    entraObjectId: identity.entraObjectId,
  });

  if (!user) {
    const role: Role =
      isDevAuthEnabled() && identity.devRoleHint ? identity.devRoleHint : 'BASIC';

    // Bootstrap: first real user can be elevated manually; DEV users get hint role.
    const existingCount = await User.countDocuments();
    const bootstrapRole: Role =
      !isDevAuthEnabled() && existingCount === 0 ? 'SUPER_ADMIN' : role;

    user = await User.create({
      entraTenantId: identity.entraTenantId,
      entraObjectId: identity.entraObjectId,
      displayName: identity.displayName || identity.email || 'User',
      email: identity.email || `${identity.entraObjectId}@unknown.local`,
      role: bootstrapRole,
      isActive: true,
    });
  } else {
    const updates: Partial<UserDocument> = {};
    if (identity.displayName && identity.displayName !== user.displayName) {
      updates.displayName = identity.displayName;
    }
    if (identity.email && identity.email !== user.email) {
      updates.email = identity.email;
    }
    if (isDevAuthEnabled() && identity.devRoleHint && identity.devRoleHint !== user.role) {
      updates.role = identity.devRoleHint;
    }
    if (Object.keys(updates).length) {
      Object.assign(user, updates);
      await user.save();
    }
  }

  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account has been deactivated.');
  }

  return user;
}
