# DINING MANAGEMENT SYSTEM - EXPERIMENT 3
## Customer Registration CRUD with Dynamic Properties and Schema Alteration

---

### Student & Course Metadata
- **Student Name:** Manush Dip Budhathoki
- **University Seat Number (USN):** 24BTRCN065
- **Course:** Backend Programming
- **Department:** Computer Science & Engineering
- **Assignment:** Experiment 3 - Multi-Tier JSON CRUD & Dynamic Schema Alteration

---

## 1. Introduction

The **Dining Management System** is an advanced backend web application engineered to manage dining hall reservations, seating capacities, and dynamic customer customizations. In Experiment 3, the project transitions from a static reservation visualizer into a full-featured, multi-tiered backend architecture providing complete **Create, Read, Update, and Delete (CRUD)** capabilities, dynamic property injection, and live schema alteration.

The system retains the complete dining hall floor plan visualizer, multi-floor specifications, and the five-point alteration system from prior experiments while adopting an isolated, safe multi-file JSON storage architecture that guarantees the immutability of historical baseline data.

---

## 2. Objectives

1. **Implement Complete CRUD Operations**: Provide native endpoints to create, retrieve, update, and delete reservations directly within Experiment 3.
2. **Establish Multi-Tier JSON Storage Architecture**: Decouple storage into:
   - `Exp2/bookings.json`: Read-only historical baseline.
   - `Exp3/bookings.json`: Exp3-created records and altered Exp2 copies.
   - `Exp3/altered_bookings.json`: Dynamic custom properties.
3. **Automate Seating Capacity Calculation**:
   $$\text{Total Chairs} = \text{Number of Tables} \times \text{Chairs Per Table}$$
4. **Preserve Five-Point Alteration System**: Support category-specific alterations for Customer Name, Phone Number, Schedule (Date & Day), Hall Dimensions, and Seating Plan with audit history logging.
5. **Support Dynamic Property Injection**: Allow users to attach arbitrary custom attributes (e.g., Catering, Decoration, VIP Notes) per reservation without schema constraints.
6. **Implement Live Schema Alteration**: Support `ADD COLUMN` and `DELETE COLUMN` operations targeting either individual reservations or the global dataset with default values.
7. **Ensure Data Integrity & Backward Compatibility**: Protect core fields from accidental deletion, maintain consistent API contract, and prevent baseline record corruption.

---

## 3. System Architecture & Multi-Tier Storage Model

### 3.1 Three-Tier Storage Layout

| Storage Layer | File Path | Operational Role & Isolation Guarantee |
| :--- | :--- | :--- |
| **Baseline Store** | `Exp2/bookings.json` | Baseline historical reservations. Strictly **read-only**; never modified, appended, or deleted by Exp3. |
| **Core Records Store** | `Exp3/bookings.json` | Stores newly created Exp3 reservations and complete snapshots of altered Exp2 records matched via `reqId`. |
| **Dynamic Properties Store** | `Exp3/altered_bookings.json` | Stores additional custom properties (e.g., Catering, VIP, Theme) mapped by `reqId` without schema rigidity. |

### 3.2 Data Resolution & Merging Pipeline

```mermaid
flowchart TD
    A["Client Request: GET /api/bookings"] --> B["Read Exp2/bookings.json (Baseline)"]
    A --> C["Read Exp3/bookings.json (Altered / New)"]
    A --> D["Read Exp3/altered_bookings.json (Custom Fields)"]
    B --> E["Match Records by reqId"]
    C --> E
    E --> F{"Is Record Altered in Exp3?"}
    F -- "Yes" --> G["Use Exp3 Core Snapshot (altered: true)"]
    F -- "No" --> H["Use Exp2 Baseline Snapshot (altered: false)"]
    G --> I["Merge Custom Properties from altered_bookings.json"]
    H --> I
    I --> J["Compute Seating Metrics (Total Chairs = Tables × Chairs/Table)"]
    J --> K["Return Unified De-duplicated JSON Array to Client"]
```

---

## 4. Technologies Used

- **Node.js & Express.js**: Asynchronous backend server, HTTP request routing, middleware JSON parsing, and atomic file system operations.
- **Vanilla JavaScript (ES6+)**: Frontend DOM rendering, modal controller, asynchronous `fetch` integration, and dynamic property rendering.
- **HTML5 & CSS3 Grid/Flexbox**: Responsive UI, brutalist layout cards, status badges, and 2D dining layout rendering.
- **JSON Document Store**: Lightweight, safe file-based persistence with validation and atomic write operations.

---

## 5. Core Implementation Details

### 5.1 Seating Capacity Calculation
Whenever a reservation is created or updated, the system computes total chairs automatically:
```javascript
const totalChairs = numTables * numChairs;
totals: {
  tables: numTables,
  chairsPerTable: numChairs,
  totalChairs: totalChairs
}
```

