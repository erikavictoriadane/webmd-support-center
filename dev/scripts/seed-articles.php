<?php
/**
 * Idempotent WP-CLI seed script for Support Center Markdown articles and local images.
 *
 * Usage:
 *   wp eval-file /scripts/seed-articles.php --url=http://localhost:8080/learnmore
 *
 * Optional env vars:
 *   SC_SEED_DIR   Path to directory of .md fixtures (default: /seed-data)
 *   SC_SEED_PRUNE Set to "1" to remove support_article posts not in the seeded slug set
 */

if ( ! defined( 'ABSPATH' ) ) {
	fwrite( STDERR, "This script must run via WP-CLI (wp eval-file).\n" );
	exit( 1 );
}

require_once ABSPATH . 'wp-admin/includes/image.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';

$seed_dir = getenv( 'SC_SEED_DIR' );
if ( ! is_string( $seed_dir ) || '' === trim( $seed_dir ) ) {
	$seed_dir = '/seed-data';
}
$seed_dir = rtrim( $seed_dir, '/' );

if ( ! is_dir( $seed_dir ) ) {
	WP_CLI::error( "Seed directory not found: {$seed_dir}" );
}

$files = glob( $seed_dir . '/*.md' );
if ( empty( $files ) ) {
	WP_CLI::error( "No .md files found in {$seed_dir}" );
}
sort( $files );

/**
 * Strip surrounding single or double quotes from a YAML scalar.
 *
 * @param string $value Raw YAML scalar.
 * @return string
 */
function sc_seed_unquote( string $value ): string {
	$trimmed = trim( $value );
	$len     = strlen( $trimmed );
	if ( $len >= 2 ) {
		$first = $trimmed[0];
		$last  = $trimmed[ $len - 1 ];
		if ( ( '"' === $first && '"' === $last ) || ( "'" === $first && "'" === $last ) ) {
			return substr( $trimmed, 1, -1 );
		}
	}
	return $trimmed;
}

/**
 * Parse YAML frontmatter and Markdown body losslessly from a .md file.
 *
 * @param string $raw Full file contents.
 * @return array{meta: array<string, mixed>, body: string}
 */
function sc_seed_parse_markdown_file( string $raw ): array {
	$normalized = str_replace( array( "\r\n", "\r" ), "\n", $raw );
	if ( ! preg_match( '/\A---\n(.*?)\n---\n?(.*)\z/s', $normalized, $matches ) ) {
		return array(
			'meta' => array(),
			'body' => ltrim( $normalized, "\n" ),
		);
	}

	$frontmatter_raw = $matches[1];
	$body            = ltrim( $matches[2], "\n" );
	$meta            = array();
	$current_key     = null;

	foreach ( explode( "\n", $frontmatter_raw ) as $line ) {
		if ( '' === trim( $line ) ) {
			continue;
		}

		if ( null !== $current_key && preg_match( '/^\s+-\s+(.*)$/', $line, $list_match ) ) {
			if ( ! is_array( $meta[ $current_key ] ) ) {
				$meta[ $current_key ] = array();
			}
			$meta[ $current_key ][] = sc_seed_unquote( $list_match[1] );
			continue;
		}

		if ( preg_match( '/^([a-zA-Z0-9_]+):\s*(.*)$/', $line, $kv_match ) ) {
			$key         = $kv_match[1];
			$raw_val     = trim( $kv_match[2] );
			$current_key = $key;

			if ( '' === $raw_val ) {
				$meta[ $key ] = array();
			} elseif ( '[]' === $raw_val ) {
				$meta[ $key ] = array();
				$current_key  = null;
			} elseif ( 'true' === $raw_val ) {
				$meta[ $key ] = true;
				$current_key  = null;
			} elseif ( 'false' === $raw_val ) {
				$meta[ $key ] = false;
				$current_key  = null;
			} elseif ( preg_match( '/^-?\d+$/', $raw_val ) ) {
				$meta[ $key ] = (int) $raw_val;
				$current_key  = null;
			} else {
				$meta[ $key ] = sc_seed_unquote( $raw_val );
				$current_key  = null;
			}
		}
	}

	return array(
		'meta' => $meta,
		'body' => $body,
	);
}

