const dotenv = require('dotenv');
const { connectDB } = require('./config/db');
const seedDemoData = require('./utils/seedDemo');

dotenv.config();

const run = async () => {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is required in server/.env');
    process.exit(1);
  }
  try {
    await connectDB({ autoSeed: false });
    const res = await seedDemoData();
    console.log(res);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
};

run();
