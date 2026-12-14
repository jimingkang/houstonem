/**
 * Content for the Outreach page (/outreach).
 *
 * Every item marked `placeholder: true` is a layout example that still needs the
 * lab's real news, names, dates and photos; the page shows it with a visible
 * "[Draft: confirm]" note. Images marked as placeholders are HEM's own micrographs
 * from the site, used only until real program photos are supplied.
 * Replace an item's text and image and remove `placeholder` once it is real.
 */

export interface OutreachImage {
  src: string;
  alt: string;
  caption: string;
}

export interface OutreachNews {
  date: string;
  title: string;
  summary: string;
  image: OutreachImage;
  placeholder?: boolean;
}

export interface OutreachItem {
  title: string;
  text: string;
  /** Short facts shown as chips: dates, ages, duration, location. */
  facts?: string[];
  placeholder?: boolean;
}

export interface OutreachSection {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  draft?: string;
}

export const OUTREACH_INTRO = {
  title: 'Outreach',
  lead: 'Sharing the view through the electron microscope with students, teachers and our Houston community.',
};

export const OUTREACH_SECTIONS: Record<'seed' | 'students' | 'summer' | 'community', OutreachSection> = {
  seed: {
    id: 'seed-program',
    eyebrow: '01 · Seed program',
    title: 'Seed program news',
    intro: 'News and photos from HEM’s seed program.',
    draft: 'Describe the seed program in one or two sentences (who it supports, what HEM provides) and send the news items and photos to publish.',
  },
  students: {
    id: 'student-involvement',
    eyebrow: '02 · Students',
    title: 'Student involvement',
    intro: 'Ways students take part in work at the lab.',
    draft: 'Confirm which of these HEM offers, and send names (with permission), schools and photos for any student stories.',
  },
  summer: {
    id: 'summer-programs',
    eyebrow: '03 · Summer programs',
    title: 'Summer programs',
    intro: 'Hands-on time with microscopy and materials analysis during the summer.',
    draft: 'Add each program’s dates, who can apply, duration and how to apply.',
  },
  community: {
    id: 'community-services',
    eyebrow: '04 · Community',
    title: 'Community services',
    intro: 'How HEM supports the community around the lab.',
    draft: 'Send the community activities HEM wants to show, with dates and photos.',
  },
};

const ph = (src: string, alt: string): OutreachImage => ({ src, alt, caption: 'Placeholder image: replace with a program photo.' });

export const SEED_NEWS: OutreachNews[] = [
  {
    date: 'Date to come',
    title: 'Seed program news item',
    summary: 'A short summary of the news: what happened, who took part and what they found under the microscope.',
    image: ph('/images/insect.jpg', 'SEM image of an insect, used as a placeholder'),
    placeholder: true,
  },
  {
    date: 'Date to come',
    title: 'Seed program news item',
    summary: 'A second news item, for example a new participant, a project milestone or a presentation of results.',
    image: ph('/images/seawater.jpg', 'SEM image of diatoms, used as a placeholder'),
    placeholder: true,
  },
  {
    date: 'Date to come',
    title: 'Seed program news item',
    summary: 'A third news item. Each card can link to a longer story if needed.',
    image: ph('/images/eggshell.jpg', 'SEM image of an eggshell, used as a placeholder'),
    placeholder: true,
  },
];

export const SEED_GALLERY: OutreachImage[] = [
  ph('/images/lab.jpg', 'The HEM laboratory, used as a placeholder'),
  ph('/images/hero-colorsem.jpg', 'Color SEM element map, used as a placeholder'),
  ph('/images/particle.jpg', 'SEM image of particles, used as a placeholder'),
  ph('/images/polymers.jpg', 'SEM image of a polymer surface, used as a placeholder'),
  ph('/images/core-samples.jpg', 'Color SEM map of a mineral, used as a placeholder'),
  ph('/images/metals.jpg', 'SEM image of a metal, used as a placeholder'),
];

export const STUDENT_ITEMS: OutreachItem[] = [
  { title: 'Lab visits and tours', text: 'School and university groups see the SEM, EDS and FTIR in action and examine their own everyday samples.', placeholder: true },
  { title: 'Internships', text: 'Students work alongside HEM’s scientists on sample preparation, imaging and reporting.', placeholder: true },
  { title: 'Student research projects', text: 'Imaging and analysis support for science fair, capstone and thesis projects.', placeholder: true },
  { title: 'Talks and career days', text: 'HEM scientists talk with students about microscopy, materials science and careers in the lab.', placeholder: true },
];

export const SUMMER_PROGRAMS: OutreachItem[] = [
  { title: 'Summer program name', text: 'What participants do, for example hands-on SEM imaging, sample preparation and a final presentation of their images.', facts: ['Dates to come', 'Who can apply', 'Duration'], placeholder: true },
  { title: 'Summer program name', text: 'A second program, for example a short workshop for teachers or a day camp for younger students.', facts: ['Dates to come', 'Who can apply', 'Duration'], placeholder: true },
];

export const COMMUNITY_ITEMS: OutreachItem[] = [
  { title: 'Community activity', text: 'For example, microscopy demonstrations at libraries, museums or community science events.', placeholder: true },
  { title: 'Community activity', text: 'For example, support for local schools, nonprofits or environmental projects.', placeholder: true },
  { title: 'Community activity', text: 'For example, volunteering by the HEM team.', placeholder: true },
];
