const PROJECTS = {
  mandi: {
    slug: 'mandi',
    name: 'Digital Mandi',
    shortName: 'Digital Mandi',
    accentColor: '#10b981',
    description: 'Agricultural marketplace & live commodity platform',
  },
  bus: {
    slug: 'bus',
    name: 'Smart Bus Booking System',
    shortName: 'Smart Bus Booking',
    accentColor: '#3b82f6',
    description: 'Intelligent intercity bus reservation platform',
  },
  student: {
    slug: 'student',
    name: 'Secure Student Portal',
    shortName: 'Secure Student Portal',
    accentColor: '#8b5cf6',
    description: 'Encrypted academic portal & student records system',
  },
};

const VALID_PROJECT_SLUGS = Object.keys(PROJECTS);

function isValidProjectSlug(slug) {
  return VALID_PROJECT_SLUGS.includes(slug);
}

function getProjectMeta(slug) {
  return PROJECTS[slug] || null;
}

module.exports = {
  PROJECTS,
  VALID_PROJECT_SLUGS,
  isValidProjectSlug,
  getProjectMeta,
};
