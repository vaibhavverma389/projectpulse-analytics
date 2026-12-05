const mongoose = require('mongoose');
const { VALID_PROJECT_SLUGS } = require('../config/projects');

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const visitorEventSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      trim: true,
    },
    projectSlug: {
      type: String,
      required: true,
      enum: VALID_PROJECT_SLUGS,
    },
    projectName: {
      type: String,
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: [
        'pageview',
        'click',
        'demo',
        'exit',
        'cta',
        'form',
        'download',
        'outbound',
        'ecommerce',
        'conversion',
        'custom',
        'scroll',
        'page_leave',
      ],
    },
    eventName: {
      type: String,
      required: true,
      trim: true,
    },
    page: {
      type: String,
      default: '/',
    },
    label: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isBot: {
      type: Boolean,
      default: false,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      expires: THIRTY_DAYS_SECONDS,
    },
  },
  {
    timestamps: false,
  }
);

visitorEventSchema.index({ sessionId: 1, timestamp: -1 });
visitorEventSchema.index({ projectSlug: 1, eventType: 1, timestamp: -1 });
visitorEventSchema.index({ timestamp: -1 });

module.exports = mongoose.model('VisitorEvent', visitorEventSchema);
