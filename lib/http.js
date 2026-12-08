function json(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(payload);
}

function method(req, res, allowed) {
  if (allowed.includes(req.method)) return true;
  res.setHeader("Allow", allowed.join(", "));
  json(res, 405, { message: "Method not allowed." });
  return false;
}

function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

function configured(res, names) {
  const missing = names.filter((name) => !process.env[name]);
  if (!missing.length) return true;
  json(res, 503, { code: "service_not_configured", message: "الخدمة غير مهيأة على الخادم." });
  return false;
}

module.exports = { body, configured, json, method };
