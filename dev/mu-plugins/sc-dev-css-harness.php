<?php
/**
 * Optional local-only CSS hazard harness simulating host theme fixed header & global CSS resets.
 *
 * Enabled only when SUPPORT_CENTER_CSS_HARNESS=1 in the Docker WordPress container.
 * Never packaged inside support-center.zip.
 */

if ( '1' !== getenv( 'SUPPORT_CENTER_CSS_HARNESS' ) ) {
	return;
}

add_action(
	'wp_head',
	static function (): void {
		if ( is_admin() ) {
			return;
		}
		?>
		<style id="sc-dev-css-hazard-harness">
			html, body {
				font-size: 20px;
			}
			ul {
				list-style-type: none !important;
				margin: 0;
				padding: 0;
			}
			p {
				font-size: 20px;
				margin: 0;
				padding: 0;
			}
			.button:hover {
				background: #e4edf2 !important;
				color: #0078BF;
			}
			input, textarea, select {
				margin-bottom: 15px;
			}
			#sc-dev-fixed-header {
				position: fixed;
				top: 0;
				left: 0;
				right: 0;
				height: 70px;
				z-index: 1005;
				background: #ffffff;
				border-bottom: 1px solid #d8dee6;
				box-shadow: 0 1px 3px rgba(68, 68, 68, 0.16);
				display: flex;
				align-items: center;
				justify-content: space-between;
				padding: 0 24px;
				font-family: sans-serif;
				font-size: 14px;
				color: #111f35;
			}
		</style>
		<?php
	},
	999
);

add_action(
	'wp_body_open',
	static function (): void {
		if ( is_admin() ) {
			return;
		}
		?>
		<div id="sc-dev-fixed-header" role="banner">
			<strong>Simulated Host Fixed Header (70px, z-index: 1005)</strong>
			<span>CSS Hazard Harness Active (20px root font-size)</span>
		</div>
		<?php
	},
	1
);
