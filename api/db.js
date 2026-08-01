const { MongoClient } = require('mongodb');

let cachedClient = null;
let cachedDb = null;

async function connectToDatabase() {
  if (cachedDb) {
    return cachedDb;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable. Please configure this in Vercel settings.');
  }

  const client = new MongoClient(uri);
  await client.connect();
  
  const db = client.db('pettycash');
  
  cachedClient = client;
  cachedDb = db;
  return db;
}

module.exports = { connectToDatabase };
