const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// ==========================================
// DATA STORAGE ARCHITECTURE
// ==========================================
// 1. Exp2/bookings.json: Read-Only baseline source. NEVER modified by Exp 3.
// 2. Exp3/bookings.json: Stores new reservations created in Exp 3 and altered copies of Exp 2 reservations.
// 3. Exp3/altered_bookings.json: Stores dynamic custom properties and field values mapped by reqId.
const EXP2_FILE = path.resolve(__dirname, '../Exp2/bookings.json');
const EXP3_FILE = path.join(__dirname, 'bookings.json');
const ALTERED_FILE = path.join(__dirname, 'altered_bookings.json');

// Ensure Exp 3 JSON storage files exist with valid JSON
if (!fs.existsSync(EXP3_FILE)) {
  fs.writeFileSync(EXP3_FILE, '[]', 'utf8');
}
if (!fs.existsSync(ALTERED_FILE)) {
  fs.writeFileSync(ALTERED_FILE, '[]', 'utf8');
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// Standard Core Fields list (these belong to core reservation model)
const CORE_FIELDS = [
  'reqId',
  'id',
  'name',
  'phone',
  'date',
  'day',
  'hallWidth',
  'hallLength',
  'hallDimension',
  'tables',
  'chairs',
  'totalChairs',
  'totals',
  'tableType',
  'shapeFilter',
  'layoutStyle',
  'floorLevel',
  'tableStates',
  'status',
  'createdAt',
  'updatedAt',
  'isAltered',
  'alterationLog',
  'lastAlteredAt',
  'isCreatedInExp3',
  'source',
  'origin',
  'removedCustomFields'
];

// ==========================================
// SAFE JSON I/O HELPERS
// ==========================================

// Helper: Read baseline JSON from Exp 2 file (READ-ONLY BASELINE - NEVER MODIFIED BY EXP 3)
function readExp2Bookings() {
  try {
    if (!fs.existsSync(EXP2_FILE)) {
      return [];
    }
    const content = fs.readFileSync(EXP2_FILE, 'utf8').trim();
    if (!content) return [];
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading Exp 2 bookings.json:', err);
    return [];
  }
}

// Helper: Read core bookings from Exp 3 file (New creations and altered Exp 2 copies)
function readExp3Bookings() {
  try {
    if (!fs.existsSync(EXP3_FILE)) {
      fs.writeFileSync(EXP3_FILE, '[]', 'utf8');
      return [];
    }
    const content = fs.readFileSync(EXP3_FILE, 'utf8').trim();
    if (!content) return [];
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading Exp 3 bookings.json:', err);
    return [];
  }
}

// Helper: Write core bookings into Exp 3 bookings.json
function writeExp3Bookings(data) {
  try {
    const safeData = Array.isArray(data) ? data : [];
    fs.writeFileSync(EXP3_FILE, JSON.stringify(safeData, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing to Exp 3 bookings.json:', err);
    return false;
  }
}

// Helper: Read dynamic custom properties from Exp 3 altered_bookings.json
function readAlteredBookings() {
  try {
    if (!fs.existsSync(ALTERED_FILE)) {
      fs.writeFileSync(ALTERED_FILE, '[]', 'utf8');
      return [];
    }
    const content = fs.readFileSync(ALTERED_FILE, 'utf8').trim();
    if (!content) return [];
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading Exp 3 altered_bookings.json:', err);
    return [];
  }
}

// Helper: Write dynamic custom properties into Exp 3 altered_bookings.json
function writeAlteredBookings(data) {
  try {
    const safeData = Array.isArray(data) ? data : [];
    fs.writeFileSync(ALTERED_FILE, JSON.stringify(safeData, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing to Exp 3 altered_bookings.json:', err);
    return false;
  }
}

// ==========================================
// MERGE & RETRIEVAL LOGIC
// ==========================================

/**
 * Merges Exp2 baseline, Exp3 core records, and Exp3 custom properties.
 * Priority:
 * 1. Exp2 records are read as baseline.
 * 2. If a record has an altered version in Exp3, Exp3 version takes priority.
 * 3. Records created directly in Exp3 are included.
 * 4. Custom properties from altered_bookings.json are merged by reqId.
 * 5. Seating capacity is calculated: totalChairs = tables * chairs.
 */
function getMergedBookings() {
  const exp2List = readExp2Bookings();
  const exp3List = readExp3Bookings();
  const alteredList = readAlteredBookings();

  const map = new Map();

  // 1. Base from Exp 2 (read-only baseline)
  exp2List.forEach(b => {
    const tables = Number(b.tables) || 0;
    const chairs = Number(b.chairs) || 0;
    const totalChairs = tables * chairs;
    map.set(b.reqId, {
      ...b,
      tables,
      chairs,
      totalChairs,
      totals: {
        chairsPerTable: chairs,
        tables: tables,
        totalChairs: totalChairs
      },
      isAltered: false,
      isCreatedInExp3: false,
      source: 'Exp2 (Baseline)',
      origin: 'Exp2'
    });
  });

  // 2. Overlay / Add from Exp 3 (altered copies or new Exp 3 creations)
  exp3List.forEach(b => {
    const isFromExp2 = exp2List.some(x => x.reqId === b.reqId);
    const tables = Number(b.tables) || 0;
    const chairs = Number(b.chairs) || 0;
    const totalChairs = tables * chairs;
    map.set(b.reqId, {
      ...b,
      tables,
      chairs,
      totalChairs,
      totals: {
        chairsPerTable: chairs,
        tables: tables,
        totalChairs: totalChairs
      },
      isAltered: isFromExp2 ? true : (b.isAltered !== undefined ? b.isAltered : false),
      isCreatedInExp3: !isFromExp2,
      source: isFromExp2 ? 'Exp3 (Altered)' : 'Exp3 (Created)',
      origin: isFromExp2 ? 'Exp2' : 'Exp3'
    });
  });

  // 3. Merge custom dynamic properties from altered_bookings.json
  const merged = Array.from(map.values()).map(booking => {
    const customEntry = alteredList.find(a => a.reqId === booking.reqId || (a.id && String(a.id) === String(booking.id)));
    if (customEntry) {
      const customProps = {};
      Object.keys(customEntry).forEach(k => {
        if (!CORE_FIELDS.includes(k) && k !== 'reqId' && k !== 'id') {
          customProps[k] = customEntry[k];
        }
      });
      return { ...booking, ...customProps };
    }
    return booking;
  });

  return merged;
}

// Generate unique reqId that does not collide across Exp2 and Exp3
function generateNextReqId() {
  const exp2List = readExp2Bookings();
  const exp3List = readExp3Bookings();
  const allIds = [...exp2List, ...exp3List].map(b => b.reqId).filter(Boolean);

  let maxNum = 1000;
  allIds.forEach(id => {
    const match = String(id).match(/^REQ-(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  });

  let nextId = `REQ-${maxNum + 1}`;
  while (allIds.includes(nextId)) {
    maxNum++;
    nextId = `REQ-${maxNum + 1}`;
  }
  return nextId;
}

// Helper: Extract any non-core custom fields from request payload
function extractCustomFields(body) {
  const custom = {};
  if (!body || typeof body !== 'object') return custom;
  Object.keys(body).forEach(k => {
    if (!CORE_FIELDS.includes(k) && k !== 'reqId' && k !== 'id') {
      custom[k] = body[k];
    }
  });
  return custom;
}

// Helper: Save or update custom properties in altered_bookings.json for a reqId
function saveCustomProperties(reqId, customFields) {
  if (!reqId || !customFields || typeof customFields !== 'object') return;
  const keys = Object.keys(customFields);
  if (keys.length === 0) return;

  let alteredList = readAlteredBookings();
  const existingIdx = alteredList.findIndex(a => a.reqId === reqId);

  if (existingIdx > -1) {
    alteredList[existingIdx] = {
      ...alteredList[existingIdx],
      ...customFields,
      reqId
    };
  } else {
    alteredList.push({
      reqId,
      ...customFields
    });
  }

  // Clean up entries that have no custom properties
  alteredList = alteredList.filter(entry => {
    return Object.keys(entry).some(k => k !== 'reqId' && k !== 'id');
  });

  writeAlteredBookings(alteredList);
}

// Helper: Generate default table layout states if not supplied
function generateDefaultTableStates(tableCount, chairsPerTable, shapeFilter = 'mixed') {
  const shapes = ['rectangle', 'round', 'square'];
  const tables = [];
  for (let i = 0; i < tableCount; i++) {
    const shape = shapeFilter === 'mixed' ? shapes[i % shapes.length] : shapeFilter;
    tables.push({
      id: i + 1,
      shape,
      chairs: chairsPerTable,
      status: 'available'
    });
  }
  return tables;
}

// Helper: Validation
function getLocalTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function validateBookingData(body, isUpdate = false) {
  const { phone, date, hallWidth, hallLength } = body;
  const name = body.name !== undefined ? body.name : body.customerName;
  const tables = body.tables !== undefined ? body.tables : body.tableCount;
  const chairs = body.chairs !== undefined ? body.chairs : body.chairsPerTable;

  if (name !== undefined) {
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      throw new Error('Customer name must be at least 2 characters long.');
    }
  } else if (!isUpdate) {
    throw new Error('Customer name is required.');
  }

  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    if (!/^\d{10}$/.test(cleanPhone)) {
      throw new Error('Invalid phone number: Phone must be exactly 10 digits (digits only, e.g. 9876543210).');
    }
  } else if (!isUpdate) {
    throw new Error('Phone number is required.');
  }

  if (date !== undefined) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Valid event date (YYYY-MM-DD) is required.');
    const todayStr = getLocalTodayDateString();
    if (date < todayStr) {
      throw new Error(`Registration date error: Cannot set a past date (${date}). Select today (${todayStr}) or a future date.`);
    }
  } else if (!isUpdate) {
    throw new Error('Event date is required.');
  }

  if (hallWidth !== undefined) {
    const w = parseFloat(hallWidth);
    if (isNaN(w) || w <= 0) throw new Error('Hall width must be a positive number.');
  } else if (!isUpdate) {
    throw new Error('Hall width is required.');
  }

  if (hallLength !== undefined) {
    const l = parseFloat(hallLength);
    if (isNaN(l) || l <= 0) throw new Error('Hall length must be a positive number.');
  } else if (!isUpdate) {
    throw new Error('Hall length is required.');
  }

  if (tables !== undefined) {
    const t = parseInt(tables, 10);
    if (isNaN(t) || t < 1) throw new Error('Number of tables must be at least 1.');
  } else if (!isUpdate) {
    throw new Error('Number of tables is required.');
  }

  if (chairs !== undefined) {
    const c = parseInt(chairs, 10);
    if (isNaN(c) || c < 1) throw new Error('Chairs per table must be at least 1.');
  } else if (!isUpdate) {
    throw new Error('Chairs per table is required.');
  }
}

// ==========================================
// ROUTES: STATIC & INFORMATIONAL
// ==========================================

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Explicit routes to serve JSON files
app.get(['/bookings.json', '/api/exp3-json'], (req, res) => {
  res.sendFile(EXP3_FILE);
});

app.get(['/altered_bookings.json', '/api/altered-json'], (req, res) => {
  res.sendFile(ALTERED_FILE);
});

// Server status & experiment info
app.get('/api/status', (req, res) => {
  const exp2List = readExp2Bookings();
  const exp3List = readExp3Bookings();
  const alteredList = readAlteredBookings();
  const merged = getMergedBookings();

  res.json({
    experiment: 'Exp 3: Dining Hall Reservation System (CRUD + Dynamic Properties & Schema Alteration)',
    server: 'Express.js',
    status: 'online',
    port: PORT,
    sourceBaseline: 'Exp2/bookings.json (Read-Only Baseline)',
    exp3Storage: 'Exp3/bookings.json (Altered & New Bookings)',
    alteredPropertiesStorage: 'Exp3/altered_bookings.json (Custom Fields)',
    totalExp2Bookings: exp2List.length,
    totalExp3Bookings: exp3List.length,
    totalCustomPropertyEntries: alteredList.length,
    totalMergedBookings: merged.length,
    features: [
      'Exp 2 bookings.json is read-only and never modified',
      'Full CREATE functionality for new reservations in Exp3/bookings.json',
      'Full READ & search merging Exp 2, Exp 3, and altered_bookings.json',
      'Full UPDATE saving core fields in Exp 3 and custom fields in altered_bookings.json',
      'Full DELETE reverting altered Exp 2 records and removing Exp 3-created records',
      'Dynamic custom properties stored separately in altered_bookings.json',
      'Alter Schema (Add/Delete columns for one or all records)',
      'Preserved 5-point alteration system and dining hall layout visualization'
    ]
  });
});

// ==========================================
// ROUTES: READ (GET)
// ==========================================

// GET all bookings (merged: Exp 2 baseline + Exp 3 creations/alterations + custom properties)
app.get(['/bookings', '/api/bookings'], (req, res) => {
  const merged = getMergedBookings();
  res.json({
    success: true,
    count: merged.length,
    bookings: merged
  });
});

// Reference project compatibility: GET /api/customers
app.get('/api/customers', (req, res) => {
  const merged = getMergedBookings();
  res.json(merged);
});

// GET all Exp 2 source baseline bookings for selector dropdown
app.get('/api/exp2-bookings', (req, res) => {
  const exp2List = readExp2Bookings();
  const exp3List = readExp3Bookings();
  const alteredList = readAlteredBookings();

  const formatted = exp2List.map(b => {
    const altered = exp3List.find(a => a.reqId === b.reqId);
    const hasCustom = alteredList.some(a => a.reqId === b.reqId && Object.keys(a).some(k => k !== 'reqId' && k !== 'id'));
    return {
      ...b,
      isAltered: !!altered,
      hasExp3AlteredCopy: !!altered,
      hasCustomProperties: hasCustom
    };
  });

  res.json({ success: true, count: formatted.length, bookings: formatted });
});

// GET latest booking
app.get(['/latest', '/api/latest'], (req, res) => {
  const merged = getMergedBookings();
  const latest = merged.length > 0 ? merged[merged.length - 1] : null;
  res.json({ success: true, booking: latest });
});

// GET single booking by reqId (or id)
app.get(['/bookings/:reqId', '/api/bookings/:reqId'], (req, res) => {
  const { reqId } = req.params;
  const merged = getMergedBookings();
  const found = merged.find(b => b.reqId === reqId || String(b.id) === String(reqId));

  if (!found) {
    return res.status(404).json({
      success: false,
      error: `Reservation "${reqId}" not found in Exp 3 or Exp 2 baseline.`
    });
  }

  res.json({
    success: true,
    booking: found,
    source: found.source,
    isAltered: found.isAltered,
    isCreatedInExp3: found.isCreatedInExp3
  });
});

// Reference project compatibility: GET /api/customers/:id
app.get('/api/customers/:id', (req, res) => {
  const { id } = req.params;
  const merged = getMergedBookings();
  const found = merged.find(b => b.reqId === id || String(b.id) === String(id));

  if (!found) {
    return res.status(404).json({ error: 'Customer not found' });
  }

  res.json(found);
});

// ==========================================
// ROUTES: CREATE (POST)
// ==========================================

// POST: Create a new reservation directly in Exp 3
// Saves core reservation in Exp3/bookings.json and custom properties in Exp3/altered_bookings.json
app.post(['/api/book', '/book', '/api/bookings'], (req, res) => {
  try {
    validateBookingData(req.body, false);

    const {
      name,
      phone,
      date,
      day,
      hallWidth,
      hallLength,
      tables,
      chairs,
      tableType,
      shapeFilter,
      layoutStyle,
      floorLevel,
      tableStates,
      status
    } = req.body;

    const width = parseFloat(hallWidth);
    const length = parseFloat(hallLength);
    const numTables = parseInt(tables, 10);
    const numChairs = parseInt(chairs, 10);
    const totalChairs = numTables * numChairs;

    // Generate unique Request ID
    const reqId = generateNextReqId();
    const id = Date.now();
    const nowIso = new Date().toISOString();

    // Calculate auto day if not provided
    let eventDay = day;
    if (!eventDay && date) {
      const parts = date.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        eventDay = days[d.getDay()];
      }
    }

    const newBooking = {
      reqId,
      id,
      name: name.trim(),
      phone: String(phone).trim(),
      date,
      day: eventDay || 'Saturday',
      hallDimension: `${width}m × ${length}m`,
      hallWidth: width,
      hallLength: length,
      tables: numTables,
      chairs: numChairs,
      totalChairs,
      totals: {
        chairsPerTable: numChairs,
        tables: numTables,
        totalChairs: totalChairs
      },
      tableType: tableType || 'auto',
      shapeFilter: shapeFilter || 'mixed',
      layoutStyle: layoutStyle || 'standard',
      floorLevel: floorLevel || 'Floor 1',
      tableStates: Array.isArray(tableStates) && tableStates.length === numTables
        ? tableStates
        : generateDefaultTableStates(numTables, numChairs, shapeFilter || 'mixed'),
      status: status || 'confirmed',
      createdAt: nowIso,
      updatedAt: nowIso,
      isAltered: false,
      isCreatedInExp3: true
    };

    // Save core record in Exp3/bookings.json (Exp 2 is untouched!)
    const exp3List = readExp3Bookings();
    exp3List.push(newBooking);
    writeExp3Bookings(exp3List);

    // Save dynamic custom properties in Exp3/altered_bookings.json if provided
    const customFields = extractCustomFields(req.body);
    if (Object.keys(customFields).length > 0) {
      saveCustomProperties(reqId, customFields);
      Object.assign(newBooking, customFields);
    }

    res.status(201).json({
      success: true,
      message: `Reservation ${reqId} created successfully in Exp 3 bookings.json (Exp 2 baseline untouched).`,
      booking: newBooking
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// Reference project compatibility: POST /api/customers
app.post('/api/customers', (req, res) => {
  try {
    const {
      customerName,
      name,
      hallLength,
      hallWidth,
      tableCount,
      tables,
      chairsPerTable,
      chairs,
      phone,
      date,
      day
    } = req.body;

    const finalName = customerName || name;
    const finalLength = hallLength || req.body.length || 20;
    const finalWidth = hallWidth || req.body.width || 18;
    const finalTables = tableCount || tables || 6;
    const finalChairs = chairsPerTable || chairs || 4;

    const payload = {
      ...req.body,
      name: finalName,
      hallLength: finalLength,
      hallWidth: finalWidth,
      tables: finalTables,
      chairs: finalChairs,
      phone: phone || '9800000000',
      date: date || getLocalTodayDateString(),
      day: day || 'Saturday'
    };

    validateBookingData(payload, false);

    const width = parseFloat(finalWidth);
    const length = parseFloat(finalLength);
    const numTables = parseInt(finalTables, 10);
    const numChairs = parseInt(finalChairs, 10);
    const totalChairs = numTables * numChairs;

    const reqId = generateNextReqId();
    const id = 'LAYOUT-' + Date.now().toString();
    const nowIso = new Date().toISOString();

    const newBooking = {
      reqId,
      id,
      name: finalName.trim(),
      customerName: finalName.trim(),
      phone: payload.phone,
      date: payload.date,
      day: payload.day,
      hallDimension: `${width}m × ${length}m`,
      hallWidth: width,
      hallLength: length,
      tables: numTables,
      chairs: numChairs,
      tableCount: numTables,
      chairsPerTable: numChairs,
      totalChairs,
      totals: {
        chairsPerTable: numChairs,
        tables: numTables,
        totalChairs: totalChairs
      },
      tableType: req.body.tableType || 'auto',
      shapeFilter: req.body.shapeFilter || 'mixed',
      layoutStyle: req.body.layoutStyle || 'standard',
      floorLevel: req.body.floorLevel || 'Floor 1',
      tableStates: generateDefaultTableStates(numTables, numChairs, req.body.shapeFilter || 'mixed'),
      status: 'confirmed',
      createdAt: nowIso,
      updatedAt: nowIso,
      generatedAt: nowIso,
      isAltered: false,
      isCreatedInExp3: true
    };

    const exp3List = readExp3Bookings();
    exp3List.push(newBooking);
    writeExp3Bookings(exp3List);

    const customFields = extractCustomFields(req.body);
    delete customFields.customerName;
    delete customFields.tableCount;
    delete customFields.chairsPerTable;

    if (Object.keys(customFields).length > 0) {
      saveCustomProperties(reqId, customFields);
      Object.assign(newBooking, customFields);
    }

    res.status(201).json(newBooking);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Helper: Delete specific custom properties from altered_bookings.json for a reqId
function deleteCustomProperties(reqId, keysToRemove) {
  if (!reqId || !Array.isArray(keysToRemove) || keysToRemove.length === 0) return;

  let alteredList = readAlteredBookings();
  const idx = alteredList.findIndex(a => a.reqId === reqId);
  if (idx === -1) return;

  keysToRemove.forEach(k => {
    if (k && !CORE_FIELDS.includes(k) && k !== 'reqId' && k !== 'id') {
      delete alteredList[idx][k];
    }
  });

  // Clean up entries that have no custom properties left
  alteredList = alteredList.filter(entry => {
    return Object.keys(entry).some(k => k !== 'reqId' && k !== 'id');
  });

  writeAlteredBookings(alteredList);
}

// ==========================================
// ROUTES: UPDATE (PUT & POST /update)
// ==========================================

function handleUpdateReservation(req, res) {
  try {
    const reqId = req.params.reqId || req.params.id || (req.body && req.body.reqId);
    if (!reqId) {
      return res.status(400).json({ success: false, error: 'Request ID (reqId) is required for update.' });
    }
    validateBookingData(req.body || {}, true);

    const exp2List = readExp2Bookings();
    let exp3List = readExp3Bookings();

    // Locate target record: check Exp3 first, then Exp2
    let exp3Idx = exp3List.findIndex(b => b.reqId === reqId || String(b.id) === String(reqId));
    let targetBooking = null;

    if (exp3Idx !== -1) {
      targetBooking = { ...exp3List[exp3Idx] };
    } else {
      const fromExp2 = exp2List.find(b => b.reqId === reqId || String(b.id) === String(reqId));
      if (!fromExp2) {
        return res.status(404).json({ success: false, error: `Reservation "${reqId}" not found in Exp 3 or Exp 2 baseline.` });
      }
      // Clone from Exp 2 into Exp 3
      targetBooking = JSON.parse(JSON.stringify(fromExp2));
      exp3Idx = exp3List.length;
      exp3List.push(targetBooking);
    }

    const {
      name,
      customerName,
      phone,
      date,
      day,
      hallWidth,
      hallLength,
      tables,
      tableCount,
      chairs,
      chairsPerTable,
      tableType,
      shapeFilter,
      layoutStyle,
      floorLevel,
      tableStates,
      status,
      removedCustomFields
    } = req.body || {};

    const finalName = name !== undefined ? name : customerName;
    if (finalName !== undefined) targetBooking.name = finalName.trim();
    if (phone !== undefined) targetBooking.phone = String(phone).trim();
    if (date !== undefined) targetBooking.date = date;
    if (day !== undefined) targetBooking.day = day;

    if (hallWidth !== undefined) targetBooking.hallWidth = parseFloat(hallWidth);
    if (hallLength !== undefined) targetBooking.hallLength = parseFloat(hallLength);
    if (targetBooking.hallWidth && targetBooking.hallLength) {
      targetBooking.hallDimension = `${targetBooking.hallWidth}m × ${targetBooking.hallLength}m`;
    }

    const finalTables = tables !== undefined ? tables : tableCount;
    if (finalTables !== undefined) targetBooking.tables = parseInt(finalTables, 10);

    const finalChairs = chairs !== undefined ? chairs : chairsPerTable;
    if (finalChairs !== undefined) targetBooking.chairs = parseInt(finalChairs, 10);

    // Recalculate seating capacity
    const numTables = targetBooking.tables || 0;
    const numChairs = targetBooking.chairs || 0;
    const totalChairs = numTables * numChairs;
    targetBooking.totalChairs = totalChairs;
    targetBooking.totals = {
      chairsPerTable: numChairs,
      tables: numTables,
      totalChairs: totalChairs
    };

    if (tableType !== undefined) targetBooking.tableType = tableType;
    if (shapeFilter !== undefined) targetBooking.shapeFilter = shapeFilter;
    if (layoutStyle !== undefined) targetBooking.layoutStyle = layoutStyle;
    if (floorLevel !== undefined) targetBooking.floorLevel = floorLevel;
    if (tableStates !== undefined) targetBooking.tableStates = tableStates;
    if (status !== undefined) targetBooking.status = status;

    // Preserve original ID & creation timestamp, update modified timestamp
    targetBooking.updatedAt = new Date().toISOString();
    targetBooking.isAltered = true;

    // Save core changes into Exp3/bookings.json (Exp 2 is NOT touched!)
    exp3List[exp3Idx] = targetBooking;
    writeExp3Bookings(exp3List);

    // Remove explicitly deleted custom properties if requested by UI
    if (Array.isArray(removedCustomFields) && removedCustomFields.length > 0) {
      deleteCustomProperties(targetBooking.reqId, removedCustomFields);
    }

    // Save custom properties into Exp3/altered_bookings.json
    const customFields = extractCustomFields(req.body);
    delete customFields.customerName;
    delete customFields.tableCount;
    delete customFields.chairsPerTable;

    if (Object.keys(customFields).length > 0) {
      saveCustomProperties(targetBooking.reqId, customFields);
      Object.assign(targetBooking, customFields);
    }

    // Re-attach any remaining custom properties from altered_bookings.json
    const alteredEntry = readAlteredBookings().find(a => a.reqId === targetBooking.reqId);
    if (alteredEntry) {
      Object.keys(alteredEntry).forEach(k => {
        if (!CORE_FIELDS.includes(k) && k !== 'reqId' && k !== 'id') {
          targetBooking[k] = alteredEntry[k];
        }
      });
    }

    res.json({
      success: true,
      message: `Reservation ${targetBooking.reqId} updated successfully in Exp 3 bookings.json (Exp 2 baseline remains untouched).`,
      savedIn: 'Exp3/bookings.json',
      booking: targetBooking
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
}

// PUT /api/bookings/:reqId or PUT /update/:reqId
// Updates core fields in Exp3/bookings.json and custom properties in Exp3/altered_bookings.json
// Exp2 baseline is strictly UNTOUCHED!
app.put(['/update/:reqId', '/api/bookings/:reqId', '/api/customers/:id'], handleUpdateReservation);

// POST /update fallback for HTML forms
app.post('/update', handleUpdateReservation);

// ==========================================
// ROUTES: 5-POINT ALTERATION (PATCH)
// ==========================================

function handleAlterReservation(req, res) {
  try {
    const reqId = req.params.reqId || (req.body && req.body.reqId);
    if (!reqId) {
      return res.status(400).json({ success: false, error: 'Request ID (reqId) is required to alter reservation.' });
    }
    validateBookingData(req.body || {}, true);

    const exp2List = readExp2Bookings();
    let exp3List = readExp3Bookings();

    let targetBooking = exp3List.find(b => b.reqId === reqId);
    let isExistingInExp3 = !!targetBooking;

    if (!targetBooking) {
      const exp2Original = exp2List.find(b => b.reqId === reqId);
      if (!exp2Original) {
        return res.status(404).json({ success: false, error: `Reservation "${reqId}" not found in Exp 2 or Exp 3.` });
      }
      targetBooking = JSON.parse(JSON.stringify(exp2Original));
    } else {
      targetBooking = JSON.parse(JSON.stringify(targetBooking));
    }

    const b = targetBooking;
    const changesMade = [];

    // Change 1: Alter Phone Number
    if (req.body.phone !== undefined && String(req.body.phone).trim() !== b.phone) {
      const oldPhone = b.phone;
      b.phone = String(req.body.phone).trim();
      changesMade.push(`Change 1 [Phone]: Updated phone from ${oldPhone} to ${b.phone}`);
    }

    // Change 2: Alter Customer Name
    if (req.body.name !== undefined && req.body.name.trim() !== b.name) {
      const oldName = b.name;
      b.name = req.body.name.trim();
      changesMade.push(`Change 2 [Customer Name]: Altered name from "${oldName}" to "${b.name}"`);
    }

    // Change 3: Alter Event Schedule (Date & Day)
    if ((req.body.date !== undefined && req.body.date !== b.date) || (req.body.day !== undefined && req.body.day !== b.day)) {
      const oldSchedule = `${b.day || ''}, ${b.date || ''}`;
      if (req.body.date) b.date = req.body.date;
      if (req.body.day) b.day = req.body.day;
      changesMade.push(`Change 3 [Schedule]: Rescheduled from (${oldSchedule}) to (${b.day}, ${b.date})`);
    }

    // Change 4: Alter Hall Dimensions (Width & Length)
    if (req.body.hallWidth !== undefined || req.body.hallLength !== undefined) {
      const oldDim = `${b.hallWidth}m × ${b.hallLength}m`;
      if (req.body.hallWidth) b.hallWidth = parseFloat(req.body.hallWidth);
      if (req.body.hallLength) b.hallLength = parseFloat(req.body.hallLength);
      b.hallDimension = `${b.hallWidth}m × ${b.hallLength}m`;
      changesMade.push(`Change 4 [Dimensions]: Altered hall space from ${oldDim} to ${b.hallDimension}`);
    }

    // Change 5: Alter Seating Capacity & Layout (Tables & Chairs)
    if (req.body.tables !== undefined || req.body.chairs !== undefined || req.body.shapeFilter !== undefined) {
      const oldSeating = `${b.tables} tables, ${b.chairs} chairs/table (${b.shapeFilter || 'mixed'})`;
      if (req.body.tables !== undefined) b.tables = parseInt(req.body.tables, 10);
      if (req.body.chairs !== undefined) b.chairs = parseInt(req.body.chairs, 10);
      if (req.body.shapeFilter !== undefined) b.shapeFilter = req.body.shapeFilter;
      if (req.body.tableStates !== undefined) b.tableStates = req.body.tableStates;

      // Recalculate seating totals
      const numTables = b.tables || 0;
      const numChairs = b.chairs || 0;
      b.totalChairs = numTables * numChairs;
      b.totals = {
        chairsPerTable: numChairs,
        tables: numTables,
        totalChairs: b.totalChairs
      };

      changesMade.push(`Change 5 [Seating]: Altered capacity from [${oldSeating}] to [${b.tables} tables, ${b.chairs} chairs/table, shape: ${b.shapeFilter}]`);
    }

    if (req.body.floorLevel !== undefined) b.floorLevel = req.body.floorLevel;
    if (req.body.status !== undefined) b.status = req.body.status;

    if (changesMade.length === 0) {
      changesMade.push('Parameters re-confirmed (matching existing values).');
    }

    if (!Array.isArray(b.alterationLog)) {
      b.alterationLog = [];
    }

    const nowIso = new Date().toISOString();
    const logEntry = {
      alterationId: b.alterationLog.length + 1,
      timestamp: nowIso,
      changes: changesMade
    };

    b.alterationLog.push(logEntry);
    b.lastAlteredAt = nowIso;
    b.updatedAt = nowIso;
    b.isAltered = true;

    // Save into Exp 3 bookings.json (Exp 2 is NOT touched!)
    if (isExistingInExp3) {
      const idx = exp3List.findIndex(x => x.reqId === reqId);
      exp3List[idx] = b;
    } else {
      exp3List.push(b);
    }
    writeExp3Bookings(exp3List);

    // Preserve custom dynamic properties from altered_bookings.json
    const alteredList = readAlteredBookings();
    const customEntry = alteredList.find(a => a.reqId === reqId);
    if (customEntry) {
      Object.keys(customEntry).forEach(k => {
        if (!CORE_FIELDS.includes(k) && k !== 'reqId' && k !== 'id') {
          b[k] = customEntry[k];
        }
      });
    }

    res.json({
      success: true,
      message: `Successfully altered reservation ${reqId}. Changes saved to Exp 3 bookings.json (Exp 2 remains untouched).`,
      savedIn: 'Exp3/bookings.json',
      changesCount: changesMade.length,
      changesMade,
      booking: b
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
}

// PATCH /alter/:reqId - Handles 5 core changes saved to Exp3/bookings.json
app.patch(['/alter/:reqId', '/api/bookings/:reqId/alter'], handleAlterReservation);

// POST /alter fallback for HTML forms
app.post('/alter', handleAlterReservation);

// ==========================================
// ROUTES: DYNAMIC PROPERTIES & ALTER SCHEMA
// ==========================================

function handleAlterSchema(req, res) {
  try {
    const { alterTarget, alterAction, columnName, defaultValue, fieldName, fieldValue, targetReqId } = req.body || {};

    const targetCol = (columnName || fieldName || '').trim();
    const action = (alterAction || 'add').toLowerCase();
    const target = alterTarget || targetReqId || 'all';
    const defVal = defaultValue !== undefined ? defaultValue : (fieldValue !== undefined ? fieldValue : '');

    if (!targetCol) {
      return res.status(400).json({ success: false, error: 'Column name is required for ALTER SCHEMA.' });
    }

    // Safety check: Prevent modifying or deleting primary core fields
    if (CORE_FIELDS.includes(targetCol)) {
      return res.status(400).json({
        success: false,
        error: `Cannot modify or delete core reservation property "${targetCol}". Alter Schema only operates on custom/dynamic properties.`
      });
    }

    const allBookings = getMergedBookings();
    let alteredList = readAlteredBookings();

    const isAll = target === 'all' || target === 'ALL';
    const targetBookings = isAll
      ? allBookings
      : allBookings.filter(b => b.reqId === target || String(b.id) === String(target));

    if (targetBookings.length === 0) {
      return res.status(404).json({ success: false, error: `Target reservation "${target}" not found.` });
    }

    targetBookings.forEach(booking => {
      let existing = alteredList.find(a => a.reqId === booking.reqId);
      if (!existing) {
        existing = { reqId: booking.reqId };
        alteredList.push(existing);
      }

      if (action === 'delete') {
        delete existing[targetCol];
      } else {
        existing[targetCol] = defVal;
      }
    });

    // Clean up objects that have no custom properties left
    alteredList = alteredList.filter(a => {
      return Object.keys(a).some(k => k !== 'reqId' && k !== 'id');
    });

    writeAlteredBookings(alteredList);

    res.json({
      success: true,
      message: action === 'delete'
        ? `Column "${targetCol}" deleted successfully from ${targetBookings.length} record(s) in altered_bookings.json.`
        : `Column "${targetCol}" added successfully with default value "${defVal}" to ${targetBookings.length} record(s) in altered_bookings.json.`,
      action,
      columnName: targetCol,
      defaultValue: defVal,
      target
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// API: Alter Schema (Reference Project Logic & Specification)
// Saved permanently in Exp3/altered_bookings.json
app.post(['/api/schema/alter', '/alter/schema'], handleAlterSchema);

// Compatibility endpoints: POST /alter/add-field & POST /api/alter/add-field
app.post(['/alter/add-field', '/api/alter/add-field'], (req, res) => {
  req.body = req.body || {};
  req.body.alterAction = 'add';
  req.body.columnName = req.body.columnName || req.body.fieldName;
  req.body.defaultValue = req.body.defaultValue !== undefined ? req.body.defaultValue : req.body.fieldValue;
  req.body.alterTarget = req.body.alterTarget || req.body.targetReqId || 'all';
  return handleAlterSchema(req, res);
});

// Compatibility endpoints: POST /alter/delete-field & POST /api/alter/delete-field
app.post(['/alter/delete-field', '/api/alter/delete-field'], (req, res) => {
  req.body = req.body || {};
  req.body.alterAction = 'delete';
  req.body.columnName = req.body.columnName || req.body.fieldName;
  req.body.alterTarget = req.body.alterTarget || req.body.targetReqId || 'all';
  return handleAlterSchema(req, res);
});

// GET list of unique fields (Core and Dynamic Custom fields)
app.get(['/api/alter/fields', '/alter/fields'], (req, res) => {
  const alteredList = readAlteredBookings();
  const customKeys = new Set();
  alteredList.forEach(entry => {
    Object.keys(entry).forEach(k => {
      if (k !== 'reqId' && k !== 'id' && !CORE_FIELDS.includes(k)) {
        customKeys.add(k);
      }
    });
  });

  const fieldsList = [
    ...CORE_FIELDS.map(name => ({
      name,
      isCustom: false,
      isDeletable: false
    })),
    ...Array.from(customKeys).map(name => ({
      name,
      isCustom: true,
      isDeletable: true
    }))
  ];

  res.json({
    success: true,
    count: fieldsList.length,
    fields: fieldsList,
    customFields: Array.from(customKeys)
  });
});

// ==========================================
// ROUTES: DELETE (DELETE & POST /cancel)
// ==========================================

function handleDeleteReservation(req, res) {
  try {
    const rawId = req.params.reqId || req.params.id || (req.body && req.body.reqId);
    if (!rawId) {
      return res.status(400).json({ success: false, error: 'Request ID (reqId) is required to delete.' });
    }

    const exp2List = readExp2Bookings();
    let exp3List = readExp3Bookings();
    let alteredList = readAlteredBookings();

    const exp3Match = exp3List.find(b => b.reqId === rawId || String(b.id) === String(rawId));
    const exp2Match = exp2List.find(b => b.reqId === rawId || String(b.id) === String(rawId));
    const resolvedReqId = (exp3Match && exp3Match.reqId) || (exp2Match && exp2Match.reqId) || rawId;

    const isExistingInExp3 = !!exp3Match;
    const isExistingInExp2 = !!exp2Match;
    const hasCustomProps = alteredList.some(a => a.reqId === resolvedReqId);

    if (!isExistingInExp3 && !hasCustomProps) {
      if (isExistingInExp2) {
        return res.status(400).json({
          success: false,
          error: `Reservation "${resolvedReqId}" is an untouched Exp 2 baseline record. Original Exp 2 baseline records cannot be deleted from Exp 3.`
        });
      }
      return res.status(404).json({
        success: false,
        error: `Reservation "${resolvedReqId}" not found in Exp 3 bookings.json.`
      });
    }

    // 1. Remove from Exp3/bookings.json if present
    if (isExistingInExp3) {
      exp3List = exp3List.filter(b => b.reqId !== resolvedReqId);
      writeExp3Bookings(exp3List);
    }

    // 2. Remove from Exp3/altered_bookings.json if present (prevents orphaned custom properties)
    if (hasCustomProps) {
      alteredList = alteredList.filter(a => a.reqId !== resolvedReqId);
      writeAlteredBookings(alteredList);
    }

    if (isExistingInExp2) {
      res.json({
        success: true,
        message: `Altered reservation "${resolvedReqId}" removed from Exp 3. Record has reverted to its original Exp 2 baseline version (Exp 2 file remains untouched).`,
        revertedToBaseline: true
      });
    } else {
      res.json({
        success: true,
        message: `Exp 3 reservation "${resolvedReqId}" permanently deleted from Exp 3 bookings.json.`,
        deletedPermanently: true
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

// DELETE /delete/:reqId or DELETE /api/bookings/:reqId
// Logic:
// 1. If created in Exp 3: remove from Exp 3 bookings.json and remove custom properties.
// 2. If altered from Exp 2: remove altered copy from Exp 3 bookings.json and remove custom properties,
//    so the reservation gracefully reverts to its original Exp 2 baseline.
// 3. Exp 2 baseline records are NEVER deleted!
app.delete(['/delete/:reqId', '/api/bookings/:reqId', '/api/customers/:id'], handleDeleteReservation);

// POST /cancel or POST /delete for backwards compatibility
app.post(['/cancel', '/delete'], handleDeleteReservation);

// OVERALL DELETE in Exp 3: Clears Exp3/bookings.json and Exp3/altered_bookings.json
// Reverts all altered reservations back to Exp 2 baseline. Exp 2 is NEVER modified!
app.post(['/delete-all', '/api/delete-all'], (req, res) => {
  try {
    writeExp3Bookings([]);
    writeAlteredBookings([]);
    res.json({
      success: true,
      message: 'Overall delete completed: All altered copies, new Exp 3 records, and custom properties removed. All reservations reverted to Exp 2 baseline (Exp 2 remains untouched).'
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Catch-all 404
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint Not Found', path: req.originalUrl });
});

// Start listening only when executed directly (allows clean testing / exports)
if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 Exp 3 Express.js Server running at http://localhost:${PORT}`);
    console.log(`📂 Read-Only Source Baseline: ${EXP2_FILE}`);
    console.log(`💾 Exp 3 Core Bookings File:   ${EXP3_FILE}`);
    console.log(`✨ Custom Properties File:    ${ALTERED_FILE}`);
    console.log(`🔒 Mode: Reads Exp 2 • Saves & shows alterations & new records in Exp 3 JSON files`);
    console.log(`🔧 Endpoints:`);
    console.log(`   - GET    /bookings, /api/bookings   (Merged complete reservations)`);
    console.log(`   - POST   /api/book, /book           (Create new reservation in Exp 3)`);
    console.log(`   - PUT    /update/:reqId             (Update core and custom fields)`);
    console.log(`   - PATCH  /alter/:reqId              (5-Point alteration studio)`);
    console.log(`   - DELETE /delete/:reqId             (Delete / Revert to Exp 2 baseline)`);
    console.log(`   - POST   /api/schema/alter          (Alter Schema: Add/Delete Column)`);
    console.log(`   - GET    /api/alter/fields          (List all core and custom columns)`);
    console.log(`====================================================`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const nextPort = PORT + 1;
      console.warn(`Port ${PORT} in use, attempting fallback port ${nextPort}...`);
      app.listen(nextPort, () => {
        console.log(`🚀 Exp 3 Express.js Server running on fallback port http://localhost:${nextPort}`);
      });
    } else {
      console.error('Express server error:', err);
    }
  });
}

module.exports = app;
