import * as migration_20261013_164028_initial from './20261013_164028_initial';
import * as migration_20261013_170630_drafts_autosave from './20261013_170630_drafts_autosave';
import * as migration_20261029_171215_category_description from './20261029_171215_category_description';
import * as migration_20261103_082923_menu_combo_price_vegan from './20261103_082923_menu_combo_price_vegan';
import * as migration_20261117_114946_offer_banner from './20261117_114946_offer_banner';
import * as migration_20261117_161521_menu_sizes_deal_price from './20261117_161521_menu_sizes_deal_price';
import * as migration_20261117_181637_media_blob_storage from './20261117_181637_media_blob_storage';
import * as migration_20261117_191039_homepage_hero_video from './20261117_191039_homepage_hero_video';
import * as migration_20261124_124050_clover_pickup_url from './20261124_124050_clover_pickup_url';
import * as migration_20261127_160829_web_orders from './20261127_160829_web_orders';
import * as migration_20261127_161302_online_pickup from './20261127_161302_online_pickup';
import * as migration_20261206_145342_online_ordering from './20261206_145342_online_ordering';
import * as migration_20261207_163711_goes_well_with from './20261207_163711_goes_well_with';
import * as migration_20261225_090000_pickup_recovery from './20261225_090000_pickup_recovery';
import * as migration_20261227_100000_catering_visibility from './20261227_100000_catering_visibility';
import * as migration_20261227_110000_shift from './20261227_110000_shift';
import * as migration_20261227_120000_dish_notes from './20261227_120000_dish_notes';
import * as migration_20261227_130000_fulfillment from './20261227_130000_fulfillment';
import * as migration_20261229_174126_catering_editor from './20261229_174126_catering_editor';

export const migrations = [
  {
    up: migration_20261013_164028_initial.up,
    down: migration_20261013_164028_initial.down,
    name: '20261013_164028_initial',
  },
  {
    up: migration_20261013_170630_drafts_autosave.up,
    down: migration_20261013_170630_drafts_autosave.down,
    name: '20261013_170630_drafts_autosave',
  },
  {
    up: migration_20261029_171215_category_description.up,
    down: migration_20261029_171215_category_description.down,
    name: '20261029_171215_category_description',
  },
  {
    up: migration_20261103_082923_menu_combo_price_vegan.up,
    down: migration_20261103_082923_menu_combo_price_vegan.down,
    name: '20261103_082923_menu_combo_price_vegan',
  },
  {
    up: migration_20261117_114946_offer_banner.up,
    down: migration_20261117_114946_offer_banner.down,
    name: '20261117_114946_offer_banner',
  },
  {
    up: migration_20261117_161521_menu_sizes_deal_price.up,
    down: migration_20261117_161521_menu_sizes_deal_price.down,
    name: '20261117_161521_menu_sizes_deal_price',
  },
  {
    up: migration_20261117_181637_media_blob_storage.up,
    down: migration_20261117_181637_media_blob_storage.down,
    name: '20261117_181637_media_blob_storage',
  },
  {
    up: migration_20261117_191039_homepage_hero_video.up,
    down: migration_20261117_191039_homepage_hero_video.down,
    name: '20261117_191039_homepage_hero_video',
  },
  {
    up: migration_20261124_124050_clover_pickup_url.up,
    down: migration_20261124_124050_clover_pickup_url.down,
    name: '20261124_124050_clover_pickup_url',
  },
  {
    up: migration_20261127_160829_web_orders.up,
    down: migration_20261127_160829_web_orders.down,
    name: '20261127_160829_web_orders',
  },
  {
    up: migration_20261127_161302_online_pickup.up,
    down: migration_20261127_161302_online_pickup.down,
    name: '20261127_161302_online_pickup',
  },
  {
    up: migration_20261206_145342_online_ordering.up,
    down: migration_20261206_145342_online_ordering.down,
    name: '20261206_145342_online_ordering',
  },
  {
    up: migration_20261207_163711_goes_well_with.up,
    down: migration_20261207_163711_goes_well_with.down,
    name: '20261207_163711_goes_well_with',
  },
  {
    up: migration_20261225_090000_pickup_recovery.up,
    down: migration_20261225_090000_pickup_recovery.down,
    name: '20261225_090000_pickup_recovery',
  },
  {
    up: migration_20261227_100000_catering_visibility.up,
    down: migration_20261227_100000_catering_visibility.down,
    name: '20261227_100000_catering_visibility',
  },
  {
    up: migration_20261227_110000_shift.up,
    down: migration_20261227_110000_shift.down,
    name: '20261227_110000_shift',
  },
  {
    up: migration_20261227_120000_dish_notes.up,
    down: migration_20261227_120000_dish_notes.down,
    name: '20261227_120000_dish_notes',
  },
  {
    up: migration_20261227_130000_fulfillment.up,
    down: migration_20261227_130000_fulfillment.down,
    name: '20261227_130000_fulfillment',
  },
  {
    up: migration_20261229_174126_catering_editor.up,
    down: migration_20261229_174126_catering_editor.down,
    name: '20261229_174126_catering_editor'
  },
];