/**
 * Ensure taxonomy terms exist and return their term IDs.
 *
 * @param array<int, string> $names    Term names.
 * @param string             $taxonomy Taxonomy slug.
 * @return array<int, int>
 */
function sc_seed_ensure_terms( array $names, string $taxonomy ): array {
	$term_ids = array();

	foreach ( $names as $name ) {
		$clean_name = trim( (string) $name );
		if ( '' === $clean_name ) {
			continue;
		}

		$existing = term_exists( $clean_name, $taxonomy );
		if ( 0 === $existing || null === $existing ) {
			$inserted = wp_insert_term( $clean_name, $taxonomy );
			if ( is_wp_error( $inserted ) ) {
				WP_CLI::warning( "Failed to insert {$taxonomy} '{$clean_name}': " . $inserted->get_error_message() );
				continue;
			}
			$term_ids[] = (int) $inserted['term_id'];
		} elseif ( is_array( $existing ) ) {
			$term_ids[] = (int) $existing['term_id'];
		} else {
			$term_ids[] = (int) $existing;
		}
	}

	return $term_ids;
}

/**
 * Derive a stable relative key for an imported local image file.
 *
 * @param string $real_path Resolved absolute path to image.
 * @return string
 */
function sc_seed_image_source_key( string $real_path ): string {
	$normalized = str_replace( '\\', '/', $real_path );
	if ( preg_match( '#/pages/(.+)$#', $normalized, $matches ) ) {
		return $matches[1];
	}
	if ( preg_match( '#/reference/(.+)$#', $normalized, $matches ) ) {
		return $matches[1];
	}
	return basename( dirname( $normalized ) ) . '/' . basename( $normalized );
}

/**
 * Idempotently import a local image file into the WordPress Media Library.
 *
 * @param string $abs_path       Absolute path to readable image file.
 * @param string $alt_text       Descriptive alt text for the attachment.
 * @param int    $parent_post_id Parent post ID.
 * @return int Attachment ID, or 0 on failure.
 */
function sc_seed_import_local_image( string $abs_path, string $alt_text, int $parent_post_id ): int {
	$real_path = realpath( $abs_path );
	if ( false === $real_path || ! is_file( $real_path ) || ! is_readable( $real_path ) ) {
		return 0;
	}

	$source_key = sc_seed_image_source_key( $real_path );

	$existing = get_posts(
		array(
			'post_type'      => 'attachment',
			'post_status'    => 'inherit',
			'meta_key'       => '_sc_source_image',
			'meta_value'     => $source_key,
			'posts_per_page' => 1,
			'fields'         => 'ids',
		)
	);

	if ( ! empty( $existing ) ) {
		$att_id = (int) $existing[0];
		if ( '' !== trim( $alt_text ) && '' === (string) get_post_meta( $att_id, '_wp_attachment_image_alt', true ) ) {
			update_post_meta( $att_id, '_wp_attachment_image_alt', sanitize_text_field( $alt_text ) );
		}
		return $att_id;
	}

	$upload_dir = wp_upload_dir();
	if ( ! empty( $upload_dir['error'] ) ) {
		WP_CLI::warning( 'wp_upload_dir error: ' . $upload_dir['error'] );
		return 0;
	}

	wp_mkdir_p( $upload_dir['path'] );
	$filename  = wp_unique_filename( $upload_dir['path'], basename( $real_path ) );
	$dest_path = trailingslashit( $upload_dir['path'] ) . $filename;

	if ( ! copy( $real_path, $dest_path ) ) {
		WP_CLI::warning( "Failed copying {$real_path} to {$dest_path}" );
		return 0;
	}

	$filetype   = wp_check_filetype( $dest_path, null );
	$mime_type  = ! empty( $filetype['type'] ) ? $filetype['type'] : 'image/png';
	$title_base = preg_replace( '/\.[^.]+$/', '', basename( $real_path ) );

	$att_id = wp_insert_attachment(
		array(
			'post_mime_type' => $mime_type,
			'post_title'     => sanitize_text_field( (string) $title_base ),
			'post_content'   => '',
			'post_status'    => 'inherit',
		),
		$dest_path,
		$parent_post_id,
		true
	);

	if ( is_wp_error( $att_id ) ) {
		WP_CLI::warning( "Failed inserting attachment for {$source_key}: " . $att_id->get_error_message() );
		return 0;
	}

	$meta_data = wp_generate_attachment_metadata( $att_id, $dest_path );
	if ( is_array( $meta_data ) && ! empty( $meta_data ) ) {
		wp_update_attachment_metadata( $att_id, $meta_data );
	}

	update_post_meta( $att_id, '_sc_source_image', $source_key );
	if ( '' !== trim( $alt_text ) ) {
		update_post_meta( $att_id, '_wp_attachment_image_alt', sanitize_text_field( $alt_text ) );
	}

	return (int) $att_id;
}

