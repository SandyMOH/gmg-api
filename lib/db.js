const mysql = require("mysql2/promise");
const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "localhost",
      port: parseInt(process.env.DB_PORT || "3306"),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "gmg_api",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      // Ensure dates come back as strings, not JS Date objects
      dateStrings: true,
    });
  }
  return pool;
}

// Runs a schema change, ignoring "already there" in case another server process got in first
async function migrate(sql) {
  try {
    await getPool().execute(sql);
  } catch (err) {
    if (err.code !== "ER_DUP_FIELDNAME" && err.code !== "ER_DUP_KEYNAME") throw err;
  }
}

async function initTables() {
  const p = getPool();

  await p.execute(`
    CREATE TABLE IF NOT EXISTS applicants (
      id VARCHAR(36) PRIMARY KEY,
      arlo_registration_id VARCHAR(255),
      course_code VARCHAR(50),
      license_number VARCHAR(255),
      certification_date VARCHAR(255),
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone_number VARCHAR(100),
      company VARCHAR(255),
      address TEXT,
      suburb VARCHAR(255),
      city VARCHAR(255),
      state VARCHAR(255),
      post_code VARCHAR(20),
      country VARCHAR(255),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await p.execute(`
    CREATE TABLE IF NOT EXISTS submissions (
      id VARCHAR(36) PRIMARY KEY,
      applicant_id VARCHAR(36) NOT NULL,
      unique_code VARCHAR(255) NOT NULL UNIQUE,
      image_url TEXT,
      video_url TEXT,
      image_filename VARCHAR(255),
      video_filename VARCHAR(255),
      consent_directory_listing TINYINT DEFAULT 0,
      status ENUM('pending', 'submitted', 'approved', 'rejected') DEFAULT 'pending',
      reviewer_notes TEXT,
      submitted_at DATETIME,
      reviewed_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (applicant_id) REFERENCES applicants(id),
      INDEX idx_submissions_unique_code (unique_code),
      INDEX idx_submissions_status (status)
    )
  `);

  await p.execute(`
    CREATE TABLE IF NOT EXISTS submission_images (
      id VARCHAR(36) PRIMARY KEY,
      submission_id VARCHAR(36) NOT NULL,
      url TEXT NOT NULL,
      filename VARCHAR(255),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (submission_id) REFERENCES submissions(id),
      INDEX idx_submission_images_submission_id (submission_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await p.execute(`
    CREATE TABLE IF NOT EXISTS reviewer_tokens (
      id VARCHAR(36) PRIMARY KEY,
      token VARCHAR(255) NOT NULL UNIQUE,
      submission_id VARCHAR(36) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (submission_id) REFERENCES submissions(id),
      INDEX idx_reviewer_tokens_token (token)
    )
  `);

  await p.execute(`
    CREATE TABLE IF NOT EXISTS oauth_tokens (
      provider VARCHAR(50) PRIMARY KEY,
      refresh_token TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // Migration: add country and course_code columns if missing
  const [cols] = await p.execute(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'applicants'`,
    [process.env.DB_NAME || "gmg_api"]
  );
  const colNames = cols.map((c) => c.COLUMN_NAME);
  if (!colNames.includes("country")) {
    await p.execute("ALTER TABLE applicants ADD COLUMN country VARCHAR(255)");
  }
  if (!colNames.includes("course_code")) {
    await p.execute("ALTER TABLE applicants ADD COLUMN course_code VARCHAR(50)");
  }

  // Migration: eLearning tracking and certificates. "pending" = the email is due but hasn't
  // been sent yet; it defaults to 0 so nobody who registered before this gets emailed by it.
  const newColumns = {
    elearning_status: "ENUM('not_started', 'in_progress', 'passed') NOT NULL DEFAULT 'not_started'",
    elearning_passed_at: "DATETIME",
    arlo_certificate_sent_at: "DATETIME",
    welcome_email_pending: "TINYINT NOT NULL DEFAULT 0",
    next_steps_email_pending: "TINYINT NOT NULL DEFAULT 0",
    next_steps_email_sent_at: "DATETIME",
    fail_email_sent_at: "DATETIME",
    certificate_url: "TEXT",
    certificate_email_sent_at: "DATETIME",
    directory_added_at: "DATETIME",
    directory_post_id: "BIGINT",
  };
  for (const [name, definition] of Object.entries(newColumns)) {
    if (!colNames.includes(name)) {
      await migrate(`ALTER TABLE applicants ADD COLUMN ${name} ${definition}`);
    }
  }
  const [indexes] = await p.execute(
    `SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'applicants' AND INDEX_NAME = 'idx_applicants_arlo_registration_id'`,
    [process.env.DB_NAME || "gmg_api"]
  );
  if (!indexes.length) {
    await migrate("ALTER TABLE applicants ADD INDEX idx_applicants_arlo_registration_id (arlo_registration_id)");
  }

  // Migration: backfill submission_images from the legacy single-image columns
  const [legacyImages] = await p.execute(
    `SELECT s.id, s.image_url, s.image_filename FROM submissions s
     WHERE s.image_url IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM submission_images si WHERE si.submission_id = s.id)`
  );
  for (const row of legacyImages) {
    await p.execute(
      "INSERT INTO submission_images (id, submission_id, url, filename) VALUES (?, ?, ?, ?)",
      [uuidv4(), row.id, row.image_url, row.image_filename]
    );
  }
}

// ---- Token generators ----

function generateUniqueCode() {
  return crypto.randomBytes(32).toString("hex");
}

function generateReviewerToken() {
  return crypto.randomBytes(48).toString("hex");
}

// ---- Applicants ----

async function createApplicant(data) {
  const id = uuidv4();
  await getPool().execute(
    `INSERT INTO applicants (id, arlo_registration_id, course_code, license_number, certification_date, name, email, phone_number, company, address, suburb, city, state, post_code, country, welcome_email_pending)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, data.arloRegistrationId || null, data.courseCode || null, data.licenseNumber || null,
      data.certificationDate || null, data.name, data.email,
      data.phoneNumber || null, data.company || null, data.address || null,
      data.suburb || null, data.city || null, data.state || null,
      data.postCode || null, data.country || null, data.welcomeEmailPending ? 1 : 0,
    ]
  );
  return id;
}

async function getApplicant(id) {
  const [rows] = await getPool().execute("SELECT * FROM applicants WHERE id = ?", [id]);
  return rows[0] || null;
}

// ---- eLearning ----

// Arlo date (or Date) → MySQL DATETIME in UTC. Null if it isn't a real date
function toDateTime(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace("T", " ");
}

// Applicants with this Arlo registration, newest first
async function getApplicantsByRegistration(arloRegistrationId) {
  const [rows] = await getPool().execute(
    `SELECT a.id, a.name, a.email, a.company, a.course_code, a.elearning_status,
            a.welcome_email_pending, a.next_steps_email_pending, a.fail_email_sent_at,
            s.id AS submission_id, s.unique_code, s.status AS submission_status
     FROM applicants a JOIN submissions s ON s.applicant_id = a.id
     WHERE a.arlo_registration_id = ?
     ORDER BY a.created_at DESC, a.id`,
    [String(arloRegistrationId)]
  );
  return rows;
}

// nextStepsApplicantId: the applicant to send the "Next steps" email to, or null for nobody
async function updateElearning(arloRegistrationId, { status, passedAt, certificateSentAt, nextStepsApplicantId }) {
  await getPool().execute(
    `UPDATE applicants SET
       elearning_status = ?,
       elearning_passed_at = COALESCE(elearning_passed_at, ?),
       arlo_certificate_sent_at = COALESCE(?, arlo_certificate_sent_at),
       next_steps_email_pending = IF(id = ?, 1, next_steps_email_pending)
     WHERE arlo_registration_id = ?`,
    [status, toDateTime(passedAt), toDateTime(certificateSentAt), nextStepsApplicantId, String(arloRegistrationId)]
  );
}

async function markWelcomeEmailSent(applicantId) {
  await getPool().execute("UPDATE applicants SET welcome_email_pending = 0 WHERE id = ?", [applicantId]);
}

// The "Next steps" email replaces a welcome email that never went out
async function markNextStepsEmailSent(applicantId) {
  await getPool().execute(
    "UPDATE applicants SET next_steps_email_pending = 0, next_steps_email_sent_at = NOW(), welcome_email_pending = 0 WHERE id = ?",
    [applicantId]
  );
}

async function setFailEmailSent(arloRegistrationId, sent) {
  await getPool().execute(
    `UPDATE applicants SET fail_email_sent_at = ${sent ? "NOW()" : "NULL"} WHERE arlo_registration_id = ?`,
    [String(arloRegistrationId)]
  );
}

// Arlo IDs of applicants who haven't passed yet or are owed an email. lastDays: null = any age
async function getRegistrationsToCheck(lastDays) {
  const [rows] = await getPool().execute(
    `SELECT DISTINCT arlo_registration_id AS id FROM applicants
     WHERE arlo_registration_id IS NOT NULL
       AND (elearning_status <> 'passed' OR welcome_email_pending = 1 OR next_steps_email_pending = 1)
       ${lastDays === null ? "" : `AND created_at >= NOW() - INTERVAL ${Number(lastDays)} DAY`}`
  );
  return rows.map((row) => row.id);
}

// ---- Certificates ----

// Gives the applicant the next certificate number of the year, e.g. GMG-TXR-2026-0007, unless
// they already have one. certificationDate is YYYY-MM-DD.
async function assignLicenseNumber(applicantId, certificationDate) {
  return withLock("license-number", 30, async () => {
    const p = getPool();
    const [[applicant]] = await p.execute("SELECT license_number FROM applicants WHERE id = ?", [applicantId]);
    if (applicant?.license_number) return applicant.license_number;

    const prefix = `GMG-TXR-${certificationDate.slice(0, 4)}-`;
    const [[{ last }]] = await p.execute(
      "SELECT MAX(CAST(SUBSTRING(license_number, ?) AS UNSIGNED)) AS last FROM applicants WHERE license_number LIKE ?",
      [prefix.length + 1, `${prefix}%`]
    );
    const licenseNumber = `${prefix}${String(Number(last || 0) + 1).padStart(4, "0")}`;
    await p.execute(
      "UPDATE applicants SET license_number = ?, certification_date = ? WHERE id = ? AND license_number IS NULL",
      [licenseNumber, certificationDate, applicantId]
    );
    return licenseNumber;
  });
}

async function setCertificateUrl(applicantId, url) {
  await getPool().execute("UPDATE applicants SET certificate_url = ? WHERE id = ?", [url, applicantId]);
}

async function markAddedToDirectory(applicantId, postId) {
  await getPool().execute(
    "UPDATE applicants SET directory_added_at = NOW(), directory_post_id = ? WHERE id = ?",
    [postId ?? null, applicantId]
  );
}

async function markCertificateEmailSent(applicantId) {
  await getPool().execute("UPDATE applicants SET certificate_email_sent_at = NOW() WHERE id = ?", [applicantId]);
}

// ---- Submissions ----

async function createSubmission(applicantId) {
  const id = uuidv4();
  const uniqueCode = generateUniqueCode();
  await getPool().execute(
    "INSERT INTO submissions (id, applicant_id, unique_code) VALUES (?, ?, ?)",
    [id, applicantId, uniqueCode]
  );
  return { id, uniqueCode };
}

async function getSubmissionByCode(code) {
  const [rows] = await getPool().execute(
    `SELECT s.*, a.arlo_registration_id, a.course_code, a.license_number, a.certification_date,
            a.name, a.email, a.phone_number, a.company,
            a.address, a.suburb, a.city, a.state, a.post_code, a.country,
            a.elearning_status, a.elearning_passed_at,
            a.certificate_url, a.certificate_email_sent_at, a.directory_added_at
     FROM submissions s JOIN applicants a ON s.applicant_id = a.id
     WHERE s.unique_code = ?`,
    [code]
  );
  const submission = rows[0];
  if (!submission) return null;
  submission.images = await getSubmissionImages(submission.id);
  return submission;
}

async function getSubmission(id) {
  const [rows] = await getPool().execute(
    `SELECT s.*, a.arlo_registration_id, a.course_code, a.license_number, a.certification_date,
            a.name, a.email, a.phone_number, a.company,
            a.address, a.suburb, a.city, a.state, a.post_code, a.country,
            a.elearning_status, a.elearning_passed_at,
            a.certificate_url, a.certificate_email_sent_at, a.directory_added_at
     FROM submissions s JOIN applicants a ON s.applicant_id = a.id
     WHERE s.id = ?`,
    [id]
  );
  const submission = rows[0];
  if (!submission) return null;
  submission.images = await getSubmissionImages(id);
  return submission;
}

// ---- Submission images (multiple images per submission) ----

async function getSubmissionImages(submissionId) {
  const [rows] = await getPool().execute(
    "SELECT id, url, filename, created_at FROM submission_images WHERE submission_id = ? ORDER BY created_at ASC",
    [submissionId]
  );
  return rows;
}

async function addSubmissionImages(submissionId, images) {
  const p = getPool();
  const inserted = [];
  for (const { url, filename } of images) {
    const id = uuidv4();
    await p.execute(
      "INSERT INTO submission_images (id, submission_id, url, filename) VALUES (?, ?, ?, ?)",
      [id, submissionId, url, filename]
    );
    inserted.push({ id, url, filename });
  }
  return inserted;
}

const ALLOWED_SELECT_COLUMNS = new Set([
  "s.id", "s.status", "s.created_at", "s.submitted_at", "s.reviewed_at",
  "s.unique_code", "s.reviewer_notes", "s.consent_directory_listing",
  "s.image_url", "s.video_url", "s.image_filename", "s.video_filename",
  "s.applicant_id", "a.name", "a.email", "a.company", "a.arlo_registration_id",
  "a.phone_number", "a.address", "a.suburb", "a.city", "a.state", "a.post_code", "a.country",
  "a.elearning_status", "a.elearning_passed_at",
]);

async function getAllSubmissions(query) {
  const { status, search, select } = query;

  let selectedCols = "s.applicant_id, s.id, a.name, a.email, a.company, a.arlo_registration_id";
  if (select) {
    const requested = select.split(",").map((c) => c.trim());
    const valid = requested.filter((c) => ALLOWED_SELECT_COLUMNS.has(c));
    if (valid.length > 0) selectedCols = valid.join(", ");
  }

  let sql = `SELECT ${selectedCols}
             FROM submissions s JOIN applicants a ON s.applicant_id = a.id`;
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push("s.status = ?");
    params.push(status);
  }
  if (search) {
    conditions.push("(a.name LIKE ? OR a.email LIKE ? OR a.company LIKE ?)");
    const searchTerm = `%${search}%`;
    params.push(searchTerm, searchTerm, searchTerm);
  }
  if (conditions.length > 0) {
    sql += " WHERE " + conditions.join(" AND ");
  }
  sql += " ORDER BY s.created_at DESC";

  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function updateSubmissionFiles(id, { imageUrl, videoUrl, imageFilename, videoFilename }) {
  await getPool().execute(
    `UPDATE submissions SET
       image_url = COALESCE(?, image_url), video_url = COALESCE(?, video_url),
       image_filename = COALESCE(?, image_filename), video_filename = COALESCE(?, video_filename)
     WHERE id = ?`,
    [imageUrl, videoUrl, imageFilename, videoFilename, id]
  );
}

async function submitApplication(id, consentDirectoryListing) {
  await getPool().execute(
    "UPDATE submissions SET status = 'submitted', consent_directory_listing = ?, submitted_at = NOW() WHERE id = ?",
    [consentDirectoryListing ? 1 : 0, id]
  );
}

async function updateSubmissionStatus(id, status, reviewerNotes, extra = {}) {
  await getPool().execute(
    "UPDATE submissions SET status = ?, reviewer_notes = ?, reviewed_at = NOW() WHERE id = ?",
    [status, reviewerNotes, id]
  );

  if (extra.license_number || extra.certification_date) {
    const [rows] = await getPool().execute(
      "SELECT applicant_id FROM submissions WHERE id = ?",
      [id]
    );
    if (rows[0]) {
      await getPool().execute(
        "UPDATE applicants SET license_number = COALESCE(?, license_number), certification_date = COALESCE(?, certification_date) WHERE id = ?",
        [extra.license_number || null, extra.certification_date || null, rows[0].applicant_id]
      );
    }
  }
}

const ALLOWED_APPLICANT_FIELDS = new Set([
  "name", "email", "phone_number", "company",
  "address", "suburb", "city", "state", "post_code", "country", "arlo_registration_id",
]);

async function updateSubmission(id, data) {
  const [rows] = await getPool().execute(
    "SELECT applicant_id FROM submissions WHERE id = ?",
    [id]
  );
  if (!rows[0]) return false;

  const applicantUpdates = {};
  const submissionUpdates = {};

  for (const [key, value] of Object.entries(data)) {
    if (ALLOWED_APPLICANT_FIELDS.has(key)) applicantUpdates[key] = value;
    else if (key === "reviewer_notes") submissionUpdates.reviewer_notes = value;
  }

  if (Object.keys(applicantUpdates).length > 0) {
    const setClauses = Object.keys(applicantUpdates).map((k) => `${k} = ?`).join(", ");
    await getPool().execute(
      `UPDATE applicants SET ${setClauses} WHERE id = ?`,
      [...Object.values(applicantUpdates), rows[0].applicant_id]
    );
  }

  if (Object.keys(submissionUpdates).length > 0) {
    const setClauses = Object.keys(submissionUpdates).map((k) => `${k} = ?`).join(", ");
    await getPool().execute(
      `UPDATE submissions SET ${setClauses} WHERE id = ?`,
      [...Object.values(submissionUpdates), id]
    );
  }

  return true;
}

// Deletes an applicant with their submission, images and reviewer links. An approved applicant
// is kept: they hold a certificate number. Returns whether it was deleted.
async function deleteApplicant(applicantId) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const [submissions] = await conn.query(
      "SELECT id, status FROM submissions WHERE applicant_id = ? FOR UPDATE",
      [applicantId]
    );
    if (submissions.some((s) => s.status === "approved")) {
      await conn.rollback();
      return false;
    }

    const ids = submissions.map((s) => s.id);
    if (ids.length) {
      await conn.query("DELETE FROM reviewer_tokens WHERE submission_id IN (?)", [ids]);
      await conn.query("DELETE FROM submission_images WHERE submission_id IN (?)", [ids]);
      await conn.query("DELETE FROM submissions WHERE id IN (?)", [ids]);
    }
    const [result] = await conn.query("DELETE FROM applicants WHERE id = ?", [applicantId]);
    await conn.commit();
    return result.affectedRows > 0;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

async function resetSubmission(id) {
  const newCode = generateUniqueCode();
  await getPool().execute(
    `UPDATE submissions SET
       status = 'pending', unique_code = ?,
       image_url = NULL, video_url = NULL,
       image_filename = NULL, video_filename = NULL,
       consent_directory_listing = 0,
       reviewer_notes = NULL, submitted_at = NULL, reviewed_at = NULL
     WHERE id = ?`,
    [newCode, id]
  );
  await getPool().execute("DELETE FROM submission_images WHERE submission_id = ?", [id]);
  return newCode;
}

// ---- Reviewer Tokens ----

async function createReviewerToken(submissionId) {
  const id = uuidv4();
  const token = generateReviewerToken();
  const expiryDays = parseInt(process.env.REVIEWER_TOKEN_EXPIRY_DAYS || "7");
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  await getPool().execute(
    "INSERT INTO reviewer_tokens (id, token, submission_id, expires_at) VALUES (?, ?, ?, ?)",
    [id, token, submissionId, expiresAt]
  );
  return { token, expiresAt };
}

async function validateReviewerToken(token) {
  const [rows] = await getPool().execute(
    "SELECT * FROM reviewer_tokens WHERE token = ?",
    [token]
  );
  const row = rows[0];
  if (!row) return { valid: false, reason: "invalid" };
  if (new Date() > new Date(row.expires_at))
    return { valid: false, reason: "expired", submissionId: row.submission_id };
  return { valid: true, submissionId: row.submission_id, expiresAt: row.expires_at };
}

async function getOAuthToken(provider) {
  const [rows] = await getPool().execute(
    "SELECT refresh_token, updated_at FROM oauth_tokens WHERE provider = ?",
    [provider]
  );
  return rows[0] || null;
}

async function saveOAuthToken(provider, refreshToken) {
  await getPool().execute(
    `INSERT INTO oauth_tokens (provider, refresh_token)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE refresh_token = VALUES(refresh_token)`,
    [provider, refreshToken]
  );
}

// Runs fn while holding a MySQL named lock, so only one server process at a time can
// be inside it. Throws if the lock isn't free within timeoutSeconds. MySQL frees the
// lock by itself if the connection drops, so a crashed process can't leave it stuck.
async function withLock(name, timeoutSeconds, fn) {
  // Lock names are shared across the whole MySQL server (max 64 chars), so include the DB name
  const lockName = `${process.env.DB_NAME || "gmg_api"}:${name}`.slice(0, 64);
  const conn = await getPool().getConnection();
  let locked = false;
  try {
    const [rows] = await conn.query("SELECT GET_LOCK(?, ?) AS ok", [lockName, timeoutSeconds]);
    locked = rows[0].ok === 1;
    if (!locked) throw new Error(`Timed out waiting for lock "${lockName}"`);
    return await fn();
  } finally {
    try {
      if (locked) await conn.query("SELECT RELEASE_LOCK(?)", [lockName]);
      conn.release();
    } catch {
      conn.destroy(); // closing the connection frees the lock
    }
  }
}

// ---- Cleanup ----

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  getPool,
  initTables,
  generateUniqueCode,
  createApplicant,
  getApplicant,
  getApplicantsByRegistration,
  deleteApplicant,
  updateElearning,
  markWelcomeEmailSent,
  markNextStepsEmailSent,
  setFailEmailSent,
  getRegistrationsToCheck,
  createSubmission,
  getSubmissionByCode,
  getSubmission,
  getAllSubmissions,
  getSubmissionImages,
  addSubmissionImages,
  updateSubmissionFiles,
  submitApplication,
  updateSubmissionStatus,
  updateSubmission,
  resetSubmission,
  assignLicenseNumber,
  setCertificateUrl,
  markAddedToDirectory,
  markCertificateEmailSent,
  createReviewerToken,
  validateReviewerToken,
  getOAuthToken,
  saveOAuthToken,
  withLock,
  closePool,
};