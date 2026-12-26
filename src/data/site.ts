export const site = {
  name: 'Uzoukwu Michael',
  shortName: 'UM',
  role: 'Founder, programmer and writer',
  location: 'Imo State, Nigeria',
  timezone: 'UTC+1',
  url: 'https://uzoukwumichael.github.io',
  description:
    'Uzoukwu Michael is a founder and programmer in Imo State, Nigeria. Founder and CEO of Nexus Intelligence. I build AI products for markets that are usually served last.',
  linkedin: 'https://www.linkedin.com/in/uzoukwumichael',
  github: 'https://github.com/uzoukwumichael',
  repo: {
    hotelpulse: 'https://github.com/uzoukwumichael/HotelPulse',
    kindling: 'https://github.com/uzoukwumichael/Kindred-small-business-',
    nsm: 'https://github.com/uzoukwumichael/Nigeria-State-Monitor',
  },
  updated: '26 December 2026',
} as const;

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

export const nowFacts = [
  { label: 'Building', value: 'Nexus Intelligence' },
  { label: 'Looking for', value: 'Hotel pilots · property design partners' },
  { label: 'Open to', value: 'Investors, operators, strong objections' },
] as const;

export const askQuestions = [
  {
    question: 'What are you building?',
    answer:
      "Nexus Intelligence — AI market intelligence for African and global investors: daily briefings, regional editions, portfolio tracking and fill-aware trade setups. I'm relaunching it now with a sharper edge. Alongside it: HotelPulse, Kindling and Trudom.",
  },
  {
    question: 'Can you actually ship?',
    answer:
      'The receipts are on this page: 617 automated checks in Kindling, 105 tests in HotelPulse, maker-checker money logic and 18 browser runs in Trudom. I do product, frontend, backend, AI and go-to-market — usually solo.',
  },
  {
    question: 'What do you believe?',
    answer:
      'Markets that are usually served last deserve software built with the same rigor as markets served first. That means real workflows, honest guardrails and proof — not another AI wrapper.',
  },
  {
    question: 'How do you work?',
    answer:
      'Start with one painful workflow. Build the smallest complete loop around it. Test the money path and the failure path first. Then find a design partner who will pay for the outcome.',
  },
] as const;
