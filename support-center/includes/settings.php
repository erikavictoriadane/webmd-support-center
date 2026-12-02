<?php
/**
 * Per-site Support Center settings page and runtime CSS token helpers.
 *
 * @package SupportCenter
 */

defined( 'ABSPATH' ) || exit;

define( 'SUPPORT_CENTER_SETTINGS_OPTION', 'support_center_settings' );

/**
 * Return default brand-agnostic per-site settings.
 *
 * @return array<string, mixed>
 */
function support_center_get_default_settings(): array {
	return array(
		'hero_title'          => 'Support Center',
		'hero_subtitle'       => 'Search guides, tutorials, and frequently asked questions.',
		'search_placeholder'  => 'Search articles...',
		'header_offset_px'    => 0,
		'max_width_px'        => 1140,
		'routing_mode'        => 'query',
		'support_page_id'     => 0,
		'color_primary'       => '#0f62fe',
		'color_primary_hover' => '#0353e9',
		'color_surface'       => '#ffffff',
		'color_surface_muted' => '#f4f6f8',
		'color_text'          => '#161b22',
		'color_muted'         => '#57606a',
		'color_border'        => '#d8dee6',
		'cta_enabled'         => false,
		'cta_heading'         => '',
		'cta_body'            => '',
		'cta_button_label'    => '',
		'cta_button_url'      => '',
	);
}

/**
 * Return merged per-site settings for the current site.
 *
 * @return array<string, mixed>
 */
function support_center_get_settings(): array {
	$defaults = support_center_get_default_settings();
	$saved    = get_option( SUPPORT_CENTER_SETTINGS_OPTION, array() );

	if ( ! is_array( $saved ) ) {
		$saved = array();
	}

	return wp_parse_args( $saved, $defaults );
}

/**
 * Sanitize and validate all settings submitted from the options screen.
 *
 * @param mixed $input Raw submitted settings array.
 * @return array<string, mixed>
 */
function support_center_sanitize_settings( $input ): array {
	$defaults = support_center_get_default_settings();
	if ( ! is_array( $input ) ) {
		return $defaults;
	}

	$header_offset = isset( $input['header_offset_px'] ) ? (int) $input['header_offset_px'] : (int) $defaults['header_offset_px'];
	$header_offset = max( 0, min( 300, $header_offset ) );

	$max_width = isset( $input['max_width_px'] ) ? (int) $input['max_width_px'] : (int) $defaults['max_width_px'];
	$max_width = max( 640, min( 1600, $max_width ) );

	$routing_mode = isset( $input['routing_mode'] ) ? sanitize_key( (string) $input['routing_mode'] ) : 'query';
	if ( ! in_array( $routing_mode, array( 'query', 'path' ), true ) ) {
		$routing_mode = 'query';
	}

	$support_page_id = isset( $input['support_page_id'] ) ? absint( $input['support_page_id'] ) : 0;
	if ( $support_page_id > 0 && 'page' !== get_post_type( $support_page_id ) ) {
		$support_page_id = 0;
	}

	$color_keys = array(
		'color_primary',
		'color_primary_hover',
		'color_surface',
		'color_surface_muted',
		'color_text',
		'color_muted',
		'color_border',
	);

	$colors = array();
	foreach ( $color_keys as $color_key ) {
		$raw            = isset( $input[ $color_key ] ) ? trim( (string) $input[ $color_key ] ) : '';
		$sanitized      = sanitize_hex_color( $raw );
		$colors[ $color_key ] = $sanitized ? $sanitized : (string) $defaults[ $color_key ];
	}

	$cta_url_raw = isset( $input['cta_button_url'] ) ? trim( (string) $input['cta_button_url'] ) : '';
	$cta_url     = '' !== $cta_url_raw ? esc_url_raw( $cta_url_raw, array( 'http', 'https', 'tel', 'mailto' ) ) : '';

	return array_merge(
		array(
			'hero_title'         => isset( $input['hero_title'] ) ? sanitize_text_field( (string) $input['hero_title'] ) : (string) $defaults['hero_title'],
			'hero_subtitle'      => isset( $input['hero_subtitle'] ) ? sanitize_textarea_field( (string) $input['hero_subtitle'] ) : (string) $defaults['hero_subtitle'],
			'search_placeholder' => isset( $input['search_placeholder'] ) ? sanitize_text_field( (string) $input['search_placeholder'] ) : (string) $defaults['search_placeholder'],
			'header_offset_px'   => $header_offset,
			'max_width_px'       => $max_width,
			'routing_mode'       => $routing_mode,
			'support_page_id'    => $support_page_id,
			'cta_enabled'        => ! empty( $input['cta_enabled'] ),
			'cta_heading'        => isset( $input['cta_heading'] ) ? sanitize_text_field( (string) $input['cta_heading'] ) : '',
			'cta_body'           => isset( $input['cta_body'] ) ? sanitize_textarea_field( (string) $input['cta_body'] ) : '',
			'cta_button_label'   => isset( $input['cta_button_label'] ) ? sanitize_text_field( (string) $input['cta_button_label'] ) : '',
			'cta_button_url'     => $cta_url,
		),
		$colors
	);
}

