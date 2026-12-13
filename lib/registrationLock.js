const db = require('./db');

const LOCK_TIMEOUT_SECONDS = 120;

let queue = Promise.resolve();

// Runs fn while nothing else is working on the same Arlo registration, so two webhooks
// arriving together can't both create the applicant or send the same email.
//
// Within this process everything runs one at a time: each lock holds a database connection
// while fn needs another, so many at once could use up the pool and block each other.
// The database lock covers other processes.
function withRegistrationLock(registrationId, fn) {
  const run = queue.then(() => db.withLock(`registration:${registrationId}`, LOCK_TIMEOUT_SECONDS, fn));
  queue = run.catch(() => {});
  return run;
}

module.exports = { withRegistrationLock };
