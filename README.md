# CivicDesk — Municipal Service & Issue Reporting Portal

A complete, full-stack **CivicDesk** application built with **React**, **Vite**, **Node.js**, **Express**, and **SQLite** (using Node's built-in `node:sqlite` engine for zero native-build setup). Designed with a modern, responsive **blue-and-white government portal interface**, professional icons, cards, clean navigation, and mobile bottom-bar support.

## Features

- **Modern Blue & White Government UI**: Clean navy-blue sidebar, official service banner, crisp white elevated cards, accessible contrast, optional dark mode toggle, and responsive layouts across desktop, tablet, and mobile.
- **Role-Based Authentication**: Real JWT authentication and `bcryptjs` password hashing for **Citizen**, **Staff Officer**, and **Admin** roles, with instant demo login cards on the sign-in modal.
- **SQLite Persistence (`server/data/civicdesk.db`)**: Normalized schema for `users`, `departments`, `issues`, `issue_comments`, `issue_activity`, `issue_upvotes`, `announcements`, and `notifications` with WAL mode, foreign keys, and realistic sample data seeded on first boot.
- **Complete Service Request Desk**:
  - Submit tickets with category auto-routing, dynamic SLA calculation, click-to-pin map location, and photo upload (`multer`, 5 MB limit).
  - List view and Kanban board view with multi-criteria filtering, sorting, and live search.
  - Slide-over ticket detail drawer with status stepper, upvote toggle, staff triage controls, public comments vs. internal staff notes, full audit trail, and citizen 5-star satisfaction rating.
  - Formula-safe **CSV export** for staff and administrators.
- **Interactive City Ward Map**: Custom responsive SVG map with 6 clickable municipal wards, color-coded pins by status or priority, hover previews, and pulsing critical indicators.
- **Analytics & Public Notices**: Recharts visualizations (30-day trend, status donut, category bars, ward volume, department SLA scorecard) and pinned municipal advisories.
- **Admin Console**: Configure department heads and SLA targets, manage user roles & department assignments, and monitor live SQLite telemetry.

## Demo Accounts

| Role | Email | Password |
|---|---|---|
| Citizen | `citizen@civicdesk.gov` | `citizen123` |
| Staff Officer | `officer@civicdesk.gov` | `officer123` |
| Administrator | `admin@civicdesk.gov` | `admin123` |

## Project Structure

```text
client/          # React 18 + Vite frontend (blue & white government UI)
  src/
    components/  # WardMap, AuthModal, ReportIssueModal, IssueDetailDrawer, Badges, Icons
    context/     # AuthContext (JWT session & notifications)
    views/       # Overview, Issues (List & Board), Map, Analytics, Updates, Admin
server/          # Node.js + Express + SQLite REST API
  src/
    routes/      # auth, meta, issues, community
    db.js        # SQLite schema & helpers
    seed.js      # Realistic seed data loader
scripts/dev.js   # Runs API (:5000) and Vite (:5173) together
```

## Running Locally

```powershell
# 1. Start both Express API (:5000) and Vite dev server (:5173)
npm.cmd run dev

# 2. Or build for production and serve everything from Express (:5000)
npm.cmd run build
npm.cmd start

# 3. Reset & re-seed the SQLite database anytime
node server/src/seed.js --force
```

> Requires **Node.js 22.5+** (uses built-in `node:sqlite`). On Windows PowerShell where `npm.ps1` may be restricted by execution policy, use `npm.cmd`.
