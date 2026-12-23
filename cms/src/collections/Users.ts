import type { CollectionConfig } from 'payload'

import { editorsOnly } from '../lib/access'

/**
 * Editor accounts (Rachel and Sam). There is no public sign-up:
 * the very first account is created on the CMS's first-run screen,
 * and after that only a logged-in editor can add another.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'Admin',
  },
  auth: {
    // Slow down password guessing: lock the account for 10 minutes after 5 wrong attempts.
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    tokenExpiration: 7 * 24 * 60 * 60, // stay logged in for a week
  },
  access: {
    read: editorsOnly,
    create: editorsOnly,
    update: editorsOnly,
    delete: editorsOnly,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
    },
  ],
}
