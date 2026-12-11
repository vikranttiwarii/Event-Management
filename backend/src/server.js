require('dotenv').config();
const { connectDatabase } = require('./config/db');
const { createApp } = require('./app');
const Admin = require('./models/Admin');

const PORT = Number(process.env.PORT || 5000);

async function ensureDefaultAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@eventcraft.local').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const exists = await Admin.findOne({ email });
  if (!exists) {
    const passwordHash = await Admin.hashPassword(password);
    await Admin.create({
      name: 'Platform Admin',
      email,
      passwordHash,
    });
    console.log(`Default admin ensured (${email})`);
  }
}

async function start() {
  try {
    await connectDatabase();
    console.log('Connected to MongoDB');
    await ensureDefaultAdmin();

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`EventCraft API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
