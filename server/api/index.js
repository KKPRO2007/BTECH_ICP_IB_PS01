import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';

const app = createApp();
let connected = false;

export default async function handler(req, res) {
  if (!connected) {
    await connectDB();
    connected = true;
  }
  return app(req, res);
}
