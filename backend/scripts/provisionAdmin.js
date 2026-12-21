/**
 * Controlled administrator provisioning script.
 * Usage:
 *   ADMIN_NAME="Admin Chef" ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="StrongPassword123!" node scripts/provisionAdmin.js
 *
 * Never embeds hardcoded credentials in source code.
 */
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { getEnv } from '../src/config/env.js';
import { User, USER_ROLES, USER_STATUSES } from '../src/models/User.js';
import { normalizeEmail } from '../src/services/auth/authService.js';
import { hashPassword } from '../src/services/auth/passwordService.js';

async function provisionAdmin() {
  const env = getEnv();
  const fullName = (process.env.ADMIN_NAME || '').trim();
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || '';

  if (!fullName || !email || !password) {
    throw new Error(
      'ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables are required.'
    );
  }

  const connected = await connectDatabase(env.MONGODB_URI);
  if (!connected) {
    throw new Error('Failed to connect to MongoDB.');
  }

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      existing.role = USER_ROLES.ADMIN;
      existing.status = USER_STATUSES.ACTIVE;
      await existing.save();
      console.info(`[ADMIN] Promoted existing user (${email}) to admin role.`);
    } else {
      const passwordHash = await hashPassword(password);
      await User.create({
        fullName,
        email,
        passwordHash,
        role: USER_ROLES.ADMIN,
        status: USER_STATUSES.ACTIVE,
        onboardingCompleted: true,
      });
      console.info(`[ADMIN] Created new admin account (${email}).`);
    }
  } finally {
    await disconnectDatabase();
  }
}

provisionAdmin().catch((error) => {
  console.error(`[ADMIN] Provisioning failed: ${error.message}`);
  process.exit(1);
});
