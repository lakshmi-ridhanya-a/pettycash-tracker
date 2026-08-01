const { connectToDatabase } = require('./db');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const db = await connectToDatabase();
    const collection = db.collection('balances');

    if (req.method === 'GET') {
      const rows = await collection.find({}).toArray();
      // Map [{month: '2026-08', amount: 5000}] to {'2026-08': 5000}
      const balancesMap = {};
      rows.forEach(row => {
        balancesMap[row.month] = row.amount;
      });
      return res.status(200).json(balancesMap);
    } 
    
    else if (req.method === 'POST') {
      const { month, amount } = req.body;
      if (!month || isNaN(amount) || amount < 0) {
        return res.status(400).json({ error: 'Invalid month or amount value.' });
      }

      await collection.updateOne(
        { month: month },
        { $set: { month, amount: Number(amount) } },
        { upsert: true }
      );

      return res.status(200).json({ message: 'Opening balance saved successfully', month, amount });
    } 
    
    else if (req.method === 'DELETE') {
      // Expecting DELETE /api/balances?month=2026-08
      const month = req.query.month || req.body.month;
      if (!month) {
        return res.status(400).json({ error: 'Missing month parameter.' });
      }

      const result = await collection.deleteOne({ month: month });
      return res.status(200).json({ message: 'Opening balance deleted successfully', deletedCount: result.deletedCount });
    } 
    
    else {
      res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
      return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }
  } catch (error) {
    console.error('Serverless API Error (balances):', error);
    return res.status(500).json({ error: error.message });
  }
};
