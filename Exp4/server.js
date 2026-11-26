const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;
const DATA_FILE = path.join(__dirname, 'customers.json');

// Ensure customers.json exists
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// Helper: Read customers safely
function readCustomers() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, '[]', 'utf8');
      return [];
    }
    const content = fs.readFileSync(DATA_FILE, 'utf8').trim();
    if (!content) return [];
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('Error reading customers.json:', err);
    return [];
  }
}

// Helper: Write customers safely
function writeCustomers(data) {
  try {
    const safeData = Array.isArray(data) ? data : [];
    fs.writeFileSync(DATA_FILE, JSON.stringify(safeData, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing customers.json:', err);
    return false;
  }
}

// Helper: Generate sequential IDs (CUST001, CUST002, CUST003...)
function generateSequentialId(existingList) {
  const ids = existingList.map(c => c.id || c.customerId || '').filter(Boolean);
  let maxNum = 0;
  ids.forEach(id => {
    const match = String(id).match(/^CUST(\d+)$/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  });

  const nextNum = maxNum + 1;
  return `CUST${String(nextNum).padStart(3, '0')}`;
}

// Helper: Validation
function validateCustomerInput(body, isUpdate = false) {
  const name = body.customerName || body.name || body.username;

  if (!isUpdate) {
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      throw new Error('Customer Name / Username is required and must be at least 2 characters long.');
    }
  }

  // Requirement 7: Username must not contain numbers
  if (name !== undefined) {
    if (/\d/.test(name)) {
      throw new Error('Validation Error: Username must not contain numbers. Letters and spaces only.');
    }
    if (!/^[a-zA-Z\s]+$/.test(name.trim())) {
      throw new Error('Validation Error: Username must contain only alphabetic characters and spaces.');
    }
  }
}

// ==========================================
// ROUTES: READ (GET)
// ==========================================

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Explicit route to view customers.json file
app.get(['/customers.json', '/api/data-file'], (req, res) => {
  res.sendFile(DATA_FILE);
});

// GET all customer records
app.get('/api/customers', (req, res) => {
  const customers = readCustomers();
  res.json(customers);
});

// GET single customer by ID
app.get('/api/customers/:id', (req, res) => {
  const { id } = req.params;
  const customers = readCustomers();
  const customer = customers.find(c => String(c.id) === String(id) || String(c.customerId) === String(id));

  if (!customer) {
    return res.status(404).json({ error: `Customer with ID "${id}" not found.` });
  }

  res.json(customer);
});

// ==========================================
// ROUTES: CREATE (POST)
// ==========================================

// POST: Create a new customer layout record
app.post('/api/customers', (req, res) => {
  try {
    validateCustomerInput(req.body, false);

    const {
      customerName,
      name,
      username,
      hallLength,
      hallWidth,
      tableCount,
      tables,
      chairsPerTable,
      chairs,
      phone,
      ...customFields
    } = req.body;

    const rawName = (customerName || name || username || '').trim();
    const length = parseFloat(hallLength || 20);
    const width = parseFloat(hallWidth || 18);
    const numTables = parseInt(tableCount || tables || 6, 10);
    const numChairs = parseInt(chairsPerTable || chairs || 4, 10);

    if (isNaN(length) || length <= 0 || isNaN(width) || width <= 0) {
      return res.status(400).json({ error: 'Hall dimensions must be positive numbers.' });
    }
    if (isNaN(numTables) || numTables < 1 || isNaN(numChairs) || numChairs < 1) {
      return res.status(400).json({ error: 'Table and chair counts must be at least 1.' });
    }

    const customers = readCustomers();

    // Requirement 8: Generate sequential IDs (CUST001, CUST002, CUST003...)
    const id = generateSequentialId(customers);
    const totalChairs = numTables * numChairs;
    const nowIso = new Date().toISOString();

    const newCustomer = {
      id,
      customerId: id,
      name: rawName,
      customerName: rawName,
      username: rawName,
      phone: phone || '9800000000',
      hallLength: length,
      hallWidth: width,
      hallDimension: `${width}m × ${length}m`,
      tableCount: numTables,
      tables: numTables,
      chairsPerTable: numChairs,
      chairs: numChairs,
      totalChairs,
      totals: {
        chairsPerTable: numChairs,
        tables: numTables,
        totalChairs
      },
      updateCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
      ...customFields
    };

    customers.push(newCustomer);
    writeCustomers(customers);

    res.status(201).json(newCustomer);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// ROUTES: UPDATE (PUT)
// ==========================================

// PUT: Update an existing customer record
// Requirement 6: Do not allow Customer ID or Username to be modified
app.put('/api/customers/:id', (req, res) => {
  try {
    const { id } = req.params;
    const customers = readCustomers();
    const index = customers.findIndex(c => String(c.id) === String(id) || String(c.customerId) === String(id));

    if (index === -1) {
      return res.status(404).json({ error: `Customer with ID "${id}" not found.` });
    }

    const existing = customers[index];

    // Requirement 6: Check that Customer ID is not being modified
    if (req.body.id !== undefined && String(req.body.id) !== String(existing.id)) {
      return res.status(400).json({
        error: `Security Restriction: Customer ID cannot be modified (Original ID: ${existing.id}).`
      });
    }
    if (req.body.customerId !== undefined && String(req.body.customerId) !== String(existing.customerId)) {
      return res.status(400).json({
        error: `Security Restriction: Customer ID cannot be modified (Original ID: ${existing.customerId}).`
      });
    }

    // Requirement 6: Check that Username / Customer Name is not being modified
    const submittedName = req.body.customerName || req.body.name || req.body.username;
    if (submittedName !== undefined && submittedName.trim() !== existing.name) {
      return res.status(400).json({
        error: `Security Restriction: Username / Customer Name cannot be modified (Original Name: "${existing.name}").`
      });
    }

    const {
      hallLength,
      hallWidth,
      tableCount,
      tables,
      chairsPerTable,
      chairs,
      phone,
      updateCount,
      ...customFields
    } = req.body;

    const length = hallLength !== undefined ? parseFloat(hallLength) : existing.hallLength;
    const width = hallWidth !== undefined ? parseFloat(hallWidth) : existing.hallWidth;
    const numTables = (tableCount !== undefined || tables !== undefined)
      ? parseInt(tableCount !== undefined ? tableCount : tables, 10)
      : existing.tableCount;
    const numChairs = (chairsPerTable !== undefined || chairs !== undefined)
      ? parseInt(chairsPerTable !== undefined ? chairsPerTable : chairs, 10)
      : existing.chairsPerTable;

    if (isNaN(length) || length <= 0 || isNaN(width) || width <= 0) {
      return res.status(400).json({ error: 'Hall dimensions must be positive numbers.' });
    }
    if (isNaN(numTables) || numTables < 1 || isNaN(numChairs) || numChairs < 1) {
      return res.status(400).json({ error: 'Table and chair counts must be at least 1.' });
    }
    if (updateCount !== undefined && (isNaN(Number(updateCount)) || Number(updateCount) < 0)) {
      return res.status(400).json({ error: 'Update count must be a non-negative number.' });
    }

    const totalChairs = numTables * numChairs;

    // Increment update count
    const newUpdateCount = updateCount !== undefined ? Number(updateCount) : (existing.updateCount || 0) + 1;

    // Clean customFields to remove any attempt to alter core ID or name
    delete customFields.id;
    delete customFields.customerId;
    delete customFields.name;
    delete customFields.customerName;
    delete customFields.username;

    const updatedCustomer = {
      ...existing,
      ...customFields,
      id: existing.id,                   // Preserve immutable Customer ID
      customerId: existing.customerId,   // Preserve immutable Customer ID
      name: existing.name,               // Preserve immutable Username
      customerName: existing.customerName,
      username: existing.username,
      phone: phone !== undefined ? String(phone).trim() : existing.phone,
      hallLength: length,
      hallWidth: width,
      hallDimension: `${width}m × ${length}m`,
      tableCount: numTables,
      tables: numTables,
      chairsPerTable: numChairs,
      chairs: numChairs,
      totalChairs,
      totals: {
        chairsPerTable: numChairs,
        tables: numTables,
        totalChairs
      },
      updateCount: newUpdateCount,
      updatedAt: new Date().toISOString()
    };

    customers[index] = updatedCustomer;
    writeCustomers(customers);

    res.json(updatedCustomer);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==========================================
// ROUTES: DELETE (DELETE)
// ==========================================

// DELETE: Remove customer by ID
app.delete('/api/customers/:id', (req, res) => {
  try {
    const { id } = req.params;
    let customers = readCustomers();
    const initialLen = customers.length;

    customers = customers.filter(c => String(c.id) !== String(id) && String(c.customerId) !== String(id));

    if (customers.length === initialLen) {
      return res.status(404).json({ error: `Customer with ID "${id}" not found.` });
    }

    writeCustomers(customers);
    res.json({ success: true, message: `Customer "${id}" deleted successfully.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ROUTES: DEMO HELPERS (EMPTY & SEED FIVE)
// ==========================================

// Requirement 9: Empty JSON file
app.post('/api/clear', (req, res) => {
  try {
    writeCustomers([]);
    res.json({ success: true, message: 'customers.json has been emptied successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Requirement 9: Seed five customer records live
app.post('/api/seed-five', (req, res) => {
  try {
    const seedRecords = [
      {
        name: 'Aarav',
        hallLength: 50,
        hallWidth: 30,
        tableCount: 10,
        chairsPerTable: 4,
        phone: '9841000001'
      },
      {
        name: 'Diya',
        hallLength: 64,
        hallWidth: 35,
        tableCount: 12,
        chairsPerTable: 4,
        phone: '9841000002'
      },
      {
        name: 'Rohan',
        hallLength: 45,
        hallWidth: 25,
        tableCount: 8,
        chairsPerTable: 6,
        phone: '9841000003'
      },
      {
        name: 'Sneha',
        hallLength: 70,
        hallWidth: 40,
        tableCount: 15,
        chairsPerTable: 4,
        phone: '9841000004'
      },
      {
        name: 'Vikram',
        hallLength: 55,
        hallWidth: 28,
        tableCount: 9,
        chairsPerTable: 5,
        phone: '9841000005'
      }
    ];

    const customers = [];
    const nowIso = new Date().toISOString();

    seedRecords.forEach((rec, idx) => {
      const id = `CUST${String(idx + 1).padStart(3, '0')}`;
      const totalChairs = rec.tableCount * rec.chairsPerTable;
      customers.push({
        id,
        customerId: id,
        name: rec.name,
        customerName: rec.name,
        username: rec.name,
        phone: rec.phone,
        hallLength: rec.hallLength,
        hallWidth: rec.hallWidth,
        hallDimension: `${rec.hallWidth}m × ${rec.hallLength}m`,
        tableCount: rec.tableCount,
        tables: rec.tableCount,
        chairsPerTable: rec.chairsPerTable,
        chairs: rec.chairsPerTable,
        totalChairs,
        totals: {
          chairsPerTable: rec.chairsPerTable,
          tables: rec.tableCount,
          totalChairs
        },
        updateCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso
      });
    });

    writeCustomers(customers);
    res.json({
      success: true,
      message: 'Created five customer records live with sequential IDs CUST001 to CUST005.',
      customers
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start listening only when run directly
if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`🚀 Experiment 4 Server running at http://localhost:${PORT}`);
    console.log(`📂 Customer JSON File: ${DATA_FILE}`);
    console.log(`✨ Features: React State & Props • Sequential CUST001 IDs • No Numbers in Usernames`);
    console.log(`====================================================`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const nextPort = PORT + 1;
      console.warn(`Port ${PORT} in use, attempting fallback port ${nextPort}...`);
      app.listen(nextPort, () => {
        console.log(`🚀 Experiment 4 Server running on fallback port http://localhost:${nextPort}`);
      });
    } else {
      console.error('Express server error:', err);
    }
  });
}

module.exports = app;

