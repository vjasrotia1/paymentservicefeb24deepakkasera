const request = require('supertest');
const stripe = require('stripe');
const app = require('../src/app');

jest.mock('stripe');

const mockConstructEvent = jest.fn();
const mockCreateSession = jest.fn();

stripe.mockImplementation(() => ({
  checkout: {
    sessions: {
      create: mockCreateSession,
    },
  },
  webhooks: {
    constructEvent: mockConstructEvent,
  },
}));

describe('Payment Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = 'sk_test_mock_key';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_mock_secret';
    process.env.SUCCESS_URL = 'http://localhost:3000/payment/success';
    process.env.CANCEL_URL = 'http://localhost:3000/payment/cancel';
  });

  describe('GET /health', () => {
    it('returns ok status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  describe('POST /payment/create-link', () => {
    it('creates a payment link and returns sessionId and url', async () => {
      mockCreateSession.mockResolvedValue({
        id: 'cs_test_123',
        url: 'https://checkout.stripe.com/pay/cs_test_123',
      });

      const res = await request(app)
        .post('/payment/create-link')
        .send({
          lineItems: [{ name: 'Test Product', amount: 2000, currency: 'usd', quantity: 1 }],
        });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        sessionId: 'cs_test_123',
        url: 'https://checkout.stripe.com/pay/cs_test_123',
      });
      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'payment',
          payment_method_types: ['card'],
          success_url: 'http://localhost:3000/payment/success',
          cancel_url: 'http://localhost:3000/payment/cancel',
          line_items: [
            {
              price_data: {
                currency: 'usd',
                product_data: { name: 'Test Product' },
                unit_amount: 2000,
              },
              quantity: 1,
            },
          ],
        })
      );
    });

    it('includes customerEmail when provided', async () => {
      mockCreateSession.mockResolvedValue({ id: 'cs_test_456', url: 'https://checkout.stripe.com/pay/cs_test_456' });

      await request(app)
        .post('/payment/create-link')
        .send({
          lineItems: [{ name: 'Item', amount: 500, currency: 'usd' }],
          customerEmail: 'test@example.com',
        });

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({ customer_email: 'test@example.com' })
      );
    });

    it('includes metadata when provided', async () => {
      mockCreateSession.mockResolvedValue({ id: 'cs_test_789', url: 'https://checkout.stripe.com/pay/cs_test_789' });

      await request(app)
        .post('/payment/create-link')
        .send({
          lineItems: [{ name: 'Item', amount: 500 }],
          metadata: { orderId: 'order_42' },
        });

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({ metadata: { orderId: 'order_42' } })
      );
    });

    it('returns 400 when lineItems is missing', async () => {
      const res = await request(app).post('/payment/create-link').send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/lineItems/);
    });

    it('returns 400 when lineItems is empty', async () => {
      const res = await request(app).post('/payment/create-link').send({ lineItems: [] });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/lineItems/);
    });

    it('returns 400 when a line item is missing name', async () => {
      const res = await request(app)
        .post('/payment/create-link')
        .send({ lineItems: [{ amount: 1000 }] });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/name/);
    });

    it('returns 400 when a line item amount is not a positive integer', async () => {
      const res = await request(app)
        .post('/payment/create-link')
        .send({ lineItems: [{ name: 'Item', amount: -100 }] });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/amount/);
    });

    it('returns 400 when amount is a float', async () => {
      const res = await request(app)
        .post('/payment/create-link')
        .send({ lineItems: [{ name: 'Item', amount: 9.99 }] });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/amount/);
    });

    it('returns 502 when Stripe API fails', async () => {
      mockCreateSession.mockRejectedValue(new Error('Stripe API error'));

      const res = await request(app)
        .post('/payment/create-link')
        .send({ lineItems: [{ name: 'Item', amount: 1000 }] });

      expect(res.status).toBe(502);
      expect(res.body.error).toBe('Failed to create payment link');
      expect(res.body.details).toBeUndefined();
    });

    it('returns 500 when STRIPE_SECRET_KEY is not set', async () => {
      delete process.env.STRIPE_SECRET_KEY;
      const res = await request(app)
        .post('/payment/create-link')
        .send({ lineItems: [{ name: 'Item', amount: 1000 }] });
      expect(res.status).toBe(500);
    });
  });

  describe('POST /payment/webhook', () => {
    it('handles checkout.session.completed event', async () => {
      const event = {
        type: 'checkout.session.completed',
        data: { object: { id: 'cs_test_123' } },
      };
      mockConstructEvent.mockReturnValue(event);

      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'valid_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from(JSON.stringify(event)));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    it('handles checkout.session.expired event', async () => {
      const event = {
        type: 'checkout.session.expired',
        data: { object: { id: 'cs_test_expired' } },
      };
      mockConstructEvent.mockReturnValue(event);

      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'valid_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from(JSON.stringify(event)));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    it('handles payment_intent.payment_failed event', async () => {
      const event = {
        type: 'payment_intent.payment_failed',
        data: { object: { id: 'pi_test_failed' } },
      };
      mockConstructEvent.mockReturnValue(event);

      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'valid_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from(JSON.stringify(event)));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    it('handles unknown event types gracefully', async () => {
      const event = { type: 'some.unknown.event', data: { object: {} } };
      mockConstructEvent.mockReturnValue(event);

      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'valid_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from(JSON.stringify(event)));

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    it('returns 400 when stripe-signature header is missing', async () => {
      const res = await request(app)
        .post('/payment/webhook')
        .set('content-type', 'application/json')
        .send(Buffer.from('{}'));

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/stripe-signature/);
    });

    it('returns 400 when signature verification fails', async () => {
      mockConstructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'bad_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from('{}'));

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/verification failed/);
    });

    it('returns 500 when STRIPE_WEBHOOK_SECRET is not set', async () => {
      delete process.env.STRIPE_WEBHOOK_SECRET;
      const res = await request(app)
        .post('/payment/webhook')
        .set('stripe-signature', 'valid_sig')
        .set('content-type', 'application/json')
        .send(Buffer.from('{}'));
      expect(res.status).toBe(500);
    });
  });

  describe('GET /payment/success', () => {
    it('returns success status', async () => {
      const res = await request(app).get('/payment/success');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
    });
  });

  describe('GET /payment/cancel', () => {
    it('returns cancelled status', async () => {
      const res = await request(app).get('/payment/cancel');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('cancelled');
    });
  });
});
