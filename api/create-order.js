const crypto = require("node:crypto");
const {
  cors,
  parseBody,
  razorpayAuth,
  razorpayCredentials,
  respond,
  validateAddress,
  validateItems
} = require("../lib/razorpay");

module.exports = async function createOrder(req, res) {
  if (!cors(req, res)) return respond(res, 403, { error: "Origin is not allowed." });
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return respond(res, 405, { error: "Method not allowed." });
  }

  const credentials = razorpayCredentials();
  if (!credentials) return respond(res, 503, { error: "Payments are not configured." });

  const body = parseBody(req.body);
  const item = validateItems(body?.items);
  const address = validateAddress(body?.address);
  if (!item || !address) {
    return respond(res, 400, { error: "A valid order and delivery address are required." });
  }

  const notes = {
    customer_name: address.fullName,
    customer_phone: address.phone,
    street_address: address.streetAddress,
    city: address.city,
    state: address.state,
    postal_code: address.postalCode,
    product: "Plain Tofu",
    quantity: String(item.quantity)
  };

  try {
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: razorpayAuth(credentials.keyId, credentials.keySecret),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: item.amount,
        currency: "INR",
        receipt: `td_${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`,
        notes
      })
    });

    const order = await response.json();
    if (!response.ok) {
      console.error("Razorpay order creation failed:", response.status, order.error?.code || "unknown");
      return respond(res, 502, { error: "Could not start payment. Please try again." });
    }

    return respond(res, 200, {
      keyId: credentials.keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency
    });
  } catch (error) {
    console.error("Razorpay order request failed:", error.message);
    return respond(res, 502, { error: "Payment service is temporarily unavailable." });
  }
};