/**
 * Flag rewrite rules to flush when routing_mode or support_page_id changes.
 *
 * @param mixed $old_value Previous option value.
 * @param mixed $new_value Updated option value.
 */
function support_center_maybe_flag_rewrite_flush( $old_value, $new_value ): void {
	$old_arr = is_array( $old_value ) ? $old_value : array();
	$new_arr = is_array( $new_value ) ? $new_value : array();

	$old_mode = (string) ( $old_arr['routing_mode'] ?? 'query' );
	$new_mode = (string) ( $new_arr['routing_mode'] ?? 'query' );
	$old_page = (int) ( $old_arr['support_page_id'] ?? 0 );
	$new_page = (int) ( $new_arr['support_page_id'] ?? 0 );

	if ( $old_mode !== $new_mode || $old_page !== $new_page ) {
		update_option( 'support_center_flush_rewrites', 1, false );
	}
}
add_action( 'update_option_' . SUPPORT_CENTER_SETTINGS_OPTION, 'support_center_maybe_flag_rewrite_flush', 10, 2 );

/**
 * Flag rewrite rules on initial option creation if path routing or page ID is set.
 *
 * @param string $option Option name.
 * @param mixed  $value  Option value.
 */
function support_center_on_add_settings_option( string $option, $value ): void {
	if ( SUPPORT_CENTER_SETTINGS_OPTION !== $option ) {
		return;
	}
	support_center_maybe_flag_rewrite_flush( array(), $value );
}
add_action( 'add_option_' . SUPPORT_CENTER_SETTINGS_OPTION, 'support_center_on_add_settings_option', 10, 2 );

/**
 * Register the Settings -> Support Center admin page.
 */
function support_center_register_settings_page(): void {
	add_options_page(
		__( 'Support Center Settings', 'support-center' ),
		__( 'Support Center', 'support-center' ),
		'manage_options',
		'support-center-settings',
		'support_center_render_settings_page'
	);
}
add_action( 'admin_menu', 'support_center_register_settings_page' );

/**
 * Register Settings API sections and fields.
 */
