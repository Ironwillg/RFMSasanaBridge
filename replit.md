# replit.md

## Overview

This is a full-stack synchronization application that connects RFMS (facilities management system) with Asana (project management tool). The system automatically creates and updates Asana tasks based on RFMS job data, providing a bridge between operational scheduling and project management workflows.

The application features a React-based dashboard for monitoring sync activities, managing API configurations, and viewing system statistics. It uses Express.js for the backend API and provides real-time updates on synchronization status between the two external systems.

## User Preferences

Preferred communication style: Simple, everyday language.
Theme preference: Light theme (rolled back from dark theme on 2025-01-19)
Design preferences: Responsive navigation that works well on mobile devices

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens and CSS variables
- **State Management**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation schemas

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ESM modules
- **API Design**: RESTful API endpoints for CRUD operations and sync management
- **Session Management**: Express sessions with PostgreSQL session store
- **Error Handling**: Centralized error handling middleware with structured error responses
- **Development**: Hot reload with Vite middleware integration

### Data Storage Solutions
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **Schema Management**: Drizzle Kit for migrations and schema synchronization
- **Connection**: Neon Database serverless PostgreSQL connection
- **Storage Pattern**: Repository pattern with in-memory fallback for development
- **Session Store**: PostgreSQL-backed session storage using connect-pg-simple

### Authentication and Authorization
- **Session-based Authentication**: Express sessions with secure cookie configuration
- **User Management**: Basic user account system with username/password authentication
- **API Security**: Session validation for protected endpoints
- **Development Mode**: Simplified authentication flow for development environment

### External Service Integrations
- **RFMS API Integration**: Custom service class for fetching job data from RFMS API
- **Asana API Integration**: Official Asana API client wrapper for task management
- **Sync Engine**: Automated bidirectional synchronization between RFMS jobs and Asana tasks
- **Health Monitoring**: Connection status tracking and API health checks
- **Error Recovery**: Retry mechanisms with exponential backoff for failed API calls

### Order Number Parsing System
- **RFMS Parser Service**: Advanced parsing engine for extracting subdivision, job type, and lot numbers from RFMS order numbers
- **Multiple Pattern Support**: Four built-in parsing patterns (standard dash, compact, dot-separated, extended format)
- **Database Integration**: Intelligent matching with subdivision and job type records from PostgreSQL
- **Confidence Scoring**: Algorithm provides 0-1 confidence scores for parsing accuracy
- **Batch Processing**: Support for parsing multiple order numbers simultaneously
- **Fuzzy Matching**: Fallback parsing when exact patterns fail
- **Testing Interface**: Web-based parser testing tool for validation and pattern debugging

### Contact and Subdivision Management
- **Master Data Tables**: Complete CRUD operations for companies, subdivisions, and contacts
- **Assignment System**: Contact-subdivision assignments with role-based permissions and primary/secondary designations
- **Change Tracking**: Full audit trail with timestamps for all data modifications
- **Relationship Management**: Hierarchical company-subdivision-contact relationships with proper foreign key constraints

### User Interface and Navigation
- **Responsive Design**: Mobile-first responsive navigation with hamburger menu for small screens
- **Adaptive Layout**: Navigation adapts from full menu bar (desktop) to condensed header (tablet) to mobile sidebar (phone)
- **Mobile Navigation**: Sheet-based sidebar navigation accessible via hamburger menu on screens smaller than lg breakpoint
- **Theme**: Light theme with blue accents, professional appearance across all screen sizes
- **Breakpoint Strategy**: Desktop (lg+), tablet (md-lg), mobile (sm and below) with appropriate navigation patterns for each