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
    const collection = db.collection('categories');

    if (req.method === 'GET') {
      const categories = await collection.find({}).toArray();
      return res.status(200).json(categories);
    } 
    
    else if (req.method === 'POST') {
      const { name, type } = req.body;
      if (!name || !type || (type !== 'income' && type !== 'expense')) {
        return res.status(400).json({ error: 'Invalid category name or type.' });
      }

      await collection.updateOne(
        { name: name },
        { $set: { name, type } },
        { upsert: true }
      );

      return res.status(200).json({ message: 'Category added successfully', name });
    } 
    
    else if (req.method === 'DELETE') {
      // Expecting DELETE /api/categories?name=Hobbies
      const name = req.query.name || req.body.name;
      if (!name) {
        return res.status(400).json({ error: 'Missing category name.' });
      }

      const result = await collection.deleteOne({ name: name });
      return res.status(200).json({ message: 'Category deleted successfully', deletedCount: result.deletedCount });
    } 
    
    else {
      res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
      return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }
  } catch (error) {
    console.error('Serverless API Error (categories):', error);
    return res.status(500).json({ error: error.message });
  }
};
