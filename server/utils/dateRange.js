function parseDateRange(query) {
  const { from, to } = query || {};
  const result = {};

  if (from !== undefined) {
    if (Number.isNaN(Date.parse(from))) {
      throw new Error('"from" must be a valid date');
    }
    result.from = new Date(from).toISOString();
  }

  if (to !== undefined) {
    if (Number.isNaN(Date.parse(to))) {
      throw new Error('"to" must be a valid date');
    }
    result.to = new Date(to).toISOString();
  }

  if (result.from && result.to && result.from > result.to) {
    throw new Error('"from" must be before "to"');
  }

  return result;
}

module.exports = { parseDateRange };
