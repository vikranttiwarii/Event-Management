# EventCraft — Event Management & Registration Platform

Full-stack multi-tenant event management and registration platform built for the **Addon Shareware Private Limited** hiring assignment. Organizations can sign up, create events, customize no-code landing pages, configure dynamic registration forms, manage free ticket categories & capacities, publish shareable public links, issue QR code passes, and manage participants from a dashboard.

---

## Tech Stack & Design Rationale

| Layer | Choice | Why Chosen |
| --- | --- | --- |
| **Frontend** | **Angular 20** (Standalone Components, Signals, Reactive & Template Forms, `@angular/cdk/drag-drop`) | Strong TypeScript type safety, clean modular routing/guards/interceptors, built-in form validation, and Angular CDK drag-and-drop for section & form field reordering. |
| **Backend** | **Node.js + Express** | Lightweight, fast REST API layer with clean middleware separation (JWT auth, Multer file uploads, Helmet, rate limiting, Nodemailer). |
| **Database** | **MongoDB + Mongoose** | Ideal for dynamic, schema-flexible features like customizable landing page sections/themes and arbitrary dynamic registration form fields/answers—while keeping normalized collections (`Organization`, `Event`, `TicketCategory`, `Registration`, `Admin`) with atomic conditional updates (`$expr: { $lt: [...] }`) to prevent seat overselling. |
| **Email** | **Nodemailer** | Supports any SMTP provider via `.env`, and automatically falls back to Ethereal/JSON sandbox mode in local development when `SMTP_HOST` is omitted. |
| **File Storage** | **Local Disk Storage (`Multer`)** | Zero-credential local image and participant file uploads served from `/uploads` with MIME type and 5 MB size validation. |
| **QR Tickets** | **`qrcode`** | Generates downloadable PNG QR code passes per registration with a unique `registrationId` and `qrToken`. |

---

