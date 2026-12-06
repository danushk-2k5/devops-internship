const express = require('express');

const app = express();
const PORT = process.env.PORT || 3003;

const orders = [
  { id: 1, userId: 1, productId: 2, quantity: 1 },
  { id: 2, userId: 2, productId: 1, quantity: 3 },
];

app.get('/orders', (req, res) => {
  res.json(orders);
});

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`order-service listening on port ${PORT}`);
});
