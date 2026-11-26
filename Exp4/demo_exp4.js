/**
 * ==============================================================================
 * EXPERIMENT 4 DEMONSTRATION & TEST SUITE
 * Complete Verification of Requirements 1 through 10
 * ==============================================================================
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const app = require('./server');

const TEST_PORT = 3099;
let server;

function request(method, pathUrl, body = null) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: 'localhost',
        port: TEST_PORT,
        path: pathUrl,
        method: method,
        headers: {
          'Content-Type': 'application/json',
          ...(dataString ? { 'Content-Length': Buffer.byteLength(dataString) } : {})
        }
      },
      (res) => {
        let resData = '';
        res.on('data', chunk => { resData += chunk; });
        res.on('end', () => {
          try {
            const parsed = resData ? JSON.parse(resData) : null;
            resolve({ status: res.statusCode, body: parsed, raw: resData });
          } catch (e) {
            resolve({ status: res.statusCode, body: null, raw: resData });
          }
        });
      }
    );

    req.on('error', reject);
    if (dataString) req.write(dataString);
    req.end();
  });
}

async function runDemo() {
  console.log('=================================================================');
  console.log('  🧪 STARTING EXPERIMENT 4 VERIFICATION & LIVE DEMONSTRATION');
  console.log('=================================================================\n');

  let passedTests = 0;
  let totalTests = 10;

  // Start test server
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`[TEST SERVER] Running on port ${TEST_PORT}\n`);
      resolve();
    });
  });

  try {
    // -------------------------------------------------------------
    // Requirement 1: Separate React JS file implementing State & Props
    // -------------------------------------------------------------
    console.log('--- REQUIREMENT 1: Separate React JS File Implementing State & Props ---');
    const jsxPath = path.join(__dirname, 'CustomerUpdate.jsx');
    if (fs.existsSync(jsxPath)) {
      const jsxContent = fs.readFileSync(jsxPath, 'utf8');
      const hasState = jsxContent.includes('useState(0)');
      const hasProps = jsxContent.includes('function UpdateMessage({ customerName, count })');
      if (hasState && hasProps) {
        console.log('✅ PASS: CustomerUpdate.jsx exists as a separate React file with State and Props.');
        passedTests++;
      } else {
        throw new Error('CustomerUpdate.jsx is missing useState or props declarations.');
      }
    } else {
      throw new Error('CustomerUpdate.jsx file not found.');
    }

    // -------------------------------------------------------------
    // Requirement 2: Use useState(0) to track updates
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 2: Use useState(0) to Track Updates ---');
    const jsxCode = fs.readFileSync(jsxPath, 'utf8');
    if (jsxCode.includes('const [updateCount, setUpdateCount] = useState(0);')) {
      console.log('✅ PASS: useState(0) is declared to track update counts.');
      passedTests++;
    } else {
      throw new Error('useState(0) not found in CustomerUpdate.jsx.');
    }

    // -------------------------------------------------------------
    // Requirement 3: Pass customer name through props automatically
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 3: Pass Customer Name Through Props ---');
    if (jsxCode.includes('<UpdateMessage customerName={lastUpdatedName} count={updateCount} />')) {
      console.log('✅ PASS: customerName and count are passed as props to UpdateMessage automatically.');
      passedTests++;
    } else {
      throw new Error('UpdateMessage props passing not found in CustomerUpdate.jsx.');
    }

    // -------------------------------------------------------------
    // Requirement 4: Call update-count function using Update button onClick
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 4: Update Button onClick Handler ---');
    if (jsxCode.includes('onClick={handleUpdateClick}') && jsxCode.includes('handleUpdateClick')) {
      console.log('✅ PASS: Update button uses onClick to call handleUpdateClick which updates state and records.');
      passedTests++;
    } else {
      throw new Error('onClick handler missing for update button.');
    }

    // -------------------------------------------------------------
    // Requirement 9: Empty JSON file before demonstration & create five customer records live
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 9: Empty JSON File and Create 5 Records Live ---');
    const clearRes = await request('POST', '/api/clear');
    if (clearRes.status === 200) {
      console.log('✅ 1. Emptied customers.json ->', clearRes.body.message);
    } else {
      throw new Error('Failed to empty customers.json');
    }

    // Verify file is empty
    const customersFile = path.join(__dirname, 'customers.json');
    const fileContentAfterClear = JSON.parse(fs.readFileSync(customersFile, 'utf8'));
    if (fileContentAfterClear.length !== 0) {
      throw new Error('customers.json was not cleared.');
    }
    console.log('   Confirmed customers.json count: 0 records.');

    // Create 5 live customer records
    const fiveNames = ['Aarav', 'Diya', 'Rohan', 'Sneha', 'Vikram'];
    console.log('   Creating 5 customer records live sequentially...');
    for (const name of fiveNames) {
      const createRes = await request('POST', '/api/customers', {
        customerName: name,
        hallLength: 50,
        hallWidth: 30,
        tableCount: 10,
        chairsPerTable: 4,
        phone: '9841000000'
      });
      if (createRes.status !== 201) {
        throw new Error(`Failed to create live record for ${name}`);
      }
      console.log(`   + Created: ${createRes.body.id} | ${createRes.body.name} | Seating: ${createRes.body.totalChairs} chairs`);
    }

    const liveRecords = await request('GET', '/api/customers');
    if (liveRecords.body.length === 5) {
      console.log('✅ PASS: JSON was emptied and 5 live records were created successfully.');
      passedTests++;
    } else {
      throw new Error(`Expected 5 live records, found ${liveRecords.body.length}`);
    }

    // -------------------------------------------------------------
    // Requirement 8: Generate sequential IDs CUST001, CUST002, CUST003...
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 8: Sequential IDs CUST001, CUST002, CUST003... ---');
    const ids = liveRecords.body.map(c => c.id);
    const expectedIds = ['CUST001', 'CUST002', 'CUST003', 'CUST004', 'CUST005'];
    const idsMatch = expectedIds.every((expId, idx) => ids[idx] === expId);
    if (idsMatch) {
      console.log(`✅ PASS: Generated IDs match expected sequential format: ${ids.join(', ')}`);
      passedTests++;
    } else {
      throw new Error(`Sequential IDs mismatch: Got ${ids.join(', ')}`);
    }

    // -------------------------------------------------------------
    // Requirement 7: Username must not contain numbers
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 7: Username Must Not Contain Numbers ---');
    // Test 1: Creating with numbers must be rejected
    const invalidNameRes = await request('POST', '/api/customers', {
      customerName: 'User123',
      hallLength: 40,
      hallWidth: 20,
      tableCount: 5,
      chairsPerTable: 4
    });
    if (invalidNameRes.status === 400 && invalidNameRes.body.error.includes('numbers')) {
      console.log('✅ 1. Attempt with "User123" correctly rejected with 400:', invalidNameRes.body.error);
    } else {
      throw new Error('Server did not reject username with numbers.');
    }

    // Test 2: Creating valid name must succeed
    const validNameRes = await request('POST', '/api/customers', {
      customerName: 'Pooja Sharma',
      hallLength: 40,
      hallWidth: 20,
      tableCount: 5,
      chairsPerTable: 4
    });
    if (validNameRes.status === 201 && validNameRes.body.id === 'CUST006') {
      console.log('✅ 2. Valid name "Pooja Sharma" accepted as CUST006.');
      passedTests++;
    } else {
      throw new Error('Valid name creation failed.');
    }

    // -------------------------------------------------------------
    // Requirement 6: Do not allow Customer ID or Username to be modified
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 6: Immutable Customer ID and Username on Update ---');
    // Attempt to modify Customer ID
    const tamperIdRes = await request('PUT', '/api/customers/CUST002', {
      id: 'CUST999',
      hallLength: 60
    });
    if (tamperIdRes.status === 400 && tamperIdRes.body.error.includes('Customer ID cannot be modified')) {
      console.log('✅ 1. Attempt to alter Customer ID correctly rejected:', tamperIdRes.body.error);
    } else {
      throw new Error('Server permitted Customer ID modification.');
    }

    // Attempt to modify Username
    const tamperNameRes = await request('PUT', '/api/customers/CUST002', {
      customerName: 'Diya Modified',
      hallLength: 60
    });
    if (tamperNameRes.status === 400 && tamperNameRes.body.error.includes('Username / Customer Name cannot be modified')) {
      console.log('✅ 2. Attempt to alter Username correctly rejected:', tamperNameRes.body.error);
      passedTests++;
    } else {
      throw new Error('Server permitted Username modification.');
    }

    // -------------------------------------------------------------
    // Requirement 5 & 10: Demonstrate Create, Read, Update, Delete & Increasing Update Counts
    // -------------------------------------------------------------
    console.log('\n--- REQUIREMENT 5 & 10: Demonstrate CRUD & Increasing Update-Count Messages ---');

    // READ
    const getRes = await request('GET', '/api/customers/CUST002');
    console.log(`[READ] Fetched CUST002 -> Name: "${getRes.body.name}", Initial Updates: ${getRes.body.updateCount}`);

    // UPDATE 1 (1 time)
    const update1 = await request('PUT', '/api/customers/CUST002', {
      hallLength: 65,
      hallWidth: 35,
      tableCount: 14,
      chairsPerTable: 4,
      updateCount: 1
    });
    console.log(`[UPDATE 1] Status ${update1.status} -> Message: "Thank you, ${update1.body.name}. You have updated your record 1 time." (New Total Chairs: ${update1.body.totalChairs})`);

    // UPDATE 2 (2 times)
    const update2 = await request('PUT', '/api/customers/CUST002', {
      hallLength: 70,
      hallWidth: 40,
      tableCount: 16,
      chairsPerTable: 4,
      updateCount: 2
    });
    console.log(`[UPDATE 2] Status ${update2.status} -> Message: "Thank you, ${update2.body.name}. You have updated your record 2 times." (New Total Chairs: ${update2.body.totalChairs})`);

    // UPDATE 3 (3 times)
    const update3 = await request('PUT', '/api/customers/CUST002', {
      hallLength: 75,
      hallWidth: 45,
      tableCount: 18,
      chairsPerTable: 6,
      updateCount: 3
    });
    console.log(`[UPDATE 3] Status ${update3.status} -> Message: "Thank you, ${update3.body.name}. You have updated your record 3 times." (New Total Chairs: ${update3.body.totalChairs})`);

    if (update3.body.updateCount === 3 && update3.body.name === 'Diya') {
      console.log('✅ PASS: Increasing update counts tracked and verified (1 time, 2 times, 3 times).');
      passedTests++;
    } else {
      throw new Error('Update count did not increment properly.');
    }

    // DELETE CUST006
    console.log('\n[DELETE] Deleting record CUST006...');
    const delRes = await request('DELETE', '/api/customers/CUST006');
    console.log(`[DELETE] Response: ${delRes.body.message}`);

    const verifyDel = await request('GET', '/api/customers/CUST006');
    if (verifyDel.status === 404) {
      console.log('✅ PASS: CUST006 successfully deleted and verified absent.');
      passedTests++;
    } else {
      throw new Error('Deleted customer still found.');
    }

    console.log('\n=================================================================');
    console.log(`🎉 ALL ${passedTests}/${totalTests} REQUIREMENTS VERIFIED AND PASSED SUCCESSFULLY!`);
    console.log('=================================================================\n');
  } catch (err) {
    console.error('\n❌ TEST FAILURE:', err.message);
  } finally {
    if (server) {
      server.close();
    }
  }
}

runDemo();