## Database Schema & ER Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ EVENT : "owns"
    ORGANIZATION ||--o{ REGISTRATION : "receives"
    EVENT ||--o{ TICKET_CATEGORY : "defines"
    EVENT ||--o{ REGISTRATION : "collects"
    TICKET_CATEGORY ||--o{ REGISTRATION : "assigned_to"

    ORGANIZATION {
        ObjectId _id PK
        string name
        string email UK
        string phone
        string passwordHash
        string logoUrl
        string description
        boolean isActive
    }

    EVENT {
        ObjectId _id PK
        ObjectId organizationId FK
        string name
        string slug UK
        string category
        date date
        string startTime
        string endTime
        string mode
        string venue
        string status
        boolean registrationsClosed
        date registrationStartDate
        date registrationEndDate
        number maxRegistrations
        number totalRegistrations
        boolean isTakenDown
        object landingPage
        array formFields
    }

    TICKET_CATEGORY {
        ObjectId _id PK
        ObjectId eventId FK
        string name
        string description
        number capacity
        number registeredCount
        boolean isActive
    }

    REGISTRATION {
        ObjectId _id PK
        string registrationId UK
        ObjectId eventId FK
        ObjectId organizationId FK
        ObjectId ticketCategoryId FK
        string ticketCategoryName
        string participantName
        string participantEmail
        string participantPhone
        array answers
        string qrToken
        string emailStatus
    }

    ADMIN {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
    }
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** v20+ (tested on Node v22.21.1)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
```
Update `backend/.env` if needed (`MONGODB_URI`, `JWT_SECRET`, optional `SMTP_*`).

Seed sample organization, published event (`techfest-2027`), ticket categories, sample participants, and platform admin:
```bash
npm run seed
```

Start the backend API (`http://localhost:5000`):
```bash
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm start
```
Open `http://localhost:4200` in your browser.

### 3. Run Automated Backend Integration Tests
```bash
cd backend
# If using local installed mongod.exe on Windows without downloading binary:
$env:MONGOMS_SYSTEM_BINARY="C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe"
npm test
```

---

## Test Credentials (Created by `npm run seed`)

- **Organization Account:**
  - Email: `hello@novaevents.org`
  - Password: `Demo@12345`
- **Platform Admin Account:**
  - Email: `admin@eventcraft.local`
  - Password: `Admin@12345`
- **Sample Public Event URL:**
  - `http://localhost:4200/event/techfest-2027`
- **Sample Registration ID Lookup:**
  - `EVT-2026-DEMO01`

---

## Features Completed vs. Skipped

### Core Modules (1–9 & 11) — Completed
1. **Organization Registration & Authentication:** Sign-up with logo upload, bcrypt password hashing, JWT login/logout, server-side tenant isolation on all event & registration endpoints.
2. **Organization Dashboard:** Total events, active events, total registrations, upcoming vs. past events, recent registrations, quick create event CTA.
3. **Event Creation:** Step-by-step 4-stage wizard (basic details, schedule/venue/contact, banner/logo/gallery/promo video, initial ticket categories & registration window).
4. **Landing Page Builder:** 3 templates (`Modern Hero`, `Editorial Minimal`, `Vibrant Fest`), custom hero heading/subheading/CTA/banner, highlights, colors/fonts/corner radius theme controls, all 7 editable sections (`About`, `Schedule`, `Speakers`, `Sponsors`, `Venue`, `FAQs`, `Contact`), visibility toggles, up/down + drag-and-drop reordering, and live preview mode.
5. **Dynamic Registration Form Builder:** Preset & custom fields, mandatory/optional toggle, all 9 core types (`short_text`, `long_text`, `email`, `phone`, `number`, `dropdown`, `radio`, `checkbox`, `date`) + custom options + client & server validation.
6. **Ticket Categories & Capacity:** Multiple free ticket categories per event, capacity per category + overall event `maxRegistrations`, registration start/end dates, live remaining seat counts, atomic seat reservation & automatic closure when sold out or expired.
7. **Publishing & Public Link:** Unique readable slugs (`/event/:slug`), unauthenticated public landing + registration flow, publish/unpublish/close/cancel actions.
8. **Participant Registration:** Saves every dynamic field answer, generates unique `EVT-YYYY-XXXXXX` ID, confirmation screen, Nodemailer confirmation email (SMTP or sandbox preview).
9. **Event Management Dashboard:** Per-event stats, category capacity bars, participant table with full details modal, search by name/email/phone/ID, filter by ticket category & date range, CSV export, and full event lifecycle controls.
11. **UI/UX:** Responsive desktop/tablet/mobile layouts, client + server validation, loading spinners, empty states, toast notifications.

### Bonus Features — Completed
- **Admin Panel (Module 10):** Separate `/admin/login` and `/admin` dashboard to view platform totals, activate/deactivate organizations, and take down/restore events.
- **Downloadable QR Code Tickets:** PNG QR code generated on registration and downloadable on confirmation or `/ticket/:registrationId`.
- **Drag-and-Drop Reordering:** `@angular/cdk/drag-drop` in both Landing Page sections and Form Builder fields.
- **Multiple Landing Page Templates:** 3 distinct layout themes.
- **Multiple Gallery Images & Promotional Video Link** in Event Creation & Landing Page.
- **File Upload Field** (`file` type) + **Custom Validation Rules** (`minLength`, `maxLength`, `min`, `max`) in Dynamic Form Builder.
- **Registrations-Over-Time Chart** in Event Management Dashboard.
- **Automated API Integration Tests** (`backend/tests/api.test.js`).

### Known Issues / Limitations & Assumptions
- **File Storage:** Files are stored locally in `backend/uploads/`. On ephemeral cloud hosts (e.g., Render free tier), uploaded images reset on container redeploy unless swapped for Cloudinary/S3.
- **Email Delivery:** Without `SMTP_HOST` in `.env`, Nodemailer uses an Ethereal sandbox account (returning a preview URL on registration) or JSON transport so registrations succeed offline without external SMTP credentials.
- **Assumptions:**
  - All ticket categories are free (`price = 0`), as specified in the assignment.
  - Registration dates (`registrationStartDate`, `registrationEndDate`) are configured at the event level while seat quantities are enforced both per ticket category and against overall `maxRegistrations`.
  - Seat counts are reserved atomically at registration time; deleting a ticket category with existing registrations is blocked to preserve audit integrity (organizers can deactivate it instead).
