<?php
/**
 * Hybrid article routing (?article=<slug> or rewrite rules) and optional full-width template.
 *
 * @package SupportCenter
 */

defined( 'ABSPATH' ) || exit;

define( 'SUPPORT_CENTER_FULLWIDTH_TEMPLATE', 'support-center-fullwidth.php' );

/**
 * Resolve the Support Center page ID from settings or by locating [support_center].
 *
 * @return int Page ID, or 0 if none found.
 */
function support_center_detect_support_page_id(): int {
	static $cached_page_id = null;

	$settings      = support_center_get_settings();
	$configured_id = (int) ( $settings['support_page_id'] ?? 0 );
	if (
		$configured_id > 0 &&
		'page' === get_post_type( $configured_id ) &&
		'publish' === get_post_status( $configured_id )
	) {
		return $configured_id;
	}

	if ( null !== $cached_page_id ) {
		return $cached_page_id;
	}

	$pages = get_posts(
		array(
			'post_type'              => 'page',
			'post_status'            => 'publish',
			'posts_per_page'         => 50,
			'orderby'                => 'menu_order ID',
			'order'                  => 'ASC',
			'no_found_rows'          => true,
			'update_post_meta_cache' => false,
			'update_post_term_cache' => false,
		)
	);

	foreach ( $pages as $page ) {
		if ( $page instanceof WP_Post && has_shortcode( $page->post_content, 'support_center' ) ) {
			$cached_page_id = (int) $page->ID;
			return $cached_page_id;
		}
	}

	$cached_page_id = 0;
	return 0;
}

/**
 * Register custom query variable for clean article path routing.
 *
 * @param array<int, string> $vars Public query vars.
 * @return array<int, string>
 */
function support_center_register_query_vars( array $vars ): array {
	$vars[] = 'sc_article';
	return $vars;
}
add_filter( 'query_vars', 'support_center_register_query_vars' );

/**
 * Register optional clean path rewrite rules when routing_mode is 'path'.
 */
function support_center_register_rewrite_rules(): void {
	$settings     = support_center_get_settings();
	$routing_mode = (string) ( $settings['routing_mode'] ?? 'query' );

	if ( 'path' === $routing_mode ) {
		$page_id = support_center_detect_support_page_id();
		if ( $page_id > 0 ) {
			$page_uri = trim( (string) get_page_uri( $page_id ), '/' );
			if ( '' !== $page_uri ) {
				add_rewrite_rule(
					'^' . preg_quote( $page_uri, '/' ) . '/([^/]+)/?$',
					'index.php?page_id=' . $page_id . '&sc_article=$matches[1]',
					'top'
				);
			}
		}
	}

	if ( get_option( 'support_center_flush_rewrites' ) ) {
		delete_option( 'support_center_flush_rewrites' );
		flush_rewrite_rules( false );
	}
}
add_action( 'init', 'support_center_register_rewrite_rules', 20 );

/**
 * Prevent WordPress canonical redirects from stripping sc_article path URLs.
 *
 * @param string|false $redirect_url Computed canonical redirect URL.
 * @return string|false
 */
function support_center_prevent_canonical_redirect( $redirect_url ) {
	if ( '' !== (string) get_query_var( 'sc_article', '' ) ) {
		return false;
	}

	return $redirect_url;
}
add_filter( 'redirect_canonical', 'support_center_prevent_canonical_redirect' );

/**
 * Resolve the initial article slug from clean path query_var or ?article= parameter.
 *
 * @return string
 */
function support_center_get_initial_article_slug(): string {
	$query_var_slug = (string) get_query_var( 'sc_article', '' );
	if ( '' !== $query_var_slug ) {
		return sanitize_title( $query_var_slug );
	}

	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	if ( isset( $_GET['article'] ) && is_scalar( $_GET['article'] ) ) {
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$raw_slug = sanitize_text_field( wp_unslash( (string) $_GET['article'] ) );
		return sanitize_title( $raw_slug );
	}

	return '';
}

/**
 * Register the optional Support Center (Full Width) page template.
 *
 * @param array<string, string> $templates Theme page templates.
 * @return array<string, string>
 */
function support_center_register_page_template( array $templates ): array {
	$templates[ SUPPORT_CENTER_FULLWIDTH_TEMPLATE ] = __( 'Support Center (Full Width)', 'support-center' );
	return $templates;
}
add_filter( 'theme_page_templates', 'support_center_register_page_template' );

/**
 * Load the plugin's full-width page template when selected on a page.
 *
 * @param string $template Resolved template file path.
 * @return string
 */
function support_center_include_page_template( string $template ): string {
	if ( is_page() ) {
		$selected = get_page_template_slug( get_queried_object_id() );
		if ( SUPPORT_CENTER_FULLWIDTH_TEMPLATE === $selected ) {
			$plugin_template = SUPPORT_CENTER_PATH . 'templates/' . SUPPORT_CENTER_FULLWIDTH_TEMPLATE;
			if ( is_readable( $plugin_template ) ) {
				return $plugin_template;
			}
		}
	}

	return $template;
}
add_filter( 'template_include', 'support_center_include_page_template' );

/**
 * Redirect direct singular support_article views (e.g. from WP Admin "View Support Article")
 * to the main Support Center page URL for that article.
 */
function support_center_redirect_singular_article(): void {
	if ( is_admin() || ! is_singular( 'support_article' ) ) {
		return;
	}

	$post = get_queried_object();
	if ( ! $post instanceof WP_Post || '' === $post->post_name ) {
		return;
	}

	$page_id = support_center_detect_support_page_id();
	if ( $page_id <= 0 ) {
		return;
	}

	$base_url = (string) get_permalink( $page_id );
	if ( '' === $base_url ) {
		return;
	}

	$settings     = support_center_get_settings();
	$routing_mode = (string) ( $settings['routing_mode'] ?? 'query' );

	if ( 'path' === $routing_mode ) {
		$target_url = trailingslashit( $base_url ) . rawurlencode( $post->post_name ) . '/';
	} else {
		$target_url = add_query_arg( 'article', $post->post_name, $base_url );
	}

	wp_safe_redirect( $target_url, 302 );
	exit;
}
add_action( 'template_redirect', 'support_center_redirect_singular_article' );
