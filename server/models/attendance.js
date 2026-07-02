const EDITABLE_FIELDS = [
  'clock_in_time',
  'clock_in_lat',
  'clock_in_lon',
  'clock_in_address',
  'clock_out_time',
  'clock_out_lat',
  'clock_out_lon',
  'clock_out_address',
];

function buildDateRangeClause(from, to, paramsOut) {
  const clauses = [];
  if (from) {
    clauses.push('attendance.clock_in_time >= ?');
    paramsOut.push(from);
  }
  if (to) {
    clauses.push('attendance.clock_in_time <= ?');
    paramsOut.push(to);
  }
  return clauses;
}

function createAttendanceRepo(db) {
  const insertClockInStmt = db.prepare(
    `INSERT INTO attendance (user_id, clock_in_time, clock_in_lat, clock_in_lon, clock_in_address)
     VALUES (?, ?, ?, ?, ?)`
  );
  const findOpenForUserStmt = db.prepare(
    `SELECT * FROM attendance WHERE user_id = ? AND clock_out_time IS NULL
     ORDER BY clock_in_time DESC LIMIT 1`
  );
  const findByIdStmt = db.prepare(`SELECT * FROM attendance WHERE id = ?`);
  const findByIdWithUserStmt = db.prepare(
    `SELECT attendance.*, users.name AS user_name, users.email AS user_email
     FROM attendance JOIN users ON users.id = attendance.user_id
     WHERE attendance.id = ?`
  );
  const clockOutStmt = db.prepare(
    `UPDATE attendance
     SET clock_out_time = ?, clock_out_lat = ?, clock_out_lon = ?, clock_out_address = ?
     WHERE id = ?`
  );
  const deleteStmt = db.prepare(`DELETE FROM attendance WHERE id = ?`);

  return {
    clockIn({ userId, time, lat, lon, address }) {
      const result = insertClockInStmt.run(
        userId,
        time,
        lat ?? null,
        lon ?? null,
        address ?? null
      );
      return findByIdStmt.get(Number(result.lastInsertRowid));
    },
    findOpenForUser(userId) {
      return findOpenForUserStmt.get(userId);
    },
    clockOut({ id, time, lat, lon, address }) {
      clockOutStmt.run(time, lat ?? null, lon ?? null, address ?? null, id);
      return findByIdStmt.get(id);
    },
    findById(id) {
      return findByIdStmt.get(id);
    },
    findByIdWithUser(id) {
      return findByIdWithUserStmt.get(id);
    },
    listForUser(userId, { from, to } = {}) {
      const params = [userId];
      const clauses = buildDateRangeClause(from, to, params);
      const where = ['attendance.user_id = ?', ...clauses].join(' AND ');
      return db
        .prepare(`SELECT * FROM attendance WHERE ${where} ORDER BY clock_in_time DESC`)
        .all(...params);
    },
    listAll({ from, to } = {}) {
      const params = [];
      const clauses = buildDateRangeClause(from, to, params);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      return db
        .prepare(
          `SELECT attendance.*, users.name AS user_name, users.email AS user_email
           FROM attendance JOIN users ON users.id = attendance.user_id
           ${where}
           ORDER BY attendance.clock_in_time DESC`
        )
        .all(...params);
    },
    listByUser(userId, { from, to } = {}) {
      const params = [userId];
      const clauses = buildDateRangeClause(from, to, params);
      const where = ['attendance.user_id = ?', ...clauses].join(' AND ');
      return db
        .prepare(
          `SELECT attendance.*, users.name AS user_name, users.email AS user_email
           FROM attendance JOIN users ON users.id = attendance.user_id
           WHERE ${where}
           ORDER BY attendance.clock_in_time DESC`
        )
        .all(...params);
    },
    update(id, fields) {
      const keys = Object.keys(fields).filter((key) => EDITABLE_FIELDS.includes(key));
      if (keys.length === 0) return findByIdStmt.get(id);

      const setClause = keys.map((key) => `${key} = ?`).join(', ');
      const values = keys.map((key) => fields[key]);
      db.prepare(`UPDATE attendance SET ${setClause} WHERE id = ?`).run(...values, id);
      return findByIdStmt.get(id);
    },
    remove(id) {
      const result = deleteStmt.run(id);
      return result.changes > 0;
    },
  };
}

module.exports = { createAttendanceRepo };
