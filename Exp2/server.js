const http = require('http');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'bookings.json');
if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, '[]');

function getLocalTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateNextReqId(list) {
  let maxNum = 1000;
  list.forEach((b) => {
    const match = String(b && b.reqId ? b.reqId : '').match(/^REQ-(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  });
  return `REQ-${maxNum + 1}`;
}

const server = http.createServer((req, res) => {
  // Enable CORS for VS Code Live Server & cross-origin requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const pathname = new URL(req.url, 'http://localhost').pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
  }

  if (req.method === 'GET' && pathname === '/styles.css') {
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'styles.css')).pipe(res);
  }

  if (req.method === 'GET' && pathname === '/latest') {
    const list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
    const latest = list.length > 0 ? list[list.length - 1] : null;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ booking: latest }));
  }

  if (req.method === 'GET' && pathname === '/bookings') {
    const list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ bookings: list }));
  }

  // OVERALL DELETE: Clears all reservations from Exp 2 bookings.json
  if (
    ((req.method === 'POST') && (pathname === '/delete-all' || pathname === '/clear' || pathname === '/cancel-all')) ||
    ((req.method === 'DELETE') && (pathname === '/bookings' || pathname === '/delete-all'))
  ) {
    try {
      fs.writeFileSync(FILE, '[]');
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ 
        success: true, 
        message: 'Overall delete successful: All reservations deleted from Exp 2 bookings.json.' 
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // SINGLE DELETE / CANCEL
  if ((req.method === 'POST' && pathname === '/cancel') || (req.method === 'DELETE' && pathname.startsWith('/bookings/'))) {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        let reqId = null;
        if (pathname.startsWith('/bookings/')) {
          reqId = decodeURIComponent(pathname.replace('/bookings/', ''));
        }
        if (!reqId && body) {
          const parsed = JSON.parse(body || '{}');
          reqId = parsed.reqId;
        }
        if (!reqId) throw new Error('Request ID is required for cancellation.');
        let list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
        const initialLength = list.length;
        list = list.filter(b => b.reqId !== reqId);
        if (list.length === initialLength) {
          throw new Error(`Booking ${reqId} not found.`);
        }
        fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, message: `Booking ${reqId} canceled successfully.` }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // UPDATE RESERVATION in Exp 2 bookings.json
  if (
    (req.method === 'POST' && (pathname === '/update' || pathname.startsWith('/update/'))) ||
    (req.method === 'PUT' && (pathname === '/update' || pathname.startsWith('/update/') || pathname.startsWith('/bookings/')))
  ) {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body || '{}');
        let reqId = payload.reqId;
        if (!reqId) {
          if (pathname.startsWith('/update/')) reqId = decodeURIComponent(pathname.replace('/update/', ''));
          else if (pathname.startsWith('/bookings/')) reqId = decodeURIComponent(pathname.replace('/bookings/', ''));
        }
        if (!reqId) throw new Error('Request ID (reqId) is required to update a reservation.');

        let list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
        const idx = list.findIndex(b => b.reqId === reqId);
        if (idx === -1) {
          throw new Error(`Reservation ${reqId} not found in Exp 2.`);
        }

        const {
          name, phone, date, day,
          hallWidth, hallLength,
          tables, chairs,
          tableType, shapeFilter, layoutStyle, floorLevel, tableStates
        } = payload;

        if (name !== undefined) {
          if (!name || name.trim().length < 2) throw new Error('Customer name must be at least 2 characters long.');
        }
        if (phone !== undefined) {
          if (!phone || !/^\d{10}$/.test(String(phone).trim())) throw new Error('Invalid phone number: Phone must be exactly 10 digits.');
        }
        if (date !== undefined) {
          if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Valid event date (YYYY-MM-DD) is required.');
          const todayStr = getLocalTodayDateString();
          if (date < todayStr) throw new Error(`Registration date error: Cannot set a past date (${date}).`);
        }

        const current = list[idx];
        const width = hallWidth !== undefined ? parseFloat(hallWidth) : current.hallWidth;
        const length = hallLength !== undefined ? parseFloat(hallLength) : current.hallLength;
        if (isNaN(width) || isNaN(length) || width <= 0 || length <= 0) {
          throw new Error('Hall dimensions must be positive numbers.');
        }
        const numTables = tables !== undefined ? parseInt(tables, 10) : current.tables;
        const numChairs = chairs !== undefined ? parseInt(chairs, 10) : current.chairs;
        if (isNaN(numTables) || numTables < 1) throw new Error('No. of tables must be at least 1.');
        if (isNaN(numChairs) || numChairs < 1) throw new Error('Chairs per table must be at least 1.');

        list[idx] = {
          ...current,
          name: name !== undefined ? name.trim() : current.name,
          phone: phone !== undefined ? String(phone).trim() : current.phone,
          date: date !== undefined ? date : current.date,
          day: day !== undefined ? day : current.day,
          hallWidth: width,
          hallLength: length,
          hallDimension: `${width}m × ${length}m`,
          tables: numTables,
          chairs: numChairs,
          tableType: tableType !== undefined ? tableType : current.tableType,
          shapeFilter: shapeFilter !== undefined ? shapeFilter : current.shapeFilter,
          layoutStyle: layoutStyle !== undefined ? layoutStyle : current.layoutStyle,
          floorLevel: floorLevel !== undefined ? floorLevel : current.floorLevel,
          tableStates: tableStates !== undefined ? tableStates : current.tableStates,
          updatedAt: new Date().toISOString()
        };

        fs.writeFileSync(FILE, JSON.stringify(list, null, 2));
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ 
          success: true, 
          message: `Reservation ${reqId} updated successfully in Exp 2 bookings.json.`, 
          booking: list[idx] 
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/book') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const { 
          name, phone, date, day, 
          hallWidth, hallLength, 
          tables, chairs, 
          tableType, shapeFilter, layoutStyle, floorLevel, tableStates 
        } = JSON.parse(body || '{}');

        // Validation
        if (!name || name.trim().length < 2) {
          throw new Error('Customer name must be at least 2 characters long.');
        }
        if (!phone || !/^\d{10}$/.test(String(phone).trim())) {
          throw new Error('Invalid phone number: Phone must be exactly 10 digits (digits only, e.g. 9876543210).');
        }
        if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          throw new Error('Valid event date (YYYY-MM-DD) is required.');
        }

        // Validate that registration date cannot be in the past
        const todayStr = getLocalTodayDateString();
        if (date < todayStr) {
          throw new Error(`Registration date error: Cannot register for a past date (${date}). Please select today (${todayStr}) or a future date.`);
        }

        if (!day) throw new Error('Event day is required.');

        const width = parseFloat(hallWidth);
        const length = parseFloat(hallLength);
        if (isNaN(width) || isNaN(length) || width <= 0 || length <= 0) throw new Error('Hall dimensions must be positive numbers.');

        const numTables = parseInt(tables, 10);
        const numChairs = parseInt(chairs, 10);
        if (isNaN(numTables) || numTables < 1) throw new Error('No. of tables must be at least 1.');
        if (isNaN(numChairs) || numChairs < 1) throw new Error('Chairs per table must be at least 1.');

        // Generate automatic sequential Request ID without collision after deletion
        const list = JSON.parse(fs.readFileSync(FILE, 'utf8') || '[]');
        const reqId = generateNextReqId(list);

        // Save entry to bookings.json
        const booking = {
          reqId,
          id: Date.now(),
          name: name.trim(),
          phone: String(phone).trim(),
          date,
          day,
          hallDimension: `${width}m × ${length}m`,
          hallWidth: width,
          hallLength: length,
          tables: numTables,
          chairs: numChairs,
          tableType: tableType || 'auto',
          shapeFilter: shapeFilter || 'mixed',
          layoutStyle: layoutStyle || 'standard',
          floorLevel: floorLevel || 'Floor 1',
          tableStates: tableStates || null
        };

        list.push(booking);
        fs.writeFileSync(FILE, JSON.stringify(list, null, 2));

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ success: true, booking }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not Found');
});

const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
  let activePort = PORT;
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && activePort < PORT + 10) {
      console.warn(`Port ${activePort} in use, attempting fallback port ${activePort + 1}...`);
      activePort += 1;
      server.listen(activePort);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });

  server.listen(activePort, () => {
    const addr = server.address();
    const boundPort = addr && typeof addr === 'object' ? addr.port : activePort;
    console.log(`Exp 2 Server running at http://localhost:${boundPort}`);
  });
}

module.exports = server;
