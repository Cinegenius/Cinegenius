<?php
/**
 * Plugin Name: CineGenius School Sync
 * Description: Notifies your connected CineGenius profile when public website content changes. Sends no post content or member data.
 * Version: 1.0.0
 * Requires PHP: 7.4
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) { exit; }
function cg_school_text($key) {
 static $strings = null;
 if ($strings === null) {
  $locale = str_replace('_', '-', get_user_locale());
  $lang = strtolower(substr($locale, 0, 2));
  if ($lang === 'pt') $lang = 'pt-PT';
  if ($lang === 'zh') $lang = 'zh-Hans';
  if (strtolower($locale) === 'nl-be') $lang = 'nl-BE';
  if (!in_array($lang, array('de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'), true)) $lang = 'en';
  $strings = json_decode(file_get_contents(__DIR__ . '/languages/' . $lang . '.json'), true);
 }
 return isset($strings[$key]) ? $strings[$key] : $key;
}
function cg_school_options($value) {
 $old = get_option('cg_school_sync', array());
 $url = is_array($value) && isset($value['url']) && is_string($value['url']) ? esc_url_raw(trim($value['url'])) : '';
 $parts = wp_parse_url($url);
 $query = array(); parse_str(isset($parts['query']) ? $parts['query'] : '', $query);
 $owner_id = $query['organizationId'] ?? $query['companyId'] ?? null;
 if (empty($parts) || ($parts['scheme'] ?? '') !== 'https' || ($parts['host'] ?? '') !== 'www.cinegenius.co' || ($parts['path'] ?? '') !== '/api/webhooks/school-website' || isset($parts['user']) || isset($parts['pass']) || isset($parts['port']) || isset($parts['fragment']) || count($query) !== 1 || !is_string($owner_id) || !preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i', $owner_id ?? '')) {
  add_settings_error('cg_school_sync', 'url', cg_school_text('invalid')); return $old;
 }
 $token = is_array($value) && isset($value['token']) && is_string($value['token']) ? trim($value['token']) : '';
 if (!$token && ($old['url'] ?? '') === $url) $token = $old['token'] ?? '';
 if (!preg_match('/^[a-f0-9]{64}$/', $token)) { add_settings_error('cg_school_sync', 'token', cg_school_text('invalid')); return $old; }
 return array('url' => $url, 'token' => $token);
}
add_action('admin_init', function () { register_setting('cg_school_sync', 'cg_school_sync', array('type'=>'array', 'sanitize_callback'=>'cg_school_options', 'show_in_rest'=>false)); });
add_action('admin_menu', function () {
 add_options_page('CineGenius', 'CineGenius', 'manage_options', 'cg-school-sync', function () {
  if (!current_user_can('manage_options')) return;
  $options = get_option('cg_school_sync', array());
  echo '<div class="wrap"><h1>'.esc_html(cg_school_text('title')).'</h1><p>'.esc_html(cg_school_text('pushHelp')).'</p><form action="options.php" method="post">';
  settings_fields('cg_school_sync');
  echo '<p><label>URL<br><input class="large-text" type="url" name="cg_school_sync[url]" value="'.esc_attr($options['url'] ?? '').'" required></label></p>';
  echo '<p><label>'.esc_html(cg_school_text('token')).'<br><input class="large-text" type="password" name="cg_school_sync[token]" value="" autocomplete="new-password"></label></p>';
  submit_button(); echo '</form></div>';
 });
});
function cg_school_queue_change($post_id, $post = null) {
 if (wp_is_post_revision($post_id) || wp_is_post_autosave($post_id)) return;
 $post = $post ?: get_post($post_id);
 if (!$post || !is_post_type_viewable($post->post_type)) return;
 // Only public-page changes or removal of previously public pages; no draft contents are transmitted.
 if ($post->post_status !== 'publish' && $post->post_status !== 'trash') return;
 $GLOBALS['cg_school_sync_changed'] = true;
}
add_action('wp_after_insert_post', 'cg_school_queue_change', 100, 2);
add_action('before_delete_post', 'cg_school_queue_change', 10, 2);
add_action('transition_post_status', function($new, $old, $post) { if (($old==='publish' || $new==='publish') && is_post_type_viewable($post->post_type) && !wp_is_post_revision($post->ID) && !wp_is_post_autosave($post->ID)) $GLOBALS['cg_school_sync_changed']=true; }, 10, 3);
add_action('shutdown', function () {
 if (empty($GLOBALS['cg_school_sync_changed']) || get_transient('cg_school_sync_notified')) return;
 $options = get_option('cg_school_sync', array());
 if (empty($options['url']) || empty($options['token'])) return;
 set_transient('cg_school_sync_notified', 1, 5);
 // Receiver responds immediately and fetches only its saved, approved public URL.
 $response = wp_remote_post($options['url'], array('timeout'=>8, 'redirection'=>0, 'sslverify'=>true, 'headers'=>array('Authorization'=>'Bearer '.$options['token'], 'Content-Type'=>'application/json'), 'body'=>'{}', 'limit_response_size'=>1024));
 if (is_wp_error($response) || wp_remote_retrieve_response_code($response)!==202) delete_transient('cg_school_sync_notified');
});
register_uninstall_hook(__FILE__, 'cg_school_uninstall');
function cg_school_uninstall() { delete_option('cg_school_sync'); delete_transient('cg_school_sync_notified'); }
