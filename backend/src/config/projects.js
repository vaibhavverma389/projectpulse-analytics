const PROJECTS = {
  mandi: {
    slug: 'mandi',
    name: 'Digital Mandi',
    shortName: 'Digital Mandi',
    origin: 'https://digital-mandi-vaibhav.vercel.app',
    accentColor: '#10b981',
    description: 'Agricultural marketplace & live commodity platform',
  },
  bus: {
    slug: 'bus',
    name: 'Smart Bus Booking System',
    shortName: 'Smart Bus Booking',
    origin: 'https://bus-bookings-project.vercel.app',
    accentColor: '#3b82f6',
    description: 'Intelligent intercity bus reservation platform',
  },
  studifyo: {
    slug: 'studifyo',
    name: 'Studifyo',
    shortName: 'Studifyo',
    origin: 'https://studifyo.vercel.app',
    accentColor: '#06b6d4',
    description: 'Smart study & student productivity dashboard',
  },
  linkshortner: {
    slug: 'linkshortner',
    name: 'Link Shortener',
    shortName: 'Link Shortener',
    origin: 'https://linkshortner-vaibhav.vercel.app',
    accentColor: '#f59e0b',
    description: 'Fast URL shortener & link management service',
  },
  student: {
    slug: 'student',
    name: 'Student Management System',
    shortName: 'Student Management',
    origin: 'https://student-management-system-vaibhav.vercel.app',
    accentColor: '#8b5cf6',
    description: 'Academic portal & student records management system',
  },
  ecommerce: {
    slug: 'ecommerce',
    name: 'E-Commerce Sales Analytics',
    shortName: 'E-Commerce Analytics',
    origin: 'https://ecommerce-sales-analytics-dashboard-ten.vercel.app',
    accentColor: '#ec4899',
    description: 'Retail revenue, orders & sales intelligence dashboard',
  },
  portfolio: {
    slug: 'portfolio',
    name: 'Developer Portfolio',
    shortName: 'Portfolio',
    origin: 'https://vaibhav-verma-portfolio.netlify.app',
    accentColor: '#f97316',
    description: 'Personal developer portfolio & project showcase',
  },
};

const VALID_PROJECT_SLUGS = Object.keys(PROJECTS);
const PROJECT_ORIGINS = Object.values(PROJECTS)
  .map((project) => project.origin)
  .filter(Boolean);

function isValidProjectSlug(slug) {
  return VALID_PROJECT_SLUGS.includes(slug);
}

function getProjectMeta(slug) {
  return PROJECTS[slug] || null;
}

module.exports = {
  PROJECTS,
  VALID_PROJECT_SLUGS,
  PROJECT_ORIGINS,
  isValidProjectSlug,
  getProjectMeta,
};
