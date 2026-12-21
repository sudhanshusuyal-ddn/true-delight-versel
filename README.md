# True Delight website

## Razorpay and Vercel setup

The storefront remains on GitHub Pages. Razorpay order creation and payment
verification run as Vercel Functions in `api/`; the Razorpay secret is only
used by those server-side functions.

1. Import this repository into Vercel as a project with the repository root as
   its root directory. No build command or output directory is required.
2. In Vercel project settings, add these environment variables for the
   deployment environment:
   - `RAZORPAY_KEY_ID`: the Key ID from Razorpay Dashboard (Test Mode first).
   - `RAZORPAY_KEY_SECRET`: the matching Key Secret. Keep this secret in
     Vercel only; never put it in website code or GitHub.
   - `ALLOWED_ORIGINS`: `https://truedelight.co.in` (add any other exact
     storefront origins as comma-separated values).
3. Deploy the Vercel project and copy its deployment origin, for example
   `https://your-project.vercel.app`.
4. Set `window.TRUE_DELIGHT_API_BASE` in `payment-config.js` to that origin,
   commit and push the change. GitHub Pages then serves the frontend, which
   calls the Vercel API.
5. Test using Razorpay Test Mode and confirm captured test payments before
   changing Vercel's Razorpay environment variables to Live Mode keys.

The API calculates prices from its own product catalog, creates Razorpay orders
with the delivery address in the order notes, and verifies the checkout
signature and captured payment with Razorpay before confirming success. The
customer address is sent to Razorpay for order fulfillment; it is not emailed
or stored in a separate True Delight order database. Enable payment methods in
the Razorpay Dashboard; the Checkout modal only offers methods enabled for the
merchant account. Razorpay payment status must be configured for automatic
capture.

Run the API unit tests with `node --test`.