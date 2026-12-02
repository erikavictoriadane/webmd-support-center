<?php
/**
 * Plugin Name:       Support Center
 * Description:       Brand-agnostic, Markdown-powered support center knowledge base.
 * Version:           0.1.0
 * Requires at least: 6.5
 * Requires PHP:      8.1
 * Text Domain:       support-center
 */

defined( 'ABSPATH' ) || exit;

define( 'SUPPORT_CENTER_VERSION', '0.1.0' );
define( 'SUPPORT_CENTER_FILE', __FILE__ );
define( 'SUPPORT_CENTER_PATH', plugin_dir_path( __FILE__ ) );
define( 'SUPPORT_CENTER_URL', plugin_dir_url( __FILE__ ) );

/**
 * Return brand-agnostic runtime configuration exposed to the frontend app.
 *
 * @return array<string, mixed>
 */
function support_center_get_frontend_config(): array {
	return array(
		'restUrl'     => esc_url_raw( rest_url() ),
		'siteUrl'     => esc_url_raw( home_url( '/' ) ),
		'blogId'      => get_current_blog_id(),
		'isMultisite' => is_multisite(),
		'version'     => SUPPORT_CENTER_VERSION,
	);
}

/**
 * Filter script tag for the frontend entrypoint to load as an ES module.
 *
 * @param string $tag    The generated <script> tag.
 * @param string $handle The registered script handle.
 * @param string $src    The script source URL.
 * @return string
 */
function support_center_filter_script_loader_tag( string $tag, string $handle, string $src ): string {
	$module_handles = array( 'support-center-app', 'support-center-vite-client' );
	if ( ! in_array( $handle, $module_handles, true ) ) {
		return $tag;
	}

	// Preserve any inline scripts (e.g. SupportCenterConfig) prepended to $tag by WP.
	$pattern = '/<script\b([^>]*\bid=(["\'])' . preg_quote( $handle . '-js', '/' ) . '\2[^>]*)>/i';
	$updated = preg_replace_callback(
		$pattern,
		static function ( array $matches ): string {
			$attrs = preg_replace( '/\s+type=(["\']).*?\1/i', '', $matches[1] );
			return '<script type="module"' . $attrs . '>';
		},
		$tag,
		1
	);

	return is_string( $updated ) ? $updated : $tag;
}
add_filter( 'script_loader_tag', 'support_center_filter_script_loader_tag', 10, 3 );

/**
 * Ensure the Vite Fast Refresh dev preamble inline script runs as an ES module.
 *
 * @param array<string, string> $attributes Inline script tag attributes.
 * @return array<string, string>
 */
function support_center_filter_inline_script_attributes( array $attributes ): array {
	if (
		defined( 'SUPPORT_CENTER_DEV_SERVER' ) &&
		SUPPORT_CENTER_DEV_SERVER &&
		isset( $attributes['id'] ) &&
		'support-center-app-js-before' === $attributes['id']
	) {
		$attributes['type'] = 'module';
	}

	return $attributes;
}
add_filter( 'wp_inline_script_attributes', 'support_center_filter_inline_script_attributes' );

/**
 * Locate the compiled Vite manifest if present.
 *
 * @return string|null
 */
function support_center_find_manifest_path(): ?string {
	$candidates = array(
		SUPPORT_CENTER_PATH . 'assets/dist/.vite/manifest.json',
		SUPPORT_CENTER_PATH . 'assets/dist/manifest.json',
	);

	foreach ( $candidates as $candidate ) {
		if ( is_readable( $candidate ) ) {
			return $candidate;
		}
	}

	return null;
}

/**
 * Enqueue frontend assets (Vite HMR dev server or compiled production manifest).
 */
function support_center_enqueue_assets(): void {
	static $enqueued = false;
	if ( $enqueued ) {
		return;
	}
	$enqueued = true;

	$config_json = wp_json_encode( support_center_get_frontend_config() );

	if ( defined( 'SUPPORT_CENTER_DEV_SERVER' ) && SUPPORT_CENTER_DEV_SERVER ) {
		$dev_server = untrailingslashit( (string) SUPPORT_CENTER_DEV_SERVER );

		// Vite React Fast Refresh preamble required before loading React modules in dev mode.
		$preamble = sprintf(
			'window.SupportCenterConfig = %s;' . "\n" .
			'import RefreshRuntime from %s;' . "\n" .
			'RefreshRuntime.injectIntoGlobalHook(window);' . "\n" .
			'window.$RefreshReg$ = () => {};' . "\n" .
			'window.$RefreshSig$ = () => (type) => type;' . "\n" .
			'window.__vite_plugin_react_preamble_installed__ = true;',
			$config_json,
			wp_json_encode( $dev_server . '/@react-refresh' )
		);

		wp_register_script( 'support-center-vite-client', $dev_server . '/@vite/client', array(), null, true );
		wp_enqueue_script( 'support-center-vite-client' );

		wp_register_script( 'support-center-app', $dev_server . '/src/main.tsx', array( 'support-center-vite-client' ), null, true );
		wp_add_inline_script( 'support-center-app', $preamble, 'before' );
		wp_enqueue_script( 'support-center-app' );
		return;
	}

	$manifest_path = support_center_find_manifest_path();
	if ( null === $manifest_path ) {
		return;
	}

	$raw_manifest = file_get_contents( $manifest_path );
	if ( false === $raw_manifest ) {
		return;
	}

	$manifest = json_decode( $raw_manifest, true );
	if ( ! is_array( $manifest ) ) {
		return;
	}

	$entry = $manifest['src/main.tsx'] ?? null;
	if ( ! is_array( $entry ) ) {
		foreach ( $manifest as $item ) {
			if ( is_array( $item ) && ! empty( $item['isEntry'] ) ) {
				$entry = $item;
				break;
			}
		}
	}

	if ( ! is_array( $entry ) || empty( $entry['file'] ) ) {
		return;
	}

	$dist_url = SUPPORT_CENTER_URL . 'assets/dist/';

	if ( ! empty( $entry['css'] ) && is_array( $entry['css'] ) ) {
		foreach ( $entry['css'] as $index => $css_file ) {
			wp_enqueue_style(
				'support-center-style-' . $index,
				$dist_url . ltrim( (string) $css_file, '/' ),
				array(),
				SUPPORT_CENTER_VERSION
			);
		}
	}

	wp_register_script(
		'support-center-app',
		$dist_url . ltrim( (string) $entry['file'], '/' ),
		array(),
		SUPPORT_CENTER_VERSION,
		true
	);
	wp_add_inline_script(
		'support-center-app',
		'window.SupportCenterConfig = ' . $config_json . ';',
		'before'
	);
	wp_enqueue_script( 'support-center-app' );
}

/**
 * Render the [support_center] shortcode mount point.
 *
 * @return string
 */
function support_center_render_shortcode(): string {
	support_center_enqueue_assets();

	return '<div id="support-center-root" class="sc-root"></div>';
}
add_shortcode( 'support_center', 'support_center_render_shortcode' );
