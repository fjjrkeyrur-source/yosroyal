# YOSBROS ROYALE — GOD ADMIN PANEL Guide

## Overview
**YOSBROS GOD ADMIN** is a full-stack server-authenticated AAA administration console for **YOSBROS ROYALE**. It runs alongside the game inside the Express + TypeScript backend (`server.ts`) and syncs live game configuration (`/api/game-config`) directly with the player lobby and modes.

## Running Locally & Production
- **Development**: `npm run dev` (`tsx server.ts` on `http://0.0.0.0:3000`)
- **Production Build & Start**: `npm run build` followed by `npm run start` (`node server.ts`)

### Environment Variables (`.env.example`)
- `PORT=3000`
- `ADMIN_SESSION_SECRET=` — HMAC signing secret for admin session tokens and AES-256-GCM encrypted backups (falls back to a fresh CSPRNG secret at startup if unset).
- `ADMIN_INITIAL_PASSWORD=` — Optional seed override for initial local setup (`1234567` is used only during initial local database bootstrap if `data/admin-db.json` does not exist yet).

## Initial Credentials & Mandatory First-Login Hardening
- **Initial Username**: `admin`
- **Initial Setup Password**: `1234567` *(for local initialization & testing only — replace immediately upon first sign-in)*
- Passwords are stored exclusively as `bcrypt` hashes inside `data/admin-db.json` (`data/` is git-ignored).
- On first login (`mustChangePassword: true`), all admin data and mutation APIs return `403 PASSWORD_CHANGE_REQUIRED` until the admin sets a strong new password (8+ characters combining letters and numbers).

## Security Safeguards
- **Brute-Force Rate Limiting**: Locks login for the configured lockout window (`15m` default) after repeated invalid attempts (`5` default), returning HTTP `429`.
- **Session Handling**:
  - When *"Remember session securely"* is checked, the server sets an `HttpOnly; Secure; SameSite=None; Partitioned` cookie.
  - Non-remembered sessions keep the signed token strictly in JavaScript memory (`Authorization: Bearer`) — never in `localStorage` or `sessionStorage`.
  - Idle inactivity watchdog automatically terminates expired sessions.
- **CSRF Protection**: State-changing `/api/admin/*` routes verify same-origin headers and require `X-Requested-With: YOSBROS-GOD-ADMIN`.
- **Two-Factor Authentication (TOTP MFA)**: Staff accounts can enroll and enforce RFC 6238 6-digit TOTP verification under **Staff & MFA**.
- **Human-in-the-Loop Anti-Cheat**: Single-indicator permanent auto-bans are blocked; penalties require human review confirmation and a documented audit reason.
- **Immutable Audit Logs**: `PUT`, `PATCH`, `POST`, and `DELETE` requests to `/api/admin/audit-logs*` are rejected with HTTP `403` and logged as tamper attempts.
- **Encrypted Backups**: Super Admins can download AES-256-GCM encrypted JSON snapshots under **Global Settings**.

## RBAC Roles
- `SUPER_ADMIN` — Full system control including server restart/maintenance (with password re-verification), staff management, global settings, and encrypted backups.
- `ADMIN` — Full player, progression, economy, gameplay, match, anti-cheat, and support operations.
- `MODERATOR` — Player moderation, squad/chat review, anti-cheat review, and support tickets.
- `SUPPORT` — Player lookup, squad moderation read, and support ticket resolution.
- `CONTENT_MANAGER` — Battle Pass, Shop, Weapons, Maps, Game Modes, Quests, Events, and Announcements.
- `ANALYST` — Read-only dashboards, telemetry, ranked leaderboards, match logs, audit logs, and compliance exports.
