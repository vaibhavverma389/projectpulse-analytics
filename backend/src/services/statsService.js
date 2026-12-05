const VisitorSession = require('../models/VisitorSession');
const VisitorEvent = require('../models/VisitorEvent');
const Project = require('../models/Project');
const { VALID_PROJECT_SLUGS, PROJECTS } = require('../config/projects');
const env = require('../config/env');
const { maybeSweepInactiveSessions } = require('./sessionService');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function getIstStartOfTodayUtc() {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const year = nowIst.getUTCFullYear();
  const month = nowIst.getUTCMonth();
  const day = nowIst.getUTCDate();
  const istMidnightUtcMs = Date.UTC(year, month, day, 0, 0, 0, 0) - IST_OFFSET_MS;
  return new Date(istMidnightUtcMs);
}

function parseIstDateBoundary(dateStr, endOfDay = false) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcMs = endOfDay
    ? Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS
    : Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

function buildSessionFilter(query = {}) {
  const filter = {};

  if (query.project && VALID_PROJECT_SLUGS.includes(query.project)) {
    filter.projectSlug = query.project;
  }

  if (query.includeBots !== 'true') {
    filter['network.isBot'] = false;
  }

  const activeCutoff = new Date(Date.now() - env.sessionInactivityMs);
  if (query.status === 'active') {
    filter.status = 'active';
    filter.lastActivity = { $gte: activeCutoff };
  } else if (query.status === 'inactive') {
    filter.$or = [{ status: 'inactive' }, { lastActivity: { $lt: activeCutoff } }];
  }

  const fromDate = parseIstDateBoundary(query.dateFrom, false);
  const toDate = parseIstDateBoundary(query.dateTo, true);
  if (fromDate || toDate) {
    filter.firstActivity = {};
    if (fromDate) filter.firstActivity.$gte = fromDate;
    if (toDate) filter.firstActivity.$lte = toDate;
  }

  if (query.location && query.location !== 'all') {
    const escaped = escapeRegex(query.location.trim());
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { 'network.country': { $regex: escaped, $options: 'i' } },
        { 'network.state': { $regex: escaped, $options: 'i' } },
        { 'network.city': { $regex: escaped, $options: 'i' } },
      ],
    });
  }

  if (query.isp && query.isp !== 'all') {
    filter['network.isp'] = { $regex: escapeRegex(query.isp.trim()), $options: 'i' };
  }

  if (query.search && query.search.trim()) {
    const escaped = escapeRegex(query.search.trim());
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [
        { sessionId: { $regex: escaped, $options: 'i' } },
        { currentPage: { $regex: escaped, $options: 'i' } },
        { entryPage: { $regex: escaped, $options: 'i' } },
        { referrerDomain: { $regex: escaped, $options: 'i' } },
        { 'network.maskedIp': { $regex: escaped, $options: 'i' } },
        { 'network.country': { $regex: escaped, $options: 'i' } },
        { 'network.state': { $regex: escaped, $options: 'i' } },
        { 'network.city': { $regex: escaped, $options: 'i' } },
        { 'network.isp': { $regex: escaped, $options: 'i' } },
        { 'network.org': { $regex: escaped, $options: 'i' } },
        { 'device.browserName': { $regex: escaped, $options: 'i' } },
        { 'device.osName': { $regex: escaped, $options: 'i' } },
      ],
    });
  }

  return filter;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeLiveStatus(session) {
  const cutoff = Date.now() - env.sessionInactivityMs;
  const isRecentlyActive = new Date(session.lastActivity).getTime() >= cutoff;
  return {
    ...session,
    status: session.status === 'active' && isRecentlyActive ? 'active' : 'inactive',
  };
}

