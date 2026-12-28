export const site = {
  name: 'Uzoukwu Michael',
  shortName: 'UM',
  role: 'Founder, programmer and GTM researcher',
  eyebrow: 'Founder · Programmer · GTM researcher',
  location: 'Imo State, Nigeria',
  timezone: 'UTC+1',
  description:
    'Uzoukwu Michael is a founder, programmer and GTM researcher in Imo State, Nigeria. Founder and CEO of Nexus Intelligence. I build AI products and research go-to-market for markets that are usually served last.',
  linkedin: 'https://www.linkedin.com/in/uzoukwumichael',
  github: 'https://github.com/uzoukwumichael',
  x: 'https://x.com/UzoukwuMichael2',
  instagram: 'https://www.instagram.com/uzoukwumichael49/',
  whatsapp: 'https://wa.me/2348110147521',
  whatsappDisplay: '+234 811 014 7521',
  email: 'uzoukwumichael49@gmail.com',
  repo: {
    hotelpulse: 'https://github.com/uzoukwumichael/HotelPulse',
    kindling: 'https://github.com/uzoukwumichael/Kindred-small-business-',
    nsm: 'https://github.com/uzoukwumichael/Nigeria-State-Monitor',
  },
  updated: '26 December 2026',
} as const;

export type SocialId = 'linkedin' | 'x' | 'instagram' | 'whatsapp' | 'email' | 'github';

export type Social = {
  id: SocialId;
  label: string;
  handle: string;
  href: string;
  blurb: string;
  external: boolean;
};

export const socials: Social[] = [
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'in/uzoukwumichael',
    href: site.linkedin,
    blurb: 'The best place to reply to an essay or start a longer conversation.',
    external: true,
  },
  {
    id: 'x',
    label: 'X (Twitter)',
    handle: '@UzoukwuMichael2',
    href: site.x,
    blurb: 'Short takes on markets, GTM and whatever I am shipping that week.',
    external: true,
  },
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@uzoukwumichael49',
    href: site.instagram,
    blurb: 'Pictures from the desk, the road and the build.',
    external: true,
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    handle: site.whatsappDisplay,
    href: site.whatsapp,
    blurb: 'For quick, concrete conversations. Tell me what you are working on.',
    external: true,
  },
  {
    id: 'email',
    label: 'Email',
    handle: site.email,
    href: `mailto:${site.email}`,
    blurb: 'The surest way to reach me. I read everything and reply to most things.',
    external: false,
  },
  {
    id: 'github',
    label: 'GitHub',
    handle: 'uzoukwumichael',
    href: site.github,
    blurb: 'Public code, proofs of work and the occasional unfinished idea.',
    external: true,
  },
];

export type ProjectId = 'nexus' | 'hotelpulse' | 'kindling' | 'trudom';

export type Project = {
  id: ProjectId;
  number: string;
  kicker: string;
  dot: 'blue' | 'amber' | 'green' | 'ink';
  title: string;
  description: string;
  tags: string[];
  proofLabel: string;
  proof: string;
  link: {
    label: string;
    href: string;
    external: boolean;
  };
  layout: 'feature' | 'card' | 'wide';
};

