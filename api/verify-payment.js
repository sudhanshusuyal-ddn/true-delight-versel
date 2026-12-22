
const {
  cors,
  parseBody,
  razorpayAuth,
  razorpayCredentials,
  respond,
  validateItems,
  verifySignature
} = require("../lib/razorpay");

async function savePaidOrder(order, payment, items) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase storage is not configured.");
  }

  const notes = order.notes || {};

  const address = [
    notes.street_address,
    [notes.city, notes.state, notes.postal_code]
      .filter(Boolean)
      .join(", ")
  ].filter(Boolean).join(", ");

  const record = {
    order_number: order.id,
    customer_name: notes.customer_name || "Customer",
    phone: notes.customer_phone || "",
    delivery_address: address,
    items,
    total_amount: Math.round(payment.amount / 100),
    payment_id: payment.id,
    payment_status: "paid",
    order_status: "confirmed"
  };

  const response = await fetch(
    `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/orders?on_conflict=order_number`,
    {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify(record)
    }
  );

  if (!response.ok) {
    const detail = await response.text();
    console.error("Supabase save failed:", response.status, detail);
    throw new Error("Could not save the order.");
  }
}

module.exports = async function verifyPayment(req, res) {
  if (!cors(req, res)) {
    return respond(res, 403, { error: "Origin is not allowed." });
  }

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return respond(res, 405, { error: "Method not allowed." });
  }

  const credentials = razorpayCredentials();

  if (!credentials) {
    return respond(res, 503, {
      error: "Payments are not configured."
    });
  }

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
    return respond(res, 400, {
      error: "Payment details are invalid."
    });
  }

  if (!verifySignature(
    orderId,
    paymentId,
    signature,
    credentials.keySecret
  )) {
    return respond(res, 400, {
      error: "Payment signature could not be verified."
    });
  }

  const authorization = razorpayAuth(
    credentials.keyId,
    credentials.keySecret
  );

  try {
    const [orderResponse, paymentResponse] = await Promise.all([
      fetch(
        `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
        { headers: { Authorization: authorization } }
      ),
      fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
        { headers: { Authorization: authorization } }
      )
    ]);

    if (!orderResponse.ok || !paymentResponse.ok) {
      return respond(res, 502, {
        error: "Could not verify payment."
      });
    }

    const [order, payment] = await Promise.all([
      orderResponse.json(),
      paymentResponse.json()
    ]);

    const valid =
      order.id === orderId &&
      order.amount === item.amount &&
      order.currency === "INR" &&
      payment.id === paymentId &&
      payment.order_id === orderId &&
      payment.amount === item.amount &&
      payment.currency === "INR" &&
      payment.status === "captured";

    if (!valid) {
      return respond(res, 400, {
        error: "Payment is not captured for this order."
      });
    }

    await savePaidOrder(order, payment, body.items);

    return respond(res, 200, {
      verified: true,
      saved: true,
      orderId,
      paymentId,
      amount: payment.amount,
      currency: payment.currency
    });

  } catch (error) {
    console.error("Payment verification failed:", error.message);

    return respond(res, 502, {
      error: "Payment verified or order storage encountered a problem. Please contact support."
    });
  }
};