/**
 * Import relative Markdown images into the Media Library and rewrite their URLs.
 *
 * @param string $markdown       Raw Markdown body.
 * @param string $seed_dir       Directory containing the .md file.
 * @param int    $parent_post_id Parent post ID.
 * @param int    $imported_count Counter incremented for each resolved image.
 * @return string
 */
function sc_seed_rewrite_markdown_images( string $markdown, string $seed_dir, int $parent_post_id, int &$imported_count ): string {
	$updated = preg_replace_callback(
		'/!\[([^\]]*)\]\(([^)\s]+)\)/',
		static function ( array $matches ) use ( $seed_dir, $parent_post_id, &$imported_count ): string {
			$alt  = $matches[1];
			$path = trim( $matches[2] );

			if ( preg_match( '~^(https?://|data:|/|#)~i', $path ) ) {
				return $matches[0];
			}

			$abs = $seed_dir . '/' . $path;
			if ( ! is_file( $abs ) || ! is_readable( $abs ) ) {
				WP_CLI::warning( "Referenced relative image not found: {$path}" );
				return $matches[0];
			}

			$att_id = sc_seed_import_local_image( $abs, $alt, $parent_post_id );
			if ( $att_id <= 0 ) {
				return $matches[0];
			}

			$url = wp_get_attachment_url( $att_id );
			if ( ! is_string( $url ) || '' === $url ) {
				return $matches[0];
			}

			$imported_count++;
			return '![' . $alt . '](' . $url . ')';
		},
		$markdown
	);

	return is_string( $updated ) ? $updated : $markdown;
}

$created      = 0;
$updated      = 0;
$image_links  = 0;
$seeded_slugs = array();

