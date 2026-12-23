# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Real Wage Growth Calculator application that helps users understand how their earnings growth compares to inflation over time. The architecture uses AWS serverless services with a SAM-based backend and a React frontend.

## Monorepo Structure

This project uses **npm workspaces** to manage the monorepo:

- **Root**: Contains workspace configuration and shared dependencies
- **backend/**: AWS SAM backend application (my-wage-growth-backend)
- **frontend/**: React frontend application (my-wage-growth-fe)

### Workspace Benefits
- Single `npm install` at root installs all dependencies
- Shared dependencies hoisted to root (reduces duplication)
- Consistent dependency versions across packages
- Simplified dependency management

### Workspace Commands

Run commands from the **root directory** using the `-w` flag:

```bash
# Installation (from root)
npm install                    # Install all workspace dependencies

# Run commands in specific workspaces
npm run dev -w frontend        # Start frontend dev server
npm run unit -w backend        # Run backend unit tests
npm run lint -w backend        # Lint backend code
npm run build -w frontend      # Build frontend

# Run commands across all workspaces
npm run lint                   # Lint all workspaces
npm run test                   # Test all workspaces
npm run build                  # Build all workspaces

# Convenience scripts (from root)
npm run dev                    # Alias for frontend dev server
npm run unit                   # Alias for backend unit tests
npm run backend:test           # Run backend tests
npm run frontend:build         # Build frontend
```

You can also run workspace commands from within their directories:
```bash
cd backend && npm run unit     # Same as: npm run unit -w backend
cd frontend && npm run dev     # Same as: npm run dev -w frontend
```

## Development Commands

**Note**: Commands below can be run from within each workspace directory (cd backend/ or cd frontend/) or from the root using `-w workspace-name`. See "Workspace Commands" section above.

### Backend Development
```bash
# Testing (from backend/ or root with -w backend)
npm run unit              # Run unit tests once
npm run unit:watch        # Run tests in watch mode
npm run unit:ui           # Run tests with UI interface
npm run coverage          # Generate coverage report

# Code Quality (from backend/ or root with -w backend)
npm run lint              # Format and lint code
npm run compile           # TypeScript compilation check
npm run test              # Compile + run all tests
npm run lint:sam          # Validate SAM template

# Local Development (from backend/ or root with -w backend)
npm run local-us-cpi-data        # Test US CPI Lambda function locally with SAM
npm run local-canadian-cpi-data  # Test Canadian CPI Lambda function locally with SAM
npm run local-uk-cpi-data        # Test UK CPI Lambda function locally with SAM

# SAM Commands (run from backend/)
npm run build:api         # Build the application (from the root; puts esbuild on the PATH)
sam validate --lint       # Validate template syntax
sam local invoke          # Test Lambda functions locally
```

### Frontend Development
```bash
# Development (from frontend/ or root with -w frontend)
npm run dev               # Start Vite dev server (port 5173)
npm run build             # Type-check and build for production
npm run preview           # Preview production build
npm run lint              # Run ESLint

# The development server is typically kept running during development
```

## Landing a Change

Trunk-based: `main` is the trunk and always deployable. Never commit to it. README.md, "Deployment", explains the pipeline.

1. Branch from a fresh `origin/main`. One change per branch, merged within a day or two.
2. Commit without asking, push, and open a pull request against `main`. Then turn on auto-merge: `gh pr merge <number> --auto --squash`. GitHub merges it once `ci-ok` passes and deletes the branch.
3. The merge deploys to dev (`wage-growth-backend-sandbox`) by itself.
4. Production (`wage-growth-prod`) changes only when the user says to promote: `gh workflow run promote.yml`. Never promote on your own.

- A red `ci-ok` or a failed dev deploy is fixed or reverted before anything else merges.
- Hide unfinished work behind a flag or an unlinked route instead of keeping a branch open. The next promotion takes everything on `main`.
- A new kind of AWS resource in `backend/template.yaml` needs its actions in `infra/deploy-roles.yaml` first. The user approves changes to that file before they are deployed.
- This repository is public. Keep jobs on GitHub's runners, never a self-hosted one, and keep keys and email addresses out of it.

## Architecture

### Backend
- **AWS Lambda Functions**: Serverless functions using SAM for fetching CPI data from multiple sources (US BLS, Statistics Canada, UK ONS)
- **Infrastructure**: 
  - S3 bucket with versioning and lifecycle policies
  - CloudFront distribution with CORS configuration
  - AppConfig for centralized configuration
- **Data Sources**:
  - US: Bureau of Labor Statistics API (requires API key)
  - Canada: Statistics Canada Web Data Service
  - UK: Office for National Statistics (CPIH time series JSON, MM23 dataset)

### Frontend
- **React 19 SPA**: Modern web application with TypeScript
- **State Management**: Redux Toolkit 2.8, persisted to LocalStorage from `store/index.ts`
- **Routing**: React Router 8. Only the chart is loaded lazily
- **UI/UX**:
  - Landing page at `/`, calculator at `/calculator`
  - Banknote identity: bottle-green ink on mint, Anybody headlines, Instrument Sans body ("Design Guidelines")
  - Tailwind CSS 4.1, with colors as variables in `index.css`
  - Motion (`motion/react`) for scroll effects and animations, NumberFlow for rolling numbers, react-number-format for amount fields
  - Dark mode support
  - Responsive design with SVG icons
- **Data Visualization**: Recharts 3.11
- **UI Components**: Radix UI (the unified `radix-ui` package) for dialogs, the country menu and tooltips
- **CSV reading**: Papa Parse, with the app's own column and row checks in `utils/csvParser.ts`

## Key Patterns and Conventions

### Backend Patterns
- **TypeScript** with ES modules and path aliases (`@/lib/*`, `@/handlers/*`)
- **AWS Lambda Powertools** for structured logging, AppConfig parameters, and event parsing
- **Middy middleware** for Lambda request/response handling
- **Zod schemas** for runtime validation
- **Environment-based configuration** using AWS AppConfig
- **Vitest** for testing with comprehensive mocking of AWS services

### Frontend Patterns
- **Component Structure**: Organized by feature (landing, calculator, layout, ui, providers)
- **State Management**: Redux Toolkit with typed hooks (`useAppDispatch`, `useAppSelector`)
- **Styling**: Tailwind CSS, with colors and type from the variables in `index.css`
- **Error Handling**: Toast notifications with react-hot-toast
- **Data Persistence**: LocalStorage via a debounced `store.subscribe` in `store/index.ts`
- **Type Safety**: Strict TypeScript with comprehensive interfaces
- **Accessibility**: Radix UI primitives for dialogs, menus and tooltips, keyboard navigation, ARIA labels
- **Table UX**: Expandable row drawers instead of action columns (click-to-expand with keyboard support)
- **Terminology**: "Gross Pay" (not "Amount"), "Gain/Loss" and "Real Gain/Loss" for change columns

## Project Structure

```
backend/src/
├── handlers/          # Lambda function handlers
│   ├── get-us-cpi-data.ts         # US BLS CPI data fetcher
│   ├── get-canadian-cpi-data.ts   # Canadian Stats Canada CPI data fetcher
│   └── get-uk-cpi-data.ts         # UK ONS CPI data fetcher
├── lib/              # Shared utilities
│   ├── aws.*.ts      # AWS service integrations (S3, AppConfig, CloudFront)
│   ├── bls-api.ts    # US Bureau of Labor Statistics API client
│   ├── stats-canada-api.ts # Statistics Canada API client
│   ├── uk-ons-api.ts # UK Office for National Statistics API client
│   ├── cpi-shared.ts # Shared CPI processing utilities
│   ├── logger.ts     # Structured logging
│   └── utils.ts      # General utilities
└── test/             # Test files mirroring src structure

frontend/src/
├── components/
│   ├── landing/      # Landing page: the note, the pay sentence, the shrinking 100, the example pay histories
│   ├── calculator/   # Wage entry components
│   │   ├── WageEntriesTable.tsx    # Main table with entry management
│   │   ├── WageEntryRow.tsx        # Expandable row with action drawer
│   │   ├── WageAnswer.tsx          # Result summary and chart
│   │   ├── WageChart.tsx           # Pay against prices, loaded lazily
│   │   ├── WageEntryModal.tsx      # Add/edit entry modal
│   │   ├── CSVImportModal.tsx      # Bulk CSV import with validation
│   │   ├── CalculationDetails.tsx  # Shows inflation calculation formulas
│   │   └── TableSettings.tsx       # CPI calculation type settings
│   ├── layout/       # App structure components
│   ├── providers/    # Context providers
│   └── ui/          # Reusable UI components
│       ├── Tooltip.tsx              # Radix UI tooltip wrapper
│       ├── Modal.tsx                # Base modal component
│       ├── ConfirmDialog.tsx        # Confirmation dialog
│       ├── CountryDropdown.tsx      # Country selector
│       ├── ThemeToggle.tsx          # Dark mode toggle
│       └── CPIErrorBanner.tsx       # CPI data load failure
├── hooks/           # Custom React hooks
├── contexts/        # React contexts (theme)
├── pages/           # Full page components
│   ├── LandingPage.tsx             # /
│   ├── CalculatorPage.tsx          # /calculator
│   ├── AboutPage.tsx               # /about
│   ├── PreTaxHelpPage.tsx          # Help page for finding gross income
│   └── NotFoundPage.tsx            # Any other path
├── store/           # Redux store and slices
├── types/           # TypeScript definitions
├── utils/           # Utility functions
│   ├── inflationCalculator.ts      # CPI calculations and formatting
│   ├── landing.ts                  # Landing page results and note shape
│   ├── guilloche.ts                # Banknote engraving, drawn on canvas
│   ├── csvParser.ts                # CSV parsing with validation
│   ├── payYears.ts                 # Next year to add, and year ranges in words
│   └── dates.ts                    # Calendar-day date parsing and comparison
└── constants/       # App constants
```

## Testing Strategy

### Backend Testing
- Unit tests for all major components using Vitest
- Mocking strategy for external dependencies (AWS SDK, API calls)
- Real logger output preserved for debugging
- Test environment variables pre-configured

### Frontend Testing
- Unit tests with Vitest: `npm run unit -w frontend` (runs in a US time zone to catch date shifts)
- Entry dates are plain `YYYY-MM-DD` strings; parse them with `utils/dates.ts`, never `new Date(string)`

To be implemented:
- Component testing with React Testing Library
- Redux store testing beyond `cpiSlice` and `wageEntriesSlice`
- E2E tests for critical user flows

## Current State

The three CPI Lambdas run on a weekday schedule. The wage entry UI and the pay chart are complete. URL sharing is not built yet. `frontend/IMPLEMENTATION_PLAN.md` tracks phase status.

## S3 Data Structure

```
s3://bucket/
├── cpi/
│   ├── processed/     # Frontend-ready data (via CloudFront)
│   │   ├── us/        # US CPI data (CPI_U_ALL.json, CPI_U_FOOD.json, etc.)
│   │   ├── ca/        # Canadian CPI data (CPI_CA_ALL.json, CPI_CA_FOOD.json, etc.)
│   │   └── uk/        # UK CPI data (CPI_UK_ALL.json, CPI_UK_FOOD.json, etc.)
│   └── raw/          # Raw API responses for troubleshooting (internal only)
│       ├── us/        # Raw BLS API responses
│       ├── ca/        # Raw Statistics Canada API responses
│       └── uk/        # Raw UK ONS API responses
└── static/           # Frontend React app files (future)
```

## Development Guidelines

### General
- **Workspace setup**: Run `npm install` from root to install all dependencies
- **Running commands**: Use `-w workspace-name` from root or cd into workspace directory
- Always run linting after modifying code: `npm run lint`
- Use conventional commit messages
- Test locally before deploying

### Backend Specific
- Validate SAM template changes: `sam validate --lint`
- Use shared utilities in `cpi-shared.ts` for consistency
- Follow Lambda pattern: fetch → save raw → transform → save processed
- S3 key structure: `cpi/{processed|raw}/{country-code}/SERIES_NAME.json`

### Frontend Specific
- Follow existing component patterns
- Use typed Redux hooks (`useAppDispatch`, `useAppSelector`)
- Add toast notifications for user actions
- Ensure mobile responsiveness
- Update IMPLEMENTATION_PLAN.md as features are completed

## Adding New Countries

To add EU or other countries:

1. **Backend - Create API client** (e.g., `eu-ecb-api.ts`) following existing patterns
2. **Backend - Create Lambda handler** using shared utilities:
   ```typescript
   const rawKeys = await saveRawCpiData(rawData, seriesIds, 'eu', 'EU ECB');
   const simplifiedData = transformMultiSeriesCpiData(rawData, seriesIds.map((s) => s.enumValue), 'EU ECB');
   const keys = await saveProcessedCpiData(simplifiedData, seriesIds, 'eu', 'EU ECB');
   ```
3. **Backend - Update SAM template** with new Lambda function
4. **Frontend - Update constants** with country metadata
5. **Frontend - Add the landing page's example pay** for the new country (`LANDING_EXAMPLE`)

## Design Guidelines

### Banknote Identity
Pay is drawn as a banknote, and inflation cuts it:
- **Typography**: Anybody for headlines and figures (its width axis squeezes the note's figure as pay shrinks), Instrument Sans for body
- **Color Palette**: Bottle-green ink `#06332E` on mint `#D8EBE4`, reversed in dark mode, with marigold `#F5A300` for emphasis
- **Meaning**: Rose is behind prices and teal is ahead. Use them for nothing else outside the note's print
- **The note**: Its size always comes from the data. Behind: full width is the pay that keeps up, less what was lost. Ahead: full width is the pay, with break-even marked
- **Visual Style**: The note is the only decoration. Keep everything around it plain
- **Motion**: Every effect shows inflation cutting money. The note prints once on load, its cut piece falls on scroll, the shrinking 100 is cut a year at a time while its section is pinned, and the last note prints on scroll. Add nothing that only fades or slides in
- **Scroll performance**: Animate only `transform`, `opacity` and `clip-path` on scroll. Draw a canvas once and move covers over it; redrawing one per frame drops to under 30 frames a second on Intel graphics
- **Reduced motion**: Nothing pins, and every section shows its finished state
- **Icons**: Custom SVG icons for key actions (prefer over icon fonts)
- **Spacing**: Generous whitespace, clear visual hierarchy
- **Terminology**: Clear, professional language (e.g., "Gross Pay" not "Amount")

### UX Patterns
- **Tables**: Expandable row drawers instead of dedicated action columns (saves space)
- **Tooltips**: Use Radix UI tooltips for explanatory content (accessible, well-positioned)
- **Modals**: Full-featured modal editing (no inline quick-edit to reduce complexity)
- **Adding pay**: The window stays open and moves to the next missing year. A year has one entry: a second W-2 for it is added to the total, never saved as its own row
- **Terminology**: Use parallel language (Gain/Loss, Real Gain/Loss) for clarity
- **Help**: Context-aware help that adapts to country and entry mode

## Claude Code Guidelines

### Workflow
- Get my approval before any deploy other than the automatic dev deploy on merge, before a SAM change that replaces or deletes a resource, and before changing the S3 key layout or processed JSON format, because the frontend reads both. Other implementation work can proceed without a plan review
- Before a major refactor, ask if I would like to commit uncommitted changes first
- Commit and open pull requests without asking ("Landing a Change")
- Run the app locally to test changes when possible

### Code Style
- When working with CPI data, use the shared utilities for consistency
- Build dialogs on `ui/Modal.tsx`, not a new focus trap or Escape handler. A document-level Escape listener must skip events that are `defaultPrevented`: Radix has already used them to close the top layer
- When adding tooltips, use the Radix UI Tooltip component (already installed)
- Follow the banknote identity in "Design Guidelines": minimal, functional, data-focused
- Use proper terminology: "Gross Pay" (not "Amount"), "Gain/Loss" and "Real Gain/Loss" for change columns
- Check official docs with web search to ensure you're following modern best practices

## Quick CLI Tips

### Backend
- Get CloudFront domain: `sam list stack-outputs --output json | jq -r '.[] | select(.OutputKey == "CloudFrontDistributionDomainName") | .OutputValue'`
- Test specific Lambda: `sam local invoke GetUSCPIDataFunction -e events/get-us-cpi-data-event.json` (the UK and Canadian functions have matching event files)
- View logs: `sam logs -n FunctionName --tail`

### Frontend
- Clear saved entries: use the table's clear-all action. Deleting `wage-growth-state` in DevTools does not stick, because the store saves again on page unload
- Test dark mode: Use the theme toggle in the header
- Example pay exists only on the landing page (`PAY_EXAMPLES`). The calculator holds only what the visitor entered

## Environment Variables

### Backend (Lambda Functions)
- `WAGE_GROWTH_BUCKET` - S3 bucket name
- `CLOUDFRONT_DISTRIBUTION_ID` - CloudFront distribution to invalidate after each data refresh
- `APPCONFIG_APP_ID` - AppConfig application ID
- `APPCONFIG_ENV_ID` - AppConfig environment ID
- `APPCONFIG_PROFILE_ID` - AppConfig profile ID
- `POWERTOOLS_SERVICE_NAME` - Service name for logging
- `POWERTOOLS_METRICS_NAMESPACE` - CloudWatch metrics namespace
- `LOG_LEVEL` - Logging level (INFO, DEBUG, etc.)

### Frontend
- `VITE_CPI_DOMAIN` - CloudFront domain for CPI data

## Maintenance Advice

- Before installing packages, ensure they are currently maintained
- Check CPI data source APIs for changes
