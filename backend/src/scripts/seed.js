require('dotenv').config();
const crypto = require('crypto');
const { connectDatabase } = require('../config/db');
const Organization = require('../models/Organization');
const Admin = require('../models/Admin');
const Event = require('../models/Event');
const TicketCategory = require('../models/TicketCategory');
const Registration = require('../models/Registration');
const { buildDefaultLandingPage, buildDefaultFormFields } = require('../utils/defaults');

async function seed() {
  await connectDatabase();
  console.log('Connected to MongoDB for seeding...');

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@eventcraft.local').toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
  let admin = await Admin.findOne({ email: adminEmail });
  if (!admin) {
    admin = await Admin.create({
      name: 'Platform Admin',
      email: adminEmail,
      passwordHash: await Admin.hashPassword(adminPassword),
    });
  }

  const demoEmail = 'hello@novaevents.org';
  let org = await Organization.findOne({ email: demoEmail });
  if (!org) {
    org = await Organization.create({
      name: 'Nova Tech Community',
      email: demoEmail,
      phone: '+91 98765 43210',
      passwordHash: await Organization.hashPassword('Demo@12345'),
      description:
        'A student & developer community hosting annual tech summits, hackathons, and design workshops.',
      isActive: true,
    });
  }

  const slug = 'techfest-2027';
  let event = await Event.findOne({ slug });
  if (!event) {
    const eventDate = new Date(Date.now() + 21 * 24 * 60 * 60 * 1000);
    const regEnd = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000);
    const defaultLanding = buildDefaultLandingPage({
      name: 'TechFest 2027 — AI & Cloud Summit',
      description:
        'A full-day flagship developer conference featuring live product demos, hands-on workshops, and networking with engineering leaders.',
      startTime: '09:30 AM',
      venue: 'Bengaluru International Convention Centre, Hall B',
      mode: 'hybrid',
      organizerDetails: 'Nova Tech Community',
      contactEmail: 'hello@novaevents.org',
      contactPhone: '+91 98765 43210',
    });

    defaultLanding.highlights = [
      '12+ Speakers from Top Product Teams',
      'Hands-on Angular, Node.js & AI Tracks',
      'Free Swag Kit & Verified QR Pass',
    ];

    const formFields = [
      ...buildDefaultFormFields(),
      {
        id: 'fld-college',
        key: 'college_company',
        label: 'College / Company',
        type: 'short_text',
        placeholder: 'e.g. Addon Shareware / IIT Delhi',
        required: true,
        options: [],
        validation: { minLength: 2, maxLength: 120, min: null, max: null },
        order: 3,
      },
      {
        id: 'fld-track',
        key: 'preferred_track',
        label: 'Preferred Track',
        type: 'dropdown',
        placeholder: 'Choose a track',
        required: true,
        options: ['Full-Stack Web', 'Applied AI & ML', 'Cloud & DevOps'],
        validation: {},
        order: 4,
      },
      {
        id: 'fld-diet',
        key: 'interests',
        label: 'Session Interests',
        type: 'checkbox',
        placeholder: '',
        required: false,
        options: ['Keynotes', 'Hands-on Labs', 'Career Fair'],
        validation: {},
        order: 5,
      },
    ];

    event = await Event.create({
      organizationId: org._id,
      name: 'TechFest 2027 — AI & Cloud Summit',
      slug,
      description:
        'A full-day flagship developer conference featuring live product demos, hands-on workshops, and networking with engineering leaders.',
      category: 'Conference',
      date: eventDate,
      startTime: '09:30 AM',
      endTime: '05:30 PM',
      mode: 'hybrid',
      venue: 'Bengaluru International Convention Centre, Hall B',
      organizerDetails: 'Nova Tech Community',
      contactEmail: 'hello@novaevents.org',
      contactPhone: '+91 98765 43210',
      status: 'published',
      registrationStartDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
      registrationEndDate: regEnd,
      maxRegistrations: 300,
      totalRegistrations: 2,
      landingPage: defaultLanding,
      formFields,
    });

    const [general, student, vip] = await TicketCategory.insertMany([
      {
        eventId: event._id,
        name: 'General Pass',
        description: 'Open access to all keynotes & expo booths',
        capacity: 150,
        registeredCount: 1,
      },
      {
        eventId: event._id,
        name: 'Student Pass',
        description: 'Reserved for college students with valid ID',
        capacity: 100,
        registeredCount: 1,
      },
      {
        eventId: event._id,
        name: 'VIP Speaker Lounge',
        description: 'Front-row seating + speaker networking lounge',
        capacity: 50,
        registeredCount: 0,
      },
    ]);

    await Registration.insertMany([
      {
        registrationId: 'EVT-2026-DEMO01',
        eventId: event._id,
        organizationId: org._id,
        ticketCategoryId: general._id,
        ticketCategoryName: general.name,
        participantName: 'Riya Verma',
        participantEmail: 'riya.verma@example.com',
        participantPhone: '+91 98111 22334',
        qrToken: crypto.randomBytes(16).toString('hex'),
        emailStatus: 'sandbox',
        answers: [
          { fieldId: 'fld-full-name', key: 'full_name', label: 'Full Name', type: 'short_text', value: 'Riya Verma' },
          { fieldId: 'fld-email', key: 'email', label: 'Email Address', type: 'email', value: 'riya.verma@example.com' },
          { fieldId: 'fld-phone', key: 'phone', label: 'Phone Number', type: 'phone', value: '+91 98111 22334' },
          { fieldId: 'fld-college', key: 'college_company', label: 'College / Company', type: 'short_text', value: 'Addon Shareware' },
          { fieldId: 'fld-track', key: 'preferred_track', label: 'Preferred Track', type: 'dropdown', value: 'Full-Stack Web' },
          { fieldId: 'fld-diet', key: 'interests', label: 'Session Interests', type: 'checkbox', value: ['Keynotes', 'Hands-on Labs'] },
        ],
      },
      {
        registrationId: 'EVT-2026-DEMO02',
        eventId: event._id,
        organizationId: org._id,
        ticketCategoryId: student._id,
        ticketCategoryName: student.name,
        participantName: 'Kabir Mehta',
        participantEmail: 'kabir.mehta@example.com',
        participantPhone: '+91 99222 33445',
        qrToken: crypto.randomBytes(16).toString('hex'),
        emailStatus: 'sandbox',
        answers: [
          { fieldId: 'fld-full-name', key: 'full_name', label: 'Full Name', type: 'short_text', value: 'Kabir Mehta' },
          { fieldId: 'fld-email', key: 'email', label: 'Email Address', type: 'email', value: 'kabir.mehta@example.com' },
          { fieldId: 'fld-phone', key: 'phone', label: 'Phone Number', type: 'phone', value: '+91 99222 33445' },
          { fieldId: 'fld-college', key: 'college_company', label: 'College / Company', type: 'short_text', value: 'RV College of Engineering' },
          { fieldId: 'fld-track', key: 'preferred_track', label: 'Preferred Track', type: 'dropdown', value: 'Applied AI & ML' },
          { fieldId: 'fld-diet', key: 'interests', label: 'Session Interests', type: 'checkbox', value: ['Career Fair'] },
        ],
      },
    ]);
  }

  console.log('Seed completed successfully.');
  console.log('Demo Org: hello@novaevents.org / Demo@12345');
  console.log(`Admin: ${adminEmail} / ${adminPassword}`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