async function getVisitorsList(projectParam, query = {}) {
  await maybeSweepInactiveSessions().catch(() => {});

  const mergedQuery = { ...query };
  if (projectParam && projectParam !== 'all') {
    mergedQuery.project = projectParam;
  }

  const filter = buildSessionFilter(mergedQuery);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const skip = (page - 1) * limit;

  const [sessions, total, distinctLocations, distinctIsps] = await Promise.all([
    VisitorSession.find(filter)
      .sort({ lastActivity: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    VisitorSession.countDocuments(filter),
    VisitorSession.distinct('network.country', { 'network.isBot': false }),
    VisitorSession.distinct('network.isp', { 'network.isBot': false }),
  ]);

  return {
    visitors: sessions.map(normalizeLiveStatus),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    facets: {
      locations: distinctLocations.filter((v) => v && v !== 'Unknown').sort(),
      isps: distinctIsps.filter((v) => v && v !== 'Unknown').sort(),
    },
  };
}

async function getDashboardStats(query = {}) {
  await maybeSweepInactiveSessions().catch(() => {});

  const baseFilter = buildSessionFilter(query);
  const todayStartUtc = getIstStartOfTodayUtc();
  const activeCutoff = new Date(Date.now() - env.sessionInactivityMs);

  // For today & currently active, preserve project/location/isp/bot filters
  const nonDateQuery = { ...query };
  delete nonDateQuery.dateFrom;
  delete nonDateQuery.dateTo;
  delete nonDateQuery.status;
  const nonDateFilter = buildSessionFilter(nonDateQuery);

  const [
    summaryAgg,
    todayVisitors,
    activeVisitors,
    projectBreakdownAgg,
    dailyGraphAgg,
    ispDistributionAgg,
    locationDistributionAgg,
  ] = await Promise.all([
    VisitorSession.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: null,
          totalVisitors: { $sum: 1 },
          totalPageViews: { $sum: '$pageViews' },
          avgSessionDuration: { $avg: '$durationSeconds' },
          totalClicks: { $sum: '$clickCount' },
          totalDemoEvents: { $sum: '$demoEventCount' },
        },
      },
    ]),
    VisitorSession.countDocuments({
      ...nonDateFilter,
      firstActivity: { $gte: todayStartUtc },
    }),
    VisitorSession.countDocuments({
      ...nonDateFilter,
      status: 'active',
      lastActivity: { $gte: activeCutoff },
    }),
    VisitorSession.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: '$projectSlug',
          visitors: { $sum: 1 },
          pageViews: { $sum: '$pageViews' },
          avgDuration: { $avg: '$durationSeconds' },
          active: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'active'] },
                    { $gte: ['$lastActivity', activeCutoff] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    VisitorSession.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$firstActivity',
              timezone: 'Asia/Kolkata',
            },
          },
          visitors: { $sum: 1 },
          pageViews: { $sum: '$pageViews' },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 30 },
    ]),
    VisitorSession.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: { $ifNull: ['$network.isp', 'Unknown'] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    VisitorSession.aggregate([
      { $match: baseFilter },
      {
        $group: {
          _id: {
            country: { $ifNull: ['$network.country', 'Unknown'] },
            city: { $ifNull: ['$network.city', 'Unknown'] },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    totalVisitors: 0,
    totalPageViews: 0,
    avgSessionDuration: 0,
    totalClicks: 0,
    totalDemoEvents: 0,
  };

  const projectMap = new Map(projectBreakdownAgg.map((p) => [p._id, p]));
  const projectWise = VALID_PROJECT_SLUGS.map((slug) => {
    const stats = projectMap.get(slug) || {};
    return {
      slug,
      name: PROJECTS[slug].name,
      shortName: PROJECTS[slug].shortName,
      accentColor: PROJECTS[slug].accentColor,
      visitors: stats.visitors || 0,
      pageViews: stats.pageViews || 0,
      active: stats.active || 0,
      avgDuration: Math.round(stats.avgDuration || 0),
    };
  });

  return {
    kpis: {
      totalVisitors: summary.totalVisitors,
      todayVisitors,
      activeVisitors,
      totalPageViews: summary.totalPageViews,
      avgSessionDuration: Math.round(summary.avgSessionDuration || 0),
      totalClicks: summary.totalClicks,
      totalDemoEvents: summary.totalDemoEvents,
    },
    projectWise,
    dailyVisitors: dailyGraphAgg.map((d) => ({
      date: d._id,
      visitors: d.visitors,
      pageViews: d.pageViews,
    })),
    ispDistribution: ispDistributionAgg.map((item) => ({
      isp: item._id || 'Unknown',
      count: item.count,
    })),
    locationDistribution: locationDistributionAgg.map((item) => ({
      label:
        item._id.city && item._id.city !== 'Unknown'
          ? `${item._id.city}, ${item._id.country}`
          : item._id.country || 'Unknown',
      country: item._id.country || 'Unknown',
      city: item._id.city || 'Unknown',
      count: item.count,
    })),
  };
}

async function getSessionDetail(id) {
  const isObjectId = /^[a-fA-F0-9]{24}$/.test(id);
  const query = isObjectId ? { _id: id } : { sessionId: id };
  const session = await VisitorSession.findOne(query).lean();
  if (!session) return null;

  const events = await VisitorEvent.find({
    sessionId: session.sessionId,
    projectSlug: session.projectSlug,
  })
    .sort({ timestamp: -1 })
    .limit(100)
    .lean();

  return {
    session: normalizeLiveStatus(session),
    events,
  };
}

async function syncProjectCounters(projectSlugs) {
  if (!Array.isArray(projectSlugs) || projectSlugs.length === 0) return;

  const aggregated = await VisitorSession.aggregate([
    { $match: { projectSlug: { $in: projectSlugs }, 'network.isBot': false } },
    {
      $group: {
        _id: '$projectSlug',
        totalVisitors: { $sum: 1 },
        totalPageViews: { $sum: '$pageViews' },
        lastEventAt: { $max: '$lastActivity' },
      },
    },
  ]);

  const bySlug = new Map(aggregated.map((item) => [item._id, item]));
  await Promise.all(
    projectSlugs.map((slug) => {
      const stats = bySlug.get(slug);
      return Project.updateOne(
        { slug },
        {
          $set: {
            totalVisitors: stats?.totalVisitors || 0,
            totalPageViews: stats?.totalPageViews || 0,
            lastEventAt: stats?.lastEventAt || null,
          },
        }
      );
    })
  );
}

async function deleteLogsByDateRange({
  dateFrom = '',
  dateTo = '',
  project = 'all',
  location = 'all',
  isp = 'all',
  keyword = '',
  search = '',
}) {
  const effectiveKeyword = (keyword || search || '').trim();
  const fromDate = parseIstDateBoundary(dateFrom, false);
  const toDate = parseIstDateBoundary(dateTo, true);

  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    throw new Error('Invalid date range');
  }

  const hasLocation = Boolean(location && location !== 'all');
  const hasIsp = Boolean(isp && isp !== 'all');
  const hasKeyword = Boolean(effectiveKeyword);
  const hasProject = Boolean(project && project !== 'all' && VALID_PROJECT_SLUGS.includes(project));

  if (!fromDate && !toDate && !hasLocation && !hasIsp && !hasKeyword && !hasProject) {
    throw new Error('At least one filter is required to delete logs');
  }

  const scopedSlugs = hasProject ? [project] : VALID_PROJECT_SLUGS;

  const sessionFilter = buildSessionFilter({
    project,
    dateFrom,
    dateTo,
    location,
    isp,
    search: effectiveKeyword,
    includeBots: 'true',
  });

  const matchedSessions = await VisitorSession.find(sessionFilter)
    .select('sessionId projectSlug')
    .limit(5000)
    .lean();

  const eventOrConditions = [];
  if (!hasLocation && !hasIsp && !hasKeyword && (fromDate || toDate)) {
    const tsRange = {};
    if (fromDate) tsRange.$gte = fromDate;
    if (toDate) tsRange.$lte = toDate;
    eventOrConditions.push({ timestamp: tsRange });
  }

  if (matchedSessions.length > 0) {
    const sessionsByProject = new Map();
    for (const s of matchedSessions) {
      if (!sessionsByProject.has(s.projectSlug)) {
        sessionsByProject.set(s.projectSlug, []);
      }
      sessionsByProject.get(s.projectSlug).push(s.sessionId);
    }
    for (const [slug, sessionIds] of sessionsByProject.entries()) {
      eventOrConditions.push({ projectSlug: slug, sessionId: { $in: sessionIds } });
    }
  }

  let deletedEvents = 0;
  if (eventOrConditions.length > 0) {
    const eventFilter = {
      ...(hasProject ? { projectSlug: project } : {}),
      $or: eventOrConditions,
    };
    const eventResult = await VisitorEvent.deleteMany(eventFilter);
    deletedEvents = eventResult.deletedCount || 0;
  }

  const sessionResult = await VisitorSession.deleteMany(sessionFilter);

  await syncProjectCounters(scopedSlugs);

  return {
    deletedSessions: sessionResult.deletedCount || 0,
    deletedEvents,
    dateFrom: dateFrom || '',
    dateTo: dateTo || '',
    project: project || 'all',
    location: location || 'all',
    isp: isp || 'all',
    keyword: effectiveKeyword,
  };
}

module.exports = {
  getVisitorsList,
  getDashboardStats,
  getSessionDetail,
  deleteLogsByDateRange,
};
