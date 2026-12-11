const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key';

const { createApp } = require('../src/app');
const Admin = require('../src/models/Admin');

let mongod;
let app;

before(async () => {
  const options = {};
  if (process.env.MONGOMS_SYSTEM_BINARY) {
    options.binary = { systemBinary: process.env.MONGOMS_SYSTEM_BINARY };
  }
  mongod = await MongoMemoryServer.create(options);
  await mongoose.connect(mongod.getUri());
  app = createApp();

  await Admin.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    passwordHash: await Admin.hashPassword('AdminPass123'),
  });
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('EventCraft API End-to-End', () => {
  let orgAToken = '';
  let orgBToken = '';
  let orgAId = '';
  let eventId = '';
  let eventSlug = '';
  let ticketId = '';
  let registrationId = '';
  let adminToken = '';

  it('registers Org A and Org B with hashed passwords and blocks duplicate email', async () => {
    const resA = await request(app).post('/api/auth/register').send({
      name: 'Alpha Events Org',
      email: 'alpha@org.test',
      phone: '+91 98000 11111',
      password: 'Password123',
      description: 'Tech conference host',
    });
    assert.equal(resA.status, 201);
    assert.ok(resA.body.token);
    orgAToken = resA.body.token;
    orgAId = resA.body.organization.id;

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alpha Duplicate',
      email: 'alpha@org.test',
      phone: '+91 98000 11112',
      password: 'Password123',
    });
    assert.equal(dupRes.status, 409);

    const resB = await request(app).post('/api/auth/register').send({
      name: 'Beta Events Org',
      email: 'beta@org.test',
      phone: '+91 98000 22222',
      password: 'Password123',
    });
    assert.equal(resB.status, 201);
    orgBToken = resB.body.token;
  });

  it('creates an event as Org A and enforces server-side isolation against Org B', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Cloud Summit 2027',
        description: 'Annual cloud architecture event',
        category: 'Conference',
        date: new Date(Date.now() + 7 * 86400000).toISOString(),
        startTime: '10:00 AM',
        endTime: '04:00 PM',
        mode: 'offline',
        venue: 'Tech Park Auditorium',
        maxRegistrations: 5,
        ticketCategories: [
          { name: 'General', description: 'Free entry', capacity: 2 },
        ],
      });

    assert.equal(createRes.status, 201);
    eventId = createRes.body.event._id;
    eventSlug = createRes.body.event.slug;
    ticketId = createRes.body.ticketCategories[0]._id;
    assert.equal(eventSlug, 'cloud-summit-2027');

    // Org B must NOT access Org A's event
    const forbiddenGet = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    assert.equal(forbiddenGet.status, 404);

    const forbiddenDelete = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    assert.equal(forbiddenDelete.status, 404);
  });

  it('updates landing page builder, dynamic form fields, and publishes the event', async () => {
    const lpRes = await request(app)
      .put(`/api/events/${eventId}/landing-page`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        template: 'vibrant-fest',
        heroHeading: 'Cloud Summit 2027 Live',
        highlights: ['Free Pass', 'Workshops'],
        theme: { primaryColor: '#7c3aed', fontFamily: 'Poppins' },
      });
    assert.equal(lpRes.status, 200);
    assert.equal(lpRes.body.landingPage.template, 'vibrant-fest');

    const formRes = await request(app)
      .put(`/api/events/${eventId}/form-fields`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        formFields: [
          {
            id: 'f1',
            key: 'full_name',
            label: 'Full Name',
            type: 'short_text',
            required: true,
            order: 0,
          },
          {
            id: 'f2',
            key: 'email',
            label: 'Email Address',
            type: 'email',
            required: true,
            order: 1,
          },
          {
            id: 'f3',
            key: 'role',
            label: 'Role',
            type: 'dropdown',
            required: true,
            options: ['Student', 'Developer'],
            order: 2,
          },
        ],
      });
    assert.equal(formRes.status, 200);
    assert.equal(formRes.body.formFields.length, 3);

    // Unpublished event is hidden from public
    const hiddenRes = await request(app).get(`/api/public/events/${eventSlug}`);
    assert.equal(hiddenRes.status, 404);

    const pubRes = await request(app)
      .patch(`/api/events/${eventId}/status`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ status: 'published' });
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.event.status, 'published');
  });

  it('validates dynamic fields, enforces capacity, generates QR ticket & CSV export', async () => {
    // Invalid submission (missing required role, bad email)
    const badReg = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({
        ticketCategoryId: ticketId,
        answers: { full_name: 'Neha', email: 'not-an-email' },
      });
    assert.equal(badReg.status, 400);
    assert.ok(badReg.body.errors.email);
    assert.ok(badReg.body.errors.role);

    // Registration 1
    const reg1 = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({
        ticketCategoryId: ticketId,
        answers: { full_name: 'Neha Rao', email: 'neha@example.com', role: 'Developer' },
      });
    assert.equal(reg1.status, 201);
    assert.ok(reg1.body.qrDataUrl.startsWith('data:image/png;base64,'));
    registrationId = reg1.body.registration.registrationId;

    // Registration 2 (fills capacity = 2)
    const reg2 = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({
        ticketCategoryId: ticketId,
        answers: { full_name: 'Arjun Sen', email: 'arjun@example.com', role: 'Student' },
      });
    assert.equal(reg2.status, 201);

    // Registration 3 should be blocked (capacity full)
    const reg3 = await request(app)
      .post(`/api/public/events/${eventSlug}/register`)
      .send({
        ticketCategoryId: ticketId,
        answers: { full_name: 'Extra User', email: 'extra@example.com', role: 'Student' },
      });
    assert.equal(reg3.status, 400);

    // Ticket lookup
    const ticketLookup = await request(app).get(`/api/public/registrations/${registrationId}/ticket`);
    assert.equal(ticketLookup.status, 200);
    assert.equal(ticketLookup.body.registration.participantName, 'Neha Rao');

    // CSV export by Org A
    const csvRes = await request(app)
      .get(`/api/events/${eventId}/registrations/export`)
      .set('Authorization', `Bearer ${orgAToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.text, /Neha Rao/);
    assert.match(csvRes.text, /Arjun Sen/);
  });

  it('supports platform admin takedown and organization deactivation', async () => {
    const loginRes = await request(app).post('/api/admin/login').send({
      email: 'admin@test.local',
      password: 'AdminPass123',
    });
    assert.equal(loginRes.status, 200);
    adminToken = loginRes.body.token;

    const overviewRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.stats.totalRegistrations, 2);

    // Takedown event
    const tdRes = await request(app)
      .patch(`/api/admin/events/${eventId}/takedown`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isTakenDown: true, reason: 'Policy violation' });
    assert.equal(tdRes.status, 200);

    const publicAfterTd = await request(app).get(`/api/public/events/${eventSlug}`);
    assert.equal(publicAfterTd.status, 404);

    // Deactivate Org A
    const deactRes = await request(app)
      .patch(`/api/admin/organizations/${orgAId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(deactRes.status, 200);

    const orgDashAfterDeact = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${orgAToken}`);
    assert.equal(orgDashAfterDeact.status, 403);
  });
});
