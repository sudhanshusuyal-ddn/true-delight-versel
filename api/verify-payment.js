const {
  cors,
  parseBody,
  razorpayAuth,
  razorpayCredentials,
  respond,
  validateItems,
  verifySignature
} = require("../lib/razorpay");

module.exports = async function verifyPayment(req, res) {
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
  const { orderId, paymentId, signature } = body || {};
  if (
    !item ||
    typeof orderId !== "string" ||
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    typeof paymentId !== "string" ||
    !/^pay_[A-Za-z0-9]+$/.test(paymentId)
  ) {
    return respond(res, 400, { error: "Payment details are invalid." });
  }

  if (!verifySignature(orderId, paymentId, signature, credentials.keySecret)) {
    return respond(res, 400, { error: "Payment signature could not be verified." });
  }

  const authorization = razorpayAuth(credentials.keyId, credentials.keySecret);
  try {
    const [orderResponse, paymentResponse] = await Promise.all([
      fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: authorization }
      }),
      fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: authorization }
      })
    ]);

    if (!orderResponse.ok || !paymentResponse.ok) {
      console.error("Razorpay verification lookup failed:", orderResponse.status, paymentResponse.status);
      return respond(res, 502, { error: "Could not verify payment. Please contact support before retrying." });
    }

    const [order, payment] = await Promise.all([orderResponse.json(), paymentResponse.json()]);
    const paymentIsValid =
      order.id === orderId &&
      order.amount === item.amount &&
      order.currency === "INR" &&
      payment.id === paymentId &&
      payment.order_id === orderId &&
      payment.amount === item.amount &&
      payment.currency === "INR" &&
      payment.status === "captured";

    if (!paymentIsValid) {
      return respond(res, 400, { error: "Payment is not captured for this order." });
    }

    return respond(res, 200, {
      verified: true,
      orderId,
      paymentId,
      amount: payment.amount,
      currency: payment.currency
    });
  } catch (error) {
    console.error("Razorpay verification request failed:", error.message);
    return respond(res, 502, { error: "Payment verification is temporarily unavailable." });
  }
};
