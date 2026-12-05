const mongoose = require('mongoose');
const { VALID_PROJECT_SLUGS } = require('../config/projects');

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const navigationItemSchema = new mongoose.Schema(
  {
    page: { type: String, required: true },
    title: { type: String, default: 'Unknown' },
    type: {
      type: String,
      enum: ['entry', 'pageview', 'spa', 'exit'],
      default: 'pageview',
    },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const visitorSessionSchema = new mongoose.Schema(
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
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    visitorType: {
      type: String,
      enum: ['new', 'returning', 'unknown'],
      default: 'unknown',
    },
    entryPage: {
      type: String,
      default: '/',
    },
    currentPage: {
      type: String,
      default: '/',
    },
    previousPage: {
      type: String,
      default: 'None',
    },
    exitPage: {
      type: String,
      default: null,
    },
    referrerDomain: {
      type: String,
      default: 'Direct',
    },
    utmSource: {
      type: String,
      default: 'Unknown',
    },
    utmMedium: {
      type: String,
      default: 'Unknown',
    },
    utmCampaign: {
      type: String,
      default: 'Unknown',
    },
    utmTerm: {
      type: String,
      default: 'Unknown',
    },
    utmContent: {
      type: String,
      default: 'Unknown',
    },
    visitNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    sdkVersion: {
      type: String,
      default: '1.0.0',
    },
    firstActivity: {
      type: Date,
      default: Date.now,
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    durationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    engagedSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxScrollPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    isEngaged: {
      type: Boolean,
      default: false,
    },
    pageViews: {
      type: Number,
      default: 1,
      min: 0,
    },
    clickCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    demoEventCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    network: {
      maskedIp: { type: String, default: 'Unknown' },
      ipVersion: { type: String, enum: ['IPv4', 'IPv6', 'Unknown'], default: 'Unknown' },
      isp: { type: String, default: 'Unknown' },
      org: { type: String, default: 'Unknown' },
      asn: { type: String, default: 'Unknown' },
      asnOrg: { type: String, default: 'Unknown' },
      country: { type: String, default: 'Unknown' },
      state: { type: String, default: 'Unknown' },
      city: { type: String, default: 'Unknown' },
      timezone: { type: String, default: 'Unknown' },
      isVpnOrProxy: { type: Boolean, default: false },
      isHosting: { type: Boolean, default: false },
      isBot: { type: Boolean, default: false },
      botReason: { type: String, default: '' },
    },
    device: {
      browserName: { type: String, default: 'Unknown' },
      browserVersion: { type: String, default: 'Unknown' },
      osName: { type: String, default: 'Unknown' },
      osVersion: { type: String, default: 'Unknown' },
      deviceCategory: {
        type: String,
        enum: ['mobile', 'desktop', 'tablet', 'Unknown'],
        default: 'Unknown',
      },
      screenResolution: { type: String, default: 'Unknown' },
      viewportSize: { type: String, default: 'Unknown' },
      language: { type: String, default: 'Unknown' },
      connectionType: { type: String, default: 'Unknown' },
      isOnline: { type: Boolean, default: true },
    },
    navigationHistory: {
      type: [navigationItemSchema],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: THIRTY_DAYS_SECONDS,
    },
  },
  {
    timestamps: false,
  }
);

visitorSessionSchema.index({ projectSlug: 1, sessionId: 1 }, { unique: true });
visitorSessionSchema.index({ sessionId: 1 });
visitorSessionSchema.index({ projectSlug: 1, lastActivity: -1 });
visitorSessionSchema.index({ status: 1, lastActivity: -1 });
visitorSessionSchema.index({ firstActivity: -1 });
visitorSessionSchema.index({ 'network.isBot': 1, firstActivity: -1 });
visitorSessionSchema.index({ 'network.country': 1, 'network.city': 1 });
visitorSessionSchema.index({ 'network.isp': 1 });

module.exports = mongoose.model('VisitorSession', visitorSessionSchema);
