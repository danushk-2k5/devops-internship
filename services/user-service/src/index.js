const express = require('express');

const app = express();
const PORT = process.env.PORT || 3001;

const users = [
  { id: 1, name: 'Asha', email: 'asha@example.com' },
  { id: 2, name: 'Ravi', email: 'ravi@example.com' },
];

app.get('/users', (req, res) => {
  res.json(users);
});

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`user-service listening on port ${PORT}`);
});
