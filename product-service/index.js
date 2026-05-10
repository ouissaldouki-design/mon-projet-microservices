const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const authMiddleware = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3002;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://product-db:27017/product';

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: { title: 'Product Service API', version: '1.0.0' },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
      }
    },
    security: [{ bearerAuth: [] }]
  },
  apis: ['./index.js'],
};
const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('Product Service connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  price: { type: Number, required: true },
  stock: { type: Number, default: 0 },
  ownerId: { type: String }
});
const Product = mongoose.model('Product', productSchema);

/**
 * @swagger
 * /products:
 *   get:
 *     summary: Get all products
 *     responses:
 *       200:
 *         description: List of products
 */
app.get('/products', async (req, res, next) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /products:
 *   post:
 *     summary: Create a new product (secured)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *               stock:
 *                 type: number
 *     responses:
 *       201:
 *         description: Product created
 */
app.post('/products', authMiddleware, async (req, res, next) => {
  try {
    const { name, price, stock } = req.body;
    let description = "Description par défaut.";
    
    try {
        const prompt = encodeURIComponent(`Génère une courte description très vendeuse en une phrase pour un produit nommé: ${name}`);
        const response = await fetch(`https://text.pollinations.ai/prompt/${prompt}`);
        if (response.ok) {
            description = await response.text();
        }
    } catch (aiError) {
        console.error("AI Generation failed, using default description.", aiError.message);
    }

    const ownerId = req.user.userId;
    const product = new Product({ name, description, price, stock, ownerId });
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /products/{id}:
 *   put:
 *     summary: Update a product (secured, owner only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               price:
 *                 type: number
 *     responses:
 *       200:
 *         description: Product updated
 *       403:
 *         description: Forbidden
 */
app.put('/products/:id', authMiddleware, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, price } = req.body;
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.ownerId !== req.user.userId) return res.status(403).json({ error: 'You are not the owner of this product' });
    
    product.name = name || product.name;
    product.price = price || product.price;
    await product.save();
    res.json(product);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /products/{id}:
 *   delete:
 *     summary: Delete a product (secured, owner only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Product deleted
 *       403:
 *         description: Forbidden
 */
app.delete('/products/:id', authMiddleware, async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    if (product.ownerId !== req.user.userId) return res.status(403).json({ error: 'You are not the owner of this product' });
    
    await Product.findByIdAndDelete(id);
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: { message: err.message || 'Internal Server Error', status: err.status || 500 }
  });
});

app.listen(PORT, () => console.log(`Product Service running on port ${PORT}`));
