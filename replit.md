# replit.md

## Overview

This is a full-stack synchronization application that connects RFMS (facilities management system) with Asana (project management tool). The system automatically creates and updates Asana tasks based on RFMS job data, providing a bridge between operational scheduling and project management workflows.

The application features a React-based dashboard for monitoring sync activities, managing API configurations, and viewing system statistics. It uses Express.js for the backend API and provides real-time updates on synchronization status between the two external systems.

## User Preferences

Preferred communication style: Simple, everyday language.
Theme preference: Light theme (rolled back from dark theme on 2025-01-19)
Design preferences: Responsive navigation that works well on mobile devices

## Recent Changes

**2025-01-19**: RFMS Schedule Pro API Integration Completed
- Successfully connected to RFMS API using HTTP Basic Auth with Store Queue and API Key
- Implemented correct endpoints discovered through VBA code analysis:
  - `POST /v2/jobs/find` for job search with date range filtering
  - `GET /v2/job/{jobId}` for individual job details
- Session token authentication working properly via `/v2/session/begin`
- Successfully retrieving live job data (73+ scheduled jobs tested)
- API service handles RFMS date formats and data transformation
- Integration ready for Asana sync automation workflow
- Dashboard features weekly calendar grid with clickable order numbers linking to RFMS mobile interface
- Order numbers link format: `https://app.rfms.online/#/rfmsorder/[ordernumber]/order?isquote=false`
- Enhanced job data using Get Job API for customer names, crew details, and richer information
- **Fixed 1-day date offset bug**: Eliminated timezone conversions causing jobs to display on incorrect dates
- **Enhanced crew context**: Added crew names to summary rows for constant visual context when scrolling
- **Code cleanup**: Removed redundant RFMS testing endpoints (/api/rfms/test-*) now that dashboard uses live data

**2025-01-21**: Centralized Asana Sync Management Completed
- **NEW FEATURE**: Created unified Asana Sync Management page that consolidates all sync-related settings into one centralized interface
- **Streamlined Configuration**: Previously scattered across Configuration page, Job Types page, and Sync Automation page
- **Comprehensive Management Interface**: New `/asana-sync` route with tabbed interface including:
  - **Overview Tab**: System health status (RFMS, Asana, Database connections) and sync statistics
  - **Connection Tab**: Asana API credentials and workspace configuration  
  - **Pre-walk Tasks Tab**: Job type-specific pre-walk task configuration with toggle controls for each job type
  - **Assignments Tab**: Task assignment rules showing contacts with Asana user IDs
  - **Settings Tab**: Sync automation settings, intervals, retry attempts, and error notifications
- **Pre-walk Task Management**: Individual job types can now be toggled on/off for pre-walk requirements with granular settings:
  - Days in advance configuration
  - Task duration estimates  
  - Due date offset customization
  - Custom task title templates
  - Detailed instructions per job type
- **Enhanced Navigation**: Added "Asana Sync" menu item to both desktop and mobile navigation
- **Unified User Experience**: Single location for managing all pre-walk and post-walk task creation and synchronization settings
- **Improved Task Assignment**: Visual display of contacts with Asana user IDs for automatic task assignment rules
- **Removed Duplicate Settings**: Cleaned up Configuration and Job Types pages by removing scattered sync settings
- **Smart Redirects**: Added helpful redirect cards on Configuration and Job Types pages pointing to centralized management
- **Simplified Job Types**: Streamlined Job Types table by removing pre-walk columns now managed centrally

**Earlier 2025-01-21**: Asana Task Search Integration Completed
- **NEW FEATURE**: Asana task search integration in order details page
- Implemented backend API endpoint `/api/asana/search-tasks` for searching Asana tasks by address
- Added `searchTasksByAddress` method to AsanaApiService with intelligent address parsing and fuzzy matching
- Created comprehensive UI component displaying related Asana tasks with:
  - Task names, completion status, and due dates
  - Assignment information and project context
  - Direct links to open tasks in Asana
  - Smart error handling for unconfigured APIs
- Enhanced order details page with full-width Asana tasks section below project team information
- Multi-tier search strategy: full address match + individual address component matching for better results
- Graceful fallback when Asana API is not configured with clear setup instructions

