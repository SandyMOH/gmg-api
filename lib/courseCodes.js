const DEFAULT_CODES = ['SPRA1-OA-001'];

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

module.exports = { getSprayAcademyCodes, isSprayAcademyCourse };
