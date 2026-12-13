const crypto = require("crypto");

// Guard for a route that needs a shared secret: the request must send the value of the
// env var in the given header. Fails closed if the env var isn't set.
function requireSecret(envVar, header) {
  return function (req, res, next) {
    const secret = process.env[envVar];
    if (!secret) {
      console.error(`${envVar} is not set`);
      return res.status(500).json({ error: "Server misconfiguration", ok: false });
    }

    const provided = req.headers[header];
    if (!provided) {
      return res.status(401).json({ error: "Unauthorized", ok: false });
    }

    const a = Buffer.from(provided);
    const b = Buffer.from(secret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ error: "Unauthorized", ok: false });
    }

    next();
  };
}

// For calls from the frontend. Its public proxy adds this secret to every request it
// forwards, so on its own this does NOT keep the public out.
const requireApiSecret = requireSecret("API_SECRET", "x-api-secret");

// For staff-only endpoints. The proxy never sends this header.
const requireAdminSecret = requireSecret("ADMIN_API_SECRET", "x-admin-secret");

module.exports = { requireApiSecret, requireAdminSecret };
