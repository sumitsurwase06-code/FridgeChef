import { User, USER_ROLES } from '../../models/User.js';
import { auditAdmin } from '../../models/AdminEvent.js';
import { registerBodySchema } from '../../validators/authValidator.js';
import { hashPassword } from './passwordService.js';

// Local setup only. Never promote an account created by public registration.
export async function createInitialAdmin(input) {
  const { fullName, email, password } = registerBodySchema.parse(input);
  await User.init();
  if (await User.exists({ role: USER_ROLES.ADMIN })) return false;
  const passwordHash = await hashPassword(password);
  let admin;
  try {
    admin = await User.create({
      fullName, email, passwordHash, initialAdmin: true, role: USER_ROLES.ADMIN, onboardingCompleted: true,
    });
  } catch (err) {
    if (err.code === 11000) return false;
    throw err;
  }
  await auditAdmin(admin._id, 'setup', 'allowed');
  return true;
}
