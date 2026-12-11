const { getCourseLanguage } = require('../courseCodes');

const locales = {
  en: require('./en'),
  fr: require('./fr'),
  it: require('./it'),
};

function getEmailLocale(courseCode) {
  return locales[getCourseLanguage(courseCode)];
}

module.exports = { getEmailLocale, defaultLocale: locales.en };
