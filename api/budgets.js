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
    const collection = db.collection('budgets');

    if (req.method === 'GET') {
      const rows = await collection.find({}).toArray();
      // Map [{category: 'Food', limit_amount: 500}] to {Food: 500} to match frontend state model
      const budgetMap = {};
      rows.forEach(row => {
        budgetMap[row.category] = row.limit_amount;
      });
      return res.status(200).json(budgetMap);
    } 
    
    else if (req.method === 'POST') {
      const { category, limit_amount } = req.body;
      if (!category || isNaN(limit_amount) || limit_amount <= 0) {
        return res.status(400).json({ error: 'Invalid category or budget amount.' });
      }

      await collection.updateOne(
        { category: category },
        { $set: { category, limit_amount: Number(limit_amount) } },
        { upsert: true }
      );

      return res.status(200).json({ message: 'Budget saved successfully', category });
    } 
    
    else if (req.method === 'DELETE') {
      // Expecting DELETE /api/budgets?category=Food
      const category = req.query.category || req.body.category;
      if (!category) {
        return res.status(400).json({ error: 'Missing budget category name.' });
      }

      const result = await collection.deleteOne({ category: category });
      return res.status(200).json({ message: 'Budget deleted successfully', deletedCount: result.deletedCount });
    } 
    
    else {
      res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
      return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }
  } catch (error) {
    console.error('Serverless API Error (budgets):', error);
    return res.status(500).json({ error: error.message });
  }
};
