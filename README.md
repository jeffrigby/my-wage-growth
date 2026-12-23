# Real Wage Growth Calculator

A web application that helps you understand how your earnings growth compares to inflation over time, revealing whether your standard of living is truly improving. Track your wages across years and see your real purchasing power adjusted for inflation using official government CPI data.

## Why This Matters

Getting a 5% raise sounds great—until you realize inflation was 7%. Without adjusting for inflation, it's impossible to know if your standard of living is actually improving or declining. This calculator reveals the truth about your wage growth by:

- **Tracking Progress**: See if your earnings are beating inflation year over year
- **Comparing Offers**: Evaluate job offers in real purchasing power, not just nominal dollars
- **Negotiating Better**: Use data-driven insights to make your case for inflation-adjusted raises

## Features

### Current Features
- **Multi-Country Support**: Track wages in US (USD), Canada (CAD), or UK (GBP)
  - Switch countries while preserving entries (recalculates with new CPI data)
- **Flexible Entry Modes**: Enter annual salaries or individual paycheck amounts
  - Mode locking prevents mixing entry types
- **Inflation Adjustment**: Automatic CPI-based calculations showing real vs. nominal wages
  - Three-column metrics: Raise, Inflation, and Gain
  - Inflation rate calculation following BLS methodology
  - Column tooltips explaining each metric
- **Data Entry**:
  - Modal-based form with validation
  - CSV bulk import with drag-and-drop
  - Auto-detection of date formats (YYYY for annual, YYYY-MM-DD for paycheck)
  - Preview and validate before importing
- **Visual Analysis**:
  - A one-sentence answer: how much more or less your latest pay buys than your first
  - Chart of your pay against the pay needed to keep up with prices
  - Expandable row drawers for detailed actions
  - Color-coded growth indicators
  - Today's value column (inflation-adjusted)
  - See at a glance which years you gained or lost purchasing power
- **Help & Guidance**:
  - Pre-tax income help page with country-specific guidance
  - W-2 Box 5 (US), T4 Box 14 (Canada), P60 (UK)
  - Context-aware tooltips adapting to your settings
- **Official Data**: Powered by CPI data from:
  - 🇺🇸 U.S. Bureau of Labor Statistics
  - 🇨🇦 Statistics Canada
  - 🇬🇧 UK Office for National Statistics
- **Privacy First**: All calculations happen in your browser; your data never leaves your device
- **Landing Page**: Type two salaries into a sentence and watch inflation cut the banknote, scroll through what $100 has lost, and compare three example pay histories. Only numbers you typed carry into the calculator
- **Dark Mode**: Automatic theme detection
- **Accessibility**: Keyboard navigation, ARIA labels, Radix UI components

### Coming Soon
- Statistics panel (best/worst years, cumulative impact)
- Share results via URL
- Export to CSV/PDF

## Tech Stack

### Frontend
- **React 19** - Modern UI with hooks and concurrent features
- **TypeScript** - Type-safe development
- **Redux Toolkit 2.8** - Predictable state management with listener middleware
- **React Router 7** - Client-side routing with lazy loading
- **Tailwind CSS 4.1** - Banknote design system (Anybody + Instrument Sans)
- **Radix UI** - Accessible dialogs, menus and tooltips
- **Papa Parse** - CSV reading
- **Motion 15** - Scroll effects, animations and transitions
- **NumberFlow** - Rolling numbers
- **react-number-format** - Amount fields
- **Recharts 3.11** - Data visualization charts
- **Vite 7** - Lightning-fast development and optimized production builds

### Backend (AWS Serverless)
- **AWS Lambda** - Serverless compute for CPI data fetching
- **Node.js 22** - Modern JavaScript runtime with ES modules
- **TypeScript** - Type-safe Lambda functions
- **AWS SAM** - Infrastructure as code and local testing
- **AWS Lambda Powertools** - Structured logging, tracing, and metrics
- **S3 + CloudFront** - Content delivery with edge caching
- **AWS AppConfig** - Centralized configuration management

### Testing & Quality
- **Vitest 4** - Fast unit testing with great TypeScript support
- **ESLint** - Code linting and style enforcement
- **Prettier** - Consistent code formatting

