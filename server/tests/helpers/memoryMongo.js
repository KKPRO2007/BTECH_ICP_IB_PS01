import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../../src/config/db.js';
import * as models from '../../src/models/index.js';

const MODELS = [
  models.User,
  models.Snapshot,
  models.Portfolio,
  models.Generation,
  models.Event,
  models.ApiQuota,
  models.Template,
];

/** Starts a throwaway in-memory MongoDB and builds every schema index on it. */
export async function startMemoryMongo() {
  const server = await MongoMemoryServer.create();
  await connectDB(server.getUri('gitfolio-test'));
  await Promise.all(MODELS.map((Model) => Model.syncIndexes()));

  return {
    async reset() {
      await Promise.all(MODELS.map((Model) => Model.deleteMany({})));
    },
    async stop() {
      await disconnectDB();
      await server.stop();
    },
  };
}

let counter = 0;

export async function createCreator(overrides = {}) {
  counter += 1;
  return models.User.create({
    name: `Creator ${counter}`,
    email: `creator${counter}@test.dev`,
    passwordHash: 'hash',
    githubToken: 'cipher',
    ...overrides,
  });
}

export async function createSnapshot(overrides = {}) {
  return models.Snapshot.create({
    githubUsername: 'octocat',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    ...overrides,
  });
}
