const crypto = require('crypto');

function createSlugBase(name) {
  const cleaned = String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || `event-${crypto.randomBytes(3).toString('hex')}`;
}

async function generateUniqueSlug(EventModel, name, customSlug = '', excludeEventId = null) {
  const base = createSlugBase(customSlug || name);
  let candidate = base;
  let counter = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = { slug: candidate };
    if (excludeEventId) {
      query._id = { $ne: excludeEventId };
    }
    const exists = await EventModel.exists(query);
    if (!exists) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

function buildDefaultLandingPage(eventData = {}) {
  return {
    template: 'modern-hero',
    heroHeading: eventData.name || 'Welcome to Our Event',
    heroSubheading:
      eventData.description?.slice(0, 140) ||
      'Join industry leaders, builders, and learners for an unforgettable experience.',
    heroCtaText: 'Register Now',
    customBannerUrl: eventData.bannerUrl || '',
    highlights: [
      'Free entry with instant confirmation',
      'Live sessions & networking opportunities',
      'Digital pass with QR verification',
    ],
    theme: {
      primaryColor: '#4f46e5',
      accentColor: '#06b6d4',
      backgroundColor: '#ffffff',
      textColor: '#0f172a',
      fontFamily: 'Inter',
      borderRadius: 'rounded',
    },
    sections: [
      {
        id: 'sec-about',
        type: 'about',
        title: 'About the Event',
        visible: true,
        order: 0,
        content: {
          subtitle: 'Why attend this event',
          body:
            eventData.description ||
            'Discover insights, connect with peers, and participate in hands-on sessions curated for you.',
        },
      },
      {
        id: 'sec-schedule',
        type: 'schedule',
        title: 'Event Schedule',
        visible: true,
        order: 1,
        content: {
          items: [
            {
              time: eventData.startTime || '10:00 AM',
              title: 'Check-in & Welcome Keynote',
              speaker: eventData.organizerDetails || 'Organizing Team',
              description: 'Badge pickup, welcome remarks, and agenda overview.',
            },
            {
              time: '11:30 AM',
              title: 'Main Session & Interactive Q&A',
              speaker: 'Featured Guest',
              description: 'Deep-dive presentation followed by live audience questions.',
            },
          ],
        },
      },
      {
        id: 'sec-speakers',
        type: 'speakers',
        title: 'Speakers & Guests',
        visible: true,
        order: 2,
        content: {
          items: [
            {
              name: 'Aarav Sharma',
              role: 'Keynote Speaker',
              bio: 'Product architect and community mentor.',
              photoUrl: '',
            },
          ],
        },
      },
      {
        id: 'sec-sponsors',
        type: 'sponsors',
        title: 'Sponsors & Partners',
        visible: false,
        order: 3,
        content: {
          items: [
            {
              name: 'Community Partner',
              tier: 'Gold',
              logoUrl: '',
              websiteUrl: '',
            },
          ],
        },
      },
      {
        id: 'sec-venue',
        type: 'venue',
        title: 'Venue Details',
        visible: true,
        order: 4,
        content: {
          address: eventData.venue || 'Main Auditorium / Online Stream',
          directions:
            eventData.mode === 'online'
              ? 'Joining link will be emailed after registration.'
              : 'Doors open 30 minutes prior to the start time.',
          mapLink: '',
        },
      },
      {
        id: 'sec-faqs',
        type: 'faqs',
        title: 'Frequently Asked Questions',
        visible: true,
        order: 5,
        content: {
          items: [
            {
              question: 'Is registration free?',
              answer: 'Yes, all ticket categories for this event are completely free.',
            },
            {
              question: 'Will I receive a confirmation pass?',
              answer: 'Yes, you get an instant registration ID, QR ticket, and confirmation email.',
            },
          ],
        },
      },
      {
        id: 'sec-contact',
        type: 'contact',
        title: 'Contact Information',
        visible: true,
        order: 6,
        content: {
          email: eventData.contactEmail || '',
          phone: eventData.contactPhone || '',
          note: 'Reach out to the organizers for accessibility or group inquiries.',
        },
      },
    ],
  };
}

function buildDefaultFormFields() {
  return [
    {
      id: 'fld-full-name',
      key: 'full_name',
      label: 'Full Name',
      type: 'short_text',
      placeholder: 'Enter your full name',
      required: true,
      options: [],
      validation: { minLength: 2, maxLength: 100, min: null, max: null },
      order: 0,
    },
    {
      id: 'fld-email',
      key: 'email',
      label: 'Email Address',
      type: 'email',
      placeholder: 'you@example.com',
      required: true,
      options: [],
      validation: { minLength: null, maxLength: null, min: null, max: null },
      order: 1,
    },
    {
      id: 'fld-phone',
      key: 'phone',
      label: 'Phone Number',
      type: 'phone',
      placeholder: '+91 98765 43210',
      required: true,
      options: [],
      validation: { minLength: null, maxLength: null, min: null, max: null },
      order: 2,
    },
  ];
}

function generateRegistrationCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EVT-${year}-${suffix}`;
}

module.exports = {
  createSlugBase,
  generateUniqueSlug,
  buildDefaultLandingPage,
  buildDefaultFormFields,
  generateRegistrationCode,
};