## Architecture

```
┌─────────────┐
│   Browser   │
│  (React UI) │
└──────┬──────┘
       │
       │ HTTPS
       ↓
┌─────────────────┐
│   CloudFront    │ ← Edge caching, CORS headers
└────────┬────────┘
         │
         ↓
    ┌────────┐
    │   S3   │
    └────┬───┘
         │
         ├─→ /static/*        (React app, served at /)
         └─→ /cpi/processed/* (CPI JSON data)
              ↑
              │ Lambda writes
              │
    ┌─────────────────┐
    │ Lambda Functions│
    │   (Scheduled)   │
    └─────────────────┘
              ↑
              │ Fetch data
              │
    ┌──────────────────────┐
    │  CPI Data Sources    │
    │  • BLS API (US)      │
    │  • Stats Canada API  │
    │  • UK ONS API        │
    └──────────────────────┘
```

**How it works:**
1. Lambda functions run on a schedule to fetch latest CPI data from government APIs
2. Raw data is validated, transformed, and stored in S3 as JSON
3. CloudFront serves the React app and CPI data with edge caching
4. Browser fetches CPI data once and calculates inflation adjustments locally
5. All wage data stays in the browser's localStorage—never sent to any server

## Getting Started

### Prerequisites

- **Node.js** 18+ (22.x recommended)
- **npm** (project uses npm workspaces)
- **AWS CLI** configured with credentials (for backend deployment)
- **AWS SAM CLI** (for backend development)

### Installation

This project uses **npm workspaces** for monorepo management. Install from the root:

```bash
# From project root
npm install  # Installs all workspace dependencies

# Start frontend dev server
npm run dev  # or: npm run dev -w frontend

# Run backend tests
npm run unit -w backend
```

#### Frontend Development

```bash
# From root
npm run dev

# Or from frontend directory
cd frontend
npm run dev
```

The app will be available at `http://localhost:5173`

#### Backend Development

```bash
# From root - install all dependencies
npm install
```

**Configure local environment:**

Create `backend/config/sandbox.json` with your AWS credentials and configuration:

```json
{
  "GetUSCPIDataFunction": {
    "WAGE_GROWTH_BUCKET": "your-bucket-name",
    "APPCONFIG_APP_ID": "your-appconfig-app-id",
    "APPCONFIG_ENV_ID": "your-appconfig-env-id",
    "APPCONFIG_PROFILE_ID": "your-appconfig-profile-id"
  }
}
```

**Test Lambda functions locally:**

```bash
# Test US CPI data fetching
npm run local-us-cpi-data

# Test Canadian CPI data fetching
npm run local-canadian-cpi-data

# Test UK CPI data fetching
npm run local-uk-cpi-data
```

## Development

### Frontend Commands

```bash
npm run dev        # Start dev server (Vite)
npm run build      # Type-check and build for production
npm run preview    # Preview production build
npm run lint       # Run ESLint
```

### Backend Commands

```bash
npm run unit          # Run unit tests once
npm run unit:watch    # Run tests in watch mode
npm run unit:ui       # Run tests with UI interface
npm run coverage      # Generate test coverage report
npm run lint          # Format and lint TypeScript code
npm run compile       # TypeScript compilation check
npm run test          # Compile + run all tests
npm run lint:sam      # Validate SAM template
```

### Project Structure

