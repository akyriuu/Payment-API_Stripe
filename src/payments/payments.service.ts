import { Injectable, NotFoundException } from '@nestjs/common';
import Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class PaymentsService {
  private readonly stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePaymentDto) {
    const payment = await this.prisma.payment.create({
      data: {
        amountCents: dto.amountCents,
        customerEmail: dto.customerEmail,
        description: dto.description,
        status: 'pending',
      },
    });

    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: dto.customerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'brl',
            unit_amount: dto.amountCents,
            product_data: {
              name: dto.description ?? `Pagamento ${payment.id}`,
            },
          },
        },
      ],

      success_url: process.env.SUCCESS_URL!,
      cancel_url: process.env.CANCEL_URL!,
      metadata: { paymentId: payment.id },
    });

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data: { stripeSessionid: session.id },
    });

    return {
      id: updated.id,
      status: updated.status,
      checkoutUrl: session.url,
    };
  }

  async findById(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  async markPaid(session: Stripe.Checkout.Session) {
    const paymentId = session.metadata?.paymentId;
    if (!paymentId) return;

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'paid',
        stripePaymentIntentId:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.payment_intent?.id,
      },
    });
  }

  async markCanceled(session: Stripe.Checkout.Session) {
    const paymentId = session.metadata?.paymentId;
    if (!paymentId) return;

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'canceled' },
    });
  }
}
