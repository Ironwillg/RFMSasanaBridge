## Design Approach

**Reference-Based: Asana + Linear Fusion**
Drawing from Asana's approachable productivity aesthetic combined with Linear's precision and clarity. This creates a professional dashboard that feels modern and efficient without being sterile.

**Core Principles:**
- Clean information hierarchy for data-heavy views
- Generous whitespace between functional sections
- Subtle depth through borders rather than shadows
- Purposeful blue accents for interactive elements and status indicators

---

## Typography System

**Families:**
- Primary: Inter (via Google Fonts CDN)
- Monospace: JetBrains Mono (for IDs, timestamps, technical data)

**Scale:**
- Page titles: text-2xl font-semibold (32px)
- Section headers: text-lg font-medium (18px)
- Body/forms: text-base (16px)
- Labels: text-sm font-medium (14px)
- Metadata/timestamps: text-xs text-gray-500 (12px)

**Hierarchy Rule:** Use weight variations (medium/semibold) rather than size jumps for subtle emphasis.

---

## Layout System

**Spacing Primitives:** Use Tailwind units of 3, 4, 6, 8, and 12
- Component padding: p-6
- Section spacing: space-y-6 or space-y-8
- Form field gaps: gap-4
- Card padding: p-6
- Tight groupings: gap-3

**Dashboard Structure:**
- Fixed sidebar: w-64 with navigation
- Main content: flex-1 with max-w-7xl mx-auto px-8 py-6
- Two-column layouts for forms: grid grid-cols-1 lg:grid-cols-2 gap-6

---

## Component Library

**Navigation Sidebar:**
- Brand area at top (h-16)
- Navigation items with icon + label, hover:bg-gray-50 transitions
- Active state: bg-blue-50 with blue-600 text and left border accent
- Footer section for user profile/settings

**Job Management Tables:**
- shadcn/ui Table component
- Row actions: icon buttons (edit, delete, configure) aligned right
- Status badges: rounded-full px-3 py-1 text-xs font-medium
- Alternating row backgrounds for scannability
- Sticky header on scroll

**Forms (Job Type Configuration):**
- shadcn/ui Form, Input, Select, Checkbox components
- Grouped sections with subtle borders
- Checkbox groups for options (pre-walks, post-walks, subfloor pre-walks)
- Two-column layout for related fields (desktop)
- Action buttons: primary (blue) + ghost secondary, aligned right

**Calendar Display:**
- Full calendar view using grid layout
- Day cells: border, hover states
- Event indicators: colored dots or bars within cells
- Today highlight: border-2 border-blue-500

**Cards/Panels:**
- White backgrounds with border border-gray-200
- Rounded corners: rounded-lg
- No shadows - maintain flat aesthetic with subtle borders
- Header section with title + optional actions

**Sync Status Indicators:**
- Icon + text combinations
- Color coding: green (success), blue (in progress), red (error), gray (inactive)
- Timestamp display in monospace font

**Buttons:**
- Primary: Blue background (shadcn default blue)
- Secondary: border border-gray-300
- Destructive: Red for delete actions
- Icon buttons: ghost variant with hover:bg-gray-100

---

## Data Display Patterns

**Configuration Panels:**
- Label-value pairs in dl/dt/dd structure
- Horizontal dividers between sections
- Edit mode: transform to form inputs in-place

**Empty States:**
- Centered icon + heading + description + CTA button
- Illustration or large icon (using Heroicons)

**Loading States:**
- Skeleton screens matching content structure
- Subtle pulse animation

---

## Interaction Patterns

**Animations:** Minimal - only subtle transitions (150ms) for hovers and state changes
**Focus Management:** Clear focus rings on all interactive elements
**Responsive Behavior:** 
- Mobile: Stack all columns, drawer-style sidebar
- Desktop: Fixed sidebar, multi-column layouts

---

## Icons

**Library:** Heroicons (outline style for most UI, solid for small indicators)
**Usage:**
- Navigation: 20px icons
- Table actions: 16px icons
- Form labels: 16px icons
- Status indicators: 12px solid icons

---

## Images

**No hero images required** - this is a dashboard application, not a marketing page. Focus on functional UI with data tables, forms, and calendar views.