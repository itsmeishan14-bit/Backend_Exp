const { useState, useEffect, useMemo } = React;

/**
 * Requirement 1: Separate React JS file implementing State and Props.
 * Requirement 3: Component receiving customerName and count via PROPS automatically.
 * Requirement 5: Display message after every successful update:
 *               "Thank you, [customerName]. You have updated your record N time(s)."
 */
function UpdateMessage({ customerName, count }) {
  if (!count || count <= 0) return null;

  const timeUnit = count === 1 ? 'time' : 'times';

  return (
    <div className="update-banner animate-fade-in" role="status" aria-live="polite">
      <div className="update-banner-icon">🎉</div>
      <div className="update-banner-content">
        <h4 className="update-banner-title">Record Updated Successfully!</h4>
        <p className="update-banner-text">
          Thank you, <strong>{customerName}</strong>. You have updated your record{' '}
          <span className="badge-count">{count} {timeUnit}</span>.
        </p>
      </div>
    </div>
  );
}

/**
 * Visual Dining Hall Floor Plan Viewer
 * Integrates visual seating representation from Experiment 1, 2, and 3.
 */
function DiningHallLayout({ customer }) {
  if (!customer) {
    return (
      <div className="empty-layout-placeholder">
        <p>Select a customer from the directory to preview their dining hall layout.</p>
      </div>
    );
  }

  const length = Number(customer.hallLength) || 50;
  const width = Number(customer.hallWidth) || 30;
  const numTables = Number(customer.tableCount || customer.tables) || 8;
  const chairsPerTable = Number(customer.chairsPerTable || customer.chairs) || 4;
  const totalChairs = numTables * chairsPerTable;

  // Generate grid positions for tables
  const cols = Math.min(4, Math.ceil(Math.sqrt(numTables)));
  const rows = Math.ceil(numTables / cols);

  const tableList = Array.from({ length: numTables }, (_, idx) => ({
    id: idx + 1,
    row: Math.floor(idx / cols),
    col: idx % cols
  }));

  return (
    <div className="hall-preview-card">
      <div className="hall-header">
        <div>
          <h3>Dining Hall Layout Preview</h3>
          <p className="subtitle">
            Customer: <strong>{customer.name}</strong> ({customer.id}) • {customer.hallDimension || `${width}m × ${length}m`}
          </p>
        </div>
        <div className="hall-metrics">
          <span className="metric-tag"><strong>{numTables}</strong> Tables</span>
          <span className="metric-tag"><strong>{chairsPerTable}</strong> Chairs/Tbl</span>
          <span className="metric-tag highlight"><strong>{totalChairs}</strong> Total Capacity</span>
        </div>
      </div>

      <div className="hall-boundary">
        <div className="hall-entrance-label">MAIN ENTRANCE / RECEPTION</div>
        <div
          className="tables-grid"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridTemplateRows: `repeat(${rows}, 1fr)`
          }}
        >
          {tableList.map((tbl) => (
            <div key={tbl.id} className="dining-table-wrapper">
              <div className="table-shape">
                <span className="table-number">T{tbl.id}</span>
              </div>
              <div className={`chairs-ring chairs-${Math.min(chairsPerTable, 8)}`}>
                {Array.from({ length: chairsPerTable }).map((_, cIdx) => {
                  const angle = (cIdx * 2 * Math.PI) / chairsPerTable - Math.PI / 2;
                  const radius = 31;
                  const x = Math.round(Math.cos(angle) * radius * 10) / 10;
                  const y = Math.round(Math.sin(angle) * radius * 10) / 10;
                  return (
                    <span
                      key={cIdx}
                      className="chair-dot"
                      style={{
                        top: `calc(50% + ${y}px)`,
                        left: `calc(50% + ${x}px)`,
                        transform: 'translate(-50%, -50%)'
                      }}
                      title={`Chair ${cIdx + 1}`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="hall-stage-label">BUFFET & SERVICE COUNTER</div>
      </div>
    </div>
  );
}

/**
 * Main CustomerUpdateApp Component
 * Full CRUD Customer Management System combining Experiments 1, 2, and 3.
 */
function CustomerUpdateApp() {
  // Requirement 2: Use useState(0) to track how many times a customer updates their record
  const [updateCount, setUpdateCount] = useState(0);

  // Application State
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [lastUpdatedName, setLastUpdatedName] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Form State
  const initialForm = {
    id: '',
    customerName: '',
    phone: '',
    hallLength: 50,
    hallWidth: 30,
    tableCount: 10,
    chairsPerTable: 4,
    floorLevel: 'Floor 1'
  };
  const [formData, setFormData] = useState(initialForm);

  // Fetch all customers from backend
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/customers');
      if (!res.ok) throw new Error('Failed to load customer records.');
      const data = await res.json();
      setCustomers(data);
      if (data.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(data[0].id);
      }
    } catch (err) {
      console.error(err);
      setActionNotice(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const selectedCustomer = useMemo(() => {
    return customers.find(c => c.id === selectedCustomerId) || customers[0] || null;
  }, [customers, selectedCustomerId]);

  // Requirement 7: Username must not contain numbers validation helper
  const validateUsername = (name) => {
    if (!name || !name.trim()) {
      return 'Username / Customer Name is required.';
    }
    if (/\d/.test(name)) {
      return 'Validation Error: Username must NOT contain numbers. Letters and spaces only.';
    }
    if (!/^[a-zA-Z\s]+$/.test(name.trim())) {
      return 'Validation Error: Username must contain alphabetic letters and spaces only.';
    }
    return '';
  };

  // Form input change handler
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    // Live validation for customer name
    if (name === 'customerName') {
      if (/\d/.test(value)) {
        setValidationError('Numbers are not permitted in Customer Name / Username.');
      } else {
        setValidationError('');
      }
    }

    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Switch to Create Mode
  const handleStartCreate = () => {
    setIsEditing(false);
    setFormData(initialForm);
    setValidationError('');
    setActionNotice('');
  };

  // Switch to Edit Mode
  const handleStartEdit = (cust) => {
    setIsEditing(true);
    setSelectedCustomerId(cust.id);
    setUpdateCount(Number(cust.updateCount) || 0);
    setLastUpdatedName('');
    setFormData({
      id: cust.id,
      customerName: cust.name || cust.customerName || '',
      phone: cust.phone || '9800000000',
      hallLength: cust.hallLength || 50,
      hallWidth: cust.hallWidth || 30,
      tableCount: cust.tableCount || cust.tables || 10,
      chairsPerTable: cust.chairsPerTable || cust.chairs || 4,
      floorLevel: cust.floorLevel || 'Floor 1'
    });
    setValidationError('');
    setActionNotice('');
  };

  // Handle Form Submission for CREATE
  const handleCreateSubmit = async (e) => {
    e.preventDefault();

    const err = validateUsername(formData.customerName);
    if (err) {
      setValidationError(err);
      return;
    }

    const length = Number(formData.hallLength);
    const width = Number(formData.hallWidth);
    const tables = Number(formData.tableCount);
    const chairs = Number(formData.chairsPerTable);

    if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(width) || width <= 0) {
      setValidationError('Hall dimensions must be positive numbers.');
      return;
    }
    if (!Number.isFinite(tables) || tables < 1 || !Number.isFinite(chairs) || chairs < 1) {
      setValidationError('Table and chair counts must be at least 1.');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        customerName: formData.customerName.trim(),
        phone: formData.phone.trim() || '9800000000',
        hallLength: length,
        hallWidth: width,
        tableCount: tables,
        chairsPerTable: chairs,
        floorLevel: formData.floorLevel
      };

      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create customer record.');
      }

      setActionNotice(`Customer ${data.id} (${data.name}) created successfully!`);
      setFormData(initialForm);
      await fetchCustomers();
      setSelectedCustomerId(data.id);
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Requirement 4: Call an update-count function using the Update button's onClick.
   * Requirement 2: Use useState(0) to track how many times a customer updates their record.
   * Requirement 6: Do not allow Customer ID or Username to be modified.
   */
  const handleUpdateClick = async () => {
    if (!formData.id) {
      setValidationError('Please select a customer record to update.');
      return;
    }

    const length = Number(formData.hallLength);
    const width = Number(formData.hallWidth);
    const tables = Number(formData.tableCount);
    const chairs = Number(formData.chairsPerTable);

    if (!Number.isFinite(length) || length <= 0 || !Number.isFinite(width) || width <= 0) {
      setValidationError('Hall dimensions must be positive numbers.');
      return;
    }
    if (!Number.isFinite(tables) || tables < 1 || !Number.isFinite(chairs) || chairs < 1) {
      setValidationError('Table and chair counts must be at least 1.');
      return;
    }

    try {
      setLoading(true);
      setValidationError('');

      // Increment the React state updateCount (Requirement 2 & 4)
      const nextCount = updateCount + 1;
      setUpdateCount(nextCount);

      // Payload excludes customerId and customerName modification (Requirement 6)
      const payload = {
        hallLength: length,
        hallWidth: width,
        tableCount: tables,
        chairsPerTable: chairs,
        phone: formData.phone,
        floorLevel: formData.floorLevel,
        updateCount: nextCount
      };

      const res = await fetch(`/api/customers/${encodeURIComponent(formData.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        // Revert count if server rejected
        setUpdateCount(updateCount);
        throw new Error(data.error || 'Failed to update record.');
      }

      // Set the customer name for UpdateMessage props (Requirement 3)
      setLastUpdatedName(data.name || data.customerName || formData.customerName);
      setActionNotice(`Record for ${data.id} saved.`);

      // Refresh customers list
      await fetchCustomers();
      setSelectedCustomerId(data.id);
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle DELETE
  const handleDelete = async (id, name) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete customer ${id} (${name})?`);
    if (!confirmDelete) return;

    try {
      setLoading(true);
      const res = await fetch(`/api/customers/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed.');

      if (selectedCustomerId === id) {
        setSelectedCustomerId(null);
      }
      if (isEditing && formData.id === id) {
        setIsEditing(false);
        setFormData(initialForm);
        setUpdateCount(0);
        setLastUpdatedName('');
      }
      setActionNotice(`Customer ${id} deleted.`);
      await fetchCustomers();
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Requirement 9: Empty JSON file live
  const handleClearDatabase = async () => {
    const confirmClear = window.confirm('Are you sure you want to EMPTY customers.json? This removes all records.');
    if (!confirmClear) return;

    try {
      setLoading(true);
      const res = await fetch('/api/clear', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Clear failed.');

      setCustomers([]);
      setSelectedCustomerId(null);
      setIsEditing(false);
      setFormData(initialForm);
      setUpdateCount(0);
      setLastUpdatedName('');
      setActionNotice('Database emptied: customers.json is now []');
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Requirement 9: Create five customer records live
  const handleSeedFiveRecords = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/seed-five', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Seed failed.');

      setActionNotice('Successfully generated 5 live customer records (CUST001 to CUST005)!');
      await fetchCustomers();
    } catch (err) {
      setValidationError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Filtered customers for search
  const filteredCustomers = customers.filter(c => {
    const q = searchTerm.toLowerCase();
    return (
      (c.id && c.id.toLowerCase().includes(q)) ||
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.phone && c.phone.includes(q))
    );
  });

  return (
    <div className="app-container">
      {/* Top Navbar */}
      <header className="app-header">
        <div className="brand">
          <div className="brand-badge">EXP-4</div>
          <div>
            <h1>Customer Management System</h1>
            <p className="brand-subtitle">
              Combined Experiments 1, 2 & 3 • React State & Props • Full CRUD Operations
            </p>
          </div>
        </div>

        {/* Demo Toolbar */}
        <div className="demo-toolbar">
          <button
            type="button"
            className="btn-toolbar btn-danger-soft"
            onClick={handleClearDatabase}
            title="Requirement 9: Empty customers.json"
          >
            🗑️ Empty JSON
          </button>
          <button
            type="button"
            className="btn-toolbar btn-primary-soft"
            onClick={handleSeedFiveRecords}
            title="Requirement 9: Create 5 Live Records"
          >
            ⚡ Seed 5 Live Records
          </button>
          <a
            href="/customers.json"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-toolbar btn-outline"
            title="Inspect Raw JSON"
          >
            📄 View JSON ({customers.length})
          </a>
        </div>
      </header>

      {/* Requirement 3 & 5: UpdateMessage receiving customerName and updateCount via Props */}
      {updateCount > 0 && lastUpdatedName && (
        <section className="banner-region">
          <UpdateMessage customerName={lastUpdatedName} count={updateCount} />
        </section>
      )}

      {/* Notifications and Alerts */}
      {actionNotice && (
        <div className="notice-banner">
          <span>ℹ️ {actionNotice}</span>
          <button type="button" onClick={() => setActionNotice('')} className="btn-close">×</button>
        </div>
      )}
      {validationError && (
        <div className="error-banner">
          <span>⚠️ {validationError}</span>
          <button type="button" onClick={() => setValidationError('')} className="btn-close">×</button>
        </div>
      )}

      {/* Main Grid Content */}
      <main className="main-grid">
        {/* Left Column: Form Card (Create or Update) */}
        <div className="grid-col form-column">
          <div className="card">
            <div className="card-header">
              <div>
                <h2>{isEditing ? 'Update Customer Record' : 'Create Customer Record'}</h2>
                <p className="subtitle">
                  {isEditing
                    ? 'Customer ID and Username are immutable. Update hall & seating parameters below.'
                    : 'Enter customer details and dining requirements. Sequential ID will be assigned.'}
                </p>
              </div>
              <div className="mode-pill-toggle">
                <button
                  type="button"
                  className={`pill-btn ${!isEditing ? 'active' : ''}`}
                  onClick={handleStartCreate}
                >
                  Create
                </button>
                <button
                  type="button"
                  className={`pill-btn ${isEditing ? 'active' : ''}`}
                  onClick={() => selectedCustomer && handleStartEdit(selectedCustomer)}
                  disabled={!selectedCustomer}
                >
                  Update
                </button>
              </div>
            </div>

            <div className="card-body">
              <form onSubmit={!isEditing ? handleCreateSubmit : (e) => e.preventDefault()}>
                {/* Customer ID field (Only in edit mode; immutable per Requirement 6) */}
                {isEditing && (
                  <div className="form-group">
                    <label htmlFor="inputId">
                      Customer ID <span className="immutable-badge">🔒 Immutable</span>
                    </label>
                    <input
                      id="inputId"
                      type="text"
                      name="id"
                      value={formData.id}
                      disabled
                      className="input-disabled"
                      title="Customer ID cannot be modified"
                    />
                    <small className="field-hint">Requirement 6: Customer ID is permanently locked.</small>
                  </div>
                )}

                {/* Customer Name / Username (Immutable in edit mode; No numbers allowed per Req 6 & 7) */}
                <div className="form-group">
                  <label htmlFor="inputCustomerName">
                    Customer Name / Username{' '}
                    {isEditing ? (
                      <span className="immutable-badge">🔒 Immutable</span>
                    ) : (
                      <span className="required-star">* (Letters only, no numbers)</span>
                    )}
                  </label>
                  <input
                    id="inputCustomerName"
                    type="text"
                    name="customerName"
                    value={formData.customerName}
                    onChange={handleInputChange}
                    disabled={isEditing}
                    placeholder="e.g. Diya Sharma"
                    required={!isEditing}
                    className={isEditing ? 'input-disabled' : ''}
                    title={isEditing ? 'Username cannot be modified' : 'Letters and spaces only'}
                  />
                  {!isEditing && (
                    <small className="field-hint">
                      Requirement 7: Username must not contain numbers.
                    </small>
                  )}
                </div>

                {/* Phone Number */}
                <div className="form-group">
                  <label htmlFor="inputPhone">Phone Number</label>
                  <input
                    id="inputPhone"
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="e.g. 9841000002"
                  />
                </div>

                {/* Dining Hall Dimensions (Exp 1-3 integration) */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="inputHallWidth">Hall Width (m)</label>
                    <input
                      id="inputHallWidth"
                      type="number"
                      name="hallWidth"
                      min="5"
                      max="100"
                      value={formData.hallWidth}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="inputHallLength">Hall Length (m)</label>
                    <input
                      id="inputHallLength"
                      type="number"
                      name="hallLength"
                      min="5"
                      max="150"
                      value={formData.hallLength}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                {/* Seating Parameters */}
                <div className="form-row-2">
                  <div className="form-group">
                    <label htmlFor="inputTableCount">Table Count</label>
                    <input
                      id="inputTableCount"
                      type="number"
                      name="tableCount"
                      min="1"
                      max="100"
                      value={formData.tableCount}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="inputChairs">Chairs per Table</label>
                    <input
                      id="inputChairs"
                      type="number"
                      name="chairsPerTable"
                      min="1"
                      max="16"
                      value={formData.chairsPerTable}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                {/* Seating Capacity Calculation Banner */}
                <div className="calc-summary-box">
                  <div className="calc-item">
                    <span className="calc-label">Hall Area:</span>
                    <span className="calc-val">
                      {(Number(formData.hallWidth) || 0) * (Number(formData.hallLength) || 0)} m²
                    </span>
                  </div>
                  <div className="calc-item">
                    <span className="calc-label">Total Seating Capacity:</span>
                    <span className="calc-val highlight">
                      {(Number(formData.tableCount) || 0) * (Number(formData.chairsPerTable) || 0)} Chairs
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="form-actions">
                  {isEditing ? (
                    /**
                     * Requirement 4: Call an update-count function using the Update button's onClick
                     */
                    <button
                      type="button"
                      id="btnUpdateCustomer"
                      onClick={handleUpdateClick}
                      className="btn-primary"
                      disabled={loading}
                    >
                      {loading ? 'Updating...' : `Update Record (Count: ${updateCount})`}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      id="btnCreateCustomer"
                      className="btn-primary"
                      disabled={loading}
                    >
                      {loading ? 'Creating...' : 'Create Customer Record'}
                    </button>
                  )}

                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleStartCreate}
                      className="btn-secondary"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Right Column: Floor Plan Layout Preview & Summary */}
        <div className="grid-col layout-column">
          <DiningHallLayout customer={selectedCustomer} />
        </div>
      </main>

      {/* Bottom Section: Customer Directory (READ, UPDATE & DELETE Table) */}
      <section className="directory-section">
        <div className="card">
          <div className="card-header">
            <div>
              <h2>Registered Customers Database ({customers.length})</h2>
              <p className="subtitle">
                Requirement 8: Sequential IDs CUST001, CUST002... • Live CRUD Management
              </p>
            </div>
            <div className="search-box">
              <input
                type="text"
                placeholder="🔍 Search by ID, Name or Phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="table-responsive">
            <table className="customers-table">
              <thead>
                <tr>
                  <th>Customer ID</th>
                  <th>Username / Name</th>
                  <th>Phone</th>
                  <th>Hall Dimensions</th>
                  <th>Tables</th>
                  <th>Chairs/Tbl</th>
                  <th>Total Chairs</th>
                  <th>Updates</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="text-center py-4">
                      {customers.length === 0 ? (
                        <div>
                          <p>Database is empty.</p>
                          <button
                            type="button"
                            onClick={handleSeedFiveRecords}
                            className="btn-primary-soft btn-sm"
                          >
                            ⚡ Click to Seed 5 Live Records
                          </button>
                        </div>
                      ) : (
                        'No matching customers found for your search.'
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => {
                    const isSelected = selectedCustomerId === cust.id;
                    const totalChairs = (Number(cust.tableCount || cust.tables) || 0) * (Number(cust.chairsPerTable || cust.chairs) || 0);

                    return (
                      <tr
                        key={cust.id}
                        className={isSelected ? 'row-selected' : ''}
                        onClick={() => setSelectedCustomerId(cust.id)}
                      >
                        <td>
                          <span className="badge-id">{cust.id}</span>
                        </td>
                        <td>
                          <strong>{cust.name || cust.customerName}</strong>
                        </td>
                        <td>{cust.phone || '—'}</td>
                        <td>{cust.hallDimension || `${cust.hallWidth}m × ${cust.hallLength}m`}</td>
                        <td>{cust.tableCount || cust.tables}</td>
                        <td>{cust.chairsPerTable || cust.chairs}</td>
                        <td>
                          <span className="badge-capacity">{totalChairs} seats</span>
                        </td>
                        <td>
                          <span className="badge-count-sm">
                            {cust.updateCount || 0}
                          </span>
                        </td>
                        <td>
                          <div className="actions-cluster" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              className="btn-action btn-edit"
                              onClick={() => handleStartEdit(cust)}
                              title="Edit Record"
                            >
                              ✏️ Edit
                            </button>
                            <button
                              type="button"
                              className="btn-action btn-delete"
                              onClick={() => handleDelete(cust.id, cust.name || cust.customerName)}
                              title="Delete Record"
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

// Mount the React Application
const rootElement = document.getElementById('react-root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<CustomerUpdateApp />);
}

