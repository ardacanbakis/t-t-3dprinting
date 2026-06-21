// Public API consumed by the frontend (T&T Printing.dc.html).
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db.js';
import { serializeProduct, serializeGallery, serializeReview } from '../lib/serialize.js';
import { recomputeProductRating } from '../lib/ratings.js';
import { saveImage } from '../lib/storage.js';
import { notifyShop } from '../lib/email.js';
import { getPaymentProvider } from '../payments/index.js';
import { config } from '../config.js';

export async function publicRoutes(app: FastifyInstance) {
  // GET /api/products?category=&featured=  -> active products
  app.get('/api/products', async (req) => {
    const q = req.query as { category?: string; featured?: string };
    const where: any = { active: true };
    if (q.category && q.category !== 'all') where.cat = q.category;
    if (q.featured === 'true' || q.featured === '1') where.featured = true;
    const products = await prisma.product.findMany({
      where,
      // Include approved reviews — the frontend reads product.reviews directly
      // from this list (homepage testimonials + product detail page).
      include: { images: true, reviews: { where: { approved: true }, orderBy: { createdAt: 'desc' } } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return products.map((p) => serializeProduct(p, { reviews: true }));
  });

  // GET /api/products/:id -> product + approved reviews + related
  app.get('/api/products/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const product = await prisma.product.findFirst({
      where: { id, active: true },
      include: { images: true, reviews: { where: { approved: true }, orderBy: { createdAt: 'desc' } } },
    });
    if (!product) return reply.code(404).send({ error: 'Not found' });

    const related = await prisma.product.findMany({
      where: { active: true, cat: product.cat, id: { not: product.id } },
      include: { images: true },
      take: 4,
    });

    const out = serializeProduct(product, { reviews: true });
    out.related = related.map((p) => serializeProduct(p));
    return out;
  });

  // GET /api/gallery -> ordered gallery items
  app.get('/api/gallery', async () => {
    const items = await prisma.galleryItem.findMany({ orderBy: { order: 'asc' } });
    return items.map(serializeGallery);
  });

  // POST /api/products/:id/reviews -> submit review (lands unapproved)
  app.post('/api/products/:id/reviews', async (req, reply) => {
    const { id } = req.params as { id: string };
    const schema = z.object({
      name: z.string().min(1).max(120),
      rating: z.number().int().min(1).max(5),
      text: z.object({ tr: z.string().min(1), en: z.string().min(1) }),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) return reply.code(404).send({ error: 'Not found' });

    const review = await prisma.review.create({
      data: {
        productId: id,
        name: parsed.data.name,
        rating: parsed.data.rating,
        textTr: parsed.data.text.tr,
        textEn: parsed.data.text.en,
        approved: false,
      },
    });
    return reply.code(201).send({ ok: true, review: serializeReview(review) });
  });

  // POST /api/custom-orders -> multipart, with optional reference image
  app.post('/api/custom-orders', async (req, reply) => {
    const fields: Record<string, string> = {};
    let referenceImageUrl: string | null = null;

    if (req.isMultipart()) {
      for await (const part of req.parts()) {
        if (part.type === 'file') {
          const buf = await part.toBuffer();
          if (buf.length) {
            const stored = await saveImage(buf, part.filename || 'reference', part.mimetype);
            referenceImageUrl = stored.url;
          }
        } else {
          fields[part.fieldname] = String(part.value);
        }
      }
    } else {
      Object.assign(fields, req.body as Record<string, string>);
    }

    const schema = z.object({
      name: z.string().min(1),
      email: z.string().email(),
      ideaDescription: z.string().min(1),
      quantity: z.coerce.number().int().min(1).default(1),
      deadline: z.string().optional().nullable(),
      budget: z.string().optional().nullable(),
    });
    const parsed = schema.safeParse(fields);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    const created = await prisma.customOrderRequest.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        ideaDescription: parsed.data.ideaDescription,
        quantity: parsed.data.quantity,
        deadline: parsed.data.deadline || null,
        budget: parsed.data.budget || null,
        referenceImageUrl,
      },
    });

    await notifyShop(
      'Yeni özel sipariş talebi / New custom order request',
      `İsim: ${created.name}\nE-posta: ${created.email}\nAdet: ${created.quantity}\nTeslim: ${
        created.deadline || '-'
      }\nBütçe: ${created.budget || '-'}\n\n${created.ideaDescription}`,
    );

    return reply.code(201).send({ ok: true, id: created.id });
  });

  // POST /api/orders -> create order + init payment, return { id, paymentUrl }
  app.post('/api/orders', async (req, reply) => {
    const schema = z.object({
      lineItems: z
        .array(z.object({ productId: z.string(), qty: z.number().int().min(1) }))
        .min(1),
      subtotal: z.number().int().optional(),
      customer: z
        .object({ name: z.string().optional(), email: z.string().email().optional() })
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });

    // Build trusted line items + subtotal from the DB (never trust client prices).
    const ids = parsed.data.lineItems.map((l) => l.productId);
    const products = await prisma.product.findMany({ where: { id: { in: ids }, active: true } });
    const byId = new Map(products.map((p) => [p.id, p]));

    const lineItems = parsed.data.lineItems.map((l) => {
      const p = byId.get(l.productId);
      if (!p) throw new Error(`Unknown product ${l.productId}`);
      return { productId: p.id, nameSnapshot: p.nameTr, priceSnapshot: p.price, qty: l.qty };
    });
    const subtotal = lineItems.reduce((s, l) => s + l.priceSnapshot * l.qty, 0);

    const order = await prisma.order.create({
      data: {
        lineItems,
        subtotal,
        customerName: parsed.data.customer?.name || null,
        customerEmail: parsed.data.customer?.email || null,
        status: 'pending',
      },
    });

    const provider = getPaymentProvider();
    try {
      const payment = await provider.createPayment({
        orderId: order.id,
        subtotal,
        lineItems: lineItems.map((l) => ({
          productId: l.productId,
          name: l.nameSnapshot,
          price: l.priceSnapshot,
          qty: l.qty,
        })),
        customer: { name: order.customerName || undefined, email: order.customerEmail || undefined },
        callbackUrl: `${config.publicUrl}/api/payments/callback`,
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { iyzicoToken: payment.token || null, paymentUrl: payment.paymentUrl },
      });
      return reply.code(201).send({ id: order.id, paymentUrl: payment.paymentUrl });
    } catch (e) {
      app.log.error(e);
      return reply.code(502).send({ error: 'Payment initialisation failed' });
    }
  });

  // Mock checkout page used only by the StubProvider (no iyzico keys).
  app.get('/api/orders/:id/mock-pay', async (req, reply) => {
    const { id } = req.params as { id: string };
    const { token } = req.query as { token?: string };
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) return reply.code(404).send('Order not found');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Mock Checkout</title>
<style>body{font-family:system-ui;max-width:480px;margin:60px auto;padding:24px;border:1px solid #eee;border-radius:12px}button{padding:12px 20px;font-size:16px;border:0;border-radius:8px;background:#111;color:#fff;cursor:pointer}</style>
</head><body>
<h2>Mock Checkout (no iyzico keys configured)</h2>
<p>Order <code>${id}</code> — subtotal <strong>${order.subtotal} TRY</strong></p>
<form method="POST" action="/api/payments/callback">
  <input type="hidden" name="token" value="${token || ''}">
  <button type="submit">Pay now (simulate success)</button>
</form>
</body></html>`;
    return reply.type('text/html').send(html);
  });

  // iyzico callback/webhook — verifies payment and marks the order paid.
  const handleCallback = async (req: any, reply: any) => {
    const token = (req.body?.token || req.query?.token) as string | undefined;
    if (!token) return reply.code(400).send('Missing token');

    const order = await prisma.order.findFirst({ where: { iyzicoToken: token } });
    if (!order) return reply.code(404).send('Order not found');

    const provider = getPaymentProvider();
    const result = await provider.verifyPayment(token);
    if (result.paid && order.status === 'pending') {
      await prisma.order.update({
        where: { id: order.id },
        data: { status: 'paid', iyzicoPaymentId: result.paymentId || null },
      });
    }

    // Redirect the buyer back to the shop with a status flag.
    const target = `${config.corsOrigin === '*' ? config.publicUrl : config.corsOrigin}/?order=${order.id}&status=${
      result.paid ? 'paid' : 'failed'
    }`;
    return reply.redirect(302, target);
  };

  app.post('/api/payments/callback', handleCallback);
  app.get('/api/payments/callback', handleCallback);
}
