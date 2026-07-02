const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { parseDateRange } = require('../utils/dateRange');
const { toCsv } = require('../utils/csv');

const CSV_COLUMNS = [
  { key: 'clock_in_time', label: 'Start Time' },
  { key: 'clock_in_lat', label: 'Start Latitude' },
  { key: 'clock_in_lon', label: 'Start Longitude' },
  { key: 'clock_in_address', label: 'Start Location' },
  { key: 'clock_out_time', label: 'End Time' },
  { key: 'clock_out_lat', label: 'End Latitude' },
  { key: 'clock_out_lon', label: 'End Longitude' },
  { key: 'clock_out_address', label: 'End Location' },
];

function isValidCoord(lat, lon) {
  if (lat === undefined && lon === undefined) return true;
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function createAttendanceRouter({ attendanceRepo }) {
  const router = express.Router();

  router.use(requireAuth);

  router.post('/clock-in', (req, res) => {
    const userId = req.session.userId;
    const { lat, lon, address } = req.body || {};

    if (!isValidCoord(lat, lon)) {
      return res.status(400).json({ error: 'lat/lon must be valid numbers' });
    }

    const open = attendanceRepo.findOpenForUser(userId);
    if (open) {
      return res.status(409).json({ error: 'Already clocked in', record: open });
    }

    const record = attendanceRepo.clockIn({
      userId,
      time: new Date().toISOString(),
      lat,
      lon,
      address,
    });

    res.status(201).json(record);
  });

  router.post('/clock-out', (req, res) => {
    const userId = req.session.userId;
    const { lat, lon, address } = req.body || {};

    if (!isValidCoord(lat, lon)) {
      return res.status(400).json({ error: 'lat/lon must be valid numbers' });
    }

    const open = attendanceRepo.findOpenForUser(userId);
    if (!open) {
      return res.status(409).json({ error: 'Not currently clocked in' });
    }

    const record = attendanceRepo.clockOut({
      id: open.id,
      time: new Date().toISOString(),
      lat,
      lon,
      address,
    });

    res.json(record);
  });

  router.get('/status', (req, res) => {
    const open = attendanceRepo.findOpenForUser(req.session.userId);
    res.json({ clockedIn: Boolean(open), record: open || null });
  });

  router.get('/me', (req, res) => {
    let range;
    try {
      range = parseDateRange(req.query);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    res.json(attendanceRepo.listForUser(req.session.userId, range));
  });

  router.get('/me/export', (req, res) => {
    let range;
    try {
      range = parseDateRange(req.query);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    const records = attendanceRepo.listForUser(req.session.userId, range);
    const csv = toCsv(records, CSV_COLUMNS);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="my-attendance.csv"');
    res.send(csv);
  });

  return router;
}

module.exports = { createAttendanceRouter };
