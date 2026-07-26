# UniChat — Web

UniChat is a real-time communication platform designed for university
communities. Originally developed as a WPF/.NET desktop application,
the project evolved into a modern web platform built with React and
Supabase, combining academic collaboration, community management,
voice communication and administration tools in a unified experience.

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
## Screenshots
## Project Tour
## Login
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/8454f6a9-1222-4ddf-b941-e0b7796f71c9" />
## Admin Panel
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/f143fce3-58d0-410a-8f47-84596eb35edf" />
  <img width="1363" height="665" alt="imagen" src="https://github.com/user-attachments/assets/b3a7f04d-e97b-4496-b47f-5b01784b15b2" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/b1313bde-29d5-4e34-851e-6cd073bd0a41" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/6169f04b-660d-4bcf-b7cb-294c677db742" />
  
### Academic Environment
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/177b5b81-b4fa-4a4f-bb57-605969eda5bc" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/51233c32-372d-4e54-b332-eea9c2dac117" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/fd145027-bb31-4ff2-8696-c0eb9e987803" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/aba9704a-641d-4ed6-9338-196ae4d1c72d" />

## Voice Channels
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/7226a726-f2d2-47b3-a63a-88340333794c" />
  <img width="1364" height="678" alt="imagen" src="https://github.com/user-attachments/assets/c4a03562-39ef-42ac-8c7e-6dae2c12af64" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/abaaa5ca-fd89-4231-82a5-3f79b5c6922a" />

## Community Servers 
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/349c21ca-96d8-4791-956e-8629308d02f7" />
  <img width="1366" height="683" alt="imagen" src="https://github.com/user-attachments/assets/dbc31b7d-5fb9-428e-bbdd-9cc98a18afe2" />
  
### Technical Support

### Authentication
---
## Key features

- Community servers inspired by Discord
- Institutional authentication
- Academic breakout rooms
- Embedded technical support chat
- Permission-based administration
- Realtime messaging
- Voice communication

## Database

The backend is powered by PostgreSQL (Supabase) and organized into domain-specific schemas for identity, messaging, academic management, security and operational services.

The database contains more than 30 versioned migrations, including Row Level Security (RLS) policies, audit triggers, RPC functions, reporting views and integrity constraints, providing a scalable and maintainable foundation for the application.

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

My primary contributions focused on the platform architecture, database design,
backend foundations and the functional analysis of several core modules.

### Software architecture
- Designed the feature-based architecture adopted by the frontend.
- Defined the separation between Model, Service, Controller (Hooks) and View.
- Organized the project structure to improve scalability, maintainability and modular development.
- Established conventions for integrating Supabase services with React.

### Database engineering
- Designed and refined the PostgreSQL database schema.
- Created and maintained SQL migrations.
- Implemented Row Level Security (RLS) policies.
- Developed RPC functions, triggers and audit mechanisms.
- Optimized relationships between academic, messaging and administration modules.

### Business analysis and workflow design
- Proposed functional workflows for multiple platform features.
- Designed the functional flow for the technical support module, including account deletion requests and administrator approval.
- Modeled the platform's role and permission interactions.
- Proposed functional improvements that were incorporated into the project.

### Product development
- Developed the first functional versions of the platform.
- Participated in the migration of the original desktop application to the web platform.
- Proposed the personal community server system inspired by Discord and collaborated in its implementation.
- Contributed to community servers, invitation workflows and channel management.
- Contributed to user profile improvements and overall platform usability.

### Security and authorization
- Designed the platform's role and permission model:
  - Student
  - Teacher
  - University Administrator
  - Super Administrator
  - Technical Support
- Planned authorization rules and protected route strategies.

### Collaboration
- Participated in architectural discussions and technical decision-making.
- Reviewed architectural proposals and contributed to feature planning.
- Collaborated with teammates throughout the development process.
