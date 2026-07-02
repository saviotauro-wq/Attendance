const express = require('express');
const bcrypt = require('bcryptjs');

function createAuthRouter({ usersRepo }) {
  const router = express.Router();

  router.post('/register', async (req, res) => {
    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 characters' });
    }
    if (usersRepo.findByEmail(email)) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Self-registration always creates an employee account. Admin accounts
    // are created via the seed script, not through this public endpoint.
    const user = usersRepo.create({ name, email, passwordHash, role: 'employee' });

    req.session.userId = user.id;
    req.session.role = user.role;

    res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role });
  });

  router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const user = usersRepo.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    req.session.userId = user.id;
    req.session.role = user.role;

    res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
  });

  router.post('/logout', (req, res) => {
    req.session.destroy(() => {
      res.clearCookie('connect.sid');
      res.status(204).end();
    });
  });

  router.get('/me', (req, res) => {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    const user = usersRepo.findById(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
  });

  return router;
}

module.exports = { createAuthRouter };
