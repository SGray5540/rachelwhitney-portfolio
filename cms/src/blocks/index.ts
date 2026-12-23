import type { Block } from 'payload'

/**
 * Page sections Rachel can add, remove and drag into any order on the home page.
 * Each block type needs a matching component on the site (site/src/components/blocks/).
 * Adding a new kind of section = a new block here + a component there.
 */

export const WorkGridBlock: Block = {
  slug: 'workGrid',
  labels: { singular: 'Work grid', plural: 'Work grids' },
  fields: [
    { name: 'heading', type: 'text', required: true, defaultValue: 'Projects' },
    { name: 'intro', type: 'textarea' },
    {
      name: 'show',
      type: 'select',
      required: true,
      defaultValue: 'project',
      options: [
        { label: 'Projects', value: 'project' },
        { label: 'Making', value: 'making' },
        { label: 'Everything', value: 'all' },
      ],
    },
    {
      name: 'columns',
      type: 'select',
      defaultValue: '3',
      options: ['2', '3', '4'].map((n) => ({ label: `${n} across`, value: n })),
    },
  ],
}

export const TextBlock: Block = {
  slug: 'text',
  labels: { singular: 'Text', plural: 'Text sections' },
  fields: [
    { name: 'heading', type: 'text' },
    { name: 'body', type: 'richText', required: true },
  ],
}

export const ImageBlock: Block = {
  slug: 'image',
  labels: { singular: 'Image', plural: 'Images' },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media', required: true },
    { name: 'caption', type: 'text' },
    {
      name: 'width',
      type: 'select',
      defaultValue: 'wide',
      options: [
        { label: 'Narrow (text width)', value: 'narrow' },
        { label: 'Wide', value: 'wide' },
        { label: 'Edge to edge', value: 'full' },
      ],
    },
  ],
}

export const QuoteBlock: Block = {
  slug: 'quote',
  labels: { singular: 'Quote', plural: 'Quotes' },
  fields: [
    { name: 'quote', type: 'textarea', required: true },
    { name: 'attribution', type: 'text' },
  ],
}

export const homeBlocks = [WorkGridBlock, TextBlock, ImageBlock, QuoteBlock]
