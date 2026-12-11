const nodemailer = require('nodemailer');

let cachedSandboxTransporter = null;

async function getTransporter() {
  if (process.env.SMTP_HOST) {
    return {
      mode: 'smtp',
      transporter: nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            }
          : undefined,
      }),
    };
  }

  // Fallback for local development / automated tests without external SMTP credentials
  if (process.env.NODE_ENV === 'test') {
    return {
      mode: 'sandbox',
      transporter: nodemailer.createTransport({ jsonTransport: true }),
    };
  }

  try {
    if (!cachedSandboxTransporter) {
      const testAccount = await nodemailer.createTestAccount();
      cachedSandboxTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }
    return { mode: 'sandbox', transporter: cachedSandboxTransporter };
  } catch {
    return {
      mode: 'sandbox',
      transporter: nodemailer.createTransport({ jsonTransport: true }),
    };
  }
}

async function sendRegistrationConfirmation({
  to,
  participantName,
  event,
  registrationId,
  ticketCategoryName,
  qrDataUrl,
}) {
  if (!to) {
    return { status: 'skipped', previewUrl: '' };
  }

  try {
    const { mode, transporter } = await getTransporter();
    const eventDate = new Date(event.date).toLocaleDateString('en-IN', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    const fromAddress = process.env.SMTP_FROM || '"EventCraft" <noreply@eventcraft.local>';
    const html = `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #4f46e5; margin-top: 0;">Registration Confirmed!</h2>
        <p>Hi <strong>${participantName}</strong>,</p>
        <p>You are officially registered for <strong>${event.name}</strong>.</p>
        <div style="background: #f8fafc; padding: 16px; border-radius: 8px; margin: 16px 0;">
          <p style="margin: 4px 0;"><strong>Registration ID:</strong> ${registrationId}</p>
          <p style="margin: 4px 0;"><strong>Ticket Category:</strong> ${ticketCategoryName}</p>
          <p style="margin: 4px 0;"><strong>Date & Time:</strong> ${eventDate} (${event.startTime} - ${event.endTime})</p>
          <p style="margin: 4px 0;"><strong>Venue / Mode:</strong> ${event.venue} (${event.mode})</p>
        </div>
        ${
          qrDataUrl
            ? `<div style="text-align: center; margin: 20px 0;">
                 <p style="font-size: 13px; color: #64748b;">Present this QR pass at check-in:</p>
                 <img src="${qrDataUrl}" alt="Ticket QR Code" style="width: 160px; height: 160px;" />
               </div>`
            : ''
        }
        <p style="font-size: 13px; color: #64748b;">Questions? Contact ${event.contactEmail || 'the organizer'}.</p>
      </div>
    `;

    const info = await transporter.sendMail({
      from: fromAddress,
      to,
      subject: `Registration Confirmed: ${event.name} [${registrationId}]`,
      html,
    });

    const previewUrl = nodemailer.getTestMessageUrl(info) || '';
    return {
      status: mode === 'smtp' ? 'sent' : 'sandbox',
      previewUrl,
    };
  } catch (err) {
    return {
      status: 'failed',
      previewUrl: '',
      error: err.message,
    };
  }
}

module.exports = { sendRegistrationConfirmation };
