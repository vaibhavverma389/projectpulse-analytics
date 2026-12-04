const mongoose = require('mongoose');
const { VALID_PROJECT_SLUGS } = require('../config/projects');

const projectSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      enum: VALID_PROJECT_SLUGS,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    totalVisitors: {
      type: Number,
      default: 0,
    },
    totalPageViews: {
      type: Number,
      default: 0,
    },
    lastEventAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Project', projectSchema);
