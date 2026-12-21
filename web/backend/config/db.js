import mongoose from 'mongoose';
import dns from 'dns';

export const connectDB = async () => {
  // Use Google + Cloudflare DNS to resolve Atlas SRV records correctly on Windows
  if (process.platform === 'win32') {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MongoDB connection failed: MONGODB_URI (or MONGO_URI) is not configured');
    process.exit(1);
  }

  try {
    console.log('Connecting to MongoDB Atlas...');
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000
    });
    console.log(`MongoDB Atlas Connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
      console.error('⚠️ MongoDB runtime connection warning:', err?.message || err);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected from Atlas. Mongoose will attempt to reconnect...');
    });
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    console.error('Make sure your IP is whitelisted in Atlas → Network Access → Add 0.0.0.0/0');
    process.exit(1);
  }
};
