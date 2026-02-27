const express = require('express');
const createStripeService = require('../services/stripeService');

const router = express.Router();

/**
 * POST /payment/create-link
 * Generates a Stripe Checkout payment link.
 *
 * Request body:
 *   lineItems: Array<{ name, amount (in cents), quantity?, currency? }>
 *   customerEmail?: string
 *   metadata?: object
 *
 * Response:
 *   { sessionId, url }
 */
router.post('/create-link', async (req, res) => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return res.status(500).json({ error: 'Stripe secret key is not configured' });
  }

  const { lineItems, customerEmail, metadata } = req.body;

  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    return res.status(400).json({ error: 'lineItems must be a non-empty array' });
  }

  for (const item of lineItems) {
    if (!item.name || typeof item.name !== 'string') {
      return res.status(400).json({ error: 'Each line item must have a name (string)' });
    }
    if (typeof item.amount !== 'number' || item.amount <= 0 || !Number.isInteger(item.amount)) {
      return res.status(400).json({ error: 'Each line item amount must be a positive integer (in cents)' });
    }
  }

  const successUrl = process.env.SUCCESS_URL || `${req.protocol}://${req.get('host')}/payment/success`;
  const cancelUrl = process.env.CANCEL_URL || `${req.protocol}://${req.get('host')}/payment/cancel`;

  try {
    const stripeService = createStripeService(secretKey);
    const result = await stripeService.createPaymentLink({
      lineItems,
      successUrl,
      cancelUrl,
      customerEmail,
      metadata,
    });
    return res.status(201).json(result);
  } catch (err) {
    console.error('Failed to create payment link:', err.message);
    return res.status(502).json({ error: 'Failed to create payment link' });
  }
});

/**
 * POST /payment/webhook
 * Handles Stripe webhook events (payment confirmations, failures, etc.).
 *
 * Headers:
 *   stripe-signature: <Stripe-Signature>
 *
 * Supported events:
 *   - checkout.session.completed
 *   - checkout.session.expired
 *   - payment_intent.payment_failed
 */
router.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(500).json({ error: 'Stripe webhook secret is not configured' });
  }

  const signature = req.headers['stripe-signature'];
  if (!signature) {
    return res.status(400).json({ error: 'Missing stripe-signature header' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return res.status(500).json({ error: 'Stripe secret key is not configured' });
  }

  let event;
  try {
    const stripeService = createStripeService(secretKey);
    event = stripeService.constructWebhookEvent(req.body, signature, webhookSecret);
  } catch (err) {
    return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      console.log(`Payment succeeded for session: ${session.id}`);
      break;
    }
    case 'checkout.session.expired': {
      const session = event.data.object;
      console.log(`Checkout session expired: ${session.id}`);
      break;
    }
    case 'payment_intent.payment_failed': {
      const paymentIntent = event.data.object;
      console.log(`Payment failed for intent: ${paymentIntent.id}`);
      break;
    }
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  return res.json({ received: true });
});

/**
 * GET /payment/success
 * Success redirect page after payment.
 */
router.get('/success', (req, res) => {
  res.json({ status: 'success', message: 'Payment completed successfully' });
});

/**
 * GET /payment/cancel
 * Cancel redirect page after payment cancellation.
 */
router.get('/cancel', (req, res) => {
  res.json({ status: 'cancelled', message: 'Payment was cancelled' });
});

module.exports = router;
