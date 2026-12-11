const { getEmailLocale, defaultLocale } = require('./emailLocales');

// Link to the applicant's submission page. Courses not in the default language add it, e.g. ?lang=fr
function buildApplyLink(uniqueCode, courseCode) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const { lang } = getEmailLocale(courseCode);
  const query = lang === defaultLocale.lang ? '' : `?lang=${lang}`;
  return `${frontendUrl}/apply/${uniqueCode}${query}`;
}

module.exports = { buildApplyLink };
