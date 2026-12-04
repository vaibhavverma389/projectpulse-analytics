const mongoose = require('mongoose');
const env = require('./env');
const Project = require('../models/Project');
const { PROJECTS } = require('./projects');

const globalCache = globalThis.__projectpulseDbCache || {
  connPromise: null,
  seeded: false,
};
globalThis.__projectpulseDbCache = globalCache;

async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required in environment variables');
  }

  if (mongoose.connection.readyState === 1) {
    if (!globalCache.seeded) {
      await seedDefaultProjects();
      globalCache.seeded = true;
    }
    return mongoose.connection;
  }

  if (!globalCache.connPromise) {
    mongoose.set('strictQuery', true);
    globalCache.connPromise = mongoose
      .connect(env.mongodbUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
      })
      .then(async (mongooseInstance) => {
        if (!globalCache.seeded) {
          await seedDefaultProjects();
          globalCache.seeded = true;
        }
        return mongooseInstance.connection;
      })
      .catch((err) => {
        globalCache.connPromise = null;
        throw err;
      });
  }

  return globalCache.connPromise;
}

async function ensureDatabase(_req, res, next) {
  try {
    await connectDB();
    return next();
  } catch (err) {
    console.error('[Database Connection Error]', err.message);
    return res.status(503).json({
      error: 'Database unavailable. Check MONGODB_URI and Atlas network access.',
    });
  }
}

async function seedDefaultProjects() {
  const ops = Object.values(PROJECTS).map((proj) => ({
    updateOne: {
      filter: { slug: proj.slug },
      update: {
        $setOnInsert: {
          slug: proj.slug,
          name: proj.name,
          shortName: proj.shortName,
          description: proj.description,
          isActive: true,
        },
      },
      upsert: true,
    },
  }));

  if (ops.length > 0) {
    await Project.bulkWrite(ops);
  }
}

module.exports = {
  connectDB,
  ensureDatabase,
  seedDefaultProjects,
};
