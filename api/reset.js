const { connectToDatabase } = require('./db');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const db = await connectToDatabase();
    
    // Drop or delete many from all collections
    await db.collection('transactions').deleteMany({});
    await db.collection('budgets').deleteMany({});
    await db.collection('categories').deleteMany({});

    return res.status(200).json({ message: 'All database collections reset successfully.' });
  } catch (error) {
    console.error('Serverless API Error (reset):', error);
    return res.status(500).json({ error: error.message });
  }
};
