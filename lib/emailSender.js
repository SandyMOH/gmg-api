/**
 * emailSender.js
 *
 * Sends the Spray Academy emails via Microsoft 365 SMTP.
 *
 * Applicant emails (welcome, next steps, fail, approval, rejection) are sent in the language of the
 * applicant's course - see emailLocales/. Reviewer and error emails are always English.
 *
 * Test mode: when EMAIL_TEST_MODE=true, all emails go to EMAIL_TEST_RECIPIENT
 * instead of the real applicant - so you can check them safely.
 */

const nodemailer = require('nodemailer');
const { log } = require('./logger');
const { sendTeamsAlert } = require('./teamsAlert');
const { getEmailLocale, defaultLocale } = require('./emailLocales');
const { buildApplyLink } = require('./applyLink');
const { ELEARNING_LINK, elearningEmailsEnabled } = require('./elearning');
const { certificateFileName } = require('./certificate');

// ===== Build the SMTP transporter =====
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.office365.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // STARTTLS - upgraded after connect
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  });

  return transporter;
}

// ===== Shared HTML helpers =====

function buildStepCard(accentColor, { title, description, linksHtml = '', isLast = false }) {
  const dark = '#1f2421';
  const marginBottom = isLast ? '24px' : '18px';
  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:${marginBottom};">
    <tr>
      <td style="background:#f8f8f8; border-left:4px solid ${accentColor}; padding:16px 20px;">
        <div style="color:${dark}; font-size:15px; font-weight:bold; margin-bottom:6px;">
          ${title}
        </div>
        <div style="color:#555555; font-size:14px; line-height:1.5;${linksHtml ? ' margin-bottom:10px;' : ''}">
          ${description}
        </div>
        ${linksHtml}
      </td>
    </tr>
  </table>`;
}

function buildBaseEmailHtml({ title, bodyHtml, locale = defaultLocale }) {
  const dark = '#1f2421';
  const green = '#8DC63F';
  const logoUrl = process.env.GMG_LOGO_URL || '';
  const headerImageUrl = process.env.EMAIL_HEADER_IMAGE_URL || '';

  return `<!DOCTYPE html>
<html lang="${locale.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
  <title>${title}</title>
  <style>
    /* Stop Apple from turning text blue */
    a[x-apple-data-detectors] {
      color: inherit !important;
      text-decoration: none !important;
    }
    @media only screen and (max-width: 600px) {
      .mobile-hide { display: none !important; }
      .mobile-stack { display: block !important; margin-bottom: 8px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background:#f4f4f4; font-family:Arial, Helvetica, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4; padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:8px; overflow:hidden;">

          <!-- Header -->
          ${headerImageUrl ? `
          <tr>
            <td style="background:${dark}; padding:20px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;">
                <tr>
                  <td width="55%" align="left" valign="middle">
                    <div style="color:#ffffff; font-size:22px; font-weight:bold; letter-spacing:0.5px;">
                      GMG SPRAY ACADEMY
                    </div>
                  </td>
                  <td width="45%" align="right" valign="middle">
                    <img src="${headerImageUrl}" alt="Apply THERMAL-XR Like a Pro" width="220" style="display:block; max-width:100%; height:auto; border:0;">
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ` : `
          <tr>
            <td style="background:${dark}; padding:28px 32px; text-align:center;">
              <div style="color:#ffffff; font-size:22px; font-weight:bold; letter-spacing:0.5px;">
                GMG SPRAY ACADEMY
              </div>
            </td>
          </tr>
          `}

          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:${dark}; padding:24px 32px; text-align:center;">
              <div style="margin-bottom: 15px;">
                <img src="${logoUrl}" alt="GMG Logo" width="150" style="display: block; margin: 0 auto; border: 0;">
              </div>
              <div style="color:#ffffff; font-size:14px; font-weight:bold; margin-bottom:6px;">
                Graphene Manufacturing Group
              </div>
              <div style="color:#aaaaaa; font-size:12px; line-height:1.6;">
                <a href="#" style="color:#aaaaaa; text-decoration:none; pointer-events:none;">
                  5/848 Boundary Road, Richlands QLD 4077
                </a><br>
                ${locale.layout.phone} +61 7 3063 6638<br>
                <a href="https://www.thermal-xr.com" class="mobile-stack" style="color:${green}; text-decoration:none;">www.thermal-xr.com</a>
                <span class="mobile-hide" style="color:#aaaaaa;">&nbsp;|&nbsp;</span>
                <a href="mailto:sales@graphenemg.com" class="mobile-stack" style="color:${green}; text-decoration:none;">sales@graphenemg.com</a>
              </div>
            </td>
          </tr>

        </table>

        <!-- Disclaimer -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:16px 32px; text-align:center;">
              <div style="color:#999999; font-size:11px;">
                ${locale.layout.disclaimer}
              </div>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ===== Welcome and "Next steps" emails =====

const REFRESHER_VIDEO_LINK = 'https://www.youtube.com/watch?v=vAZylqagfxo';

// Plain text version of a piece of wording from emailLocales
function toPlainText(html) {
  const entities = { '&mdash;': '-', '&ndash;': '-', '&rsquo;': '’', '&reg;': '®', '&nbsp;': ' ', '&amp;': '&' };
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&\w+;/g, (entity) => entities[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}

// The steps of the certification, as cards: { title, description, links: [{ label, url, placeholder }] }
// url is missing if that link isn't configured.
function buildSteps(applyLink, locale) {
  const { steps } = locale;
  const placeholders = steps.linkPlaceholders;
  const step = (name, url, placeholder) => ({
    title: steps[name].title,
    description: steps[name].description,
    links: [{ label: steps[name].link, url, placeholder }],
  });

  return {
    elearning: step('elearning', ELEARNING_LINK),
    product: step('product', process.env.LINK_PRODUCT, placeholders.product),
    video: step('video', REFRESHER_VIDEO_LINK),
    submit: step('submit', applyLink, placeholders.apply),
    documents: {
      title: steps.documents.title,
      description: steps.documents.description,
      links: [
        { label: steps.documents.jobSheet, url: process.env.LINK_DOC_JOBSHEET, placeholder: placeholders.jobSheet },
        { label: steps.documents.cleaning, url: process.env.LINK_DOC_CLEANING, placeholder: placeholders.cleaning },
      ],
    },
  };
}

function numberSteps(cards, locale) {
  return cards.map((card, i) => ({ ...card, title: locale.steps.label(i + 1, card.title) }));
}

/**
 * Builds an email made of paragraphs and step cards, as HTML and plain text.
 *
 * @param {string[]} paragraphs - above the cards; the first is the greeting
 * @param {object[]} cards      - from buildSteps
 * @param {object} [list]       - numbered list below the cards: { title, intro, items }
 * @param {string} [closing]    - last paragraph
 */
function buildStepsEmail({ title, paragraphs, cards, list, closing, locale }) {
  const green = '#8DC63F';
  const { signOff, team, textFooter } = locale.layout;

  const linksHtml = (links) => links.length === 1
    ? `<a href="${links[0].url || '#'}" style="color:${green}; font-size:14px; font-weight:bold; text-decoration:none;">${links[0].label} &rarr;</a>`
    : links.map(({ label, url }, i) => `
        <div${i < links.length - 1 ? ' style="margin-bottom:6px;"' : ''}><a href="${url || '#'}" style="color:${green}; font-size:14px; text-decoration:none;">&bull; ${label}</a></div>`).join('');

  const listHtml = list ? `
    <p style="color:#1f2421; font-size:15px; font-weight:bold; line-height:1.6; margin:0 0 8px;">
      ${list.title}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 8px;">
      ${list.intro}
    </p>
    <ol style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px; padding-left:24px;">
      ${list.items.map((item) => `<li style="margin-bottom:4px;">${item}</li>`).join('\n      ')}
    </ol>` : '';

  const bodyHtml = `
    ${paragraphs.map((paragraph, i) => `<p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 ${i < paragraphs.length - 1 ? 20 : 24}px;">
      ${paragraph}
    </p>`).join('\n    ')}

    ${cards.map((card, i) => buildStepCard(green, {
      title: card.title,
      description: card.description,
      linksHtml: linksHtml(card.links),
      isLast: i === cards.length - 1,
    })).join('\n')}
    ${listHtml}
    ${closing ? `<p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 8px;">
      ${closing}
    </p>` : ''}
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:24px 0 0;">
      ${signOff}<br>
      <strong>${team}</strong>
    </p>`;

  const text = [
    ...paragraphs.map(toPlainText),
    ...cards.map((card) => [
      toPlainText(card.title).toUpperCase(),
      toPlainText(card.description),
      ...card.links.map(({ label, url, placeholder }) => (card.links.length === 1 ? '' : `- ${toPlainText(label)}: `) + (url || placeholder)),
    ].join('\n')),
    ...(list ? [[
      toPlainText(list.title).toUpperCase(),
      toPlainText(list.intro),
      ...list.items.map((item, i) => `${i + 1}. ${toPlainText(item)}`),
    ].join('\n')] : []),
    ...(closing ? [toPlainText(closing)] : []),
    `${signOff}\n${team}`,
    textFooter,
  ].join('\n\n');

  return { html: buildBaseEmailHtml({ title, bodyHtml, locale }), text };
}

function buildWelcomeEmail(fullName, applyLink, locale) {
  const t = locale.welcome;
  const steps = buildSteps(applyLink, locale);

  // Until the "Next steps" email is switched on, this one has to cover everything
  if (!elearningEmailsEnabled()) {
    return buildStepsEmail({
      title: t.title,
      paragraphs: [t.greeting(fullName), t.intro, t.nextSteps],
      cards: numberSteps([steps.elearning, steps.product, steps.video, steps.submit, steps.documents], locale),
      closing: t.closing,
      locale,
    });
  }

  return buildStepsEmail({
    title: t.title,
    paragraphs: [t.greeting(fullName), t.intro, t.firstStep],
    cards: [{ ...steps.elearning, description: t.elearningDescription }],
    list: t.whatNext,
    locale,
  });
}

function buildNextStepsEmail(fullName, applyLink, locale) {
  const steps = buildSteps(applyLink, locale);
  return buildStepsEmail({
    title: locale.nextSteps.title,
    paragraphs: [locale.nextSteps.greeting(fullName), locale.welcome.nextSteps],
    cards: numberSteps([steps.product, steps.video, steps.submit, steps.documents], locale),
    closing: locale.welcome.closing,
    locale,
  });
}

// ===== Fail email =====

function buildFailEmailHtml(name, arloRegistrationId, locale) {
  const red = '#C0392B';
  const t = locale.fail;
  // Stays English: this is the subject our own sales team receives
  const mailSubject = encodeURIComponent(`Spray Academy – Resit Enquiry: ${name} | ${arloRegistrationId || ''}`);

  const bodyHtml = `
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      ${t.greeting(name)}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      ${t.intro}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 24px;">
      ${t.outcome}
    </p>

    ${buildStepCard(red, {
      title: t.contact.title,
      description: t.contact.description,
      linksHtml: `<a href="mailto:sales@graphenemg.com?subject=${mailSubject}" style="color:${red}; font-size:14px; font-weight:bold; text-decoration:none;">${t.contact.link} &rarr;</a>`,
      isLast: true,
    })}

    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 8px;">
      ${t.closing}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:24px 0 0;">
      ${locale.layout.signOff}<br>
      <strong>${locale.layout.team}</strong>
    </p>`;

  return buildBaseEmailHtml({ title: t.title, bodyHtml, locale });
}

// ===== Shared send logic =====

// attachments: as nodemailer takes them, e.g. [{ filename, content, contentType }]
async function sendEmail({ name, email, subject, html, text, attachments }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    log(`  [EMAIL] SMTP not configured - skipping email for ${email}`);
    return { sent: false, error: 'smtp_not_configured' };
  }

  const testMode = process.env.EMAIL_TEST_MODE === 'true';
  const realRecipient = email;
  const recipient = testMode
    ? process.env.EMAIL_TEST_RECIPIENT || process.env.SMTP_USER
    : email;

  if (!recipient) {
    log(`  [EMAIL] No recipient address for ${name}`);
    return { sent: false, error: 'no_recipient' };
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.SMTP_USER,
    to: recipient,
    subject: testMode ? `[TEST] ${subject}` : subject,
    text,
    html,
    attachments,
  };

  if (testMode) {
    mailOptions.html = mailOptions.html.replace(
      '</body>',
      `<div style="max-width:600px;margin:8px auto;padding:12px;background:#fff3cd;color:#856404;font-size:12px;font-family:Arial;border-radius:6px;">
        <strong>TEST MODE</strong> - In production this would be sent to: ${realRecipient}
      </div></body>`
    );
    mailOptions.text = `*** TEST MODE - would normally send to: ${realRecipient} ***\n\n${mailOptions.text}`;
  }

  try {
    const info = await getTransporter().sendMail(mailOptions);
    log(`  [EMAIL] Sent to ${recipient}${testMode ? ` (TEST - real: ${realRecipient})` : ''} | id: ${info.messageId}`);
    return { sent: true, to: recipient, testMode, realRecipient, messageId: info.messageId };
  } catch (err) {
    log(`  [EMAIL] FAILED for ${recipient}: ${err.message}`);
    // code: nodemailer's, e.g. ECONNECTION when the connection drops mid-send
    return { sent: false, error: err.message, code: err.code };
  }
}

// ===== Reviewer notification email =====

function buildReviewerEmailHtml(submission, reviewUrl) {
  const green = '#8DC63F';

  const rows = [
    ['Name', submission.name || '—'],
    ['Email', submission.email || '—'],
    ['Phone', submission.phone_number || '—'],
    ['Company', submission.company || '—'],
    ['Address', [submission.address, submission.suburb, submission.city, submission.state, submission.post_code].filter(Boolean).join(', ') || '—'],
  ];

  const tableRows = rows.map(([label, value]) => `
    <tr>
      <td style="padding:8px 12px; font-size:14px; color:#555555; white-space:nowrap; width:120px;">${label}</td>
      <td style="padding:8px 12px; font-size:14px; color:#1f2421; font-weight:bold;">${value}</td>
    </tr>`).join('');

  const bodyHtml = `
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      A new application has been submitted and is ready for your review.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f8f8; border-left:4px solid ${green}; margin-bottom:24px;">
      ${tableRows}
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="background:${green}; border-radius:4px;">
          <a href="${reviewUrl}" style="display:inline-block; padding:12px 28px; color:#ffffff; font-size:15px; font-weight:bold; text-decoration:none;">
            Review Application &rarr;
          </a>
        </td>
      </tr>
    </table>

    <p style="color:#888888; font-size:13px; line-height:1.5; margin:0;">
      If the button above doesn't work, copy and paste this link:<br>
      <a href="${reviewUrl}" style="color:${green}; word-break:break-all;">${reviewUrl}</a>
    </p>`;

  return buildBaseEmailHtml({ title: 'New Application for Review – GMG Spray Academy', bodyHtml });
}

function buildReviewerEmailText(submission, reviewUrl) {
  const address = [submission.address, submission.suburb, submission.city, submission.state, submission.post_code].filter(Boolean).join(', ') || '—';
  return `A new application has been submitted and is ready for your review.

Name:    ${submission.name || '—'}
Email:   ${submission.email || '—'}
Phone:   ${submission.phone_number || '—'}
Company: ${submission.company || '—'}
Address: ${address}

Review the application here:
${reviewUrl}

---
Graphene Manufacturing Group
5/848 Boundary Road, Richlands QLD 4077
Phone +61 7 3063 6638
www.thermal-xr.com | sales@graphenemg.com`;
}

async function notifyReviewer(submission, token) {
  const reviewerEmail = process.env.REVIEWER_EMAIL;
  if (!reviewerEmail) {
    log('  [EMAIL] REVIEWER_EMAIL not set - skipping reviewer notification');
    return { sent: false, error: 'no_reviewer_email' };
  }

  const reviewUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/review/${submission.unique_code}?token=${token}`;

  return sendEmail({
    name: 'Reviewer',
    email: reviewerEmail,
    subject: `New Application for Review – ${submission.name || 'Applicant'}`,
    html: buildReviewerEmailHtml(submission, reviewUrl),
    text: buildReviewerEmailText(submission, reviewUrl),
  });
}

// ===== Approval email =====

const CONTACT_EMAIL = 'sales@graphenemg.com';

// Public page where approved applicants are listed
const DEFAULT_DIRECTORY_URL = 'https://graphenemg.com/graphene-products/thermal-xr/find-an-applicator/';

function formatDate(isoDate, locale) {
  const language = locale.lang === 'en' ? 'en-AU' : locale.lang;
  return new Date(isoDate).toLocaleDateString(language, { dateStyle: 'long', timeZone: 'UTC' });
}

function buildApprovalEmailHtml(name, { licenseNumber, date, directoryUrl }, locale) {
  const green = '#8DC63F';
  const t = locale.approve;

  const directoryCard = directoryUrl
    ? buildStepCard(green, {
        title: t.directory.title,
        description: t.directory.description,
        linksHtml: `<a href="${directoryUrl}" style="color:${green}; font-size:14px; font-weight:bold; text-decoration:none;">${t.directory.link} &rarr;</a>`,
        isLast: true,
      })
    : '';

  const bodyHtml = `
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      ${t.greeting(name)}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 24px;">
      ${t.intro}
    </p>

    ${buildStepCard(green, {
      title: t.certification.title,
      description: `${t.certification.licenseNumber} <strong>${licenseNumber}</strong><br>${t.certification.date} <strong>${date}</strong><br><br>${t.certification.attached}`,
      isLast: !directoryUrl,
    })}

    ${directoryCard}

    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 8px;">
      ${t.closing}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:16px 0 0;">
      ${t.questions(`<a href="mailto:${CONTACT_EMAIL}" style="color:${green}; text-decoration:none;">${CONTACT_EMAIL}</a>`)}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:24px 0 0;">
      ${locale.layout.signOff}<br>
      <strong>${locale.layout.team}</strong>
    </p>`;

  return buildBaseEmailHtml({ title: t.title, bodyHtml, locale });
}

// ===== Reject email =====

function buildRejectEmailHtml(name, reviewerNotes, newApplyLink, locale) {
  const green = '#8DC63F';
  const t = locale.reject;

  let stepNum = 1;
  const notesCard = reviewerNotes
    ? buildStepCard(green, {
        title: t.feedbackTitle(stepNum++),
        description: reviewerNotes.replace(/\n/g, '<br>'),
      })
    : '';

  const bodyHtml = `
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      ${t.greeting(name)}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      ${t.intro}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 24px;">
      ${t.nextSteps}
    </p>

    ${notesCard}

    ${buildStepCard(green, {
      title: t.submitTitle(stepNum),
      description: t.submitDescription,
      linksHtml: `<a href="${newApplyLink}" style="color:${green}; font-size:14px; font-weight:bold; text-decoration:none;">${t.submitLink} &rarr;</a>`,
      isLast: true,
    })}

    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 8px;">
      ${t.closing}
    </p>
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:24px 0 0;">
      ${locale.layout.signOff}<br>
      <strong>${locale.layout.team}</strong>
    </p>`;

  return buildBaseEmailHtml({ title: t.title, bodyHtml, locale });
}

// ===== Error alert email =====

// Known alert data fields, in display order. Any other field passed in is shown after these.
const ALERT_FIELD_LABELS = {
  name: 'Name',
  email: 'Email',
  company: 'Company',
  courseCode: 'Course',
  outcome: 'Outcome',
  arloRegistrationId: 'Arlo ID',
  submissionId: 'Submission ID',
  status: 'Status',
  licenseNumber: 'License No.',
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// [label, value] pairs for the fields that were actually provided
function alertDataRows(data) {
  if (!data) return [];
  const keys = [
    ...Object.keys(ALERT_FIELD_LABELS).filter((k) => k in data),
    ...Object.keys(data).filter((k) => !(k in ALERT_FIELD_LABELS)),
  ];
  return keys
    .filter((k) => data[k] !== undefined && data[k] !== null && data[k] !== '')
    .map((k) => [ALERT_FIELD_LABELS[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), data[k]]);
}

// Alert data for a DB submission row (from getSubmission), plus any extra fields
function submissionAlertData(submission, extra = {}) {
  return {
    name: submission?.name,
    email: submission?.email,
    company: submission?.company,
    arloRegistrationId: submission?.arlo_registration_id,
    submissionId: submission?.id,
    status: submission?.status,
    licenseNumber: submission?.license_number,
    ...extra,
  };
}

function buildErrorAlertHtml(step, errorMessage, applicant = null) {
  const red = '#C0392B';
  const dark = '#1f2421';

  const dataRows = alertDataRows(applicant);
  const applicantRows = dataRows.length
    ? dataRows
        .map(
          ([label, value]) => `
        <tr>
          <td style="padding:8px 12px; font-size:14px; color:#555555; white-space:nowrap; width:130px;">${label}</td>
          <td style="padding:8px 12px; font-size:14px; color:#1f2421; font-weight:bold;">${escapeHtml(value)}</td>
        </tr>`
        )
        .join('')
    : '';

  const bodyHtml = `
    <p style="color:#333333; font-size:15px; line-height:1.6; margin:0 0 20px;">
      An error occurred in the GMG Spray Academy pipeline that requires your attention.
    </p>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
      style="background:#f8f8f8; border-left:4px solid ${red}; margin-bottom:24px; padding:16px 20px;">
      <tr>
        <td>
          <div style="color:${dark}; font-size:15px; font-weight:bold; margin-bottom:8px;">
            Step: ${escapeHtml(step)}
          </div>
          <div style="color:${red}; font-size:14px; font-family:monospace; white-space:pre-wrap; word-break:break-word;">${escapeHtml(errorMessage)}</div>
        </td>
      </tr>
    </table>

    ${
      dataRows.length
        ? `
    <p style="color:#333333; font-size:15px; font-weight:bold; margin:0 0 8px;">Applicant Data</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
      style="background:#f8f8f8; border-left:4px solid #888; margin-bottom:24px;">
      ${applicantRows}
    </table>`
        : ''
    }

    <p style="color:#888888; font-size:13px; margin:0;">
      Time: ${new Date().toISOString()}
    </p>`;

  return buildBaseEmailHtml({ title: 'Pipeline Error – GMG Spray Academy', bodyHtml });
}

// Logs the alert, then sends it to every enabled channel (Teams, email)
async function sendErrorAlert(step, errorMessage, applicant = null) {
  log(`  [ERROR ALERT] ${step}: ${errorMessage}`);
  await Promise.all([
    sendTeamsAlert(step, errorMessage, alertDataRows(applicant)),
    sendErrorAlertEmail(step, errorMessage, applicant),
  ]);
}

async function sendErrorAlertEmail(step, errorMessage, applicant) {
  // Off unless explicitly enabled
  if (process.env.ERROR_ALERT_EMAIL_ENABLED !== 'true') return;

  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) {
    log(`  [ERROR ALERT] ADMIN_EMAIL not set — skipping alert for step: ${step}`);
    return;
  }

  const subject = `[ERROR] GMG Pipeline – ${step}`;
  const textLines = [
    `ERROR in step: ${step}`,
    `Message: ${errorMessage}`,
    '',
    ...(alertDataRows(applicant).length
      ? ['Applicant:', ...alertDataRows(applicant).map(([label, value]) => `  ${label}: ${value}`), '']
      : []),
    `Time: ${new Date().toISOString()}`,
  ];

  try {
    await sendEmail({
      name: 'Admin',
      email: adminEmail,
      subject,
      html: buildErrorAlertHtml(step, errorMessage, applicant),
      text: textLines.join('\n'),
    });
  } catch (err) {
    log(`  [ERROR ALERT] Failed to send alert email: ${err.message}`);
  }
}

// ===== Public API =====

async function sendWelcomeEmail(applicant) {
  const { fullName, email, uniqueCode, courseCode } = applicant;
  const locale = getEmailLocale(courseCode);
  const applyLink = uniqueCode ? buildApplyLink(uniqueCode, courseCode) : null;
  return sendEmail({
    name: fullName,
    email,
    subject: locale.welcome.subject,
    ...buildWelcomeEmail(fullName, applyLink, locale),
  });
}

// Sent once, when the applicant passes the eLearning
async function sendNextStepsEmail(applicant) {
  const { fullName, email, uniqueCode, courseCode } = applicant;
  const locale = getEmailLocale(courseCode);
  return sendEmail({
    name: fullName,
    email,
    subject: locale.nextSteps.subject,
    ...buildNextStepsEmail(fullName, buildApplyLink(uniqueCode, courseCode), locale),
  });
}

async function sendFailEmail(applicant) {
  const { fullName, email, arloRegistrationId, courseCode } = applicant;
  const locale = getEmailLocale(courseCode);
  return sendEmail({
    name: fullName,
    email,
    subject: locale.fail.subject,
    html: buildFailEmailHtml(fullName, arloRegistrationId, locale),
    text: locale.fail.text(fullName),
  });
}

// inDirectory: whether the applicant was added to the public directory (adds the link to it)
// certificatePdf: the certificate, attached to the email
async function sendApprovalEmail({ name, email, licenseNumber, certificationDate, inDirectory, courseCode, certificatePdf }) {
  const locale = getEmailLocale(courseCode);
  const details = {
    licenseNumber,
    date: formatDate(certificationDate, locale),
    directoryUrl: inDirectory ? process.env.LINK_DIRECTORY || DEFAULT_DIRECTORY_URL : null,
  };
  return sendEmail({
    name,
    email,
    subject: locale.approve.subject,
    html: buildApprovalEmailHtml(name, details, locale),
    text: locale.approve.text(name, { ...details, contactEmail: CONTACT_EMAIL }),
    attachments: [{ filename: certificateFileName(licenseNumber), content: certificatePdf, contentType: 'application/pdf' }],
  });
}

async function sendRejectionEmail({ name, email, reviewerNotes, newApplyLink, courseCode }) {
  const locale = getEmailLocale(courseCode);
  return sendEmail({
    name,
    email,
    subject: locale.reject.subject,
    html: buildRejectEmailHtml(name, reviewerNotes, newApplyLink, locale),
    text: locale.reject.text(name, reviewerNotes, newApplyLink),
  });
}

module.exports = { sendWelcomeEmail, sendNextStepsEmail, sendFailEmail, sendApprovalEmail, sendRejectionEmail, notifyReviewer, sendErrorAlert, submissionAlertData };
