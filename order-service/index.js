const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const amqp = require('amqplib');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');
const authMiddleware = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3003;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://order-db:27017/order';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672';

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: { title: 'Order Service API', version: '1.0.0' },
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
  .then(() => console.log('Order Service connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

const orderSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  productId: { type: String, required: true },
  quantity: { type: Number, required: true },
  status: { type: String, default: 'PENDING' }
});
const Order = mongoose.model('Order', orderSchema);

// RabbitMQ connection
let channel;
async function connectRabbitMQ() {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    await channel.assertQueue('orders_queue');
    console.log('Order Service connected to RabbitMQ');
  } catch (error) {
    console.error('RabbitMQ connection error:', error);
    setTimeout(connectRabbitMQ, 5000);
  }
}
connectRabbitMQ();

/**
 * @swagger
 * /orders:
 *   post:
 *     summary: Place a new order (secured)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               productId:
 *                 type: string
 *               quantity:
 *                 type: number
 *     responses:
 *       201:
 *         description: Order created
 */
app.post('/orders', authMiddleware, async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const userId = req.user.userId; // Extracted from JWT by authMiddleware

    const order = new Order({ userId, productId, quantity });
    await order.save();
    
    if (channel) {
      channel.sendToQueue('orders_queue', Buffer.from(JSON.stringify(order)));
    }
    
    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /orders:
 *   get:
 *     summary: Get all orders (secured)
 *     responses:
 *       200:
 *         description: List of orders
 */
app.get('/orders', authMiddleware, async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user.userId });
    res.json(orders);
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

app.listen(PORT, () => console.log(`Order Service running on port ${PORT}`));
