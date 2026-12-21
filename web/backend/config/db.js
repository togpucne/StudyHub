import mongoose from 'mongoose';
import dns from 'dns';

export const connectDB = async () => {
  // Use Google + Cloudflare DNS to resolve Atlas SRV records correctly on Windows
  dns.setServers(['8.8.8.8', '1.1.1.1']);

  try {
    console.log('Connecting to MongoDB Atlas...');
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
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
