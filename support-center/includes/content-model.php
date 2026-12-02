<?php
/**
 * Custom post type, taxonomies, and REST-exposed meta registration.
 *
 * @package SupportCenter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Sanitize raw Markdown content without stripping formatting or line breaks.
 *
 * @param mixed $value Raw input value.
 * @return string
 */
function support_center_sanitize_markdown( $value ): string {
	if ( ! is_scalar( $value ) ) {
		return '';
	}

	$markdown = (string) $value;
	$markdown = str_replace( "\0", '', $markdown );
	$markdown = str_replace( array( "\r\n", "\r" ), "\n", $markdown );

	return $markdown;
}

/**
 * Sanitize article media type value against the allowed enum.
 *
 * @param mixed $value Raw input value.
 * @return string
 */
function support_center_sanitize_media_type( $value ): string {
	$allowed = array( 'document', 'image', 'video' );
	$type    = is_scalar( $value ) ? sanitize_key( (string) $value ) : 'document';

	return in_array( $type, $allowed, true ) ? $type : 'document';
}

/**
 * Sanitize an array of gallery image URLs.
 *
 * @param mixed $value Raw input value.
 * @return array<int, string>
 */
function support_center_sanitize_gallery_images( $value ): array {
	if ( is_string( $value ) ) {
		$value = preg_split( '/\r\n|\r|\n/', $value ) ?: array();
	}

	if ( ! is_array( $value ) ) {
		return array();
	}

	$urls = array();
	foreach ( $value as $item ) {
		if ( ! is_scalar( $item ) ) {
			continue;
		}
		$clean = esc_url_raw( trim( (string) $item ) );
		if ( '' !== $clean ) {
			$urls[] = $clean;
		}
	}

	return array_values( array_unique( $urls ) );
}

/**
 * Sanitize an array of related article slugs.
 *
 * @param mixed $value Raw input value.
 * @return array<int, string>
 */
function support_center_sanitize_related_articles( $value ): array {
	if ( is_string( $value ) ) {
		$value = preg_split( '/[\r\n,]+/', $value ) ?: array();
	}

	if ( ! is_array( $value ) ) {
		return array();
	}

	$slugs = array();
	foreach ( $value as $item ) {
		if ( ! is_scalar( $item ) ) {
			continue;
		}
		$slug = sanitize_title( trim( (string) $item ) );
		if ( '' !== $slug ) {
			$slugs[] = $slug;
		}
	}

	return array_values( array_unique( $slugs ) );
}

/**
 * Authorization callback for editing Support Article meta fields.
 *
 * @param bool   $allowed   Whether the user can add/edit the post meta.
 * @param string $meta_key  Meta key.
 * @param int    $post_id   Post ID.
 * @return bool
 */
function support_center_meta_auth_callback( bool $allowed, string $meta_key, int $post_id ): bool {
	return current_user_can( 'edit_post', $post_id );
}

/**
 * Register the support_article CPT, support_category/support_tag taxonomies, and REST meta.
 */
