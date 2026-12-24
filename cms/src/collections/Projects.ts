import type { CollectionConfig } from 'payload'

import { editorsOnly, publishedOrEditors } from '../lib/access'
import { richTextHtml } from '../fields/richTextHtml'
import { slugField } from '../fields/slug'

/**
 * One document = one project page (/work/<slug>/).
 * Mirrors the fields of site/src/content.config.ts so the site's layout keeps working.
 * Image alt text lives on each Media item; the card crop uses the image's focal point.
 */
export const Projects: CollectionConfig = {
  slug: 'projects',
  labels: { singular: 'Project', plural: 'Projects' },
  admin: {
    group: 'Content',
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'order', '_status', 'updatedAt'],
    description:
      'Each project gets its own page. Lower "order" numbers appear first on the home page.',
  },
  defaultSort: 'order',
  versions: {
    // "Save draft" keeps changes private; "Publish" makes them part of the next site build.
    drafts: true,
    maxPerDoc: 25,
  },
  access: {
    read: publishedOrEditors,
    create: editorsOnly,
    update: editorsOnly,
    delete: editorsOnly,
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Overview',
          fields: [
            { name: 'title', type: 'text', required: true },
            { name: 'subtitle', type: 'text', required: true },
            {
              name: 'summary',
              type: 'textarea',
              required: true,
              maxLength: 240,
              admin: { description: 'One sentence, used on cards and in link previews.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'category',
                  type: 'select',
                  required: true,
                  defaultValue: 'project',
                  options: [
                    { label: 'Project (studio and competition work)', value: 'project' },
                    { label: 'Making (hands-on work)', value: 'making' },
                  ],
                },
                {
                  name: 'order',
                  type: 'number',
                  required: true,
                  defaultValue: 10,
                  admin: { description: 'Lower numbers appear first.' },
                },
              ],
            },
            {
              name: 'program',
              type: 'text',
              hasMany: true,
              admin: {
                description:
                  'Short tags under the subtitle, e.g. "Education", "San Luis Obispo, CA".',
              },
            },
            {
              type: 'row',
              fields: [
                { name: 'term', type: 'text', admin: { description: 'e.g. Winter 2026' } },
                {
                  name: 'studio',
                  type: 'text',
                  admin: { description: 'e.g. Studio Andrew Goodwin' },
                },
              ],
            },
            { name: 'award', type: 'text' },
            {
              name: 'body',
              label: 'Description',
              type: 'richText',
              admin: {
                description: 'The main write-up. Use headings, bold and lists as you like.',
              },
            },
            richTextHtml('body'),
          ],
        },
        {
          label: 'Images',
          fields: [
            {
              name: 'strip',
              label: 'Main image',
              type: 'upload',
              relationTo: 'media',
              required: true,
              admin: {
                description:
                  'The tall image on the left of the project page, also cropped for the home-page card. Set its focal point to control the crop.',
              },
            },
            {
              name: 'feature',
              label: 'Feature image',
              type: 'upload',
              relationTo: 'media',
              admin: { description: 'Optional. Shown at the top of the text column.' },
            },
            {
              name: 'gallery',
              type: 'array',
              labels: { singular: 'Image', plural: 'Images' },
              admin: { description: 'Shown below the write-up, in this order. Drag to reorder.' },
              fields: [
                { name: 'image', type: 'upload', relationTo: 'media', required: true },
                { name: 'caption', type: 'text' },
                {
                  name: 'span',
                  label: 'Width',
                  type: 'select',
                  defaultValue: 'full',
                  required: true,
                  options: [
                    { label: 'Full width', value: 'full' },
                    { label: 'Half (pairs with the next half-width image)', value: 'half' },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Credits',
          fields: [
            { name: 'designers', type: 'text', hasMany: true },
            {
              name: 'team',
              type: 'array',
              admin: {
                description: 'Collaborators shown publicly. Check with them before adding names.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', required: true },
                    { name: 'role', type: 'text', required: true },
                  ],
                },
              ],
            },
            { name: 'software', type: 'text', hasMany: true },
            { name: 'analog', label: 'Analog tools', type: 'text', hasMany: true },
            {
              name: 'materials',
              type: 'array',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', required: true },
                    { name: 'note', type: 'text', required: true },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    slugField(),
  ],
}
