# Waitlist Betting Platform Frontend

This package contains the React-based user interface for the betting platform waitlist. It exposes registration, referral, and administrative flows, integrates with the Sui wallet ecosystem, and connects to the backend API for social and task automations.

## Features
- Lazy-loaded routes for registration, dashboard, admin, and OAuth callback screens.
- Wallet support via `@mysten/dapp-kit` with persistence across sessions.
- Task and referral management powered by React Query and Axios.
- Real-time toasts, animated visuals, and component styling with Tailwind CSS, MUI, and Emotion.
- API service layer that centralizes calls to the backend REST endpoints.

## Tech Stack
- React 18 + TypeScript
- Vite build tooling
- Tailwind CSS, MUI, Emotion for styling
- React Router, React Query, Axios
- Sui wallet integration (`@mysten/dapp-kit`, `@mysten/sui`)

## Getting Started

### Prerequisites
- Node.js 18+ (LTS recommended)
- npm 9+ (bundled with Node 18)

### Installation
```bash
npm install
```

### Running in Development
```bash
npm run dev
```
The app will be available at the host/port printed in the terminal (defaults to `http://localhost:5173`).

### Building for Production
```bash
npm run build
```
Preview the production build locally:
```bash
npm run preview
```

### Linting
```bash
npm run lint
```

## Environment Variables
Create a `.env` file in the project root (or use `.env.local`) and define the variables below. All variables must be prefixed with `VITE_` so Vite can expose them to the client.

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Base URL of the backend API (e.g. `https://api.example.com`). |

## Project Structure
- `src/pages` – Route-level components (registration, dashboard, admin, callbacks).
- `src/components` – Reusable UI components, including banners and animations.
- `src/hooks` – Custom hooks such as wallet persistence.
- `src/services` – API wrapper around backend endpoints.
- `src/styles` – Tailwind and global CSS configuration.

## Deployment Notes
- Ensure `VITE_API_URL` points to the production backend before building.
- Run `npm run build` and deploy the contents of the generated `dist/` directory to your hosting provider.

## Contributing
1. Create a feature branch from `main`.
2. Run `npm run lint` and ensure the project builds before opening a PR.
3. Include context in the PR description (purpose, screenshots, testing steps).

## License
Created by Willie_bullish
This project is proprietary and intended for internal use within the betting platform organization unless explicitly stated otherwise.