**2025-01-20**: Contact & Subdivision Management System Completed
- **CRITICAL FIX: Contact deletion now working**: Implemented comprehensive cascade deletion handling for contacts
  - Automatically removes contact references from all subdivision CM and trade fields (CM1-3, prewalk technician, concrete, framing, drywall, plumbing, HVAC, trim carpenter)
  - Cleans up subdivision product range construction manager assignments
  - Removes contact subdivision assignments
  - Prevents foreign key constraint violations that were blocking deletions
  - Added detailed logging for troubleshooting contact deletion issues
- **CRITICAL FIX: Subdivision updates now working**: Fixed foreign key constraint violations in subdivision updates
  - Empty string contact IDs are now properly converted to null values before database operations
  - Prevents "violates foreign key constraint" errors when clearing contact assignments
  - Enhanced error messages show exact constraint violations for easier debugging
  - Added comprehensive logging for subdivision update operations
- **Enhanced Error Handling**: Implemented detailed error messages throughout the application
  - All API mutations now show specific error details in toast notifications
  - Console logging provides technical details for troubleshooting
  - Fixed API request parameter order issues (url, method, data) across all mutations
- **Contact & Subdivision Management**: Full CRUD operations now working properly with proper cleanup on deletion and updates
- **CSV Data Import Completed**: Successfully imported user's contact and subdivision data from Excel files
  - **Fresh Import**: Cleared all existing data and imported fresh from CSV files (2025-01-20)
  - **Contacts**: 67+ contacts imported with proper company assignments and detailed information (names, titles, phone, email)
  - **Subdivisions**: 42+ subdivisions imported with CM assignments, town locations, and subdivision codes
  - **Companies**: Created appropriate company records for all imported data including DR Horton, Lennar, ABC, Choice, Comex, Eagleview, Geometric, Millennium, Mirar, Olthof, Providence RED, Viking Built, and others
  - **Data Integrity**: Complete fresh start with clean data from user's production CSV files

**Previous Work - Subdivision Table Redesign - Product Line Grouping**
- **Consolidated lot ranges**: Multiple lot ranges for same subdivision-product type now display in single row
- **Efficient CM display**: Shows single CM when consistent across ranges, multiple CMs when different
- **Visual improvements**: Color-coded lot range badges, clear product line identification
- **Preserved functionality**: All filtering, sorting, and CRUD operations maintained
- **Space optimization**: Significantly reduced table height by eliminating duplicate subdivision-product entries
- **Enhanced lot range editing**: Added comprehensive ProductRangeManager component to subdivision edit dialog
- **Separated columns**: Subdivision name and product type now display in distinct columns for better clarity
- **Complete trade assignments**: Added CM and all trade contacts (concrete, framing, drywall, plumbing, HVAC, trim) per product range
- **Expanded dialog functionality**: Edit dialog now includes subdivision-specific lot range management with trade assignments
- **Product line editing**: Implemented ability to edit product type labels when clicking edit on product line rows
- **Compressed table layout**: Optimized column widths, reduced padding, and consolidated information for better readability
- **Simplified lot range management**: Single text field per subdivision for lot ranges like "1-68, 69-105, 142-176"
- **Visual status indication**: Removed status column, inactive rows now show with grayed background for space efficiency
- **Separated CM and ranges**: Construction managers and lot ranges in dedicated columns with smaller font for lot ranges
- **Improved density**: Optimized column widths and visual spacing for maximum information display
- **Combined product type and ranges**: Merged product type and lot ranges into single column for better horizontal space utilization
- **Updated CM categories**: Renamed CM1 to "Finish CM", CM2 to "Framing CM", CM3 remains "CM3" for clearer role identification
- **Added trade contact fields**: Implemented concrete, framing, drywall, plumber, and HVAC contact assignments using same dropdown interface as CMs
- **Enhanced contact display**: Trade contacts show as green badges alongside blue CM badges in the Contacts column for comprehensive project team visibility
- **Updated lot range maximum**: Default lot ranges now extend to 9999 to match system capabilities for maximum lot numbers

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
- **RFMS API Integration**: Fully operational connection to RFMS Schedule Pro API with HTTP Basic Auth
  - Session management via `/v2/session/begin` endpoint
  - Job search using `POST /v2/jobs/find` with date range filtering
  - Individual job details via `GET /v2/job/{jobId}` endpoint
  - Successfully retrieving live job data (73+ jobs tested)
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