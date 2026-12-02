<?php
/**
 * WP Admin metaboxes for raw Markdown authoring, article metadata, and list columns.
 *
 * @package SupportCenter
 */

defined( 'ABSPATH' ) || exit;

/**
 * Register metaboxes on the support_article edit screen.
 */
function support_center_register_metaboxes(): void {
	add_meta_box(
		'sc_markdown_metabox',
		__( 'Article Content', 'support-center' ),
		'support_center_render_markdown_metabox',
		'support_article',
		'normal',
		'high'
	);

	add_meta_box(
		'sc_details_metabox',
		__( 'Support Article Details', 'support-center' ),
		'support_center_render_details_metabox',
		'support_article',
		'side',
		'default'
	);
}
add_action( 'add_meta_boxes_support_article', 'support_center_register_metaboxes' );

/**
 * Render the raw Markdown editor metabox with Edit / Preview tabs.
 *
 * @param WP_Post $post Current post object.
 */
function support_center_render_markdown_metabox( WP_Post $post ): void {
	wp_nonce_field( 'sc_save_article_meta', 'sc_article_meta_nonce' );
	$markdown = (string) get_post_meta( $post->ID, '_sc_markdown_body', true );
	?>
	<div class="sc-md-editor-wrap">
		<div class="sc-docs-editor-mount" data-sc-visual-editor-root></div>
		<label class="screen-reader-text" for="sc-markdown-body">
			<?php esc_html_e( 'Article Content (Markdown)', 'support-center' ); ?>
		</label>
		<textarea
			id="sc-markdown-body"
			name="sc_markdown_body"
			class="sc-md-fallback-textarea"
			rows="18"
			placeholder="<?php esc_attr_e( "# Article Heading\n\nWrite GitHub-Flavored Markdown here...", 'support-center' ); ?>"
		><?php echo esc_textarea( $markdown ); ?></textarea>
	</div>
	<?php
}

/**
 * Render the Support Article Details sidebar metabox.
 *
 * @param WP_Post $post Current post object.
 */
function support_center_render_details_metabox( WP_Post $post ): void {
	$order            = (int) get_post_meta( $post->ID, '_sc_order', true );
	$featured         = (bool) get_post_meta( $post->ID, '_sc_featured', true );
	$media_type       = (string) get_post_meta( $post->ID, '_sc_media_type', true );
	$video_url        = (string) get_post_meta( $post->ID, '_sc_video_url', true );
	$gallery_images   = get_post_meta( $post->ID, '_sc_gallery_images', true );
	$related_articles = get_post_meta( $post->ID, '_sc_related_articles', true );

	if ( '' === $media_type ) {
		$media_type = 'document';
	}

	$gallery_text = is_array( $gallery_images ) ? implode( "\n", $gallery_images ) : '';
	$related_text = is_array( $related_articles ) ? implode( "\n", $related_articles ) : '';
	?>
	<div class="sc-details-fields">
		<p>
			<label for="sc-order"><strong><?php esc_html_e( 'Display Order', 'support-center' ); ?></strong></label><br />
			<input type="number" id="sc-order" name="sc_order" value="<?php echo esc_attr( (string) $order ); ?>" min="0" step="1" class="small-text" />
		</p>

		<p>
			<label for="sc-featured">
				<input type="checkbox" id="sc-featured" name="sc_featured" value="1" <?php checked( $featured ); ?> />
				<strong><?php esc_html_e( 'Featured / Pinned Article', 'support-center' ); ?></strong>
			</label>
		</p>

		<p>
			<label for="sc-media-type"><strong><?php esc_html_e( 'Media Type', 'support-center' ); ?></strong></label><br />
			<select id="sc-media-type" name="sc_media_type" class="widefat">
				<option value="document" <?php selected( $media_type, 'document' ); ?>><?php esc_html_e( 'Document', 'support-center' ); ?></option>
				<option value="image" <?php selected( $media_type, 'image' ); ?>><?php esc_html_e( 'Image', 'support-center' ); ?></option>
				<option value="video" <?php selected( $media_type, 'video' ); ?>><?php esc_html_e( 'Video', 'support-center' ); ?></option>
			</select>
		</p>

		<p>
			<label for="sc-video-url"><strong><?php esc_html_e( 'Video URL', 'support-center' ); ?></strong></label><br />
			<input type="url" id="sc-video-url" name="sc_video_url" value="<?php echo esc_attr( $video_url ); ?>" class="widefat" placeholder="https://www.youtube.com/watch?v=..." />
		</p>

		<p>
			<label for="sc-gallery-images"><strong><?php esc_html_e( 'Gallery Image URLs', 'support-center' ); ?></strong></label><br />
			<textarea id="sc-gallery-images" name="sc_gallery_images" rows="3" class="widefat" placeholder="<?php esc_attr_e( 'One image URL per line', 'support-center' ); ?>"><?php echo esc_textarea( $gallery_text ); ?></textarea>
		</p>

		<p>
			<label for="sc-related-articles"><strong><?php esc_html_e( 'Related Article Slugs', 'support-center' ); ?></strong></label><br />
			<textarea id="sc-related-articles" name="sc_related_articles" rows="3" class="widefat" placeholder="<?php esc_attr_e( 'One slug per line or comma-separated', 'support-center' ); ?>"><?php echo esc_textarea( $related_text ); ?></textarea>
		</p>
	</div>
	<?php
}

