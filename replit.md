## Overview

This is a full-stack synchronization application designed to integrate RFMS (facilities management system) with Asana (project management tool). Its primary purpose is to automate the creation and updating of Asana tasks based on RFMS job data, bridging operational scheduling and project management workflows.

The system features a React-based dashboard for monitoring sync activities, managing API configurations, and displaying system statistics. An Express.js backend provides the API, facilitating real-time updates on synchronization status between RFMS and Asana. Key capabilities include automated hourly synchronization, multi-task type support (pre-walks, subfloor pre-walks, post-walks) with business day calculations, update detection for existing Asana tasks, and duplicate prevention.

## User Preferences

Preferred communication style: Simple, everyday language.
Theme preference: Light theme.
Design preferences: Responsive navigation that works well on mobile devices.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript (Vite build tool)
- **UI Components**: Shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS
- **State Management**: TanStack Query (React Query)
- **Routing**: Wouter
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript (ESM modules)
- **API Design**: RESTful API
- **Session Management**: Express sessions with PostgreSQL store
- **Error Handling**: Centralized middleware
- **Development**: Hot reload with Vite middleware

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM
- **Schema Management**: Drizzle Kit (migrations, schema sync)
- **Connection**: Neon Database (serverless PostgreSQL)
- **Storage Pattern**: Repository pattern
- **Session Store**: PostgreSQL-backed using connect-pg-simple

### Authentication and Authorization
- **Session-based Authentication**: Express sessions with secure cookies
- **User Management**: Basic username/password
- **API Security**: Session validation
- **Development Mode**: Simplified authentication

### UI/UX Decisions
- **Responsive Design**: Mobile-first approach with adaptive navigation (full menu bar for desktop, condensed header for tablet, sheet-based sidebar for mobile).
- **Theme**: Light theme with blue accents.
- **Dashboard**: Weekly calendar grid with clickable order numbers linking to RFMS mobile interface. Real-time pre-walk status indicators on job cards (green, orange, gray dots).
- **Order Details**: Integrated Asana tasks section with intelligent address parsing and fuzzy matching for task search.

### Technical Implementations & Feature Specifications
- **RFMS-to-Asana Sync**: Automated hourly sync; creates pre-walks (1 business day before install), subfloor pre-walks (10 business days before LVP install), and post-walks (10 business days after carpet install). Detects install date changes in RFMS and updates Asana task due dates with transparent comments. Prevents duplicate task creation.
- **Order Number Parsing System**: Advanced RFMS parser extracts subdivision, job type, and lot numbers using multiple patterns, integrated with database records, and provides confidence scores.
- **Contact and Subdivision Management**: Full CRUD operations for companies, subdivisions, and contacts with comprehensive cascade deletion, proper foreign key handling, and role-based assignments. Includes detailed error handling for API mutations.
- **Pre-Walk Status Indicators**: Displays real-time status of pre-walk tasks on dashboard job cards, identifying tasks by job type and address matching.
- **Asana Task Search Integration**: API endpoint and UI component to search and display related Asana tasks by address in order details, with fuzzy matching and direct Asana links.

## External Dependencies

- **RFMS API**: RFMS Schedule Pro API for job search, individual job details, and session management.
- **Asana API**: Official Asana API client for task management.
- **Neon Database**: Serverless PostgreSQL database solution.