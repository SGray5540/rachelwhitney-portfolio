/**
 * Site-wide content: name, contact, bio and résumé.
 * Project pages live in src/content/work/ instead.
 */

export const site = {
  name: 'Rachel Whitney',
  role: 'Architectural Designer',
  degree: 'Bachelor of Architecture',
  school: 'California Polytechnic State University, San Luis Obispo',
  location: 'Central Coast, California',
  /** One-line introduction on the landing page. TODO (Rachel): rewrite in her own words. */
  tagline:
    'Architecture student at Cal Poly San Luis Obispo, working across adaptive re-use, material exploration and community-centered housing.',
  /** Short highlight shown under the tagline. */
  highlight: 'Top 5 nationally · Bank of America Affordable Housing Challenge',
  description:
    'Portfolio of Rachel Whitney, architecture student at Cal Poly San Luis Obispo: academic studios, competition work and hands-on making.',

  /**
   * Public contact address. This forwards to Rachel's personal inbox through
   * Cloudflare Email Routing, so her personal email never appears on the site.
   * It won't receive mail until Email Routing is set up for the domain.
   * Never put a phone number here: public pages get scraped.
   */
  email: 'rachel@rachelannwhitney.com',
  linkedin: 'https://www.linkedin.com/in/rachel-whitney-260ba51a2/' as string, // leave empty to hide

  /**
   * false = ask search engines not to index the site (use while it's a preview).
   * Flip to true at launch.
   */
  indexable: false,
};

/**
 * The Art page (watercolors, sketches, travel sketchbooks).
 * Each artwork is one small file in src/content/art/.
 */
export const art = {
  /**
   * false = the page is hidden on the live site: it isn't built and isn't in the menu.
   * It still shows when running the site locally (npm run dev), so it can be previewed.
   * Flip to true when it has enough work to share.
   */
  visible: false,
  /** TODO (Rachel): a few sentences in her own words about her drawing and painting. */
  statement:
    'Alongside studio work, I draw and paint to see places more slowly: the light on a waterfront, the way a wall meets the ground. These are watercolors and sketches from travel, coursework and everyday observation.',
  /** Categories, in the order they appear. Each artwork names one of these slugs. */
  categories: [
    { slug: 'watercolor', name: 'Watercolors' },
    { slug: 'sketch', name: 'Sketches' },
    { slug: 'travel', name: 'Travel Sketchbooks' },
    { slug: 'mixed-media', name: 'Mixed Media' },
  ],
} as const;

/**
 * Whether to build and link the Art page: when published, or always while developing locally.
 * `import.meta.env` only exists inside Astro; the CMS import script also reads this file,
 * so the `?.` keeps it from crashing there.
 */
export const showArt = art.visible || import.meta.env?.DEV === true;

export const about = [
  'This architectural portfolio presents a collection of work that represents who I am as a student and designer.',
  'Throughout my education I have learned how to communicate ideas through visual storytelling, allowing the graphics of a project to speak to the architecture itself. Coming from a background in graphic design, which I studied in high school, I have enjoyed exploring new ways to tell architectural stories through drawing, representation, and presentation.',
  'Beyond studio work, Cal Poly has provided opportunities to pursue a variety of interests. Surfing has been a lifelong passion of mine, growing up in Santa Barbara in a family that shares a love for the ocean. Combining this passion with my interest in design led me to take my first surfboard shaping class at Cal Poly, where I was able to merge art and craft.',
  'I am grateful for the opportunities I have had to study abroad. During a four-week course in Florence, Italy, I was immersed in the city’s art, architecture, and culture, enriching both my education and personal growth. Traveling through Finland and Switzerland last summer with an architecture studio exposed me to an incredible range of architecture. These travels deepened my appreciation for the built environment and broadened my understanding of architecture’s cultural impact. As I begin my career after college, I aim to carry forward the perspectives I have gained.',
];

export const future = [
  'Looking toward the future, I hope to continue learning in an environment that reflects the hands-on, collaborative spirit of Cal Poly. I have always learned best through experience, and I am eager to apply the knowledge I have gained while continuing to grow through practice and mentorship.',
  'After graduation, I hope to join a firm whose work aligns with my interests and values, contributing to projects that have an impact on their communities. I am particularly excited by opportunities to collaborate with interdisciplinary teams, where different perspectives and expertise come together to create stronger design solutions.',
  'Beyond design, I am interested in developing a more comprehensive understanding of the architectural process. I hope to gain experience not only in design development, but also in project management, budgeting, material selection, fabrication, and construction. By engaging with every stage of a project, I aim to become a more well-rounded designer who understands how ideas are translated into the built environment.',
];

type Entry = { title: string; role?: string; dates: string; detail: string[] };

export const resume: { heading: string; entries: Entry[] }[] = [
  {
    heading: 'Education',
    entries: [
      {
        title: 'California Polytechnic State University',
        dates: '2021 – 2027 (expected)',
        detail: ['Bachelor of Architecture'],
      },
      {
        title: 'Cal Poly Global Program',
        dates: 'Summer 2025',
        detail: ['Switzerland and Finland', 'Architecture'],
      },
      {
        title: 'CEA CAPA Study Abroad',
        dates: 'Summer 2024',
        detail: ['Florence, Italy', 'Art History'],
      },
    ],
  },
  {
    heading: 'Work Experience',
    entries: [
      {
        title: 'TileCo Distributors',
        role: 'Design Consultant',
        dates: '2026 – Current',
        detail: [
          'Material selection and client guidance for residential and commercial tile applications. Collaborated with homeowners, designers, and contractors.',
        ],
      },
      {
        title: 'JRS ID',
        role: 'Interior Design Intern',
        dates: '2021',
        detail: [
          'Assisted in the development of visual presentations. Coordinated with principal designer to ensure accuracy, creativity, and adherence to project requirements.',
        ],
      },
    ],
  },
  {
    heading: 'Honors',
    entries: [
      {
        title: 'BofA Affordable Housing Challenge',
        dates: '2026',
        detail: ['Placed top 5 nationally in the Bank of America Affordable Housing Competition.'],
      },
      {
        title: 'Dean’s List',
        dates: '2022 – 2025',
        detail: ['Consistently recognized over multiple quarters for academic achievement.'],
      },
    ],
  },
];

export const skills: { label: string; items: string[] }[] = [
  {
    label: 'Digital',
    items: ['Rhino', 'Revit', 'Adobe Creative Cloud', 'Twinmotion', 'PowerPoint', 'Microsoft Outlook', 'Final Cut Pro'],
  },
  {
    label: 'Analog',
    items: ['Laser Cutting', '3D Printing', 'Model Making', 'Woodshop Fabrication', 'Concrete Casting', 'Material Assembly'],
  },
  { label: 'Fine Arts', items: ['Mixed Media', 'Water Color', 'Sketching'] },
];
