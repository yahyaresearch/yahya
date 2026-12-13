// api/utils.js — Safe JSON Body Parser & Helpers for Vercel Serverless Functions

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body);
  } catch (e) {
    try {
      // In case body is URL encoded or has extra quotes
      return JSON.parse(decodeURIComponent(req.body));
    } catch (e2) {
      return {};
    }
  }
}

function cleanEnv(val, fallback = '') {
  if (!val) return fallback;
  return String(val).trim().replace(/^['"]|['"]$/g, '');
}

function timeStringToMinutes(str) {
  if (!str) return null;
  str = String(str).trim();
  const match = str.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const meridiem = match[3] ? match[3].toUpperCase() : null;
  if (meridiem === 'PM' && h < 12) h += 12;
  if (meridiem === 'AM' && h === 12) h = 0;
  return h * 60 + m;
}

function parseSlotInterval(slotStr) {
  if (!slotStr) return null;
  const parts = String(slotStr).split(/–|-/);
  if (parts.length >= 2) {
    const start = timeStringToMinutes(parts[0]);
    const end = timeStringToMinutes(parts[1]);
    if (start !== null && end !== null) return [start, end];
  }
  const single = timeStringToMinutes(slotStr);
  if (single !== null) return [single, single + 60];
  return null;
}

function intervalsOverlap(rangeA, rangeB) {
  if (!rangeA || !rangeB) return false;
  return rangeA[0] < rangeB[1] && rangeA[1] > rangeB[0];
}

// Daily recurring unavailable windows in IST (minutes from midnight):
// Night 12:00 AM - 7:00 AM, Morning 7:00 AM - 9:00 AM, Afternoon 1:00 PM - 1:30 PM, Evening 5:00 PM - 7:00 PM
const DAILY_DEFAULT_BLOCKED_RANGES = [
  [0, 420],      // 12:00 AM - 07:00 AM
  [420, 540],    // 07:00 AM - 09:00 AM
  [780, 810],    // 01:00 PM - 01:30 PM
  [1020, 1140]   // 05:00 PM - 07:00 PM
];

function getNowInIST() {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  const yyyy = ist.getUTCFullYear();
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return { dateStr: `${yyyy}-${mm}-${dd}`, minutes };
}

function isDefaultDailyBlocked(slotStr) {
  const range = parseSlotInterval(slotStr);
  if (!range) return false;
  return DAILY_DEFAULT_BLOCKED_RANGES.some(b => intervalsOverlap(range, b));
}

function isPastSlotInIST(dateStr, slotStr) {
  if (!dateStr) return false;
  const now = getNowInIST();
  if (dateStr < now.dateStr) return true;
  if (dateStr > now.dateStr) return false;
  const range = parseSlotInterval(slotStr);
  if (!range) return false;
  return range[0] <= now.minutes;
}

module.exports = {
  parseBody,
  cleanEnv,
  parseSlotInterval,
  intervalsOverlap,
  DAILY_DEFAULT_BLOCKED_RANGES,
  getNowInIST,
  isDefaultDailyBlocked,
  isPastSlotInIST
};
