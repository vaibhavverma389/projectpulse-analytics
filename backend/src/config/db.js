const mongoose = require('mongoose');
const env = require('./env');
const Project = require('../models/Project');
const { PROJECTS } = require('./projects');

async function connectDB() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required in environment variables');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });

  await seedDefaultProjects();
  return mongoose.connection;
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
  seedDefaultProjects,
};
