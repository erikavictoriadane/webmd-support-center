# Support Center WordPress Plugin

A **brand-agnostic**, Markdown-powered Support Center WordPress plugin with a decoupled React + TypeScript + Vite reader and a Google-Docs-style visual Tiptap admin editor. Built for **WordPress Multisite portability**: a Network Super Admin installs the plugin once, and individual subsites activate, theme, and configure it independently without touching code.

---

## Contents

- [WordPress Multisite Admin Setup (From Scratch)](#wordpress-multisite-admin-setup-from-scratch)
  - [Roles & Architecture Overview](#roles--architecture-overview)
  - [Prerequisites & Getting `support-center.zip`](#prerequisites--getting-support-centerzip)
  - [Step 1 — Network Super Admin: Install the Plugin](#step-1--network-super-admin-install-the-plugin)
  - [Step 2 — Network Super Admin & Subsite Admin: Attach & Activate a Theme](#step-2--network-super-admin--subsite-admin-attach--activate-a-theme)
  - [Step 3 — Subsite Admin: Activate Support Center on Your Target Subsite](#step-3--subsite-admin-activate-support-center-on-your-target-subsite)
  - [Step 4 — Subsite Admin: Create the Support Center Page & Add to Navigation](#step-4--subsite-admin-create-the-support-center-page--add-to-navigation)
  - [Step 5 — Subsite Admin: Configure `Settings → Support Center`](#step-5--subsite-admin-configure-settings--support-center)
  - [Step 6 — Subsite Admin: Create Categories, Tags & Publish Articles](#step-6--subsite-admin-create-categories-tags--publish-articles)
  - [Step 7 — Verification & Troubleshooting](#step-7--verification--troubleshooting)
- [Local Development & Packaging](#local-development--packaging)

---

## WordPress Multisite Admin Setup (From Scratch)

### Roles & Architecture Overview

WordPress Multisite splits responsibilities between **Network Super Admin** and **Subsite Admin**:

| Action | Who Performs It | Where in WP Admin |
| :--- | :--- | :--- |
| Upload/install/upgrade `support-center.zip` | **Network Super Admin** | `My Sites → Network Admin → Plugins` |
| Install or network-enable a theme | **Network Super Admin** | `My Sites → Network Admin → Themes` (or `Sites → Edit → Themes`) |
| Activate a theme on the subsite | **Subsite Admin** *(or Super Admin)* | Subsite `Appearance → Themes` |
| Activate **Support Center** on that subsite | **Subsite Admin** *(or Super Admin)* | Subsite `Plugins → Installed Plugins` |
| Create the page, navigation menu, settings, and articles | **Subsite Admin** | Subsite `Pages`, `Appearance`, `Settings → Support Center`, `Support Center` |

> [!IMPORTANT]
> `[support_center]` renders **only the `<main>` body area** of your Support Center page. It automatically inherits your active theme's header, navigation menu, footer, and site-wide scripts (analytics, cookie consent, etc.), while isolating all Support Center CSS inside `#support-center-root`.

---

### Prerequisites & Getting `support-center.zip`

The WordPress web server only needs standard **PHP (8.1+)** and WordPress **6.5+** — **no Node.js or build tools are required on the WordPress server**.

If you are building the release `.zip` from this repository locally:

```bash
npm install
npm run package:plugin
```

This compiles both production bundles (`support-center/assets/dist/` for the public reader and `support-center/assets/admin/dist/` for the admin editor) and writes the ready-to-upload package to:

```text
dist/support-center.zip
```

*(Alternatively, obtain the pre-built `support-center.zip` artifact from your developer/CI build.)*

---

### Step 1 — Network Super Admin: Install the Plugin

1. Log into WordPress as a **Network Super Admin**.
2. In the top admin bar, open **My Sites → Network Admin → Plugins**.
3. Click **Add New** (or **Add Plugin**).
4. Click **Upload Plugin** → **Choose File** → select `support-center.zip` → click **Install Now**.
5. **Do NOT click "Network Activate"** if you only want Support Center on specific subsites (click **Return to Plugin Installer** instead).
   - *Why:* Leave it inactive at the network level so individual subsites opt in independently without adding `Support Center` menus to unrelated subsites.

#### Upgrading Later Without Data Loss
When uploading a newer `support-center.zip` in **Network Admin → Plugins → Add New → Upload Plugin**, WordPress detects the existing folder and prompts **"Replace current with uploaded"**. Replacing it updates the plugin files while preserving all `support_article` posts, categories, tags, media, and per-site `Settings → Support Center` options.

---

### Step 2 — Network Super Admin & Subsite Admin: Attach & Activate a Theme

Because Support Center inherits your host theme's header and footer, your target subsite should have its intended theme installed and active.

#### 2A. Make the theme available (Network Super Admin)
1. Go to **My Sites → Network Admin → Themes**.
   - To upload a custom theme `.zip`: click **Add New → Upload Theme**, select your theme `.zip`, and install it.
2. Make the theme selectable on your target subsite using **either** option:
   - **All subsites:** Under **Network Admin → Themes**, hover the theme and click **Network Enable**.
   - **One specific subsite only:** Go to **Network Admin → Sites**, hover your target subsite and click **Edit**, open the **Themes** tab, check the theme, and click **Save Changes**.

#### 2B. Activate the theme on your subsite (Subsite Admin)
1. Switch to your target subsite dashboard via **My Sites → `<Your Subsite>` → Dashboard**.
2. Go to **Appearance → Themes**, hover your desired theme, and click **Activate**.

#### How Support Center Integrates With Your Theme
- **Classic PHP themes:** Using the plugin's **`Support Center (Full Width)`** page template calls your theme's `get_header()` and `get_footer()`, wrapping only `[support_center]` inside `<main id="main" class="sc-template-main">`.
- **Block / Full Site Editing (FSE) themes:** The **`Support Center (Full Width)`** template automatically detects `wp_is_block_theme()` and renders your theme's `header` and `footer` template parts via `do_blocks()`, keeping your Block theme chrome intact.
- **Sticky / fixed theme headers:** If your theme has a fixed top navbar that overlaps the top of the page, set **Fixed Header Offset (px)** in Step 5 instead of modifying your theme's CSS.
- **Custom CSS theme overrides:** All Support Center styles are scoped under `#support-center-root` using explicit `px` units and CSS custom properties (`--sc-*`), so global `html { font-size: ... }` or list/button resets in your theme won't break article typography.

---

### Step 3 — Subsite Admin: Activate Support Center on Your Target Subsite

1. Open your target subsite dashboard (**My Sites → `<Your Subsite>` → Dashboard**).
2. Go to **Plugins → Installed Plugins**.
3. Find **Support Center** and click **Activate** *(only on this subsite)*.
4. Confirm two new entries appear in the left WP Admin sidebar:
   - **Support Center** (with *All Articles*, *Add New*, *Categories*, and *Tags*)
   - **Settings → Support Center**

---

### Step 4 — Subsite Admin: Create the Support Center Page & Add to Navigation

1. In your subsite's WP Admin sidebar, go to **Pages → Add New** (or edit your existing Support page).
2. Set the page **Title** (e.g., `Support Center` or `Help Center`).
3. Set the URL **Slug / Permalink** in the Page sidebar (e.g., `support`, producing `https://example.com/<subsite>/support/`).
4. Add the shortcode inside the page body:
   - **Block Editor (Gutenberg):** Click **`+`**, add a **Shortcode** block, and enter:
     ```text
     [support_center]
     ```
   - **Classic Editor:** Paste `[support_center]` on its own line.
5. Choose the **Page Template** in the right-hand **Page** sidebar (under **Template** / **Page Attributes**):
   - Select **`Support Center (Full Width)`** *(recommended — removes narrow theme sidebars while keeping your theme's header and footer intact)*.
   - *(If your theme already has a full-width, no-sidebar page template you prefer, you can use that instead — `[support_center]` works inside any page template.)*
6. Click **Publish**.
7. **Add the page to your site's header navigation:**
   - **Classic themes:** Go to **Appearance → Menus**, select your primary header menu, check your new Support Center page under **Pages**, click **Add to Menu**, and click **Save Menu**.
   - **Block / FSE themes:** Go to **Appearance → Editor → Navigation**, edit your header Navigation block, add a link to your new Support Center page, and click **Save**.

---

### Step 5 — Subsite Admin: Configure `Settings → Support Center`

Go to **Settings → Support Center** in your subsite's WP Admin sidebar. Settings are stored per subsite in `support_center_settings`, so every subsite in a Multisite network can have completely different copy, colors, layout offsets, and support CTAs.

#### Content & Copy
| Field | What It Controls | Default |
| :--- | :--- | :--- |
| **Hero Title** | Main H1 heading at the top of the Support Center landing view and breadcrumb root | `Support Center` |
| **Hero Subtitle** | Supporting intro line directly beneath the Hero Title | `Search guides, tutorials, and frequently asked questions.` |
| **Search Placeholder** | Placeholder text inside the instant search input | `Search articles...` |

#### Layout & Host-Theme Integration
| Field | What It Controls | Notes |
| :--- | :--- | :--- |
| **Fixed Header Offset (px)** | Top padding inside `#support-center-root` + scroll margin above sticky TOC and `#heading` anchors (`0`–`300`) | If your theme has a fixed top header, inspect its height in browser DevTools (e.g., `70` px) and enter that number here so neither the hero nor jump links hide behind the navbar. |
| **Container Max Width (px)** | Maximum inner container width (`640`–`1600`) | Default `1140` px. |
| **Article Routing Mode** | URL format when opening an article | **`Query Parameter (?article=<slug>)`** *(default, zero rewrite configuration)* or **`Clean Path (/<support-page>/<slug>/)`** *(uses WP rewrite rules)*. |
| **Support Center Page** | Target page used as the base URL for Clean Path links and WP Admin *"View Support Article"* redirects | Leave on **`— Auto-detect page with [support_center] —`** or explicitly select the page you created in Step 4. |

> [!TIP]
> If you switch **Article Routing Mode** to **`Clean Path (/<support-page>/<slug>/)`**, click **Save Changes**, then visit **Settings → Permalinks** (and click **Save Changes** if clean URLs 404) so WordPress flushes rewrite rules immediately on all web nodes. Also verify your subsite permalink structure is not set to `Plain`.

#### Theme Palette Tokens
Customize these 7 hex colors to match your attached host theme. They inject scoped CSS variables exclusively on `#support-center-root`:

| Setting Label | CSS Variable | Controls |
| :--- | :--- | :--- |
| **Primary Accent Color** | `--sc-primary` | Active category pill, links, buttons, focus rings |
| **Primary Hover Color** | `--sc-primary-hover` | Hover state for primary buttons & links |
| **Surface Background** | `--sc-surface` | Card and reader surface background |
| **Muted Surface Background** | `--sc-surface-muted` | Filter/hero chips, callouts, table headers |
| **Primary Text Color** | `--sc-text` | Headings and article body copy |
| **Muted Text Color** | `--sc-muted` | Subtitles, metadata, breadcrumbs |
| **Border Color** | `--sc-border` | Card borders, dividers, input outlines |

#### Optional Bottom Support CTA Banner
Check **Enable CTA Banner** to display a help banner beneath the gallery and article reader, and fill in:
- **CTA Heading** (e.g., `Still need help?`)
- **CTA Body Text**
- **CTA Button Label** (e.g., `Contact Support`)
- **CTA Button URL** (supports `https://`, `http://`, `mailto:`, and `tel:`)

Click **Save Changes** when finished.

---

### Step 6 — Subsite Admin: Create Categories, Tags & Publish Articles

#### 6A. Create Categories & Tags First
1. Go to **Support Center → Categories** and create your top-level sections (categories automatically appear as filter pills sorted by order/count once articles are assigned).
2. Optionally go to **Support Center → Tags** to create cross-cutting topic chips.

#### 6B. Write & Format Articles (`Support Center → Add New`)
The `support_article` post type uses a classic WordPress editor layout tailored for clean Markdown storage:

1. **Title & Excerpt:** Enter the article **Title** (displayed on cards and the reader header) and optional **Excerpt** (displayed as the card summary and intro subtitle).
2. **Categories & Tags:** Assign one or more **Support Categories** and **Support Tags** in the right-hand taxonomy boxes.
3. **Featured Image:** Optionally set a WordPress **Featured Image** (used as the article card thumbnail / video poster).
4. **Article Content (Google-Docs-Style Visual Editor):**
   - Edit directly in the **Visual** tab using the formatting toolbar (`Normal text` / `Heading 2`–`4`, Bold, Italic, Strikethrough, Inline Code, Bulleted/Numbered List, Quote, Code Block, Divider, Link, **Insert Image**, **Insert Video**, **Insert Table**) or standard Markdown typing shortcuts (`## `, `- `, `1. `, `> `).
   - **Insert Image:** Opens the native WordPress Media Library uploader/picker and inserts the chosen image cleanly.
   - **Insert Video:** Click **Insert Video** (or paste a video URL / `<iframe>` embed / linked thumbnail Markdown directly on an empty line). Supports YouTube (`watch?v=`, `youtu.be/`, `shorts/`, `live/`), Vimeo, and `.mp4`/`.webm`/`.ogg` URLs. On save, it stores safely as `@[video](url)` and renders as a privacy-enhanced `youtube-nocookie.com` / Vimeo player without allowing raw unsafe `<iframe>` HTML.
   - **Tables:** Click **Insert Table** to create a table; a contextual `+ Row` / `- Row` / `+ Column` / `- Column` bar appears when the cursor is inside a table, serializing cleanly to GFM Markdown tables.
   - **Visual ↔ Markdown Toggle:** Switch between **Visual** and **Markdown** tabs anytime—both write losslessly to the `_sc_markdown_body` post meta field (never mangled by `wpautop` or Gutenberg block comments).
5. **Support Article Details (Right Sidebar Metabox):**
   - **Display Order:** Integer controlling sort order (`1, 2, 3...`; lowest numbers appear first).
   - **Featured / Pinned Article:** Check to highlight the article with a **Featured** badge and boost it when sorting.
   - **Media Type:** Choose `Document`, `Image`, or `Video` (shows a *Video Guide* badge when set to `Video`).
   - **Video URL:** Optional header video displayed *above* the article body (distinct from inline `Insert Video` embeds inside the body).
   - **Gallery Image URLs:** Optional additional screenshot URLs (one per line) rendered in an *Additional Screenshots* lightbox grid below the article.
   - **Related Article Slugs:** Optional `support_article` slugs (one per line or comma-separated) linked as recommended follow-up reading.
6. **Publish:** Click **Publish**.
   - Clicking **View Support Article** or visiting `/support-article/<slug>/` automatically `302`-redirects visitors to your Support Center page (`/support/?article=<slug>` or `/support/<slug>/`).

---

### Step 7 — Verification & Troubleshooting

#### Quick Post-Setup Checklist
1. Open your public Support Center page (`https://example.com/<subsite>/support/`) in a **logged-out / incognito** browser window.
2. Confirm your host theme's **header and footer** surround the Support Center cleanly, search & category filters work, and clicking an article opens the reader + right-hand *"On This Page"* table of contents.
3. Verify unauthenticated WP REST access returns HTTP `200`:
   - `https://example.com/<subsite>/wp-json/wp/v2/support-articles?per_page=100&_embed=1`
4. Verify **Multisite isolation**: check another subsite where the plugin is **not** activated — `Support Center` should not appear in its admin, and `/wp-json/wp/v2/support-articles` should return `404`.

#### Common Issues & Fixes
- **Fixed site navbar covers the hero or section headings:** Increase **Fixed Header Offset (px)** in **Settings → Support Center** to match your navbar height (plus ~`10` px breathing room if desired).
- **Clean Path article URLs (`/support/my-article/`) return 404:** Visit **Settings → Permalinks** on that subsite and click **Save Changes** to flush rewrite rules, and confirm **Support Center Page** in **Settings → Support Center** points to the right page.
- **Newly published articles don't appear immediately for visitors:** Check whether a CDN or edge cache (Cloudflare, Varnish, WP page cache) is caching `/wp-json/wp/v2/support-articles*` responses and configure an exclusion/short TTL for REST JSON routes.
- **Some YouTube videos say *"Video unavailable — Watch on YouTube"* in local preview:** YouTube blocks music-label / restricted videos from embedding on **raw IP origins** (e.g., `http://192.168.x.x:8080`). Test with a domain hostname (`http://localhost:8080` or staging domain) or an unrestricted embed video.
- **Page feels squished inside a theme sidebar layout:** Edit the Support Center page and verify its **Template** is set to **`Support Center (Full Width)`**.

---

## Local Development & Packaging

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **Docker Desktop** (for the local WordPress Subdirectory Multisite environment)

### Quick Start

1. **Install frontend & tooling dependencies:**
   ```bash
   npm install
   ```

2. **Build the plugin frontend and admin editor assets:**
   ```bash
   npm run build:all
   ```

3. **Start the local WordPress Subdirectory Multisite stack:**
   ```bash
   npm run dev:up
   ```
   This starts MariaDB 10.11 + WordPress 6.7 (`php8.2-apache`), configures WordPress Subdirectory Multisite, creates the `/learnmore/` subsite, creates `/learnmore/support/` with `[support_center]`, and activates `support-center` **only on `/learnmore/`** (matching production Multisite behavior).

### Local Environment URLs & Credentials

| Resource | URL |
| :--- | :--- |
| **Network Root** | `http://localhost:8080/` |
| **Network Admin** | `http://localhost:8080/wp-admin/network/` |
| **Subsite (`/learnmore/`)** | `http://localhost:8080/learnmore/` |
| **Support Page** | `http://localhost:8080/learnmore/support/` |
| **Subsite WP REST API** | `http://localhost:8080/learnmore/wp-json/wp/v2/` |

- **Default WP Admin Credentials:** `admin` / `password`
- Override the host or port if needed (e.g., for Tailscale/LAN remote preview):
  ```bash
  WP_HOST=<your-tailscale-or-lan-ip> npm run dev:up
  WP_HOST=<your-tailscale-or-lan-ip> npm run dev:seed
  ```
  *(Or `WP_PORT=8081 npm run dev:up`.)*

### Production Asset Build (Default)
Compiles hashed JS/CSS bundles and `.vite/manifest.json` into `support-center/assets/dist/` (public reader) and `support-center/assets/admin/dist/` (admin visual editor), mounted live inside the Docker container:
```bash
npm run build:all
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

### WP-CLI & Sample Content Seeding
Run any WP-CLI command against the running container:
```bash
npm run wp -- site list
npm run wp -- plugin list --url=http://localhost:8080/learnmore
```

Seed the 6 brand-agnostic sample Markdown articles from `dev/seed-data/` (idempotent with `SC_SEED_PRUNE=1` to keep the sample set clean—safe to re-run):
```bash
npm run dev:seed
```

### Optional CSS Hazard Stress-Test Harness
Simulate aggressive host-theme global CSS overrides (`html, body { font-size: 20px; }`, `ul { list-style-type: none !important; }`, `.button:hover { ... !important; }`, and a fixed `70px` top bar) locally without modifying `support-center/`:
```bash
SUPPORT_CENTER_CSS_HARNESS=1 npm run dev:up
```
Restart with `npm run dev:up` to disable the harness.

### Stop or Reset Docker Stack
```bash
npm run dev:down    # Stop containers (preserves database and WP files)
npm run dev:reset   # Stop containers and wipe volumes for a clean slate
npm run dev:logs    # Tail WordPress container logs
```

### Packaging the Plugin `.zip`
Build all frontend/admin assets and package the brand-agnostic plugin into `dist/support-center.zip` for Network Super Admin upload:
```bash
npm run package:plugin
```

### Optional Alternative: LocalWP
If you prefer [LocalWP](https://localwp.com/) instead of Docker, build the assets (`npm run build:all`) and symlink `support-center/` into your LocalWP site's plugins directory:
```bash
ln -s "$(pwd)/support-center" ~/Local\ Sites/<site-name>/app/public/wp-content/plugins/support-center
```
Then follow [Steps 2–6](#step-2--network-super-admin--subsite-admin-attach--activate-a-theme) to activate a theme, activate `Support Center`, and create your page.