function support_center_register_settings(): void {
	register_setting(
		'support_center_settings_group',
		SUPPORT_CENTER_SETTINGS_OPTION,
		array(
			'type'              => 'array',
			'sanitize_callback' => 'support_center_sanitize_settings',
			'default'           => support_center_get_default_settings(),
		)
	);

	add_settings_section(
		'sc_section_copy',
		__( 'Content & Copy', 'support-center' ),
		'__return_false',
		'support-center-settings'
	);

	add_settings_field(
		'hero_title',
		__( 'Hero Title', 'support-center' ),
		'support_center_render_text_field',
		'support-center-settings',
		'sc_section_copy',
		array( 'key' => 'hero_title' )
	);

	add_settings_field(
		'hero_subtitle',
		__( 'Hero Subtitle', 'support-center' ),
		'support_center_render_textarea_field',
		'support-center-settings',
		'sc_section_copy',
		array( 'key' => 'hero_subtitle' )
	);

	add_settings_field(
		'search_placeholder',
		__( 'Search Placeholder', 'support-center' ),
		'support_center_render_text_field',
		'support-center-settings',
		'sc_section_copy',
		array( 'key' => 'search_placeholder' )
	);

	add_settings_section(
		'sc_section_layout',
		__( 'Layout & Host-Theme Integration', 'support-center' ),
		static function (): void {
			echo '<p class="description">' . esc_html__( 'Controls how the main-body app aligns beneath your host theme header without modifying the header itself.', 'support-center' ) . '</p>';
		},
		'support-center-settings'
	);

	add_settings_field(
		'header_offset_px',
		__( 'Fixed Header Offset (px)', 'support-center' ),
		'support_center_render_number_field',
		'support-center-settings',
		'sc_section_layout',
		array(
			'key'         => 'header_offset_px',
			'min'         => 0,
			'max'         => 300,
			'description' => __( 'Top padding added inside #support-center-root to clear fixed/sticky host headers (e.g., 70px).', 'support-center' ),
		)
	);

	add_settings_field(
		'max_width_px',
		__( 'Container Max Width (px)', 'support-center' ),
		'support_center_render_number_field',
		'support-center-settings',
		'sc_section_layout',
		array(
			'key'         => 'max_width_px',
			'min'         => 640,
			'max'         => 1600,
			'description' => __( 'Maximum width of #support-center-root (default: 1140px).', 'support-center' ),
		)
	);

	add_settings_field(
		'routing_mode',
		__( 'Article Routing Mode', 'support-center' ),
		'support_center_render_routing_field',
		'support-center-settings',
		'sc_section_layout'
	);

	add_settings_field(
		'support_page_id',
		__( 'Support Center Page', 'support-center' ),
		'support_center_render_page_dropdown_field',
		'support-center-settings',
		'sc_section_layout'
	);

	add_settings_section(
		'sc_section_palette',
		__( 'Theme Palette Tokens', 'support-center' ),
		static function (): void {
			echo '<p class="description">' . esc_html__( 'Scoped CSS custom properties applied exclusively to #support-center-root.', 'support-center' ) . '</p>';
		},
		'support-center-settings'
	);

	$color_fields = array(
		'color_primary'       => __( 'Primary Accent Color', 'support-center' ),
		'color_primary_hover' => __( 'Primary Hover Color', 'support-center' ),
		'color_surface'       => __( 'Surface Background', 'support-center' ),
		'color_surface_muted' => __( 'Muted Surface Background', 'support-center' ),
		'color_text'          => __( 'Primary Text Color', 'support-center' ),
		'color_muted'         => __( 'Muted Text Color', 'support-center' ),
		'color_border'        => __( 'Border Color', 'support-center' ),
	);

	foreach ( $color_fields as $key => $label ) {
		add_settings_field(
			$key,
			$label,
			'support_center_render_color_field',
			'support-center-settings',
			'sc_section_palette',
			array( 'key' => $key )
		);
	}

	add_settings_section(
		'sc_section_cta',
		__( 'Optional Bottom Support CTA Banner', 'support-center' ),
		'__return_false',
		'support-center-settings'
	);

	add_settings_field(
		'cta_enabled',
		__( 'Enable CTA Banner', 'support-center' ),
		'support_center_render_checkbox_field',
		'support-center-settings',
		'sc_section_cta',
		array( 'key' => 'cta_enabled' )
	);

	add_settings_field(
		'cta_heading',
		__( 'CTA Heading', 'support-center' ),
		'support_center_render_text_field',
		'support-center-settings',
		'sc_section_cta',
		array( 'key' => 'cta_heading' )
	);

	add_settings_field(
		'cta_body',
		__( 'CTA Body Text', 'support-center' ),
		'support_center_render_textarea_field',
		'support-center-settings',
		'sc_section_cta',
		array( 'key' => 'cta_body' )
	);

	add_settings_field(
		'cta_button_label',
		__( 'CTA Button Label', 'support-center' ),
		'support_center_render_text_field',
		'support-center-settings',
		'sc_section_cta',
		array( 'key' => 'cta_button_label' )
	);

	add_settings_field(
		'cta_button_url',
		__( 'CTA Button URL (http, https, tel, mailto)', 'support-center' ),
		'support_center_render_text_field',
		'support-center-settings',
		'sc_section_cta',
		array( 'key' => 'cta_button_url' )
	);
}
add_action( 'admin_init', 'support_center_register_settings' );

/**
 * Render a standard text input settings field.
 *
 * @param array<string, mixed> $args Field arguments.
 */
function support_center_render_text_field( array $args ): void {
	$settings = support_center_get_settings();
	$key      = (string) $args['key'];
	$value    = (string) ( $settings[ $key ] ?? '' );

	printf(
		'<input type="text" class="regular-text" id="sc-%1$s" name="%2$s[%1$s]" value="%3$s" />',
		esc_attr( $key ),
		esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ),
		esc_attr( $value )
	);
}

/**
 * Render a textarea settings field.
 *
 * @param array<string, mixed> $args Field arguments.
 */
function support_center_render_textarea_field( array $args ): void {
	$settings = support_center_get_settings();
	$key      = (string) $args['key'];
	$value    = (string) ( $settings[ $key ] ?? '' );

	printf(
		'<textarea class="large-text" rows="3" id="sc-%1$s" name="%2$s[%1$s]">%3$s</textarea>',
		esc_attr( $key ),
		esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ),
		esc_textarea( $value )
	);
}

/**
 * Render a numeric input settings field.
 *
 * @param array<string, mixed> $args Field arguments.
 */