foreach ( $files as $file_path ) {
	$raw = file_get_contents( $file_path );
	if ( false === $raw ) {
		WP_CLI::warning( "Could not read {$file_path}" );
		continue;
	}

	$parsed = sc_seed_parse_markdown_file( $raw );
	$fm     = $parsed['meta'];
	$body   = $parsed['body'];

	$slug = sanitize_title( (string) ( $fm['slug'] ?? pathinfo( $file_path, PATHINFO_FILENAME ) ) );
	if ( '' === $slug ) {
		WP_CLI::warning( "Skipping {$file_path}: missing slug." );
		continue;
	}
	$seeded_slugs[] = $slug;

	$title   = (string) ( $fm['title'] ?? $slug );
	$excerpt = (string) ( $fm['excerpt'] ?? '' );

	$existing_posts = get_posts(
		array(
			'post_type'      => 'support_article',
			'name'           => $slug,
			'post_status'    => 'any',
			'posts_per_page' => 1,
			'fields'         => 'ids',
		)
	);

	$post_data = array(
		'post_type'    => 'support_article',
		'post_name'    => $slug,
		'post_title'   => $title,
		'post_excerpt' => $excerpt,
		'post_status'  => 'publish',
	);

	if ( ! empty( $existing_posts ) ) {
		$post_id         = (int) $existing_posts[0];
		$post_data['ID'] = $post_id;
		$result          = wp_update_post( $post_data, true );
		if ( is_wp_error( $result ) ) {
			WP_CLI::warning( "Failed updating {$slug}: " . $result->get_error_message() );
			continue;
		}
		$updated++;
		$action = 'Updated';
	} else {
		$post_id = wp_insert_post( $post_data, true );
		if ( is_wp_error( $post_id ) ) {
			WP_CLI::warning( "Failed creating {$slug}: " . $post_id->get_error_message() );
			continue;
		}
		$created++;
		$action = 'Created';
	}

	$categories = is_array( $fm['categories'] ?? null ) ? $fm['categories'] : array();
	$tags       = is_array( $fm['tags'] ?? null ) ? $fm['tags'] : array();

	$cat_ids = sc_seed_ensure_terms( $categories, 'support_category' );
	$tag_ids = sc_seed_ensure_terms( $tags, 'support_tag' );

	wp_set_object_terms( $post_id, $cat_ids, 'support_category', false );
	wp_set_object_terms( $post_id, $tag_ids, 'support_tag', false );

	if ( ! empty( $fm['featured_image'] ) && is_string( $fm['featured_image'] ) ) {
		$hero_rel = trim( $fm['featured_image'] );
		if ( ! preg_match( '#^(https?://|data:|/)#i', $hero_rel ) ) {
			$hero_abs = $seed_dir . '/' . $hero_rel;
			$hero_id  = sc_seed_import_local_image( $hero_abs, $title, $post_id );
			if ( $hero_id > 0 ) {
				set_post_thumbnail( $post_id, $hero_id );
			}
		}
	}

	$rewritten_body = sc_seed_rewrite_markdown_images( $body, $seed_dir, $post_id, $image_links );

	$order      = isset( $fm['order'] ) ? absint( $fm['order'] ) : 0;
	$featured   = ! empty( $fm['featured'] );
	$media_type = function_exists( 'support_center_sanitize_media_type' )
		? support_center_sanitize_media_type( $fm['media_type'] ?? 'document' )
		: (string) ( $fm['media_type'] ?? 'document' );
	$video_url  = esc_url_raw( (string) ( $fm['video_url'] ?? '' ) );
	$gallery    = function_exists( 'support_center_sanitize_gallery_images' )
		? support_center_sanitize_gallery_images( $fm['gallery_images'] ?? array() )
		: (array) ( $fm['gallery_images'] ?? array() );
	$related    = function_exists( 'support_center_sanitize_related_articles' )
		? support_center_sanitize_related_articles( $fm['related_articles'] ?? array() )
		: (array) ( $fm['related_articles'] ?? array() );
	$clean_body = function_exists( 'support_center_sanitize_markdown' )
		? support_center_sanitize_markdown( $rewritten_body )
		: $rewritten_body;

	update_post_meta( $post_id, '_sc_markdown_body', $clean_body );
	update_post_meta( $post_id, '_sc_order', $order );
	update_post_meta( $post_id, '_sc_featured', $featured );
	update_post_meta( $post_id, '_sc_media_type', $media_type );
	update_post_meta( $post_id, '_sc_video_url', $video_url );
	update_post_meta( $post_id, '_sc_gallery_images', $gallery );
	update_post_meta( $post_id, '_sc_related_articles', $related );

	WP_CLI::log( sprintf( '%s #%d: %s (%s)', $action, $post_id, $title, $slug ) );
}

$pruned = 0;
if ( '1' === getenv( 'SC_SEED_PRUNE' ) ) {
	$all_articles = get_posts(
		array(
			'post_type'      => 'support_article',
			'post_status'    => 'any',
			'posts_per_page' => -1,
		)
	);

	foreach ( $all_articles as $existing_article ) {
		if ( ! in_array( $existing_article->post_name, $seeded_slugs, true ) ) {
			wp_delete_post( (int) $existing_article->ID, true );
			$pruned++;
		}
	}
}

WP_CLI::success(
	sprintf(
		'Seed complete. Created: %d, Updated: %d, Pruned: %d, Inline images linked: %d.',
		$created,
		$updated,
		$pruned,
		$image_links
	)
);
