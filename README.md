# UniChat — Web

Real-time communication platform for university environments. Migration of 
the original desktop application (WPF / .NET 8) to the web, with a Supabase 
backend (PostgreSQL + Auth + Realtime).

> **Stack:** React 19 · TypeScript · Vite · Tailwind CSS · Framer Motion · Supabase JS · React Router · LiveKit (WebRTC)

🔗 **Live demo:** [unichat-web-omega.vercel.app](https://unichat-web-omega.vercel.app)

## Overview

UniChat integrates real-time messaging, voice channels, academic management, 
collaborative breakout rooms, community servers with invite links, an 
admin panel, and a technical support module — all in a single platform 
designed for the university environment.

## Architecture

**Feature-based pattern** with internal layers per feature (instead of 
classic MVC, which doesn't fit React's component model):

| Layer        | File           | Responsibility                                   |
| ----------- | --------------------------- | ------------------------------------------------- |
| Model       | `model.ts`                  | Domain types and validation        |
| Service     | `service.ts`                | Single point of access to the database      |
| Controller  | `hooks.ts`                  |State and use-case logic                       |
| View        | `view/*.tsx`, `components/` | Presentation; never accesses data directly|

```
src/
├── app/ Routing, session and context providers
├── features/
│ ├── auth/ Authentication and registration
│ ├── chat/ Real-time messaging
│ ├── academic/ Academic context (courses, breakout rooms)
│ ├── personal/ Personal context (channels, stories)
│ ├── servidor/ Community servers and invitations
│ ├── voz/ Voice and video channels
│ ├── admin/ Admin panel
│ ├── soporte/ Technical support dashboard
│ └── profile/ User profile
├── shared/ Shared components, types and utilities
└── supabase/
├── functions/ Edge Functions (serverless backend)
└── migrations/ Versioned database schema (SQL)
```

---
## Key features

- **Secure authentication** — JWT, institutional identity verification, role-based route protection
- **Real-time chat** — messaging via Supabase Realtime, local conversation caching
- **Voice channels** — audio/video communication via LiveKit (WebRTC)
- **Academic management** — courses, groups, collaborative breakout rooms
- **Community servers** — creation, invitations, member management
- **Admin panel** — user management, academic catalog, announcements, audit log, reports, support tickets
- **Technical support module** — case inbox with embedded chat, assignment and tracking (in integration)

## Database

PostgreSQL schema (via Supabase) organized across multiple domain-specific 
schemas (identity, chat, academic, security, operations), with 30+ 
versioned migrations including: audit triggers, Row Level Security 
policies, RPC functions for complex business logic, and reporting views.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Storage, Edge Functions)
- **Real-time communication:** Supabase Realtime (chat) + LiveKit (voice/video)
- **Deployment:** Vercel (frontend) + Supabase Cloud (backend)

## Local setup

```bash
npm install
npm run dev
npm run build
```

Requires a `.env.local` file with credentials from your own Supabase 
project (see `.env.example` for the required variables). No real 
credentials are included in this repository for security reasons.

## Screenshots

| Home | Authentication (mobile) |
|---|---|
| ![Home](./docs/screenshots/home.png) | ![Auth mobile](./docs/screenshots/auth-mobile.png) |

![App start](./docs/screenshots/start.png)

## Development team

Group project developed for the Web Engineering course (UCV Piura, 2026):

- Castro Palacios, Daniel Jair
- Flores Riofrio, Arturo Joseloy
- Giron Chumacero, Eddyl Leonel
- Pazo Purizaca, Guillermo Arturo
- **Saldaña Peralta, Cristopher Joel**
- Alva Juarez, Juan de Dios
- Cordova Rios, Gabriel de Jesus

## My contribution (Cristopher Joel Saldaña Peralta)

- Database schema design and refinement
- Development of the platform's first functional versions
- Design of the role and permission system (Student, Teacher, University 
  Administrator, Super Administrator, Technical Support)
- Functional improvement proposals for the team

## Note

This repository is a personal copy of a team project, for portfolio 
purposes. The main repository (private) is maintained by the development 
team.
