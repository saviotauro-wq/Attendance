const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { parseDateRange } = require('../utils/dateRange');
const { toCsv } = require('../utils/csv');

const CSV_COLUMNS = [
  { key: 'user_name', label: 'Employee' },
  { key: 'user_email', label: 'Email' },
  { key: 'clock_in_time', label: 'Start Time' },
  { key: 'clock_in_lat', label: 'Start Latitude' },
  { key: 'clock_in_lon', label: 'Start Longitude' },
  { key: 'clock_in_address', label: 'Start Location' },
  { key: 'clock_out_time', label: 'End Time' },
  { key: 'clock_out_lat', label: 'End Latitude' },
  { key: 'clock_out_lon', label: 'End Longitude' },
  { key: 'clock_out_address', label: 'End Location' },
];

const EDITABLE_TIME_FIELDS = ['clock_in_time', 'clock_out_time'];
const EDITABLE_COORD_FIELDS = ['clock_in_lat', 'clock_in_lon', 'clock_out_lat', 'clock_out_lon'];
const EDITABLE_TEXT_FIELDS = ['clock_in_address', 'clock_out_address'];

function isValidLat(v) {
  return typeof v === 'number' && v >= -90 && v <= 90;
}
function isValidLon(v) {
  return typeof v === 'number' && v >= -180 && v <= 180;
}

function validateAttendanceUpdate(body) {
  const fields = {};

  for (const key of EDITABLE_TIME_FIELDS) {
    if (body[key] === undefined) continue;
    if (body[key] === null) {
      fields[key] = null;
      continue;
    }
    if (Number.isNaN(Date.parse(body[key]))) {
      throw new Error(`"${key}" must be a valid date/time`);
    }
    fields[key] = new Date(body[key]).toISOString();
  }

  for (const key of EDITABLE_COORD_FIELDS) {
    if (body[key] === undefined) continue;
    if (body[key] === null) {
      fields[key] = null;
      continue;
    }
    const isLat = key.endsWith('_lat');
    if (typeof body[key] !== 'number' || (isLat ? !isValidLat(body[key]) : !isValidLon(body[key]))) {
      throw new Error(`"${key}" must be a valid ${isLat ? 'latitude' : 'longitude'}`);
    }
    fields[key] = body[key];
  }

  for (const key of EDITABLE_TEXT_FIELDS) {
    if (body[key] === undefined) continue;
    fields[key] = body[key] === null ? null : String(body[key]);
  }

  if (
    fields.clock_in_time &&
    fields.clock_out_time &&
    fields.clock_out_time < fields.clock_in_time
  ) {
    throw new Error('End time must be after start time');
  }

  return fields;
}

function createAdminRouter({ attendanceRepo, usersRepo }) {
  const router = express.Router();

  router.use(requireAdmin);

  router.get('/users', (req, res) => {
    res.json(usersRepo.listAll());
  });

  router.get('/attendance', (req, res) => {
    let range;
    try {
      range = parseDateRange(req.query);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    const { userId } = req.query;
    if (userId) {
      return res.json(attendanceRepo.listByUser(Number(userId), range));
    }
    res.json(attendanceRepo.listAll(range));
  });

  router.get('/attendance/export', (req, res) => {
    let range;
    try {
      range = parseDateRange(req.query);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    const { userId } = req.query;
    const records = userId
      ? attendanceRepo.listByUser(Number(userId), range)
      : attendanceRepo.listAll(range);

    const csv = toCsv(records, CSV_COLUMNS);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
    res.send(csv);
  });

  router.patch('/attendance/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = attendanceRepo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }

    let fields;
    try {
      fields = validateAttendanceUpdate(req.body || {});
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const merged = { ...existing, ...fields };
    if (merged.clock_out_time && merged.clock_out_time < merged.clock_in_time) {
      return res.status(400).json({ error: 'End time must be after start time' });
    }

    const updated = attendanceRepo.update(id, fields);
    res.json(updated);
  });

  router.delete('/attendance/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = attendanceRepo.findById(id);
    if (!existing) {
      return res.status(404).json({ error: 'Attendance record not found' });
    }
    attendanceRepo.remove(id);
    res.status(204).end();
  });

  return router;
}

module.exports = { createAdminRouter };
