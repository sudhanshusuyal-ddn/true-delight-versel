const products = {
  "plain-tofu": {
    name: "Plain Tofu",
    size: "200 g",
    price: 120,
    image: "assets/plain-tofu.jpg"
  }
};

function readCart() {
  const cart = JSON.parse(localStorage.getItem("true-delight-cart") || "{}");
  if (!cart || typeof cart !== "object" || Array.isArray(cart)) {
    throw new Error("The saved cart data is invalid.");
  }
  return cart;
}

function saveCart(cart) {
  localStorage.setItem("true-delight-cart", JSON.stringify(cart));
}

function updateCartCount(cart) {
  const count = Object.values(cart).reduce((total, quantity) => total + quantity, 0);
  document.querySelectorAll(".cart-count").forEach((element) => {
    element.textContent = String(count);
  });
}

function renderCart() {
  const container = document.getElementById("cart-content");
  if (!container) return;

  const cart = readCart();
  container.replaceChildren();
  const entries = Object.entries(cart).filter(([id, quantity]) => products[id] && Number.isInteger(quantity) && quantity > 0);

  if (entries.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "cart-empty";
    emptyMessage.textContent = "Your cart is empty.";
    const shopLink = document.createElement("a");
    shopLink.className = "primary-button";
    shopLink.href = "index.html#shop";
    shopLink.textContent = "Browse products";
    container.append(emptyMessage, shopLink);
    updateCartCount({});
    return;
  }

  let total = 0;
  entries.forEach(([id, quantity]) => {
    const product = products[id];
    const itemTotal = product.price * quantity;
    total += itemTotal;

    const item = document.createElement("article");
    item.className = "cart-item";
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.name;
    const details = document.createElement("div");
    const title = document.createElement("h2");
    title.textContent = product.name;
    const description = document.createElement("p");
    description.textContent = product.size;
    const quantityControl = document.createElement("div");
    quantityControl.className = "quantity-control";
    quantityControl.setAttribute("aria-label", `${product.name} quantity`);
    const decreaseButton = document.createElement("button");
    decreaseButton.className = "quantity-step";
    decreaseButton.type = "button";
    decreaseButton.textContent = "−";
    decreaseButton.setAttribute("aria-label", `Decrease ${product.name} quantity`);
    decreaseButton.addEventListener("click", () => {
      const currentCart = readCart();
      currentCart[id] -= 1;
      if (currentCart[id] <= 0) delete currentCart[id];
      saveCart(currentCart);
      renderCart();
    });
    const quantityValue = document.createElement("output");
    quantityValue.className = "quantity-value";
    quantityValue.setAttribute("aria-live", "polite");
    quantityValue.textContent = String(quantity);
    const increaseButton = document.createElement("button");
    increaseButton.className = "quantity-step";
    increaseButton.type = "button";
    increaseButton.textContent = "+";
    increaseButton.setAttribute("aria-label", `Increase ${product.name} quantity`);
    increaseButton.addEventListener("click", () => {
      const currentCart = readCart();
      currentCart[id] += 1;
      saveCart(currentCart);
      renderCart();
    });
    quantityControl.append(decreaseButton, quantityValue, increaseButton);
    details.append(title, description, quantityControl);

    const price = document.createElement("span");
    price.className = "cart-item-price";
    price.textContent = `₹${itemTotal}`;
    item.append(image, details, price);
    container.append(item);
  });

  const totalElement = document.createElement("p");
  totalElement.className = "cart-total";
  totalElement.textContent = `Total: ₹${total}`;
  const proceedLink = document.createElement("a");
  proceedLink.className = "primary-button";
  proceedLink.href = "address.html";
  proceedLink.textContent = "Proceed to address";
  container.append(totalElement);
  container.append(proceedLink);
  updateCartCount(cart);
}

function renderCheckoutSummary() {
  const container = document.getElementById("checkout-order");
  if (!container) return;

  const cart = readCart();
  const entries = Object.entries(cart).filter(([id, quantity]) => products[id] && Number.isInteger(quantity) && quantity > 0);
  container.replaceChildren();

  if (entries.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "cart-empty";
    emptyMessage.textContent = "Your cart is empty.";
    const shopLink = document.createElement("a");
    shopLink.className = "primary-button";
    shopLink.href = "index.html#shop";
    shopLink.textContent = "Browse products";
    container.append(emptyMessage, shopLink);
    return;
  }

  let total = 0;
  entries.forEach(([id, quantity]) => {
    const product = products[id];
    const itemTotal = product.price * quantity;
    total += itemTotal;
    const row = document.createElement("div");
    row.className = "checkout-item";
    const name = document.createElement("span");
    name.textContent = `${product.name} × ${quantity}`;
    const price = document.createElement("strong");
    price.textContent = `₹${itemTotal}`;
    row.append(name, price);
    container.append(row);
  });

  const totalElement = document.createElement("p");
  totalElement.className = "cart-total";
  totalElement.textContent = `Total: ₹${total}`;
  container.append(totalElement);
}

