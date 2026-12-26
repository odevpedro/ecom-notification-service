const amqp = require('amqplib');
const NotificationConsumer = require('./notification.consumer');
jest.mock('amqplib');
jest.mock('../services/email.service');

test('acknowledges a handled event and rejects invalid JSON without immediate requeue', async () => {
  const channel = { assertExchange: jest.fn(), assertQueue: jest.fn(), bindQueue: jest.fn(),
    consume: jest.fn(), ack: jest.fn(), nack: jest.fn() };
  amqp.connect.mockResolvedValue({ createChannel: async () => channel, on: jest.fn() });
  const old = process.env.RABBITMQ_URL;
  process.env.RABBITMQ_URL = 'amqp://localhost';
  try {
    const consumer = new NotificationConsumer();
    const handle = jest.spyOn(consumer, 'handleEvent').mockResolvedValue();
    await consumer.start();
    const consume = channel.consume.mock.calls[0][1];
    const good = { content: Buffer.from('{"orderId":"123"}') };
    const bad = { content: Buffer.from('{') };
    await consume(good);
    await consume(bad);
    expect(handle).toHaveBeenCalledTimes(1);
    expect(channel.ack).toHaveBeenCalledTimes(1);
    expect(channel.ack).toHaveBeenCalledWith(good);
    expect(channel.nack).toHaveBeenCalledTimes(1);
    expect(channel.nack).toHaveBeenCalledWith(bad, false, false);
  } finally {
    if (old === undefined) delete process.env.RABBITMQ_URL;
    else process.env.RABBITMQ_URL = old;
    jest.restoreAllMocks();
  }
});