### 5.2 Five-Point Alteration Preservation
The endpoint `PATCH /alter/:reqId` preserves the five specialized alteration categories:
1. **Phone Number**: Validates 10-digit numeric format.
2. **Customer Name**: Trims and validates name string.
3. **Schedule**: Updates event date (future dates enforced) and day of the week.
4. **Hall Dimensions**: Updates hall width and length, automatically synchronizing `hallDimension` string.
5. **Seating Plan**: Reconfigures tables, chairs per table, table shape (round/rectangular), layout style (banquet/classroom), and floor level (Floor 1/Floor 2).

### 5.3 Dynamic Schema Alteration Engine
- **Add Column (`POST /alter/add-field`)**: Injects new key-value pairs into `altered_bookings.json` for target `'all'` or specific `reqId`.
- **Delete Column (`POST /alter/delete-field`)**: Removes keys from `altered_bookings.json`. Strictly blocks deletion of protected core reservation fields (`reqId`, `name`, `phone`, `date`, `hallDimension`, etc.).

---

## 6. REST API Endpoint Specification

| Method | Endpoint | Description | Status Code |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/status` | Health check and Exp2/Exp3 connectivity | `200 OK` |
| `GET` | `/api/exp2-bookings` | Baseline read-only records from Exp2 | `200 OK` |
| `GET` | `/api/bookings` | Merged unified reservations with custom fields | `200 OK` |
| `GET` | `/api/bookings/:reqId` | Single reservation with merged properties | `200 OK` / `404` |
| `GET` | `/api/latest` | Most recently created or updated reservation | `200 OK` / `404` |
| `POST` | `/api/book` | Create new reservation directly in Exp3 | `201 Created` |
| `PUT` | `/api/bookings/:reqId` | Full update of core fields and custom properties | `200 OK` / `404` |
| `PATCH` | `/alter/:reqId` | Apply five-point category alteration with history | `200 OK` / `400` |
| `DELETE` | `/delete/:reqId` | Delete Exp3 record or revert altered record to baseline | `200 OK` / `404` |
| `POST` | `/alter/add-field` | Add dynamic column/property (all or individual) | `200 OK` / `400` |
| `POST` | `/alter/delete-field` | Remove dynamic column/property safely | `200 OK` / `400` |
| `GET` | `/api/alter/fields` | List all registered dynamic property keys | `200 OK` |

---

## 7. Verification & Automated Test Results

An automated test suite (`test_suite.js`) executing 15 comprehensive verification scenarios was evaluated against the live system:

| Test # | Verification Scenario | Expected Outcome | Result |
| :---: | :--- | :--- | :---: |
| **1** | Health Check & Connectivity (`GET /api/status`) | `200 OK`, Exp2 baseline reachable | **PASSED** |
| **2** | Baseline Bookings Retrieval (`GET /api/exp2-bookings`) | `200 OK`, exactly 5 historical records | **PASSED** |
| **3** | Unified Merged Records (`GET /api/bookings`) | `200 OK`, properly tagged with `altered` flag | **PASSED** |
| **4** | Direct Reservation Creation (`POST /api/book`) | `201 Created`, unique `reqId`, capacity calculated | **PASSED** |
| **5** | Create Validation Guard | `400 Bad Request` on invalid phone, dimension, or past date | **PASSED** |
| **6** | Five-Point Alteration System (`PATCH /alter/:reqId`) | `200 OK`, category fields updated with history | **PASSED** |
| **7** | Full Update Endpoint (`PUT /api/bookings/:reqId`) | `200 OK`, `reqId` and `createdAt` preserved | **PASSED** |
| **8** | Dynamic Property to Single Record | `200 OK`, stored in `altered_bookings.json` | **PASSED** |
| **9** | Dynamic Property Globally (`target: 'all'`) | `200 OK`, assigned default value across records | **PASSED** |
| **10** | Delete Dynamic Property (`POST /alter/delete-field`) | `200 OK`, property purged safely | **PASSED** |
| **11** | Protected Core Fields Security Check | `400 Bad Request` on attempting to drop core fields | **PASSED** |
| **12** | Delete Exp3 Record (`DELETE /delete/:reqId`) | `200 OK`, record and custom fields removed | **PASSED** |
| **13** | Exp2 Read-Only Baseline Immutability Guarantee | `Exp2/bookings.json` size strictly unchanged (4,017 bytes) | **PASSED** |
| **14** | Revert Altered Exp2 Record to Baseline | `200 OK`, Exp3 copy deleted, Exp2 original restored | **PASSED** |
| **15** | Seating Capacity Formula Across All Endpoints | Total Chairs = Tables × Chairs/Table verified | **PASSED** |

**Summary: 15 / 15 Tests Passed (100% Success Rate)**

---

## 8. Conclusion

Experiment 3 successfully implements an extensible, non-destructive architecture for the Dining Hall Reservation System. By decoupling baseline data, core alterations, and dynamic schema properties into three dedicated JSON files, the backend provides full CRUD flexibility and schema evolution without risking baseline data loss or requiring database downtime. Seating metrics and layout visualizations are preserved and updated in real-time, delivering a solid foundation for the Experiment 4 React-based Customer Management System.

