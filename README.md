# Hostel Room Records Management System

A full-stack Hostel Room Records Management System built with **React.js (Vite)**, **Node.js + Express.js**, and **PostgreSQL**.

## Project Structure

```text
hostel-management/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   │   ├── dashboardController.js
│   │   │   ├── roomController.js
│   │   │   └── studentController.js
│   │   ├── middleware/errorHandler.js
│   │   ├── routes/
│   │   │   ├── dashboardRoutes.js
│   │   │   ├── roomRoutes.js
│   │   │   └── studentRoutes.js
│   │   ├── utils/validators.js
│   │   └── app.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── database/
│   └── schema.sql
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── components/
│   │   │   ├── DashboardView.jsx
│   │   │   ├── DeleteConfirmModal.jsx
│   │   │   ├── EditStudentModal.jsx
│   │   │   ├── RoomsView.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── StudentForm.jsx
│   │   │   └── StudentRecordsView.jsx
│   │   ├── utils/validation.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Features

- **Dashboard**: Real-time summary cards (`Total Students`, `Total Rooms`, `Occupied Rooms`, `Available Rooms`), block occupancy progress, and recent student registrations.
- **Student Registration Form**: Auto-generated Student ID preview, required field validation, unique register number enforcement, phone number validation, room type matching, and live room capacity checking.
- **Hostel Student Records Table**: Displays all saved PostgreSQL records with live search by Student Name or Register Number, plus Edit and Delete actions.
- **Room Management**: View room numbers, hostel blocks, room types (`Single`, `Double`, `Triple`), capacity, occupied beds, available beds, and current occupants.

---

## 1. PostgreSQL Database Setup

### Option A: Using `psql` CLI

1. Create the database:
   ```sql
   CREATE DATABASE hostel_management;
   ```
2. Run the schema script against `hostel_management`:
   ```bash
   psql -U postgres -d hostel_management -f database/schema.sql
   ```

### Option B: Using pgAdmin 4

1. Open **pgAdmin 4** and connect to your PostgreSQL server.
2. Right-click **Databases** -> **Create** -> **Database...** and name it `hostel_management`.
3. Right-click `hostel_management` -> **Query Tool**.
4. Open `database/schema.sql` and click **Execute (F5)**.

This creates the `rooms` and `students` tables with foreign keys, indexes, and 12 sample rooms (without any fake student records).

---

## 2. Backend Setup (Node.js + Express)

1. Navigate to the backend folder and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5000
   CORS_ORIGIN=http://localhost:5173

   PGHOST=localhost
   PGPORT=5432
   PGDATABASE=hostel_management
   PGUSER=postgres
   PGPASSWORD=your_postgres_password
   ```
3. Start the backend server:
   ```bash
   npm run dev
   ```
   Backend runs at: `http://localhost:5000`

### REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API health check |
| `GET` | `/api/dashboard` | Dashboard counts, next Student ID, recent students |
| `GET` | `/api/rooms` | All rooms with occupied/available bed counts |
| `GET` | `/api/students` | All students (supports `?search=` by name or register number) |
| `GET` | `/api/students/:id` | Single student record |
| `POST` | `/api/students` | Register a new student (transactional capacity check) |
| `PUT` | `/api/students/:id` | Update a student record |
| `DELETE` | `/api/students/:id` | Delete a student record |

---

## 3. Frontend Setup (React + Vite)

1. Navigate to the frontend folder and install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. (Optional) Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Frontend runs at: `http://localhost:5173`
