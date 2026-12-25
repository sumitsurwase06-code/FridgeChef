import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

async function setup() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.argv.length > 2) {
    console.error('Run npm run admin:setup in an interactive terminal without extra arguments.');
    process.exitCode = 1;
    return;
  }
  console.log('FridgeChef administrator setup');
  console.log('Enter each answer and press Enter. Passwords stay hidden while you type.\n');
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const controller = new AbortController();
  terminal.on('SIGINT', () => controller.abort());
  async function ask(label, secret = false) {
    // Keep the label above the input so terminal redraws cannot erase it.
    console.log(label);
    if (secret) process.stdout.write('> ');
    hidden = secret;
    try {
      return await terminal.question(secret ? '' : '> ', { signal: controller.signal });
    } finally {
      hidden = false;
      if (secret) process.stdout.write('\n');
    }
  }
  let input;
  try {
    input = {
      fullName: await ask('1/4  Administrator name'),
      email: await ask('2/4  New administrator email'),
      password: await ask('3/4  Password (12+ characters, max 72 bytes)', true),
      confirmPassword: await ask('4/4  Confirm password', true),
    };
  } finally {
    terminal.close();
  }
  console.log('Checking account details...');
  const { registerBodySchema } = await import('../src/validators/authValidator.js');
  const checked = registerBodySchema.safeParse(input);
  if (!checked.success) {
    for (const issue of checked.error.issues) console.error(issue.message);
    process.exitCode = 1;
    return;
  }
  console.log('Connecting to MongoDB...');
  const { default: mongoose } = await import('mongoose');
  const { getEnv } = await import('../src/config/env.js');
  const { APP_INFO } = await import('../src/constants/errorCodes.js');
  const { createInitialAdmin } = await import('../src/services/auth/createAdmin.js');
  try {
    await mongoose.connect(getEnv().MONGODB_URI, { dbName: APP_INFO.DATABASE_NAME, serverSelectionTimeoutMS: 5000 });
    if (!await createInitialAdmin(checked.data)) {
      console.error('Setup refused. An administrator or that email already exists.');
      process.exitCode = 1;
      return;
    }
    console.log('Administrator created. Sign in at /admin.');
  } finally {
    await mongoose.disconnect();
  }
}

try {
  await setup();
} catch (error) {
  if (error.name === 'AbortError') console.error('Setup cancelled.');
  else if (error.name === 'MongooseServerSelectionError') console.error('Cannot reach MongoDB. Check the database service and backend MONGODB_URI.');
  else console.error('Setup incomplete. Check the backend configuration and database before retrying.');
  process.exitCode = 1;
}
