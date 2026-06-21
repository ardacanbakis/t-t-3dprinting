// First-admin (and second-admin) creation. Enforces a max of 2 admin accounts.
// Usage:
//   npm run create-admin -- --email owner@shop.co --password "secret123" --name "Owner"
// or set ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME env vars.
import { prisma } from '../db.js';
import { hashPassword } from '../lib/auth.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = (arg('email') || process.env.ADMIN_EMAIL || '').toLowerCase().trim();
  const password = arg('password') || process.env.ADMIN_PASSWORD || '';
  const name = arg('name') || process.env.ADMIN_NAME || null;

  if (!email || !password) {
    console.error('Usage: npm run create-admin -- --email <email> --password <password> [--name <name>]');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exit(1);
  }

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing) {
    await prisma.admin.update({ where: { email }, data: { passwordHash: await hashPassword(password), name } });
    console.log(`Updated existing admin: ${email}`);
    return;
  }

  const count = await prisma.admin.count();
  if (count >= 2) {
    console.error('Maximum of 2 admin accounts reached. Delete one before adding another.');
    process.exit(1);
  }

  await prisma.admin.create({ data: { email, passwordHash: await hashPassword(password), name } });
  console.log(`Created admin: ${email}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
