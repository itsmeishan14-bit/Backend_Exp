# Backend Programming Lab Experiments (Exp 1 – Exp 4)

A progressive collection of Backend Programming laboratory experiments building a complete **Dining Hall Reservation & Customer Management System** from static HTML/CSS/JS through Node.js HTTP APIs, Express.js CRUD with dynamic schema alteration, and React State/Props integration.

**Author:** Ishan Timalsina  
**USN:** `24BTRCN065`  

---

## Repository Structure

```text
Backend_Exp/
├── Exp1/   # Experiment 1: Static Dining Hall Floor Plan Studio (HTML5, CSS3, Vanilla JS)
├── Exp2/   # Experiment 2: Node.js HTTP Server & JSON Persistence (Port 3000)
├── Exp3/   # Experiment 3: Express.js Full CRUD, 5-Point Alteration & Dynamic Schema (Port 3001)
└── Exp4/   # Experiment 4: React 18 State & Props Customer Management System (Port 3002)
```

---

## Experiments Overview

### Experiment 1 (`Exp1/`) — Static Dining Hall Floor Plan Studio
- Interactive 2D dining hall blueprint with adjustable hall width, depth, table counts, chairs per table, and table shapes (`mixed`, `rectangle`, `round`, `square`).
- Multi-floor presets (**Floor 1: Cozy Bistro** and **Floor 2: Grand Banquet**), live area/density analytics, and per-table seat & status toggles.
- **Run:** Open `Exp1/index.html` directly in any modern browser.

### Experiment 2 (`Exp2/`) — Node.js Backend & JSON Persistence
- Native Node.js HTTP server (`server.js`, Port `3000`) persisting bookings to `Exp2/bookings.json`.
- **Features:** Auto-generated sequential Request IDs (`REQ-1001`, `REQ-1002`, ...), strict client & server validation (10-digit phone numbers, non-past event dates, positive dimensions), and full create/read/update/cancel endpoints.
- **Run:**
  ```bash
  cd Exp2
  npm starts
  # Open http://localhost:3000
  ```

### Experiment 3 (`Exp3/`) — Express.js CRUD, 5-Point Alteration & Dynamic Schema
- Built on **Express.js (`^5.2.1`)** (`server.js`, Port `3001`) using a non-destructive 3-tier JSON architecture:
  - `Exp2/bookings.json`: Read-only historical baseline.
  - `Exp3/bookings.json`: Altered Exp 2 copies & new Exp 3 reservations.
  - `Exp3/altered_bookings.json`: Dynamic custom properties & schema alterations (`ADD` / `DELETE` columns) mapped by `reqId`.
- Includes interactive **5-Point Alteration Studio** (`PATCH /alter/:reqId`) tracking changes to Phone, Name, Schedule, Hall Dimensions, and Seating Plan with changelog history.
- **Run:**
  ```bash
  cd Exp3
  npm install
  npm start
  # Open http://localhost:3001
  ```

### Experiment 4 (`Exp4/`) — React.js Customer Management System (State & Props)
- React 18 frontend (`CustomerUpdate.jsx`, `index.html`, `style.css`) paired with Express.js (`server.js`, Port `3002`) backed by `Exp4/customers.json`.
- **Key Requirements Implemented:**
  - `useState(0)` update counter synced with `UpdateMessage` receiving `customerName` and `count` via props (`"Thank you, [customerName]. You have updated your record N time(s)."`).
  - Immutable `Customer ID` (`CUST001`, `CUST002`, ...) and `Username` protection on updates.
  - Alphabetic username validation (numbers rejected).
  - Live visual dining hall preview for any table/chair count and full CRUD + Seed/Clear demo controls.
- **Run & Verify:**
  ```bash
  cd Exp4
  npm install
  npm start          # Open http://localhost:3002
  npm run demo       # Runs automated 10-requirement verification suite
  ```