```
my-wage-growth/
├── package.json            # Root workspace configuration
├── package-lock.json       # Single lockfile for all workspaces
│
├── frontend/
│   ├── src/
│   │   ├── components/     # React components
│   │   │   ├── calculator/ # Wage entry components
│   │   │   │   ├── WageEntriesTable.tsx
│   │   │   │   ├── EditableTableRow.tsx
│   │   │   │   ├── WageEntryModal.tsx
│   │   │   │   ├── CSVImportModal.tsx
│   │   │   │   ├── CalculationDetails.tsx
│   │   │   │   └── TableSettings.tsx
│   │   │   ├── layout/     # App layout components
│   │   │   ├── providers/  # Context providers
│   │   │   └── ui/         # Reusable UI components (Radix UI wrappers)
│   │   ├── store/          # Redux store and slices
│   │   ├── hooks/          # Custom React hooks
│   │   ├── pages/          # Route components
│   │   │   ├── LandingPage.tsx
│   │   │   ├── CalculatorPage.tsx
│   │   │   └── PreTaxHelpPage.tsx
│   │   ├── types/          # TypeScript type definitions
│   │   ├── utils/          # Utility functions
│   │   │   ├── inflationCalculator.ts
│   │   │   └── csvParser.ts
│   │   └── constants/      # App constants
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── src/
│   │   ├── handlers/       # Lambda function handlers
│   │   │   ├── get-us-cpi-data.ts
│   │   │   ├── get-canadian-cpi-data.ts
│   │   │   └── get-uk-cpi-data.ts
│   │   ├── lib/            # Shared utilities
│   │   │   ├── bls-api.ts  # US BLS API client
│   │   │   ├── stats-canada-api.ts
│   │   │   ├── uk-ons-api.ts
│   │   │   ├── cpi-shared.ts
│   │   │   └── aws.*.ts    # AWS service clients
│   │   └── test/           # Test files (Vitest 4)
│   ├── events/             # Sample Lambda events
│   ├── config/             # Local development config
│   ├── template.yaml       # SAM/CloudFormation template
│   └── package.json
│
├── infra/                  # Deploy roles, their parameters and the stack policy
├── scripts/                # Deploy and promotion scripts
├── .github/workflows/      # Checks, dev deploy, promotion
│
├── CLAUDE.md               # AI agent guidance
└── README.md               # This file
```

## Deployment

Trunk-based: `main` is the trunk, and GitHub Actions does every deploy.

| | Dev | Production |
| --- | --- | --- |
| Stack | `wage-growth-backend-sandbox` | `wage-growth-prod` |
| Changes when | A pull request merges to `main` (`deploy.yml`) | Someone promotes a build dev has run (`promote.yml`) |
| Deploy roles | `wage-growth-deploy-dev` (`infra/dev.json`) | `wage-growth-deploy-prod` (`infra/prod.json`) |

Dev keeps the name it had when it was the only stack, because a stack cannot be renamed.

1. A pull request runs `ci.yml`. `ci-ok` must pass before it can merge.
2. The merge runs the same checks again on `main`, and `scripts/deploy.mts` ships the build they made to dev: the stack, then the site.
3. A promotion ships that same build to production without rebuilding it, and tags the commit `release-<yyyymmdd>.<n>`.

**Promote** what dev runs now:

```bash
gh workflow run promote.yml
```

**Roll back** by promoting an earlier release's commit. GitHub keeps builds for 90 days. Then revert the bad commit on `main`, or the next promotion brings it back.

```bash
gh workflow run promote.yml -f sha=<full commit SHA>
```

**Deploy dev from a laptop**, when GitHub Actions is down (Node 24 or later, SAM CLI and AWS credentials):

```bash
npm run deploy:dev
```

### Deploy roles

Each app stack has its own copy of `infra/deploy-roles.yaml`: the role GitHub assumes, the role CloudFormation runs updates with, and the permissions boundary on every role in the app stack. No workflow can change them. After editing the template or a parameter file, deploy it from a laptop:

```bash
aws cloudformation deploy --region us-east-1 --stack-name wage-growth-deploy-dev --template-file infra/deploy-roles.yaml --parameter-overrides file://infra/dev.json --capabilities CAPABILITY_NAMED_IAM
```

- A new kind of AWS resource in `backend/template.yaml` needs its actions in the execution role first. Otherwise the deploy fails, names the missing action and rolls back.
- `infra/stack-policy.json` stops any deploy from replacing or deleting the bucket, the CloudFront distribution or the AppConfig resources. To change one of those on purpose, update the stack from a laptop with `--stack-policy-during-update-body`.

### Creating a stack

The deploy roles name the app stack's ids, so a new app stack comes first, from a laptop:

1. Build and create it with your own credentials: `npm run build:api`, then `sam deploy --stack-name <name> --s3-prefix <name>` in `backend/`. Pass `--parameter-overrides AlertEmail=you@example.com` for a message when a CPI refresh fails. Never put the address in a file, because this repository is public. Later deploys keep it.
2. Put its ids in `infra/<env>.json` and deploy its roles, as above.
3. Protect it: `aws cloudformation set-stack-policy --stack-name <name> --stack-policy-body file://infra/stack-policy.json`.
4. Store the BLS API key in its AppConfig profile ([AppConfig Configuration](#appconfig-configuration)). Get a free key from the [BLS Developer Portal](https://data.bls.gov/registrationEngine/).
5. Load the first data by invoking each function with its payload from `backend/events/`. After that, the functions run at 10:00 AM Eastern each weekday.

## Configuration

### Frontend Environment Variables

- `VITE_CPI_DOMAIN` - CloudFront domain. The app uses it for CPI data on localhost, and link previews use it. Release builds hold a placeholder that `scripts/deploy.mts` replaces with the stack's address

### Backend Environment Variables

Set via AWS SAM template or AppConfig:

- `WAGE_GROWTH_BUCKET` - S3 bucket for storing CPI data
- `APPCONFIG_APP_ID` - AppConfig application ID
- `APPCONFIG_ENV_ID` - AppConfig environment ID
- `APPCONFIG_PROFILE_ID` - AppConfig profile ID
- `LOG_LEVEL` - Logging verbosity (INFO, DEBUG, ERROR)
- `POWERTOOLS_SERVICE_NAME` - Service name for AWS Lambda Powertools
- `POWERTOOLS_METRICS_NAMESPACE` - CloudWatch metrics namespace

### AppConfig Configuration

Store sensitive configuration in AWS AppConfig:

```json
{
  "blsApiKey": "your-bls-api-key-here"
}
```

## Data Sources

This application uses official government CPI data:

- **United States**: [Bureau of Labor Statistics](https://www.bls.gov/cpi/) - CPI for All Urban Consumers (CPI-U)
- **Canada**: [Statistics Canada](https://www.statcan.gc.ca/) - Consumer Price Index (CPI)
- **United Kingdom**: [Office for National Statistics](https://www.ons.gov.uk/) - Consumer Prices Index including owner occupiers' housing costs (CPIH)

Data is fetched and updated automatically by scheduled Lambda functions and cached for fast access.

## Testing

### Running Tests

**Backend:**
```bash
cd backend
npm run unit          # Run once
npm run unit:watch    # Watch mode
npm run coverage      # With coverage
```

**Frontend:**
```bash
cd frontend
npm test             # Tests (when implemented)
```

### Test Coverage

The backend includes comprehensive unit tests for:
- Lambda function handlers
- API clients (BLS, Stats Canada, UK ONS)
- Data transformation utilities
- AWS service integrations

Target coverage: 80%+ for critical paths

## Contributing

Contributions are welcome! Here's how you can help:

1. **Report Bugs**: Open an issue with detailed reproduction steps
2. **Suggest Features**: Share your ideas for new functionality
3. **Improve Documentation**: Help make the docs clearer
4. **Submit PRs**: Fix bugs or implement features

### Development Guidelines

- Follow the existing code style (enforced by ESLint/Prettier)
- Write tests for new features
- Update documentation as needed
- Use conventional commit messages
- Test locally before submitting PR
- Branch from `main`, keep the branch short-lived, and open the pull request against `main`. It needs a green `ci-ok` and is squash-merged

## License

MIT License - See LICENSE file for details

## Acknowledgments

- CPI data provided by US Bureau of Labor Statistics, Statistics Canada, and UK Office for National Statistics
- Built with modern web technologies and AWS serverless architecture
- Inspired by the need for financial transparency and informed career decisions

## Support

If you find this tool useful, consider:
- Starring the repository
- Reporting bugs and issues
- Suggesting new features
- Improving documentation
- Sharing with others who might benefit

---

**Note**: This tool provides estimates based on official CPI data. Actual purchasing power changes may vary based on individual spending patterns and regional differences. Always consult with financial professionals for personalized advice.
