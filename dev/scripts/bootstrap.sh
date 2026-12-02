#!/bin/sh
set -eu

WP_HOST="${WP_HOST:-localhost}"
WP_PORT="${WP_PORT:-8080}"
if [ "$WP_PORT" = "80" ]; then
  SITE_HOST="${WP_HOST}"
else
  SITE_HOST="${WP_HOST}:${WP_PORT}"
fi
SITE_URL="http://${SITE_HOST}"
LEARNMORE_URL="${SITE_URL}/learnmore"

echo "Waiting for WordPress files and database..."
attempts=0
until [ -f /var/www/html/wp-config.php ] && wp db check --quiet >/dev/null 2>&1; do
  attempts=$((attempts + 1))
  if [ "$attempts" -ge 30 ]; then
    echo "Timed out waiting for WordPress wp-config.php or MariaDB." >&2
    exit 1
  fi
  sleep 2
done

if ! wp core is-installed >/dev/null 2>&1; then
  echo "Installing WordPress Subdirectory Multisite at ${SITE_URL}..."
  wp core multisite-install \
    --url="${SITE_URL}" \
    --title="Local Multisite Network" \
    --admin_user="admin" \
    --admin_password="password" \
    --admin_email="admin@example.com" \
    --skip-email
else
  OLD_DOMAIN="$(wp config get DOMAIN_CURRENT_SITE 2>/dev/null || true)"
  if [ -n "$OLD_DOMAIN" ] && [ "$OLD_DOMAIN" != "$SITE_HOST" ]; then
    echo "Updating Multisite domain from ${OLD_DOMAIN} to ${SITE_HOST}..."
    wp search-replace "http://${OLD_DOMAIN}" "http://${SITE_HOST}" --network --all-tables-with-prefix --precise --skip-columns=guid >/dev/null
    wp db query "UPDATE wp_site SET domain = '${SITE_HOST}'; UPDATE wp_blogs SET domain = '${SITE_HOST}';" >/dev/null
  fi
fi

# Ensure host/port is preserved in DOMAIN_CURRENT_SITE.
wp config set DOMAIN_CURRENT_SITE "${SITE_HOST}" --type=constant >/dev/null

echo "Writing WordPress Subdirectory Multisite .htaccess..."
cat <<'EOF' > /var/www/html/.htaccess
RewriteEngine On
RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]
RewriteBase /
RewriteRule ^index\.php$ - [L]

# add a trailing slash to /wp-admin
RewriteRule ^([_0-9a-zA-Z-]+/)?wp-admin$ $1wp-admin/ [R=301,L]

RewriteCond %{REQUEST_FILENAME} -f [OR]
RewriteCond %{REQUEST_FILENAME} -d
RewriteRule ^ - [L]
RewriteRule ^([_0-9a-zA-Z-]+/)?(wp-(content|admin|includes).*) $2 [L]
RewriteRule ^([_0-9a-zA-Z-]+/)?(.*\.php)$ $2 [L]
RewriteRule . index.php [L]
EOF

if ! wp site list --field=path | grep -qx "/learnmore/"; then
  echo "Creating /learnmore/ subsite..."
  wp site create \
    --slug=learnmore \
    --title="Learn More" \
    --email="admin@example.com"
fi

echo "Configuring /learnmore/ permalinks and site-level plugin activation..."
wp option update permalink_structure '/%postname%/' --url="${LEARNMORE_URL}" >/dev/null

if ! wp plugin is-active support-center --url="${LEARNMORE_URL}" >/dev/null 2>&1; then
  wp plugin activate support-center --url="${LEARNMORE_URL}"
fi

SUPPORT_PAGE_ID="$(wp post list --post_type=page --name=support --field=ID --url="${LEARNMORE_URL}" | head -n 1 || true)"
if [ -z "$SUPPORT_PAGE_ID" ]; then
  echo "Creating Support Articles page at ${LEARNMORE_URL}/support/..."
  wp post create \
    --post_type=page \
    --post_title="Support Articles" \
    --post_name="support" \
    --post_status="publish" \
    --post_content="[support_center]" \
    --url="${LEARNMORE_URL}"
fi

wp rewrite flush --url="${LEARNMORE_URL}" >/dev/null

echo ""
echo "Local WordPress Subdirectory Multisite is ready!"
echo "  Network Root:  ${SITE_URL}/"
echo "  Network Admin: ${SITE_URL}/wp-admin/network/"
echo "  LearnMore:     ${LEARNMORE_URL}/"
echo "  Support Page:  ${LEARNMORE_URL}/support/"
echo "  REST API:      ${LEARNMORE_URL}/wp-json/wp/v2/"
echo "  Credentials:   admin / password"
