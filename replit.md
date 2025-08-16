# replit.md

## Overview

This is a full-stack synchronization application that connects RFMS (facilities management system) with Asana (project management tool). The system automatically creates and updates Asana tasks based on RFMS job data, providing a bridge between operational scheduling and project management workflows.

The application features a React-based dashboard for monitoring sync activities, managing API configurations, and viewing system statistics. It uses Express.js for the backend API and provides real-time updates on synchronization status between the two external systems.

## User Preferences

Preferred communication style: Simple, everyday language.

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