// Starting content. It describes what the product really does and makes no claims about customers,
// awards or numbers the company has not earned: the admin team adds those in the admin panel.

const PAGE_DEFAULTS = {
  home: {
    heroTitle: 'Know every contract, deadline and rupee you spend with vendors',
    heroSubtitle:
      'ProcureDesk keeps vendors, contracts, negotiations and purchase requests in one place, and warns you before a notice deadline passes.',
    heroImageUrl: '',
    videoUrl: '',
    vision: 'Every growing business should negotiate from facts, not from memory.',
    usps: [
      { title: 'Notice deadlines never slip', text: 'Alerts appear before the date you must act to avoid an unwanted auto-renewal.' },
      { title: 'Negotiate with the numbers', text: 'Record offers and counter-offers and see the saving against what you pay today.' },
      { title: 'Compare quotes fairly', text: 'Put vendor quotes side by side and approve before you buy.' },
      { title: 'Your data stays yours', text: 'Every organization sees only its own records, with role-based access for the team.' },
    ],
    stats: [],
  },
  about: {
    intro: 'ProcureDesk helps small and mid-sized businesses stop losing money to forgotten renewals and unmanaged vendor spend.',
    mission: 'Give every procurement team one clear place to track vendors, contracts and negotiations.',
    vision: 'Every growing business negotiates from facts, not from memory.',
    story: 'ProcureDesk started as a student project that looked at how teams actually track vendor contracts: spreadsheets, shared drives and email threads. We built a focused tool for the three jobs that matter most: knowing when to act, negotiating well, and buying with approval.',
    milestones: [],
    achievements: [],
    team: [],
  },
  contact: {
    email: '',
    phone: '',
    address: '',
    supportHours: 'Monday to Friday, 10:00 to 18:00 IST',
    supportNote: 'Tell us what you need and we will reply by email.',
  },
  footer: {
    companyName: 'ProcureDesk',
    tagline: 'Contract negotiation and procurement, in one place.',
    copyright: 'ProcureDesk. All rights reserved.',
    social: { linkedin: '', twitter: '', facebook: '', instagram: '', youtube: '' },
  },
  privacy: {
    title: 'Privacy Policy',
    effectiveDate: '',
    body: [
      'This policy explains what information ProcureDesk collects and how it is used. Replace this starter text with your reviewed policy before you launch.',
      'Information we collect: the details you give us when you create an account (name, work email, organization name) and the vendor, contract and procurement records you enter.',
      'How we use it: to run the service, to show you alerts and reports, and to respond to your enquiries. We do not sell your data.',
      'Website visits: we count page views and where visitors come from using a random visitor id kept in your browser, and we may use Google Analytics. We do not store your IP address in our own reports. You can turn on "Do Not Track" in your browser to opt out. If you send feedback, we keep your rating, comment and the optional email you give.',
      'Who can see your data: only people in your own organization, according to the role you give them. Passwords are stored as one-way hashes.',
      'Contact us with any privacy question using the details on the Contact page.',
    ].join('\n\n'),
  },
  terms: {
    title: 'Terms of Service',
    effectiveDate: '',
    body: [
      'These terms govern your use of ProcureDesk. Replace this starter text with terms reviewed by a lawyer before you launch.',
      'Your account: you are responsible for keeping your password safe and for the activity of the people you add to your organization.',
      'Your content: you own the records you enter. You allow ProcureDesk to store and process them to provide the service.',
      'Acceptable use: do not misuse the service, attempt to access other organizations\u2019 data, or upload harmful files.',
      'Estimates such as savings ideas are guides, not guarantees or professional advice.',
    ].join('\n\n'),
  },
};

const STARTER_SERVICES = [
  { title: 'Vendor management', summary: 'One record for every supplier, with contacts, category and status.', description: 'Keep every vendor, contact and note in one searchable place. Deactivate vendors you no longer use without losing their history.', features: ['Searchable vendor list', 'Multiple contacts per vendor', 'Active, prospect and inactive status'], priceLabel: '', order: 1 },
  { title: 'Contract tracking and renewal alerts', summary: 'Never miss a notice deadline again.', description: 'Record dates, notice periods, value and documents. ProcureDesk shows what ends soon and the last day you can act.', features: ['Notice-deadline alerts', 'PDF and Word documents on each contract', 'Auto-renewal flag'], priceLabel: '', order: 2 },
  { title: 'Negotiation workspace', summary: 'Track offers and see the saving.', description: 'Log vendor offers and your counter-offers, compare them with your target and the market benchmark, and get a manager to approve the final price.', features: ['Offer and counter-offer history', 'Savings against current price', 'Manager approval'], priceLabel: '', order: 3 },
  { title: 'Procurement requests and quotes', summary: 'Compare quotes before you buy.', description: 'Raise a purchase request, collect quotes, rank them, get approval, then create the purchase order and record delivery.', features: ['Side-by-side quote comparison', 'Approval step', 'Purchase orders and receiving'], priceLabel: '', order: 4 },
  { title: 'Spend analysis and reports', summary: 'See where the money goes.', description: 'Monthly spend against last year, by vendor, category and contract, with savings ideas and CSV reports.', features: ['Spend by month, vendor and category', 'Rule-based savings ideas', 'CSV reports'], priceLabel: '', order: 5 },
];

const STARTER_FAQS = [
  { category: 'General', question: 'Who is ProcureDesk for?', answer: 'Small and mid-sized businesses that buy from many vendors and want one place to track contracts, negotiations and purchases.', order: 1 },
  { category: 'General', question: 'Does ProcureDesk send email reminders?', answer: 'Not yet. Alerts appear inside the app when you open it. Email reminders are on our roadmap.', order: 2 },
  { category: 'Security', question: 'Can other companies see my data?', answer: 'No. Every organization only sees its own records, and each person has a role that limits what they can change.', order: 3 },
  { category: 'Security', question: 'What files can I attach to a contract?', answer: 'PDF, DOC and DOCX files up to 10 MB each. Files are checked on upload.', order: 4 },
  { category: 'Product', question: 'Are the savings figures guaranteed?', answer: 'No. Savings ideas use simple rules of thumb to help you decide where to look first. Realised savings count only approved negotiations.', order: 5 },
  { category: 'Product', question: 'Is there a mobile app?', answer: 'Yes. There is an Android and iPhone app built with React Native that uses the same account.', order: 6 },
];

module.exports = { PAGE_DEFAULTS, STARTER_SERVICES, STARTER_FAQS };
