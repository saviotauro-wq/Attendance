function createUsersRepo(db) {
  const insertStmt = db.prepare(
    `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`
  );
  const findByEmailStmt = db.prepare(`SELECT * FROM users WHERE email = ?`);
  const findByIdStmt = db.prepare(`SELECT * FROM users WHERE id = ?`);
  const listAllStmt = db.prepare(
    `SELECT id, name, email, role, created_at FROM users ORDER BY name ASC`
  );

  return {
    create({ name, email, passwordHash, role }) {
      const result = insertStmt.run(name, email, passwordHash, role);
      return findByIdStmt.get(Number(result.lastInsertRowid));
    },
    findByEmail(email) {
      return findByEmailStmt.get(email);
    },
    findById(id) {
      return findByIdStmt.get(id);
    },
    listAll() {
      return listAllStmt.all();
    },
  };
}

module.exports = { createUsersRepo };
