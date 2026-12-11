const { getCourseLanguage, DEFAULT_LANGUAGE } = require('../courseCodes');

const locales = {
  en: require('./en'),
  fr: require('./fr'),
  it: require('./it'),
};

const defaultLocale = locales[DEFAULT_LANGUAGE];

function getEmailLocale(courseCode) {
  return locales[getCourseLanguage(courseCode)] || defaultLocale;
}

module.exports = { getEmailLocale, defaultLocale };
