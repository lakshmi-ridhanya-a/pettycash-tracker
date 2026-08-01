const { connectToDatabase } = require('./db');

module.exports = async (req, res) => {
  // Set CORS headers for serverless response
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const db = await connectToDatabase();
    const collection = db.collection('transactions');

    if (req.method === 'GET') {
      const transactions = await collection.find({}).sort({ date: -1, id: -1 }).toArray();
      return res.status(200).json(transactions);
    } 
    
    else if (req.method === 'POST') {
      const tx = req.body;
      if (!tx || !tx.type || isNaN(tx.amount) || tx.amount <= 0 || !tx.category || !tx.date) {
        return res.status(400).json({ error: 'Missing or invalid fields.' });
      }

      // Upsert logic based on transaction id (Number)
      const txId = Number(tx.id);
      const doc = {
        id: txId,
        type: tx.type,
        amount: Number(tx.amount),
        category: tx.category,
        date: tx.date,
        description: tx.description || ''
      };

      await collection.updateOne(
        { id: txId },
        { $set: doc },
        { upsert: true }
      );

      return res.status(200).json({ message: 'Transaction saved successfully', id: txId });
    } 
    
    else if (req.method === 'DELETE') {
      // Expecting DELETE /api/transactions?id=123456
      const idStr = req.query.id || req.body.id;
      if (!idStr) {
        return res.status(400).json({ error: 'Missing transaction id.' });
      }

      const txId = Number(idStr);
      const result = await collection.deleteOne({ id: txId });
      
      return res.status(200).json({ message: 'Transaction deleted successfully', deletedCount: result.deletedCount });
    } 
    
    else {
      res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
      return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }
  } catch (error) {
    console.error('Serverless API Error (transactions):', error);
    return res.status(500).json({ error: error.message });
  }
};