export const projects: Project[] = [
  {
    id: 'nexus',
    number: '01',
    kicker: 'Flagship · Founder & CEO',
    dot: 'blue',
    title: 'Nexus Intelligence',
    description:
      'AI market intelligence for African and global investors: daily briefings across seven regional editions, portfolio tracking, fill-aware trade setups and a live news feed. Built and maintained solo.',
    tags: ['AI', 'Fintech', 'Markets', 'Built solo'],
    proofLabel: 'Proof',
    proof: 'Daily briefings · 7 regional editions · tamper-evident track record',
    link: {
      label: 'Read the note on clarity',
      href: '/writing/the-market-isnt-noisy-your-tools-are/',
      external: false,
    },
    layout: 'feature',
  },
  {
    id: 'hotelpulse',
    number: '02',
    kicker: 'Product · Pilot-ready',
    dot: 'amber',
    title: 'HotelPulse',
    description:
      "An offline-first front desk for independent Nigerian hotels. Bookings, folios, cash shifts, housekeeping and guest messaging — even when the network doesn't cooperate.",
    tags: ['PWA', 'Offline-first', 'Paystack', 'WhatsApp'],
    proofLabel: 'Proof',
    proof: '105 unit/API tests · offline recovery & device suites',
    link: {
      label: 'View HotelPulse on GitHub',
      href: site.repo.hotelpulse,
      external: true,
    },
    layout: 'card',
  },
  {
    id: 'kindling',
    number: '03',
    kicker: 'Product · Pilot-ready',
    dot: 'blue',
    title: 'Kindling',
    description:
      'An AI workflow studio that helps a small shop install one useful workflow this week — replies, quotes and posts in five languages, with a [CHECK:] guardrail that stops invented facts.',
    tags: ['AI', 'Small business', '5 languages', 'Guardrails'],
    proofLabel: 'Proof',
    proof: '416 unit + 201 browser checks · human-in-the-loop drafts',
    link: {
      label: 'View Kindling on GitHub',
      href: site.repo.kindling,
      external: true,
    },
    layout: 'card',
  },
  {
    id: 'trudom',
    number: '04',
    kicker: 'Private build · Fintech',
    dot: 'green',
    title: 'Trudom',
    description:
      'Sales and installment-payment operations for Nigerian property developers and agencies: payment plans, maker-checker verification, reversals and audit trails that hold up.',
    tags: ['Fintech', 'Real estate', 'RLS', 'Audit log'],
    proofLabel: 'Proof',
    proof: 'Maker-checker money logic · reversals · 18 browser runs',
    link: {
      label: 'Ask for a walkthrough',
      href: '/#contact',
      external: false,
    },
    layout: 'wide',
  },
];

export const stats = [
  { num: '49', label: 'projects in the Dec 2026 audit*', accent: false },
  { num: '617', label: 'automated checks in Kindling', accent: true },
  { num: '105', label: 'unit and API tests in HotelPulse', accent: false },
  { num: '36+1', label: 'states + FCT in Nigeria State Monitor', accent: false },
] as const;

export const statsFootnote =
  '* 19 Dec 2026 portfolio audit: 49 non-empty repositories, including private and prototype work. 14 are public on GitHub today.';

export const shelf = [
  {
    name: 'Nigeria State Monitor',
    note: 'Geospatial intelligence across the 36 states and FCT, with explicit verification levels.',
    href: site.repo.nsm,
  },
  {
    name: 'KoboLedger',
    note: 'WhatsApp-first bookkeeping and FIRS-ready invoicing for Nigerian small businesses.',
  },
  {
    name: 'Yarn',
    note: 'A consented Nigerian-language voice-data marketplace. Get paid to talk.',
  },
  {
    name: 'adpadi',
    note: 'Photo → three vertical video ads for Nigerian SMEs.',
  },
  {
    name: 'Regista',
    note: 'Offline-first teacher gradebook PWA for schools.',
  },
] as const;

/* ------------------------------------------------------------------ */
/* GTM research — working notes, not survey data                      */
/* ------------------------------------------------------------------ */

export const gtmNotes = [
  {
    number: 'G1',
    tag: 'Trust',
    title: 'Trust is the channel.',
    body:
      'In markets where people have been burned by polished tools, distribution starts with proof, not ads. A person who vouches, a guardrail you can see, a record that can be checked. Trust is what turns a demo into a first paying customer.',
  },
  {
    number: 'G2',
    tag: 'Adoption',
    title: 'Sell the workflow, not the AI.',
    body:
      'A small shop does not wake up wanting a model. It wants one customer reply out the door before noon, or one booking that reconciles at closing. The five-question bench in Kindling exists because adoption is the go-to-market, not a step after it.',
  },
  {
    number: 'G3',
    tag: 'Channel',
    title: 'Meet the market in its own thread.',
    body:
      'A lot of buying in overlooked markets happens in WhatsApp threads, agent networks and informal referrals. The product has to fit the thread the customer already lives in, instead of asking them to move to a platform that was designed somewhere else.',
  },
] as const;

/* ------------------------------------------------------------------ */
/* Straight answers (visible FAQ + grounded AI + scripted fallback)   */
/* ------------------------------------------------------------------ */