document.querySelectorAll("[data-add-to-cart]").forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.addToCart;
    if (!products[id]) throw new Error(`Unknown product: ${id}`);
    const cart = readCart();
    const selectedQuantity = button.dataset.quantitySource
      ? Number(document.getElementById(button.dataset.quantitySource)?.textContent)
      : 1;
    if (!Number.isInteger(selectedQuantity) || selectedQuantity < 1) {
      throw new Error("Product quantity must be a positive whole number.");
    }
    cart[id] = (Number.isInteger(cart[id]) && cart[id] > 0 ? cart[id] : 0) + selectedQuantity;
    saveCart(cart);
    updateCartCount(cart);
    button.textContent = `Added ${selectedQuantity} to cart`;
    button.setAttribute("aria-live", "polite");
  });
});

document.querySelectorAll("[data-proceed-to-address]").forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.proceedToAddress;
    if (!products[id]) throw new Error(`Unknown product: ${id}`);
    const quantity = Number(document.getElementById(button.dataset.quantitySource)?.textContent);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error("Product quantity must be a positive whole number.");
    }
    const cart = readCart();
    cart[id] = quantity;
    saveCart(cart);
    window.location.href = "address.html";
  });
});

document.querySelectorAll(".quantity-control [data-quantity-change]").forEach((button) => {
  button.addEventListener("click", () => {
    const control = button.closest(".quantity-control");
    const value = control?.querySelector("[data-quantity-value]");
    if (!control || !value) throw new Error("Quantity control is missing its value.");
    const nextQuantity = Math.max(1, Number(value.textContent) + Number(button.dataset.quantityChange));
    value.textContent = String(nextQuantity);
    const decreaseButton = control.querySelector('[data-quantity-change="-1"]');
    if (decreaseButton) decreaseButton.disabled = nextQuantity === 1;
  });
});

const addressForm = document.getElementById("address-form");
addressForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const address = Object.fromEntries(new FormData(addressForm));
  localStorage.setItem("true-delight-address", JSON.stringify(address));
  window.location.href = "payment.html";
});

function renderPaymentDetails() {
  const addressContainer = document.getElementById("payment-address");
  if (addressContainer) {
    const savedAddress = localStorage.getItem("true-delight-address");
    if (!savedAddress) {
      addressContainer.textContent = "No delivery address saved.";
    } else {
      const address = JSON.parse(savedAddress);
      const lines = [
        address.fullName,
        address.phone,
        address.streetAddress,
        `${address.city}, ${address.state} ${address.postalCode}`
      ];
      addressContainer.textContent = lines.filter(Boolean).join("\n");
    }
  }

  const paymentButton = document.getElementById("razorpay-pay-button");
  paymentButton?.addEventListener("click", async () => {
    const status = document.getElementById("payment-status");
    const apiBase = String(window.TRUE_DELIGHT_API_BASE || "").replace(/\/+$/, "");
    if (!apiBase) {
      status.textContent = "Payment setup is incomplete. Connect the Vercel API endpoint before accepting payments.";
      status.hidden = false;
      return;
    }
    if (!apiBase.startsWith("https://")) {
      status.textContent = "The payment API must use a secure HTTPS address.";
      status.hidden = false;
      return;
    }

    const addressValue = localStorage.getItem("true-delight-address");
    if (!addressValue) {
      status.textContent = "Add a delivery address before continuing to payment.";
      status.hidden = false;
      return;
    }

    paymentButton.disabled = true;
    status.textContent = "Starting secure payment…";
    status.hidden = false;

    try {
      const address = JSON.parse(addressValue);
      const items = Object.entries(readCart()).map(([id, quantity]) => ({ id, quantity }));
      if (items.length === 0) throw new Error("Your cart is empty.");

      const orderResponse = await fetch(`${apiBase}/api/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, address })
      });
      const orderData = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(orderData.error || "Could not start payment.");

      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = resolve;
          script.onerror = () => reject(new Error("Could not load Razorpay Checkout."));
          document.head.append(script);
        });
      }

      const checkout = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "True Delight",
        description: "Fresh Plain Tofu",
        order_id: orderData.orderId,
        prefill: { name: address.fullName, contact: address.phone },
        theme: { color: "#17382c" },
        handler: async (paymentResponse) => {
          status.textContent = "Verifying your payment…";
          try {
            const verificationResponse = await fetch(`${apiBase}/api/verify-payment`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                items,
                orderId: paymentResponse.razorpay_order_id,
                paymentId: paymentResponse.razorpay_payment_id,
                signature: paymentResponse.razorpay_signature
              })
            });
            const verification = await verificationResponse.json();
            if (!verificationResponse.ok || verification.verified !== true) {
              throw new Error(verification.error || "Payment could not be verified.");
            }

            localStorage.setItem("true-delight-payment", JSON.stringify(verification));
            status.textContent = `Payment verified and order saved to True Delight. Payment ID: ${verification.paymentId}`;
            paymentButton.textContent = "Payment complete";
          } catch (error) {
            status.textContent = `${error.message} Do not retry until you confirm the payment status with support.`;
          } finally {
            paymentButton.disabled = false;
          }
        },
        modal: {
          ondismiss: () => {
            status.textContent = "Payment was not completed.";
            paymentButton.disabled = false;
          }
        }
      });
      checkout.on("payment.failed", (failure) => {
        status.textContent = failure.error?.description || "Payment failed. Please try again.";
        paymentButton.disabled = false;
      });
      checkout.open();
      status.textContent = "Complete payment in the secure Razorpay window.";
    } catch (error) {
      status.textContent = error.message || "Unable to start payment. Please try again.";
      paymentButton.disabled = false;
    }
  });
}

updateCartCount(readCart());
renderCart();
renderCheckoutSummary();
renderPaymentDetails();
