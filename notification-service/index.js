const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@rabbitmq:5672';

async function startConsumer() {
  try {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();
    
    const queue = 'orders_queue';
    await channel.assertQueue(queue);
    
    console.log(`Notification Service is listening on queue: ${queue}`);
    
    channel.consume(queue, (msg) => {
      if (msg !== null) {
        const orderInfo = JSON.parse(msg.content.toString());
        console.log(`[x] Received new order! Sending notification for Order ID: ${orderInfo._id}`);
        // Here you would implement email sending logic, etc.
        channel.ack(msg);
      }
    });
  } catch (error) {
    console.error('RabbitMQ connection error:', error);
    // Retry connection after 5 seconds
    setTimeout(startConsumer, 5000);
  }
}

startConsumer();
