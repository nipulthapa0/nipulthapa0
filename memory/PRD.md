# PRD — Trusted Worker Finder App

## Problem Statement
Build a mobile app where people can find good and trusted workers for jobs like carpentry, plumbing, electrical work, painting, masonry, and labor work.

## Architecture
- **Frontend:** Expo Router (React Native, mobile-first)
- **Backend:** FastAPI (`/api` routes)
- **Database:** MongoDB (Motor async client)
- **Core integration:** Frontend uses backend base URL from env (`EXPO_PUBLIC_BACKEND_URL` with fallback support)

## User Personas
1. **Homeowner / renter** needing reliable workers quickly.
2. **Small business owner** needing recurring maintenance help.
3. **Guest user** browsing and booking without account login (MVP mode).

## Core Requirements (Static)
- Search workers by category/city and optional GPS nearby filter.
- Trust-first worker cards (verified, ratings, completed jobs).
- Worker profile with details + reviews.
- Contact via call, WhatsApp, and in-app chat.
- Job request booking flow.
- View submitted requests by phone number.

## What’s Implemented
### 2026-03-11
- Built FastAPI marketplace backend with seeded workers/reviews and APIs:
  - `GET /api/categories`
  - `GET /api/workers` (city/category/search/verified/gps radius)
  - `GET /api/workers/{id}`
  - `GET /api/workers/{id}/reviews`
  - `POST/GET /api/job-requests`
  - `POST/GET /api/workers/{id}/chat`
- Built Expo mobile UI with bottom tabs and multi-screen flow:
  - Discover (hero + category filters + worker list)
  - Trusted workers tab
  - Requests tracking tab
  - Worker detail with trust signals and floating CTAs
  - 3-step job request wizard
  - In-app chat screen
- Added location permission config in `app.json` (Android + iOS usage description).
- Added tab testIDs for stable automation.
- Moved utility/service/type modules to `frontend/src/*` to avoid Expo Router route-tree warnings.
- Completed self-testing (curl + Playwright screenshots) and testing-agent pass on core flows.

## Prioritized Backlog
### P0 (Must do next)
- Add worker-side app/auth so requests/chats reach actual workers.
- Add admin moderation panel for verification approvals.
- Add stronger request validation + spam protection.

### P1
- Add favorites/saved workers.
- Add review creation from customers after job completion.
- Add richer GPS UX (auto city detection and distance chips).

### P2
- Add multilingual UI and localized categories.
- Add smart recommendation ranking based on history.
- Add richer profile media (portfolio images/videos).

## Next Tasks List
1. Introduce optional phone OTP login while preserving guest browse mode.
2. Add worker onboarding + verification status lifecycle.
3. Add request status updates from worker/admin side.
4. Add push notifications for chat and booking updates.
