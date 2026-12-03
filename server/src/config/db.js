import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

// Vercel reuses a warm function instance between requests, so the connection
// promise is cached on globalThis instead of reconnecting on every request.
const cache = globalThis.__gitfolioMongo || { conn: null, promise: null };
globalThis.__gitfolioMongo = cache;

export async function connectDB(uri = env.mongoUri) {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }
  if (!uri) {
    throw new Error('MONGO_URI is not set. Copy server/.env.example to server/.env and fill it in.');
  }
  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: env.isVercel ? 5 : 10,
      })
      .then((m) => {
        cache.conn = m;
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }
  return cache.promise;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  cache.conn = null;
  cache.promise = null;
}
