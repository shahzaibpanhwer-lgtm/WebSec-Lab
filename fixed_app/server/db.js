import mongoose from 'mongoose';

// MongoDB connection.
// - If MONGO_URI is set, use that real MongoDB server.
// - Otherwise start a local, self-contained MongoDB (mongodb-memory-server)
//   bound to 127.0.0.1 only, so no system-wide MongoDB install is needed.
export const DB_NAME = 'fixed_portal';
export const LOCAL_DB_PORT = 27028;
export const LOCAL_DB_URI = `mongodb://127.0.0.1:${LOCAL_DB_PORT}/`;

let memServer = null;

export async function connectDb() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memServer = await MongoMemoryServer.create({
      instance: { ip: '127.0.0.1', port: LOCAL_DB_PORT, dbName: DB_NAME },
    });
    uri = memServer.getUri();
    console.log(`[db] local MongoDB started at ${uri} (lab only, not exposed)`);
  }
  await mongoose.connect(uri, { dbName: DB_NAME });
  console.log(`[db] connected to database "${DB_NAME}"`);
}

export async function closeDb() {
  await mongoose.disconnect();
  if (memServer) await memServer.stop();
}
