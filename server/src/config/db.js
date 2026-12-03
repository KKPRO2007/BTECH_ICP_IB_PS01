import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import ws from 'ws';
import { env } from './env.js';

// Route Neon traffic over WebSocket port 443 so it works behind port-5432 firewalls and on Vercel
neonConfig.webSocketConstructor = ws;

const globalForPrisma = globalThis;

function createPrismaClient() {
  const connectionString = env.databaseUrl;
  if (connectionString && connectionString.includes('neon.tech')) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.__gitfolioPrisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__gitfolioPrisma = prisma;
}

export async function connectDB() {
  await prisma.$connect();
  return prisma;
}

export async function disconnectDB() {
  await prisma.$disconnect();
}
