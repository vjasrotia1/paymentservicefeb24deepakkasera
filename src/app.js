const express = require('express');
const paymentRoutes = require('./routes/payment');

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/payment', paymentRoutes);

module.exports = app;