function support_center_register_content_model(): void {
	register_taxonomy(
		'support_category',
		array( 'support_article' ),
		array(
			'labels'            => array(
				'name'              => __( 'Support Categories', 'support-center' ),
				'singular_name'     => __( 'Support Category', 'support-center' ),
				'search_items'      => __( 'Search Support Categories', 'support-center' ),
				'all_items'         => __( 'All Support Categories', 'support-center' ),
				'parent_item'       => __( 'Parent Support Category', 'support-center' ),
				'parent_item_colon' => __( 'Parent Support Category:', 'support-center' ),
				'edit_item'         => __( 'Edit Support Category', 'support-center' ),
				'update_item'       => __( 'Update Support Category', 'support-center' ),
				'add_new_item'      => __( 'Add New Support Category', 'support-center' ),
				'new_item_name'     => __( 'New Support Category Name', 'support-center' ),
				'menu_name'         => __( 'Categories', 'support-center' ),
			),
			'hierarchical'      => true,
			'public'            => true,
			'show_ui'           => true,
			'show_admin_column' => true,
			'show_in_rest'      => true,
			'rest_base'         => 'support-categories',
			'rewrite'           => array(
				'slug'       => 'support-category',
				'with_front' => false,
			),
		)
	);

	register_taxonomy(
		'support_tag',
		array( 'support_article' ),
		array(
			'labels'            => array(
				'name'          => __( 'Support Tags', 'support-center' ),
				'singular_name' => __( 'Support Tag', 'support-center' ),
				'search_items'  => __( 'Search Support Tags', 'support-center' ),
				'all_items'     => __( 'All Support Tags', 'support-center' ),
				'edit_item'     => __( 'Edit Support Tag', 'support-center' ),
				'update_item'   => __( 'Update Support Tag', 'support-center' ),
				'add_new_item'  => __( 'Add New Support Tag', 'support-center' ),
				'new_item_name' => __( 'New Support Tag Name', 'support-center' ),
				'menu_name'     => __( 'Tags', 'support-center' ),
			),
			'hierarchical'      => false,
			'public'            => true,
			'show_ui'           => true,
			'show_admin_column' => true,
			'show_in_rest'      => true,
			'rest_base'         => 'support-tags',
			'rewrite'           => array(
				'slug'       => 'support-tag',
				'with_front' => false,
			),
		)
	);

	register_post_type(
		'support_article',
		array(
			'labels'          => array(
				'name'               => __( 'Support Articles', 'support-center' ),
				'singular_name'      => __( 'Support Article', 'support-center' ),
				'add_new'            => __( 'Add New', 'support-center' ),
				'add_new_item'       => __( 'Add New Support Article', 'support-center' ),
				'edit_item'          => __( 'Edit Support Article', 'support-center' ),
				'new_item'           => __( 'New Support Article', 'support-center' ),
				'view_item'          => __( 'View Support Article', 'support-center' ),
				'search_items'       => __( 'Search Support Articles', 'support-center' ),
				'not_found'          => __( 'No support articles found.', 'support-center' ),
				'not_found_in_trash' => __( 'No support articles found in Trash.', 'support-center' ),
				'all_items'          => __( 'All Articles', 'support-center' ),
				'menu_name'          => __( 'Support Center', 'support-center' ),
			),
			'public'          => true,
			'show_ui'         => true,
			'show_in_menu'    => true,
			'show_in_rest'    => true,
			'rest_base'       => 'support-articles',
			'has_archive'     => false,
			'rewrite'         => array(
				'slug'       => 'support-article',
				'with_front' => false,
			),
			'menu_icon'       => 'dashicons-book-alt',
			'capability_type' => 'post',
			'map_meta_cap'    => true,
			'supports'        => array( 'title', 'excerpt', 'thumbnail', 'revisions', 'custom-fields' ),
			'taxonomies'      => array( 'support_category', 'support_tag' ),
		)
	);

	register_post_meta(
		'support_article',
		'_sc_markdown_body',
		array(
			'type'              => 'string',
			'single'            => true,
			'default'           => '',
			'show_in_rest'      => true,
			'sanitize_callback' => 'support_center_sanitize_markdown',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_order',
		array(
			'type'              => 'integer',
			'single'            => true,
			'default'           => 0,
			'show_in_rest'      => true,
			'sanitize_callback' => 'absint',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_featured',
		array(
			'type'              => 'boolean',
			'single'            => true,
			'default'           => false,
			'show_in_rest'      => true,
			'sanitize_callback' => 'rest_sanitize_boolean',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_media_type',
		array(
			'type'              => 'string',
			'single'            => true,
			'default'           => 'document',
			'show_in_rest'      => array(
				'schema' => array(
					'type'    => 'string',
					'enum'    => array( 'document', 'image', 'video' ),
					'default' => 'document',
				),
			),
			'sanitize_callback' => 'support_center_sanitize_media_type',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_video_url',
		array(
			'type'              => 'string',
			'single'            => true,
			'default'           => '',
			'show_in_rest'      => true,
			'sanitize_callback' => 'esc_url_raw',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_gallery_images',
		array(
			'type'              => 'array',
			'single'            => true,
			'default'           => array(),
			'show_in_rest'      => array(
				'schema' => array(
					'type'  => 'array',
					'items' => array(
						'type' => 'string',
					),
				),
			),
			'sanitize_callback' => 'support_center_sanitize_gallery_images',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);

	register_post_meta(
		'support_article',
		'_sc_related_articles',
		array(
			'type'              => 'array',
			'single'            => true,
			'default'           => array(),
			'show_in_rest'      => array(
				'schema' => array(
					'type'  => 'array',
					'items' => array(
						'type' => 'string',
					),
				),
			),
			'sanitize_callback' => 'support_center_sanitize_related_articles',
			'auth_callback'     => 'support_center_meta_auth_callback',
		)
	);
}
add_action( 'init', 'support_center_register_content_model' );

/**
 * Use the classic edit screen on support_article so the visual Article Content editor sits directly below Title.
 *
 * @param bool   $use_block_editor Whether to use Gutenberg for the post type.
 * @param string $post_type        Post type slug.
 * @return bool
 */
function support_center_disable_block_editor( bool $use_block_editor, string $post_type ): bool {
	if ( 'support_article' === $post_type ) {
		return false;
	}

	return $use_block_editor;
}
add_filter( 'use_block_editor_for_post_type', 'support_center_disable_block_editor', 10, 2 );
