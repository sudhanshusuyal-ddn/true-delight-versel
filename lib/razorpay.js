const crypto = require("node:crypto");

const catalog = {
  "plain-tofu": { name: "Plain Tofu", pricePaise: 12000 }
};

function cors(req, res) {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origin = req.headers.origin;

  if (!origin || !allowedOrigins.includes(origin)) return false;

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");
  return true;
}

function respond(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function parseBody(body) {
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body && typeof body === "object" && !Array.isArray(body) ? body : null;
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length !== 1) return null;
  const item = items[0];
  if (
    !item ||
    item.id !== "plain-tofu" ||
    !Number.isInteger(item.quantity) ||
    item.quantity < 1 ||
    item.quantity > 100
  ) {
    return null;
  }

  return {
    quantity: item.quantity,
    amount: catalog[item.id].pricePaise * item.quantity
  };
}

function validateAddress(address) {
  if (!address || typeof address !== "object" || Array.isArray(address)) return null;
  const fields = ["fullName", "phone", "streetAddress", "city", "state", "postalCode"];
  const cleanAddress = {};

  for (const field of fields) {
    if (typeof address[field] !== "string") return null;
    const value = address[field].trim();
    if (!value || value.length > 200) return null;
    cleanAddress[field] = value;
  }

  if (cleanAddress.phone.length < 8 || cleanAddress.phone.length > 20) return null;
  if (cleanAddress.postalCode.length > 12) return null;
  return cleanAddress;
}

function razorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function razorpayAuth(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

function verifySignature(orderId, paymentId, signature, secret) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

module.exports = {
  cors,
  parseBody,
  razorpayAuth,
  razorpayCredentials,
  respond,
  validateAddress,
  validateItems,
  verifySignature
};
