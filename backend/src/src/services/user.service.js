const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { logActivity } = require('./activity.service');

const BCRYPT_ROUNDS = 12;

// Every query includes organizationId: an admin can only ever manage their own organization's users.
async function findOwned(organizationId, id) {
  const user = await User.findOne({ _id: id, organizationId });
  if (!user) throw new AppError('User not found', 404);
  return user;
}

async function list(organizationId) {
  return User.find({ organizationId }).sort({ createdAt: 1 }).lean();
}

async function create(actor, { name, email, role, password }) {
  if (await User.exists({ email })) throw new AppError('An account with this email already exists', 409);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ organizationId: actor.organizationId, name, email, role, passwordHash });
  await logActivity(actor, {
    action: 'create',
    entityType: 'user',
    entityId: user._id,
    summary: `${actor.name} added ${name} as ${role}`,
  });
  return user;
}

async function update(actor, id, changes) {
  const user = await findOwned(actor.organizationId, id);
  const isSelf = String(user._id) === String(actor._id);
  // An admin cannot lock themselves out. Because the acting admin stays admin and active,
  // the organization always keeps at least one working admin.
  if (isSelf && changes.role && changes.role !== user.role) throw new AppError('You cannot change your own role', 400);
  if (isSelf && changes.isActive === false) throw new AppError('You cannot deactivate your own account', 400);

  const before = { role: user.role, isActive: user.isActive };
  Object.assign(user, changes);
  await user.save();

  let action = 'update';
  let summary = `${actor.name} updated ${user.name}`;
  if (changes.isActive === false && before.isActive) {
    action = 'deactivate';
    summary = `${actor.name} deactivated ${user.name}`;
  } else if (changes.isActive === true && !before.isActive) {
    action = 'activate';
    summary = `${actor.name} reactivated ${user.name}`;
  } else if (changes.role && changes.role !== before.role) {
    summary = `${actor.name} changed ${user.name} from ${before.role} to ${user.role}`;
  }
  await logActivity(actor, { action, entityType: 'user', entityId: user._id, summary });
  return user;
}

// There is no email service yet, so an admin sets a temporary password and shares it securely.
async function resetPassword(actor, id, newPassword) {
  const user = await findOwned(actor.organizationId, id);
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();
  await logActivity(actor, {
    action: 'update',
    entityType: 'user',
    entityId: user._id,
    summary: `${actor.name} reset the password of ${user.name}`,
  });
  return user;
}

module.exports = { list, create, update, resetPassword };