export const faq = [
  {
    question: 'Who is Uzoukwu Michael?',
    answer:
      'Uzoukwu Michael is a founder, programmer and GTM researcher based in Imo State, Nigeria. He is the founder and CEO of Nexus Intelligence, an AI market intelligence platform, and builds software for markets that are usually served last.',
  },
  {
    question: 'What is GTM research?',
    answer:
      'Go-to-market research is the study of how a product actually reaches a paying customer: who buys, why they trust it, what they compare it to, which channel reaches them and what makes them come back. Uzoukwu focuses on overlooked markets where the usual playbooks were written somewhere else.',
  },
  {
    question: 'What does Uzoukwu Michael build?',
    answer:
      'Nexus Intelligence (AI market briefings for African and global investors), HotelPulse (an offline-first front desk for independent hotels), Kindling (an AI workflow studio for small shops) and Trudom (sales and installment-payment operations for property developers).',
  },
  {
    question: 'What is Nexus Intelligence?',
    answer:
      'Nexus Intelligence is an AI market intelligence platform for African and global investors: daily briefings across seven regional editions, portfolio tracking, fill-aware trade setups and a tamper-evident public track record. It is being relaunched.',
  },
  {
    question: 'Is Uzoukwu open to pilots, partnerships or work?',
    answer:
      'Yes. He is looking for the first hotel pilots for HotelPulse, design partners for Trudom, and conversations with investors and operators. The contact form, email (uzoukwumichael49@gmail.com) or WhatsApp (+234 811 014 7521) all reach him.',
  },
  {
    question: 'Where can I read his writing?',
    answer:
      'Essays live at /writing/ and cover markets, AI, offline-first product design and go-to-market research. You can subscribe by RSS at /rss.xml or follow short notes and media in Signal at /signal/.',
  },
] as const;

/* ------------------------------------------------------------------ */
/* Ask chips — suggested questions + scripted fallback answers        */
/* ------------------------------------------------------------------ */

export const askQuestions = [
  {
    question: 'What do you do?',
    answer:
      'I am Uzoukwu Michael, a founder, programmer and GTM researcher in Imo State, Nigeria. I run Nexus Intelligence, an AI market intelligence platform, and build products for markets that are usually served last: HotelPulse, Kindling and Trudom. I research how software actually reaches and sells to those markets, and I write about what I learn.',
  },
  {
    question: 'What is GTM research?',
    answer:
      'It is the unglamorous study of how a product gets found, trusted, bought and renewed. For me that means listening to how customers actually decide: who they trust, which WhatsApp thread they ask in, what they compare the price to, and what makes them come back. Read the GTM field notes in my writing, or ask me about a specific market.',
  },
  {
    question: 'What are you building?',
    answer:
      'Nexus Intelligence (relaunching soon): AI market intelligence for African and global investors, with daily briefings across seven regional editions, portfolio tracking and fill-aware trade setups. Alongside it: HotelPulse, Kindling and Trudom.',
  },
  {
    question: 'Can you actually ship?',
    answer:
      'The receipts are on this site: 617 automated checks in Kindling (416 unit, 201 browser), 105 unit and API tests in HotelPulse, maker-checker money logic and 18 browser runs in Trudom. I do product, frontend, backend, AI and go-to-market, usually solo.',
  },
  {
    question: 'How do I work with you?',
    answer:
      'Use the contact form at the bottom of this page, email uzoukwumichael49@gmail.com, or message me on WhatsApp (+234 811 014 7521) or LinkedIn. I am looking for hotel pilots for HotelPulse, design partners for Trudom, and operators or investors who want to argue about GTM in overlooked markets.',
  },
] as const;

export type NowContent = {
  kicker: string;
  heading: string;
  paragraph: string;
  facts: { label: string; value: string }[];
  openers: string;
};

export const nowDefaults: NowContent = {
  kicker: '04 — Now · December 2026',
  heading: 'Currently building <em>Nexus Intelligence.</em>',
  paragraph:
    "I'm relaunching Nexus Intelligence with a sharper edge, looking for the first hotel pilots for HotelPulse and design partners for Trudom. I'm also doing GTM research with founders and operators in overlooked markets. The best way to start a conversation is to reply to something you disagree with.",
  facts: [
    { label: 'Building', value: 'Nexus Intelligence' },
    { label: 'Researching', value: 'GTM for overlooked markets' },
    { label: 'Looking for', value: 'Hotel pilots · property design partners' },
    { label: 'Open to', value: 'Investors, operators, strong objections' },
  ],
  openers: 'Offline-first sync, [CHECK:] guardrails, maker-checker money logic',
};
