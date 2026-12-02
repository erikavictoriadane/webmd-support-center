# Support Center WordPress Plugin

A **brand-agnostic**, Markdown-powered Support Center WordPress plugin with a decoupled React + TypeScript + Vite frontend. Built for WordPress Multisite portability—a Network Super Admin installs the plugin once, and individual subsites activate and configure it independently.

---

## Prerequisites

- **Node.js** (v20+ recommended) & **npm**
- **Docker Desktop** (for the local WordPress Subdirectory Multisite environment)

---

## Quick Start

1. **Install frontend & tooling dependencies:**
   ```bash
   npm install
   ```

2. **Build the plugin frontend assets:**
   ```bash
   npm run build:frontend
   ```

3. **Start the local WordPress Subdirectory Multisite stack:**
   ```bash
   npm run dev:up
   ```
   This starts MariaDB + WordPress 6.7 (`php8.2-apache`), configures WordPress Subdirectory Multisite, creates the `/learnmore/` subsite, creates the `/learnmore/support/` page with `[support_center]`, and activates `support-center` **only on `/learnmore/`** (matching production Multisite behavior).

---

## Local Environment URLs & Credentials

| Resource | URL |
| :--- | :--- |
| **Network Root** | `http://localhost:8080/` |
| **Network Admin** | `http://localhost:8080/wp-admin/network/` |
| **Subsite (`/learnmore/`)** | `http://localhost:8080/learnmore/` |
| **Support Page** | `http://localhost:8080/learnmore/support/` |
| **Subsite WP REST API** | `http://localhost:8080/learnmore/wp-json/wp/v2/` |

- **Default WP Admin Credentials:** `admin` / `password`
- Override the port if needed with `WP_PORT=8081 npm run dev:up`.

---

## Development Workflows

### Production Asset Build (Default)
Compiles hashed JS/CSS bundles and `.vite/manifest.json` into `support-center/assets/dist/` (mounted live inside the container):
```bash
npm run build:frontend
```

### Vite HMR Dev Mode
Run Vite's dev server alongside WordPress so React/CSS changes hot-reload inside `/learnmore/support/`:
```bash
# Terminal 1: start Vite HMR server on http://localhost:5173
npm run dev:frontend

# Terminal 2: start/recreate WordPress with dev server enabled
SUPPORT_CENTER_DEV_SERVER=http://localhost:5173 npm run dev:up
```
To return to compiled manifest assets, restart with `npm run dev:up` (without `SUPPORT_CENTER_DEV_SERVER`).

### Type-Checking
```bash
npm run typecheck
```

### WP-CLI Helper
Run any WP-CLI command against the running container:
```bash
npm run wp -- site list
npm run wp -- plugin list --url=http://localhost:8080/learnmore
```

### Stop or Reset Docker Stack
```bash
npm run dev:down    # Stop containers (preserves database and WP files)
npm run dev:reset   # Stop containers and wipe volumes for a clean slate
npm run dev:logs    # Tail WordPress container logs
```

---

## Packaging the Plugin `.zip`

Build frontend assets and package the brand-agnostic plugin into `dist/support-center.zip` for Network Super Admin upload:
```bash
npm run package:plugin
```

---

## Optional Alternative: LocalWP

If you prefer [LocalWP](https://localwp.com/) instead of Docker, symlink `support-center/` into your LocalWP site's plugins directory:
```bash
ln -s "$(pwd)/support-center" ~/Local\ Sites/<site-name>/app/public/wp-content/plugins/support-center
```
Then activate `Support Center` on your target subsite and place `[support_center]` on a page.
