import * as migration_20261223_032351_initial from './20261223_032351_initial';
import * as migration_20261224_151055_brand_and_logos from './20261224_151055_brand_and_logos';
import * as migration_20261224_160341_page_drafts from './20261224_160341_page_drafts';

export const migrations = [
  {
    up: migration_20261223_032351_initial.up,
    down: migration_20261223_032351_initial.down,
    name: '20261223_032351_initial',
  },
  {
    up: migration_20261224_151055_brand_and_logos.up,
    down: migration_20261224_151055_brand_and_logos.down,
    name: '20261224_151055_brand_and_logos',
  },
  {
    up: migration_20261224_160341_page_drafts.up,
    down: migration_20261224_160341_page_drafts.down,
    name: '20261224_160341_page_drafts'
  },
];
