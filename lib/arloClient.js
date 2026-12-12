const axios = require('axios');
const { parseString } = require('xml2js');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const {sendErrorAlert} = require('./emailSender');
const db = require('./db');
const { log } = require('./logger');

const REFRESH_TOKEN_LIFETIME_DAYS = 30;
const TOKEN_REQUEST_TIMEOUT_MS = 30 * 1000;
const GET_TIMEOUT_MS = 30 * 1000;
// Must be longer than a worst-case refresh, or a waiting process gives up too early
const REFRESH_LOCK_TIMEOUT_SECONDS = 90;

class ArloClient {
  constructor(config) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.platform = config.platform;
    this.provider = 'arlo';

    this.refreshToken = null;
    this.accessToken = null;
    this.tokenExpiry = 0;
    this.baseUrl = `https://${this.platform}.arlo.co`;
    this.apiBase = `${this.baseUrl}/api/2012-02-01/auth/resources`;
    
    this._initPromise = this._init();
  }

  async _init() {
    try {
      const row = await db.getOAuthToken(this.provider);
      if (row) {
        this.refreshToken = row.refresh_token;
        const daysSinceRefresh = (Date.now() - new Date(row.updated_at).getTime()) / (1000 * 60 * 60 * 24);
        log(`[ARLO] Refresh token last updated ${Math.floor(daysSinceRefresh)} days ago`);
        if (daysSinceRefresh > 25) {
          log('[ARLO] ⚠️  Refresh token approaching 30-day expiry');
        }
      } else {
        log("[ARLO] 🔴 No refresh token in oauth_tokens table — insert one for provider 'arlo'");
      }
    } catch (err) {
      log(`[ARLO] Could not load refresh token from DB: ${err.message || err.code}`);
    }
  }

  // Daily forced refresh so the refresh token never sits idle long enough to expire.
  // Also refreshes once on startup, in case the server was down through a scheduled run.
  // Only the long-running server should call this (not the CLI sync).
  startKeepAlive() {
    if (this._keepAliveTask) return;
    this._keepAliveTask = cron.schedule('0 2 * * *', () => this.keepAlive('cron'));
    this.keepAlive('startup');
  }

  // Forces a token refresh and emails a warning (with days left) if it fails.
  // Called by the daily cron, on startup, and by the external keep-alive endpoint.
  async keepAlive(source) {
    log(`[ARLO] Keep-alive (${source}): refreshing token...`);
    const ok = await this.authenticate();
    if (ok) {
      log(`[ARLO] Keep-alive (${source}): token refreshed`);
      return true;
    }

    log(`[ARLO] Keep-alive (${source}): token refresh FAILED — ${this.lastAuthError}`);
    let message = `${this.authFailureMessage()} (Triggered by the ${source} keep-alive.)`;
    if (this.lastAuthError !== 'invalid_grant') {
      const daysLeft = await this._daysUntilExpiry();
      if (daysLeft !== null) {
        message += ` The last successful refresh was ${REFRESH_TOKEN_LIFETIME_DAYS - daysLeft} days ago, so the token will expire in about ${daysLeft} days unless a refresh succeeds.`;
      }
    }
    sendErrorAlert(this.authFailureStep(), message).catch(() => {});
    return false;
  }

  // Alert step + message for the last auth failure. Callers send the alert themselves,
  // so each failure produces one email with the caller's context (e.g. registration ID).
  authFailureStep() {
    return this.lastAuthError === 'invalid_grant' ? 'Arlo Authentication Failed' : 'Arlo Token Refresh Failed';
  }

  authFailureMessage() {
    if (this.lastAuthError === 'invalid_grant') {
      return 'The Arlo refresh token is no longer valid. Please re-bootstrap the token via Postman and update the oauth_tokens table.';
    }
    return `The Arlo token refresh failed: ${this.lastAuthError}. Check the Arlo credentials and server logs.`;
  }

  // Days until the stored refresh token expires, based on when it was last rotated
  async _daysUntilExpiry() {
    try {
      const row = await db.getOAuthToken(this.provider);
      if (!row) return null;
      const daysSinceRefresh = Math.floor((Date.now() - new Date(row.updated_at).getTime()) / (1000 * 60 * 60 * 24));
      return Math.max(REFRESH_TOKEN_LIFETIME_DAYS - daysSinceRefresh, 0);
    } catch {
      return null;
    }
  }

  // Always use the newest token from the DB — another process (CLI sync,
  // second instance, a restart) may have rotated it since we last read it.
  async _loadLatestRefreshToken() {
    try {
      const row = await db.getOAuthToken(this.provider);
      if (row?.refresh_token) this.refreshToken = row.refresh_token;
    } catch (err) {
      console.error('Could not load Arlo refresh token from DB:', err.message);
    }
  }

  // Losing a rotated token means the old one is already invalid, so retry hard
  async _saveRefreshToken(token) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await db.saveOAuthToken(this.provider, token);
        return;
      } catch (err) {
        console.error(`Could not persist refresh token to DB (attempt ${attempt}):`, err.message);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
    sendErrorAlert(
      'Arlo Refresh Token Not Saved',
      'A new Arlo refresh token was issued but could not be saved to the oauth_tokens table. The server will keep working until it restarts, after which a re-bootstrap will be needed.'
    ).catch(() => {});
  }

  // Refreshes the access token. The refresh token is single-use, so it must never be sent
  // twice: callers in this process share one in-flight request, and a database lock
  // keeps other server processes out until the new token has been saved.
  async authenticate() {
    await this._initPromise; // ensure init finished

    if (!this._authPromise) {
      this._authPromise = this._refreshWithLock().finally(() => {
        this._authPromise = null;
      });
    }
    return this._authPromise;
  }

  async _refreshWithLock() {
    let started = false;
    try {
      return await db.withLock(`oauth:${this.provider}`, REFRESH_LOCK_TIMEOUT_SECONDS, () => {
        started = true;
        return this._refreshAccessToken();
      });
    } catch (err) {
      if (started) throw err;
      // No lock means no refresh: without the database we couldn't save the new token anyway
      this.lastAuthError = `could not lock the token in the database (${err.message || err.code})`;
      log(`[ARLO] Auth failed: ${this.lastAuthError}`);
      return false;
    }
  }

  async _refreshAccessToken(retried = false) {
    await this._loadLatestRefreshToken();

    if (!this.refreshToken) {
      console.error('🔴 No refresh token available');
      this.lastAuthError = 'no refresh token in oauth_tokens table';
      return false;
    }

    const usedToken = this.refreshToken;
    const tokenUrl = `${this.baseUrl}/oauth/connect/token`;
    const basicAuth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    try {
      const { data } = await axios.post(
        tokenUrl,
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: usedToken,
        }).toString(),
        {
          headers: {
            Authorization: `Basic ${basicAuth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: TOKEN_REQUEST_TIMEOUT_MS,
        }
      );

      this.accessToken = data.access_token;
      this.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;

      // Persist rotated refresh token immediately
      if (data.refresh_token && data.refresh_token !== usedToken) {
        this.refreshToken = data.refresh_token;
        await this._saveRefreshToken(this.refreshToken);
      }

      this.lastAuthError = null;
      return true;
    } catch (err) {
      console.error('Arlo auth failed:', err.response?.data || err.message);
      const errorData = err.response?.data;
      this.lastAuthError = errorData?.error || err.message;
      log(`[ARLO] Auth failed: status=${err.response?.status ?? 'none'} body=${JSON.stringify(errorData || err.message)}`);
      if (errorData?.error === 'invalid_grant') {
        // Another process may have rotated the token mid-request — retry once with the DB copy
        if (!retried) {
          await this._loadLatestRefreshToken();
          if (this.refreshToken !== usedToken) return this._refreshAccessToken(true);
        }
        console.error('🔴 Refresh token is dead. Re-bootstrap required:');
        console.error('   1. Open Postman → Get New Access Token → complete 2FA');
        console.error('   2. Copy refresh_token into the oauth_tokens table (provider = "arlo")');
        console.error('   3. Restart the server');
      }
      return false;
    }
  }

  async ensureAuth() {
    await this._initPromise;
    if (this.accessToken && Date.now() < this.tokenExpiry) return;
    // Fail fast rather than calling Arlo without a token and getting a confusing 401
    if (!(await this.authenticate())) {
      const err = new Error(`Arlo authentication failed (${this.lastAuthError})`);
      err.code = 'ARLO_AUTH_FAILED';
      throw err;
    }
  }

  // Authenticated GET request (returns raw XML string)
  async get(path) {
    await this.ensureAuth();
    const { data } = await axios.get(`${this.apiBase}${path}`, {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: 'application/xml',
      },
      timeout: GET_TIMEOUT_MS,
    });
    return data;
  }

  // Parse XML string to JS object
  parseXml(xmlString) {
    return new Promise((resolve, reject) => {
      parseString(
        xmlString,
        { explicitArray: false, ignoreAttrs: false, mergeAttrs: false },
        (err, result) => {
          if (err) reject(err);
          else resolve(result);
        }
      );
    });
  }

  // Fetch all completed registrations (used by the bulk sync)
  async fetchCompletedRegistrations() {
    const path = `/registrations/?filter=Status%20eq%20'Completed'&expand=Registration,Registration/Contact,Registration/Contact/PostalAddress,Registration/Contact/Employment,Registration/Contact/Employment/Organisation,Registration/OnlineActivity`;

    const xmlData = await this.get(path);
    const parsed = await this.parseXml(xmlData);

    if (!parsed || !parsed.Registrations) return [];

    const links = parsed.Registrations.Link;
    if (!links) return [];

    const linkArray = Array.isArray(links) ? links : [links];
    const registrations = [];

    for (const link of linkArray) {
      if (link.Registration) registrations.push(link.Registration);
    }

    return registrations;
  }

  // Fetch a single registration without its contact or course, in one API call
  async fetchRegistrationOnly(registrationId) {
    const parsed = await this.parseXml(await this.get(`/registrations/${registrationId}/`));
    return parsed?.Registration || parsed?.Link?.Registration || null;
  }

  // Fetch a single registration with details (used by the webhook)
  // If the expand doesn't inline the data, follows the links to fetch separately
  async fetchRegistration(registrationId) {
    const path = `/registrations/${registrationId}/?expand=Registration,Registration/Contact,Registration/Contact/PostalAddress,Registration/Contact/Employment,Registration/Contact/Employment/Organisation,Registration/OnlineActivity`;

    const xmlData = await this.get(path);
    const parsed = await this.parseXml(xmlData);

    let reg = null;
    if (parsed.Link && parsed.Link.Registration) {
      reg = parsed.Link.Registration;
    } else if (parsed.Registration) {
      reg = parsed.Registration;
    }

    if (!reg) return null;

    // Check if the Contact/OnlineActivity data is inlined or just links
    // If just links (no nested data), fetch them separately
    const links = Array.isArray(reg.Link) ? reg.Link : [reg.Link];

    let hasInlineContact = false;
    let hasInlineOnlineActivity = false;

    for (const link of links) {
      if (!link || !link.$) continue;
      if (link.$.title === 'Contact' && link.Contact) hasInlineContact = true;
      if (link.$.title === 'OnlineActivity' && link.OnlineActivity) hasInlineOnlineActivity = true;
    }

    // Fetch Contact separately if not inlined
    if (!hasInlineContact) {
      const contactLink = links.find((l) => l && l.$ && l.$.title === 'Contact');
      if (contactLink && contactLink.$.href) {
        try {
          // Extract the contact path from the full URL
          const contactUrl = contactLink.$.href;
          const contactPath = contactUrl.replace(`${this.apiBase}`, '');
          const expandContact = `${contactPath}?expand=Contact/PostalAddress,Contact/Employment,Contact/Employment/Organisation`;
          const contactXml = await this.get(expandContact);
          const contactParsed = await this.parseXml(contactXml);

          // Attach the fetched contact data back to the link
          let contactData = null;
          if (contactParsed.Link && contactParsed.Link.Contact) {
            contactData = contactParsed.Link.Contact;
          } else if (contactParsed.Contact) {
            contactData = contactParsed.Contact;
          }

          if (contactData) {
            contactLink.Contact = contactData;

            // PostalAddress and Employment are often not inlined even with expand — fetch them separately
            const cLinks = Array.isArray(contactData.Link)
              ? contactData.Link
              : contactData.Link ? [contactData.Link] : [];

            for (const cl of cLinks) {
              if (!cl || !cl.$) continue;
              const clTitle = cl.$?.title || '';

              if (clTitle === 'PostalAddress' && !cl.Address && cl.$.href) {
                try {
                  const paPath = cl.$.href.replace(`${this.apiBase}`, '');
                  const paXml = await this.get(paPath);
                  const paParsed = await this.parseXml(paXml);
                  const addrData = paParsed?.Link?.Address || paParsed?.Address || null;
                  if (addrData) cl.Address = addrData;
                } catch (err) {
                  console.warn(`  Could not fetch postal address: ${err.message}`);
                }
              }

              if (clTitle === 'Employment' && !cl.ContactEmployment && cl.$.href) {
                try {
                  const empPath = cl.$.href.replace(`${this.apiBase}`, '');
                  const empXml = await this.get(empPath);
                  const empParsed = await this.parseXml(empXml);
                  const empData = empParsed?.ContactEmployment || null;

                  if (empData) {
                    // Organisation is not inlined — fetch it separately
                    const empDataLinks = Array.isArray(empData.Link) ? empData.Link : (empData.Link ? [empData.Link] : []);
                    const orgLink = empDataLinks.find((l) => l?.$?.title === 'Organisation');
                    if (orgLink && !orgLink.Organisation && orgLink.$.href) {
                      try {
                        const orgPath = orgLink.$.href.replace(`${this.apiBase}`, '');
                        const orgXml = await this.get(orgPath);
                        const orgParsed = await this.parseXml(orgXml);
                        const orgData = orgParsed?.Link?.Organisation || orgParsed?.Organisation || null;
                        if (orgData) orgLink.Organisation = orgData;
                      } catch (err) {
                        console.warn(`  Could not fetch organisation: ${err.message}`);
                      }
                    }
                    cl.ContactEmployment = empData;
                  }
                } catch (err) {
                  console.warn(`  Could not fetch employment: ${err.message}`);
                }
              }
            }
          }
        } catch (err) {
          console.warn(`  Could not fetch contact: ${err.message}`);
        }
      }
    }

    // Fetch OnlineActivity separately if not inlined
    if (!hasInlineOnlineActivity) {
      const oaLink = links.find((l) => l && l.$ && l.$.title === 'OnlineActivity');
      if (oaLink && oaLink.$.href) {
        try {
          const oaUrl = oaLink.$.href;
          const oaPath = oaUrl.replace(`${this.apiBase}`, '');
          const oaXml = await this.get(oaPath);
          const oaParsed = await this.parseXml(oaXml);

          let oaData = null;
          if (oaParsed.Link && oaParsed.Link.OnlineActivity) {
            oaData = oaParsed.Link.OnlineActivity;
          } else if (oaParsed.OnlineActivity) {
            oaData = oaParsed.  OnlineActivity;
          }

          if (oaData) {
            oaLink.OnlineActivity = oaData;
          }
        } catch (err) {
          console.warn(`  Could not fetch online activity: ${err.message}`);
        }
      }
    }

    return reg;
  }

  // Extract clean applicator data from a registration object
  extractApplicator(reg) {
  if (!reg) return null;

  let contact = null;
  let onlineActivity = null;
  let postalAddress = null;
  let organisation = null;

  // Convert links safely to an array
  const links = Array.isArray(reg.Link) ? reg.Link : (reg.Link ? [reg.Link] : []);

  for (const link of links) {
    if (!link) continue;
    
    // Check both standard property title or xml2js attribute object ($)
    const title = link.title || link.$?.title || '';

    // 1. EXTRACT CONTACT
    if (title === 'Contact' && link.Contact) {
      contact = link.Contact;
      
      const contactLinks = Array.isArray(contact.Link) ? contact.Link : (contact.Link ? [contact.Link] : []);
      for (const cl of contactLinks) {
        if (!cl) continue;
        const clTitle = cl.title || cl.$?.title || '';

        // Extract Postal Address
        if (clTitle === 'PostalAddress' && cl.Address) {
          postalAddress = cl.Address;
        }

        // Extract Employment -> Organisation
        if (clTitle === 'Employment' && cl.ContactEmployment) {
          // OrganisationName is often a direct field on ContactEmployment
          if (cl.ContactEmployment.OrganisationName) {
            organisation = { Name: cl.ContactEmployment.OrganisationName };
          }

          // Also check for a fully-expanded nested Organisation link
          const empLinks = Array.isArray(cl.ContactEmployment.Link)
            ? cl.ContactEmployment.Link
            : (cl.ContactEmployment.Link ? [cl.ContactEmployment.Link] : []);

          for (const el of empLinks) {
            if (!el) continue;
            const elTitle = el.title || el.$?.title || '';

            if (elTitle === 'Organisation' && el.Organisation) {
              organisation = el.Organisation;
            }
          }
        }
      }
    }

    // 2. EXTRACT ONLINE ACTIVITY
    if (title === 'OnlineActivity' && link.OnlineActivity) {
      onlineActivity = link.OnlineActivity;
    }
  }

  if (!contact) return null;

  return {
    arloRegistrationId: reg.RegistrationID || '',
    outcome: reg.Outcome || '',
    status: reg.Status || '',
    certDate: reg.CertificateSentDateTime || '',
    courseCode: onlineActivity ? onlineActivity.Code || '' : '',
    courseName: onlineActivity ? onlineActivity.Name || '' : '',
    firstName: contact.FirstName || '',
    lastName: contact.LastName || '',
    email: contact.Email || '',
    phone: contact.PhoneMobile || contact.PhoneWork || contact.PhoneHome || '',
    company: organisation ? (organisation.Name || '') : '', // Guaranteed to map now
    streetAddress: postalAddress ? postalAddress.StreetLine1 || '' : '',
    suburb: postalAddress ? postalAddress.SuburbOrRegion || '' : '',
    city: postalAddress ? postalAddress.City || '' : '',
    state: postalAddress ? postalAddress.StateOrProvince || '' : '',
    postCode: postalAddress ? postalAddress.PostCode || '' : '',
    country: postalAddress ? postalAddress.Country || '' : '',
  };
}
}

module.exports = ArloClient;