function support_center_render_number_field( array $args ): void {
	$settings = support_center_get_settings();
	$key      = (string) $args['key'];
	$value    = (int) ( $settings[ $key ] ?? 0 );
	$min      = (int) ( $args['min'] ?? 0 );
	$max      = (int) ( $args['max'] ?? 9999 );

	printf(
		'<input type="number" class="small-text" id="sc-%1$s" name="%2$s[%1$s]" value="%3$d" min="%4$d" max="%5$d" />',
		esc_attr( $key ),
		esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ),
		$value,
		$min,
		$max
	);

	if ( ! empty( $args['description'] ) ) {
		printf( '<p class="description">%s</p>', esc_html( (string) $args['description'] ) );
	}
}

/**
 * Render a hex color picker input settings field.
 *
 * @param array<string, mixed> $args Field arguments.
 */
function support_center_render_color_field( array $args ): void {
	$settings = support_center_get_settings();
	$key      = (string) $args['key'];
	$value    = (string) ( $settings[ $key ] ?? '' );

	printf(
		'<input type="color" id="sc-%1$s" name="%2$s[%1$s]" value="%3$s" /> <code>%3$s</code>',
		esc_attr( $key ),
		esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ),
		esc_attr( $value )
	);
}

/**
 * Render a checkbox settings field.
 *
 * @param array<string, mixed> $args Field arguments.
 */
function support_center_render_checkbox_field( array $args ): void {
	$settings = support_center_get_settings();
	$key      = (string) $args['key'];
	$checked  = ! empty( $settings[ $key ] );

	printf(
		'<label><input type="checkbox" id="sc-%1$s" name="%2$s[%1$s]" value="1" %3$s /> %4$s</label>',
		esc_attr( $key ),
		esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ),
		checked( $checked, true, false ),
		esc_html__( 'Show CTA banner beneath the article reader and gallery', 'support-center' )
	);
}

/**
 * Render the routing_mode radio/select field.
 */
function support_center_render_routing_field(): void {
	$settings = support_center_get_settings();
	$current  = (string) ( $settings['routing_mode'] ?? 'query' );
	?>
	<select id="sc-routing_mode" name="<?php echo esc_attr( SUPPORT_CENTER_SETTINGS_OPTION ); ?>[routing_mode]">
		<option value="query" <?php selected( $current, 'query' ); ?>>
			<?php esc_html_e( 'Query Parameter (?article=<slug>) — Zero rewrite config (Recommended default)', 'support-center' ); ?>
		</option>
		<option value="path" <?php selected( $current, 'path' ); ?>>
			<?php esc_html_e( 'Clean Path (/<support-page>/<slug>/) — Uses WordPress rewrite rules', 'support-center' ); ?>
		</option>
	</select>
	<?php
}

/**
 * Render the support_page_id page dropdown selector.
 */
function support_center_render_page_dropdown_field(): void {
	$settings = support_center_get_settings();
	$selected = (int) ( $settings['support_page_id'] ?? 0 );

	wp_dropdown_pages(
		array(
			'name'              => SUPPORT_CENTER_SETTINGS_OPTION . '[support_page_id]',
			'id'                => 'sc-support_page_id',
			'selected'          => $selected,
			'show_option_none'  => __( '— Auto-detect page with [support_center] —', 'support-center' ),
			'option_none_value' => '0',
		)
	);

	echo '<p class="description">' . esc_html__( 'Used as the base path when Clean Path routing is enabled.', 'support-center' ) . '</p>';
}

/**
 * Render the Settings -> Support Center admin page.
 */
function support_center_render_settings_page(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Support Center Settings', 'support-center' ); ?></h1>
		<form method="post" action="options.php">
			<?php
			settings_fields( 'support_center_settings_group' );
			do_settings_sections( 'support-center-settings' );
			submit_button();
			?>
		</form>
	</div>
	<?php
}

/**
 * Build the inline style attribute string applied to #support-center-root.
 *
 * @return string
 */
function support_center_get_root_style_attr(): string {
	$settings = support_center_get_settings();

	$tokens = array(
		'--sc-primary'       => (string) $settings['color_primary'],
		'--sc-primary-hover' => (string) $settings['color_primary_hover'],
		'--sc-surface'       => (string) $settings['color_surface'],
		'--sc-surface-muted' => (string) $settings['color_surface_muted'],
		'--sc-text'          => (string) $settings['color_text'],
		'--sc-muted'         => (string) $settings['color_muted'],
		'--sc-border'        => (string) $settings['color_border'],
		'--sc-header-offset' => (int) $settings['header_offset_px'] . 'px',
		'--sc-max-width'     => (int) $settings['max_width_px'] . 'px',
	);

	$pairs = array();
	foreach ( $tokens as $prop => $val ) {
		$pairs[] = $prop . ': ' . $val;
	}

	return implode( '; ', $pairs ) . ';';
}
