import * as migration_20260507_175724_initial from './20260507_175724_initial';
import * as migration_20260508_223241 from './20260508_223241';
import * as migration_20260508_231017 from './20260508_231017';
import * as migration_20260508_231809 from './20260508_231809';
import * as migration_20260508_232643 from './20260508_232643';
import * as migration_20260508_233006 from './20260508_233006';
import * as migration_20260509_050523 from './20260509_050523';
import * as migration_20260509_150934_add_post_voting_setting from './20260509_150934_add_post_voting_setting';
import * as migration_20260509_180000_seed_comment_query_presets from './20260509_180000_seed_comment_query_presets';
import * as migration_20260509_183000_add_footer_cta_settings from './20260509_183000_add_footer_cta_settings';
import * as migration_20260509_200000_khmer_search from './20260509_200000_khmer_search';
import * as migration_20260512_182748_scheduled_publish_jobs from './20260512_182748_scheduled_publish_jobs';
import * as migration_20260523_001211_add_category_featured_tags from './20260523_001211_add_category_featured_tags';
import * as migration_20260523_132510_cascade_version_parent_delete from './20260523_132510_cascade_version_parent_delete';
import * as migration_20260608_192217_add_social_fields from './20260608_192217_add_social_fields';
import * as migration_20260609_002127_evergreen from './20260609_002127_evergreen';
import * as migration_20260610_000000_add_comment_by_staff from './20260610_000000_add_comment_by_staff';
import * as migration_20260610_181302_add_body_image_sizes from './20260610_181302_add_body_image_sizes';
import * as migration_20260611_000000_add_hero_image_sizes from './20260611_000000_add_hero_image_sizes';
import * as migration_20260703_000000_add_post_geo_description from './20260703_000000_add_post_geo_description';
import * as migration_20260705_000000_trim_media_image_sizes from './20260705_000000_trim_media_image_sizes';
import * as migration_20260730_160000_repair_media_size_webp_metadata from './20260730_160000_repair_media_size_webp_metadata';
import * as migration_20261105_000000_add_payload_3_92_columns from './20261105_000000_add_payload_3_92_columns';
import * as migration_20261123_000000_khmer_search_v2 from './20261123_000000_khmer_search_v2';
import * as migration_20261202_050124_article_downloads from './20261202_050124_article_downloads';

export const migrations = [
  {
    up: migration_20260507_175724_initial.up,
    down: migration_20260507_175724_initial.down,
    name: '20260507_175724_initial',
  },
  {
    up: migration_20260508_223241.up,
    down: migration_20260508_223241.down,
    name: '20260508_223241',
  },
  {
    up: migration_20260508_231017.up,
    down: migration_20260508_231017.down,
    name: '20260508_231017',
  },
  {
    up: migration_20260508_231809.up,
    down: migration_20260508_231809.down,
    name: '20260508_231809',
  },
  {
    up: migration_20260508_232643.up,
    down: migration_20260508_232643.down,
    name: '20260508_232643',
  },
  {
    up: migration_20260508_233006.up,
    down: migration_20260508_233006.down,
    name: '20260508_233006',
  },
  {
    up: migration_20260509_050523.up,
    down: migration_20260509_050523.down,
    name: '20260509_050523',
  },
  {
    up: migration_20260509_150934_add_post_voting_setting.up,
    down: migration_20260509_150934_add_post_voting_setting.down,
    name: '20260509_150934_add_post_voting_setting',
  },
  {
    up: migration_20260509_180000_seed_comment_query_presets.up,
    down: migration_20260509_180000_seed_comment_query_presets.down,
    name: '20260509_180000_seed_comment_query_presets',
  },
  {
    up: migration_20260509_183000_add_footer_cta_settings.up,
    down: migration_20260509_183000_add_footer_cta_settings.down,
    name: '20260509_183000_add_footer_cta_settings',
  },
  {
    up: migration_20260509_200000_khmer_search.up,
    down: migration_20260509_200000_khmer_search.down,
    name: '20260509_200000_khmer_search',
  },
  {
    up: migration_20260512_182748_scheduled_publish_jobs.up,
    down: migration_20260512_182748_scheduled_publish_jobs.down,
    name: '20260512_182748_scheduled_publish_jobs',
  },
  {
    up: migration_20260523_001211_add_category_featured_tags.up,
    down: migration_20260523_001211_add_category_featured_tags.down,
    name: '20260523_001211_add_category_featured_tags',
  },
  {
    up: migration_20260523_132510_cascade_version_parent_delete.up,
    down: migration_20260523_132510_cascade_version_parent_delete.down,
    name: '20260523_132510_cascade_version_parent_delete',
  },
  {
    up: migration_20260608_192217_add_social_fields.up,
    down: migration_20260608_192217_add_social_fields.down,
    name: '20260608_192217_add_social_fields',
  },
  {
    up: migration_20260609_002127_evergreen.up,
    down: migration_20260609_002127_evergreen.down,
    name: '20260609_002127_evergreen',
  },
  {
    up: migration_20260610_000000_add_comment_by_staff.up,
    down: migration_20260610_000000_add_comment_by_staff.down,
    name: '20260610_000000_add_comment_by_staff',
  },
  {
    up: migration_20260610_181302_add_body_image_sizes.up,
    down: migration_20260610_181302_add_body_image_sizes.down,
    name: '20260610_181302_add_body_image_sizes'
  },
  {
    up: migration_20260611_000000_add_hero_image_sizes.up,
    down: migration_20260611_000000_add_hero_image_sizes.down,
    name: '20260611_000000_add_hero_image_sizes'
  },
  {
    up: migration_20260703_000000_add_post_geo_description.up,
    down: migration_20260703_000000_add_post_geo_description.down,
    name: '20260703_000000_add_post_geo_description',
  },
  {
    up: migration_20260705_000000_trim_media_image_sizes.up,
    down: migration_20260705_000000_trim_media_image_sizes.down,
    name: '20260705_000000_trim_media_image_sizes',
  },
  {
    up: migration_20260730_160000_repair_media_size_webp_metadata.up,
    down: migration_20260730_160000_repair_media_size_webp_metadata.down,
    name: '20260730_160000_repair_media_size_webp_metadata',
  },
  {
    up: migration_20261105_000000_add_payload_3_92_columns.up,
    down: migration_20261105_000000_add_payload_3_92_columns.down,
    name: '20261105_000000_add_payload_3_92_columns',
  },
  {
    up: migration_20261123_000000_khmer_search_v2.up,
    down: migration_20261123_000000_khmer_search_v2.down,
    name: '20261123_000000_khmer_search_v2',
  },
  {
    up: migration_20261202_050124_article_downloads.up,
    down: migration_20261202_050124_article_downloads.down,
    name: '20261202_050124_article_downloads'
  },
];
