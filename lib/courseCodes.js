const DEFAULT_CODES = ['SPRA1-OA-001'];

// Language of the applicant emails for each course. Any other code gets the default.
const DEFAULT_LANGUAGE = 'en';
const COURSE_LANGUAGES = {
  'SPRA1-OA-001': 'en',
  'SPRA2-OA-001': 'fr',
  'SPRA3-OA-001': 'it',
};

// SPRAY_ACADEMY_CODE may hold one course code or several separated by commas
function getSprayAcademyCodes() {
  const codes = (process.env.SPRAY_ACADEMY_CODE || '')
    .split(',')
    .map((code) => code.trim())
    .filter(Boolean);
  return codes.length ? codes : DEFAULT_CODES;
}

function isSprayAcademyCourse(courseCode) {
  return getSprayAcademyCodes().includes(courseCode);
}

function getCourseLanguage(courseCode) {
  return COURSE_LANGUAGES[courseCode] || DEFAULT_LANGUAGE;
}

module.exports = { COURSE_LANGUAGES, DEFAULT_LANGUAGE, getSprayAcademyCodes, isSprayAcademyCourse, getCourseLanguage };
