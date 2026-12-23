import * as migration_20261223_032351_initial from './20261223_032351_initial';

export const migrations = [
  {
    up: migration_20261223_032351_initial.up,
    down: migration_20261223_032351_initial.down,
    name: '20261223_032351_initial'
  },
];
