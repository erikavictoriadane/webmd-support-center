<?php
/**
 * Optional header- and footer-preserving full-width page template for Support Center.
 *
 * Owns only the <main> body area and leaves the host theme's header and footer untouched.
 *
 * @package SupportCenter
 */

defined( 'ABSPATH' ) || exit;

$sc_has_shortcode = false;
if ( have_posts() ) {
	$sc_post = get_post( get_queried_object_id() );
	if ( $sc_post instanceof WP_Post && has_shortcode( $sc_post->post_content, 'support_center' ) ) {
		$sc_has_shortcode = true;
	}
}

$render_main_body = static function () use ( $sc_has_shortcode ): void {
	echo '<main id="main" class="sc-template-main">';
	if ( $sc_has_shortcode ) {
		while ( have_posts() ) {
			the_post();
			the_content();
		}
	} else {
		echo do_shortcode( '[support_center]' );
	}
	echo '</main>';
};

if ( function_exists( 'wp_is_block_theme' ) && wp_is_block_theme() ) :
	$sc_header_html = do_blocks( '<!-- wp:template-part {"slug":"header","tagName":"header"} /-->' );
	$sc_footer_html = do_blocks( '<!-- wp:template-part {"slug":"footer","tagName":"footer"} /-->' );
	?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<div class="wp-site-blocks">
	<?php echo $sc_header_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
	<?php $render_main_body(); ?>
	<?php echo $sc_footer_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
</div>
<?php wp_footer(); ?>
</body>
</html>
	<?php
else :
	get_header();
	$render_main_body();
	get_footer();
endif;
