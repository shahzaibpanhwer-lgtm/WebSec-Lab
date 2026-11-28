import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import User from './models/User.js';
import { DB_NAME, LOCAL_DB_URI } from './db.js';
import { hashPassword } from './passwords.js';

// Synthetic, competition-only accounts. No real people or data.
// FIXED VERSION: the plaintext below is only the seed input; the database
// stores a salted scrypt hash of each password (see seedUsers()).
export const SEED_USERS = [
  { uid: 1, username: 'alice', password: 'alice123', role: 'user',
    display_name: 'Alice Morgan', email: 'alice.morgan@corp.example',
    marker: 'PROFILE-MARKER-ALICE-1001' },
  { uid: 2, username: 'bob', password: 'bob123', role: 'user',
    display_name: 'Bob Chen', email: 'bob.chen@corp.example',
    marker: 'PROFILE-MARKER-BOB-2002' },
  { uid: 3, username: 'admin', password: 'admin123', role: 'admin',
    display_name: 'Dana Admin', email: 'dana.admin@corp.example',
    marker: 'PROFILE-MARKER-ADMIN-3003' },
];

// Repeatable reset: wipe the users collection and re-insert the seed data.
export async function seedUsers() {
  await User.deleteMany({});
  await User.insertMany(SEED_USERS.map((u) => ({ ...u, password: hashPassword(u.password) })));
  console.log(`[seed] users reset: ${SEED_USERS.map((u) => `${u.username}(${u.role})`).join(', ')}`);
}

// `npm run seed` -> reseed the RUNNING portal's database (or MONGO_URI).
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const uri = process.env.MONGO_URI || LOCAL_DB_URI;
  try {
    await mongoose.connect(uri, { dbName: DB_NAME, serverSelectionTimeoutMS: 3000 });
    await seedUsers();
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error(`[seed] could not reach MongoDB at ${uri}: ${err.message}`);
    console.error('[seed] Start the portal first (it seeds itself on every start), then re-run this to reset.');
    process.exit(1);
  }
}
