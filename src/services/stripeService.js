const stripe = require('stripe');

/**
 * Creates a Stripe service instance using the provided secret key.
 * @param {string} secretKey - Stripe secret key
 * @returns {object} Stripe service methods
 */
function createStripeService(secretKey) {
  const stripeClient = stripe(secretKey);

  /**
   * Creates a Stripe Checkout Session and returns the payment URL.
   * @param {object} options
   * @param {Array<{name: string, amount: number, quantity: number, currency: string}>} options.lineItems
   * @param {string} options.successUrl - URL to redirect after successful payment
   * @param {string} options.cancelUrl - URL to redirect after cancelled payment
   * @param {string} [options.customerEmail] - Pre-fill customer email
   * @param {object} [options.metadata] - Additional metadata
   * @returns {Promise<{sessionId: string, url: string}>}
   */
  async function createPaymentLink({ lineItems, successUrl, cancelUrl, customerEmail, metadata }) {
    const sessionParams = {
      payment_method_types: ['card'],
      line_items: lineItems.map((item) => ({
        price_data: {
          currency: item.currency || 'usd',
          product_data: { name: item.name },
          unit_amount: item.amount,
        },
        quantity: item.quantity || 1,
      })),
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
    };

    if (customerEmail) {
      sessionParams.customer_email = customerEmail;
    }

    if (metadata) {
      sessionParams.metadata = metadata;
    }

    const session = await stripeClient.checkout.sessions.create(sessionParams);
    return { sessionId: session.id, url: session.url };
  }

  /**
   * Verifies and constructs a Stripe webhook event.
   * @param {Buffer|string} payload - Raw request body
   * @param {string} signature - Stripe-Signature header value
   * @param {string} webhookSecret - Stripe webhook endpoint secret
   * @returns {object} Stripe event object
   */
  function constructWebhookEvent(payload, signature, webhookSecret) {
    return stripeClient.webhooks.constructEvent(payload, signature, webhookSecret);
  }

  return { createPaymentLink, constructWebhookEvent };
}

module.exports = createStripeService;