/**
 * Save Support Article custom meta fields on post save.
 *
 * @param int $post_id Post ID.
 */
function support_center_save_article_meta( int $post_id ): void {
	if ( ! isset( $_POST['sc_article_meta_nonce'] ) ) {
		return;
	}

	$nonce = sanitize_text_field( wp_unslash( $_POST['sc_article_meta_nonce'] ) );
	if ( ! wp_verify_nonce( $nonce, 'sc_save_article_meta' ) ) {
		return;
	}

	if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE ) {
		return;
	}

	if ( wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
		return;
	}

	if ( ! current_user_can( 'edit_post', $post_id ) ) {
		return;
	}

	// Always unslash $_POST before sanitizing so code fences and backslashes remain lossless.
	if ( isset( $_POST['sc_markdown_body'] ) ) {
		$raw_markdown = wp_unslash( $_POST['sc_markdown_body'] ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		update_post_meta( $post_id, '_sc_markdown_body', support_center_sanitize_markdown( $raw_markdown ) );
	}

	$order = isset( $_POST['sc_order'] ) ? absint( wp_unslash( $_POST['sc_order'] ) ) : 0;
	update_post_meta( $post_id, '_sc_order', $order );

	$featured = ! empty( $_POST['sc_featured'] );
	update_post_meta( $post_id, '_sc_featured', $featured );

	$media_type_raw = isset( $_POST['sc_media_type'] ) ? wp_unslash( $_POST['sc_media_type'] ) : 'document'; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	update_post_meta( $post_id, '_sc_media_type', support_center_sanitize_media_type( $media_type_raw ) );

	$video_url_raw = isset( $_POST['sc_video_url'] ) ? wp_unslash( $_POST['sc_video_url'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	update_post_meta( $post_id, '_sc_video_url', esc_url_raw( trim( (string) $video_url_raw ) ) );

	$gallery_raw = isset( $_POST['sc_gallery_images'] ) ? wp_unslash( $_POST['sc_gallery_images'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	update_post_meta( $post_id, '_sc_gallery_images', support_center_sanitize_gallery_images( $gallery_raw ) );

	$related_raw = isset( $_POST['sc_related_articles'] ) ? wp_unslash( $_POST['sc_related_articles'] ) : ''; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	update_post_meta( $post_id, '_sc_related_articles', support_center_sanitize_related_articles( $related_raw ) );
}
add_action( 'save_post_support_article', 'support_center_save_article_meta' );

/**
 * Enqueue metabox assets only on the support_article post editor screen.
 *
 * @param string $hook_suffix Current admin page hook suffix.
 */
function support_center_enqueue_admin_assets( string $hook_suffix ): void {
	if ( ! in_array( $hook_suffix, array( 'post.php', 'post-new.php' ), true ) ) {
		return;
	}

	$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
	if ( ! $screen || 'support_article' !== $screen->post_type ) {
		return;
	}

	wp_enqueue_media();

	$manifest_candidates = array(
		SUPPORT_CENTER_PATH . 'assets/admin/dist/.vite/manifest.json',
		SUPPORT_CENTER_PATH . 'assets/admin/dist/manifest.json',
	);

	$manifest_path = null;
	foreach ( $manifest_candidates as $candidate ) {
		if ( is_readable( $candidate ) ) {
			$manifest_path = $candidate;
			break;
		}
	}

	if ( null === $manifest_path ) {
		return;
	}

	$raw_manifest = file_get_contents( $manifest_path );
	$manifest     = false !== $raw_manifest ? json_decode( $raw_manifest, true ) : null;
	if ( ! is_array( $manifest ) ) {
		return;
	}

	$entry = $manifest['src/admin/main.tsx'] ?? null;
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

	$admin_dist_url = SUPPORT_CENTER_URL . 'assets/admin/dist/';

	if ( ! empty( $entry['css'] ) && is_array( $entry['css'] ) ) {
		foreach ( $entry['css'] as $index => $css_file ) {
			wp_enqueue_style(
				'support-center-admin-editor-style-' . $index,
				$admin_dist_url . ltrim( (string) $css_file, '/' ),
				array(),
				SUPPORT_CENTER_VERSION
			);
		}
	}

	wp_enqueue_script(
		'support-center-admin-editor',
		$admin_dist_url . ltrim( (string) $entry['file'], '/' ),
		array(),
		SUPPORT_CENTER_VERSION,
		true
	);
}
add_action( 'admin_enqueue_scripts', 'support_center_enqueue_admin_assets' );

/**
 * Add Order, Featured, and Media Type columns to the Support Articles admin list table.
 *
 * @param array<string, string> $columns Existing columns.
 * @return array<string, string>
 */
function support_center_admin_columns( array $columns ): array {
	$updated = array();
	foreach ( $columns as $key => $label ) {
		$updated[ $key ] = $label;
		if ( 'title' === $key ) {
			$updated['sc_order']      = __( 'Order', 'support-center' );
			$updated['sc_featured']   = __( 'Featured', 'support-center' );
			$updated['sc_media_type'] = __( 'Media Type', 'support-center' );
		}
	}

	return $updated;
}
add_filter( 'manage_support_article_posts_columns', 'support_center_admin_columns' );

/**
 * Render custom column values in the Support Articles admin list table.
 *
 * @param string $column  Column key.
 * @param int    $post_id Post ID.
 */
function support_center_render_admin_column( string $column, int $post_id ): void {
	switch ( $column ) {
		case 'sc_order':
			echo esc_html( (string) (int) get_post_meta( $post_id, '_sc_order', true ) );
			break;
		case 'sc_featured':
			echo get_post_meta( $post_id, '_sc_featured', true ) ? esc_html__( 'Yes', 'support-center' ) : '—';
			break;
		case 'sc_media_type':
			$type = (string) get_post_meta( $post_id, '_sc_media_type', true );
			echo esc_html( '' !== $type ? ucfirst( $type ) : 'Document' );
			break;
	}
}
add_action( 'manage_support_article_posts_custom_column', 'support_center_render_admin_column', 10, 2 );

/**
 * Make the Order column sortable in the Support Articles admin list table.
 *
 * @param array<string, string> $columns Sortable columns.
 * @return array<string, string>
 */
function support_center_sortable_admin_columns( array $columns ): array {
	$columns['sc_order'] = 'sc_order';
	return $columns;
}
add_filter( 'manage_edit-support_article_sortable_columns', 'support_center_sortable_admin_columns' );

/**
 * Apply numeric meta sorting when ordering the admin list table by Order.
 *
 * @param WP_Query $query Current query instance.
 */
function support_center_sort_admin_columns( WP_Query $query ): void {
	if ( ! is_admin() || ! $query->is_main_query() ) {
		return;
	}

	if ( 'support_article' !== $query->get( 'post_type' ) ) {
		return;
	}

	if ( 'sc_order' === $query->get( 'orderby' ) ) {
		$query->set( 'meta_key', '_sc_order' );
		$query->set( 'orderby', 'meta_value_num' );
	}
}
add_action( 'pre_get_posts', 'support_center_sort_admin_columns' );
