const { z } = require('zod');
const { isValidProjectSlug } = require('../config/projects');

const sessionIdSchema = z
  .string()
  .trim()
  .min(8)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);

const trackSchema = z.object({
  sessionId: sessionIdSchema,
  page: z.string().max(400).optional().default('/'),
  rawUrl: z.string().max(600).optional(),
  title: z.string().max(160).optional(),
  referrer: z.string().max(500).optional(),
  isSpa: z.boolean().optional().default(false),
  visitorType: z.enum(['new', 'returning', 'unknown']).optional().default('unknown'),
  screenResolution: z.string().max(24).optional(),
  viewportSize: z.string().max(24).optional(),
  language: z.string().max(24).optional(),
  connectionType: z.string().max(24).optional(),
  isOnline: z.boolean().optional(),
  webdriver: z.boolean().optional(),
  utm: z
    .object({
      utmSource: z.string().max(80).optional(),
      utmMedium: z.string().max(80).optional(),
      utmCampaign: z.string().max(80).optional(),
    })
    .optional(),
});

const heartbeatSchema = z.object({
  sessionId: sessionIdSchema,
  page: z.string().max(400).optional(),
  viewportSize: z.string().max(24).optional(),
  connectionType: z.string().max(24).optional(),
  isOnline: z.boolean().optional(),
});

const eventSchema = z.object({
  sessionId: sessionIdSchema,
  eventType: z.enum(['click', 'demo', 'exit']),
  eventName: z.string().min(1).max(80),
  page: z.string().max(400).optional().default('/'),
  label: z.string().max(160).optional().default(''),
  metadata: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

const loginSchema = z.object({
  code: z.string().trim().min(6).max(20),
  mode: z.enum(['totp', 'recovery']).optional().default('totp'),
});

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: 'Date must be in YYYY-MM-DD format',
  })
  .optional()
  .default('');

const deleteLogsSchema = z
  .object({
    dateFrom: optionalIsoDateSchema,
    dateTo: optionalIsoDateSchema,
    project: z
      .string()
      .trim()
      .optional()
      .default('all')
      .refine((val) => val === 'all' || isValidProjectSlug(val), {
        message: 'Unknown project identifier',
      }),
    location: z.string().trim().max(120).optional().default('all'),
    isp: z.string().trim().max(120).optional().default('all'),
    keyword: z.string().trim().max(120).optional().default(''),
    search: z.string().trim().max(120).optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.dateFrom && data.dateTo && data.dateFrom > data.dateTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Start date cannot be after end date',
        path: ['dateTo'],
      });
    }

    const hasDate = Boolean(data.dateFrom || data.dateTo);
    const hasProject = Boolean(data.project && data.project !== 'all');
    const hasLocation = Boolean(data.location && data.location !== 'all');
    const hasIsp = Boolean(data.isp && data.isp !== 'all');
    const hasKeyword = Boolean((data.keyword || data.search || '').trim());

    if (!hasDate && !hasProject && !hasLocation && !hasIsp && !hasKeyword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide at least one filter (date, project, location, ISP, or keyword) to delete logs',
        path: ['dateFrom'],
      });
    }
  });

function validateProjectParam(req, res, next) {
  const { project } = req.params;
  if (!isValidProjectSlug(project)) {
    return res.status(400).json({ error: 'Unknown project identifier' });
  }
  return next();
}

function parseBody(schema) {
  return (req, res, next) => {
    let rawBody = req.body;
    if (typeof rawBody === 'string') {
      try {
        rawBody = JSON.parse(rawBody);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }
    }

    const result = schema.safeParse(rawBody);
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    req.validatedBody = result.data;
    return next();
  };
}

module.exports = {
  trackSchema,
  heartbeatSchema,
  eventSchema,
  loginSchema,
  deleteLogsSchema,
  validateProjectParam,
  parseBody,
};
