const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const createOrder = require("../api/create-order");
const verifyPayment = require("../api/verify-payment");

const originalEnv = {
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET
};

function setupEnvironment() {
  process.env.ALLOWED_ORIGINS = "https://truedelight.co.in";
  process.env.RAZORPAY_KEY_ID = "rzp_test_public";
  process.env.RAZORPAY_KEY_SECRET = "test_secret";
}

function makeResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: "",
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body = "") {
      this.body = body;
    },
    json() {
      return JSON.parse(this.body);
    }
  };
}

function makeRequest(body, origin = "https://truedelight.co.in") {
  return { method: "POST", headers: { origin }, body };
}

const validAddress = {
  fullName: "Test Customer",
  phone: "1234567890",
  streetAddress: "1 Test Street",
  city: "Test City",
  state: "Test State",
  postalCode: "123456"
};

test.after(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("creates a server-priced Razorpay order and sends address as order notes", async () => {
  setupEnvironment();
  const originalFetch = global.fetch;
  let razorpayRequest;
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.razorpay.com/v1/orders");
    razorpayRequest = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ id: "order_test123", amount: 24000, currency: "INR" })
    };
  };

  try {
    const response = makeResponse();
    await createOrder(
      makeRequest({ items: [{ id: "plain-tofu", quantity: 2, price: 1 }], address: validAddress }),
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().keyId, "rzp_test_public");
    assert.equal(response.json().amount, 24000);
    assert.equal(razorpayRequest.amount, 24000);
    assert.equal(razorpayRequest.notes.customer_name, "Test Customer");
    assert.equal(razorpayRequest.notes.quantity, "2");
  } finally {
    global.fetch = originalFetch;
  }
});

test("rejects unapproved origins without contacting Razorpay", async () => {
  setupEnvironment();
  const originalFetch = global.fetch;
  global.fetch = async () => {
    throw new Error("Razorpay must not be called for a blocked origin");
  };

  try {
    const response = makeResponse();
    await createOrder(makeRequest({ items: [], address: validAddress }, "https://attacker.example"), response);
    assert.equal(response.statusCode, 403);
    assert.equal(response.json().error, "Origin is not allowed.");
  } finally {
    global.fetch = originalFetch;
  }
});

test("confirms only a captured payment with a valid signature and matching amount", async () => {
  setupEnvironment();
  const originalFetch = global.fetch;
  const orderId = "order_test123";
  const paymentId = "pay_test456";
  const signature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  global.fetch = async (url) => {
    if (url.endsWith(`/orders/${orderId}`)) {
      return { ok: true, json: async () => ({ id: orderId, amount: 24000, currency: "INR" }) };
    }
    return {
      ok: true,
      json: async () => ({
        id: paymentId,
        order_id: orderId,
        amount: 24000,
        currency: "INR",
        status: "captured"
      })
    };
  };

  try {
    const response = makeResponse();
    await verifyPayment(
      makeRequest({
        items: [{ id: "plain-tofu", quantity: 2 }],
        orderId,
        paymentId,
        signature
      }),
      response
    );
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().verified, true);
    assert.equal(response.json().paymentId, paymentId);
  } finally {
    global.fetch = originalFetch;
  }
});
