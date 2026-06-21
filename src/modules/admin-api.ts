// Admin CMS API — all routes behind requireAdmin.
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAdmin } from '../lib/auth.js';
import { saveImage } from '../lib/storage.js';
import { serializeProduct, serializeGallery, serializeReview, absoluteUrl } from '../lib/serialize.js';
import { recomputeProductRating } from '../lib/ratings.js';

const bilingual = z.object({ tr: z.string(), en: z.string() });

const productInput = z.object({
  id: z.string().min(1).optional(),
  cat: z.enum(['functional', 'decor', 'tabletop', 'custom']),
  price: z.coerce.number().int().min(0),
  material: z.string().default(''),
  colors: bilingual,
  dims: z.string().default(''),
  weight: z.string().default(''),
  lead: bilingual,
  name: bilingual,
  desc: bilingual,
  featured: z.coerce.boolean().default(false),
  active: z.coerce.boolean().default(true),
});

function toProductData(d: z.infer<typeof productInput>) {
  return {
    cat: d.cat,
    price: d.price,
    material: d.material,
    colorsTr: d.colors.tr,
    colorsEn: d.colors.en,
    dims: d.dims,
    weight: d.weight,
    leadTr: d.lead.tr,
    leadEn: d.lead.en,
    nameTr: d.name.tr,
    nameEn: d.name.en,
    descTr: d.desc.tr,
    descEn: d.desc.en,
    featured: d.featured,
    active: d.active,
  };
}

export async function adminApiRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireAdmin);

  // ---- Products ----------------------------------------------------------
  app.get('/admin/api/products', async () => {
    const products = await prisma.product.findMany({
      include: { images: true, _count: { select: { reviews: true } } },
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });
    return products.map((p) => serializeProduct(p));
  });

  app.get('/admin/api/products/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const p = await prisma.product.findUnique({
      where: { id },
      include: { images: true, reviews: { orderBy: { createdAt: 'desc' } } },
    });
    if (!p) return reply.code(404).send({ error: 'Not found' });
    return serializeProduct(p, { reviews: true });
  });

  app.post('/admin/api/products', async (req, reply) => {
    const parsed = productInput.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const max = await prisma.product.aggregate({ _max: { order: true } });
    const data: any = { ...toProductData(parsed.data), order: (max._max.order ?? 0) + 1 };
    if (parsed.data.id) data.id = parsed.data.id;
    const created = await prisma.product.create({ data, include: { images: true } });
    return reply.code(201).send(serializeProduct(created));
  });

  app.put('/admin/api/products/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = productInput.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const updated = await prisma.product.update({
      where: { id },
      data: toProductData(parsed.data),
      include: { images: true },
    });
    return serializeProduct(updated);
  });

  app.delete('/admin/api/products/:id', async (req) => {
    const { id } = req.params as { id: string };
    await prisma.product.delete({ where: { id } });
    return { ok: true };
  });

  // Reorder products by an ordered list of ids.
  app.post('/admin/api/products/reorder', async (req, reply) => {
    const parsed = z.object({ ids: z.array(z.string()) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid input' });
    await prisma.$transaction(
      parsed.data.ids.map((id, i) =>
        prisma.product.update({ where: { id }, data: { order: i } }),
      ),
    );
    return { ok: true };
  });

  // Upload one or more images to a product (multipart). Returns the images.
  app.post('/admin/api/products/:id/images', async (req, reply) => {
    const { id } = req.params as { id: string };
    const product = await prisma.product.findUnique({ where: { id }, include: { images: true } });
    if (!product) return reply.code(404).send({ error: 'Not found' });
    if (!req.isMultipart()) return reply.code(400).send({ error: 'Expected multipart' });

    let order = product.images.length;
    const created = [];
    for await (const part of req.parts()) {
      if (part.type === 'file') {
        const buf = await part.toBuffer();
        if (!buf.length) continue;
        const stored = await saveImage(buf, part.filename || 'image', part.mimetype);
        const img = await prisma.productImage.create({
          data: { productId: id, url: stored.url, order: order++ },
        });
        created.push({ id: img.id, url: absoluteUrl(img.url), order: img.order });
      }
    }
    return reply.code(201).send({ images: created });
  });

  app.delete('/admin/api/products/:id/images/:imageId', async (req) => {
    const { imageId } = req.params as { imageId: string };
    await prisma.productImage.delete({ where: { id: imageId } });
    return { ok: true };
  });

  // Reorder a product's images by ordered image-id list.
  app.post('/admin/api/products/:id/images/reorder', async (req, reply) => {
    const parsed = z.object({ ids: z.array(z.string()) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid input' });
    await prisma.$transaction(
      parsed.data.ids.map((imgId, i) =>
        prisma.productImage.update({ where: { id: imgId }, data: { order: i } }),
      ),
    );
    return { ok: true };
  });

  // ---- Gallery -----------------------------------------------------------
  const galleryInput = z.object({
    tag: bilingual,
    label: bilingual,
    ratio: z.string().default('1/1'),
    imageUrl: z.string().optional(),
  });

  app.get('/admin/api/gallery', async () => {
    const items = await prisma.galleryItem.findMany({ orderBy: { order: 'asc' } });
    return items.map(serializeGallery);
  });

  app.post('/admin/api/gallery', async (req, reply) => {
    const parsed = galleryInput.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const max = await prisma.galleryItem.aggregate({ _max: { order: true } });
    const created = await prisma.galleryItem.create({
      data: {
        tagTr: parsed.data.tag.tr,
        tagEn: parsed.data.tag.en,
        labelTr: parsed.data.label.tr,
        labelEn: parsed.data.label.en,
        ratio: parsed.data.ratio,
        imageUrl: parsed.data.imageUrl || '',
        order: (max._max.order ?? 0) + 1,
      },
    });
    return reply.code(201).send(serializeGallery(created));
  });

  app.put('/admin/api/gallery/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = galleryInput.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const updated = await prisma.galleryItem.update({
      where: { id },
      data: {
        tagTr: parsed.data.tag.tr,
        tagEn: parsed.data.tag.en,
        labelTr: parsed.data.label.tr,
        labelEn: parsed.data.label.en,
        ratio: parsed.data.ratio,
        ...(parsed.data.imageUrl !== undefined ? { imageUrl: parsed.data.imageUrl } : {}),
      },
    });
    return serializeGallery(updated);
  });

  app.delete('/admin/api/gallery/:id', async (req) => {
    const { id } = req.params as { id: string };
    await prisma.galleryItem.delete({ where: { id } });
    return { ok: true };
  });

  app.post('/admin/api/gallery/reorder', async (req, reply) => {
    const parsed = z.object({ ids: z.array(z.string()) }).safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid input' });
    await prisma.$transaction(
      parsed.data.ids.map((id, i) =>
        prisma.galleryItem.update({ where: { id }, data: { order: i } }),
      ),
    );
    return { ok: true };
  });

  // Upload a single gallery image, returns its url.
  app.post('/admin/api/gallery/upload', async (req, reply) => {
    if (!req.isMultipart()) return reply.code(400).send({ error: 'Expected multipart' });
    const file = await req.file();
    if (!file) return reply.code(400).send({ error: 'No file' });
    const buf = await file.toBuffer();
    const stored = await saveImage(buf, file.filename || 'image', file.mimetype);
    return { url: absoluteUrl(stored.url), storedUrl: stored.url };
  });

  // ---- Reviews (moderation) ---------------------------------------------
  app.get('/admin/api/reviews', async (req) => {
    const { status } = req.query as { status?: string };
    const where: any = {};
    if (status === 'pending') where.approved = false;
    if (status === 'approved') where.approved = true;
    const reviews = await prisma.review.findMany({
      where,
      include: { product: { select: { id: true, nameTr: true, nameEn: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return reviews.map((r) => ({
      ...serializeReview(r),
      productId: r.productId,
      product: { id: r.product.id, name: { tr: r.product.nameTr, en: r.product.nameEn } },
    }));
  });

  app.post('/admin/api/reviews/:id/approve', async (req) => {
    const { id } = req.params as { id: string };
    const r = await prisma.review.update({ where: { id }, data: { approved: true } });
    await recomputeProductRating(r.productId);
    return { ok: true };
  });

  app.post('/admin/api/reviews/:id/reject', async (req) => {
    const { id } = req.params as { id: string };
    const r = await prisma.review.findUnique({ where: { id } });
    await prisma.review.delete({ where: { id } });
    if (r) await recomputeProductRating(r.productId);
    return { ok: true };
  });

  // ---- Custom orders (inbox + pipeline) ---------------------------------
  app.get('/admin/api/custom-orders', async () => {
    const items = await prisma.customOrderRequest.findMany({ orderBy: { createdAt: 'desc' } });
    return items.map((c) => ({ ...c, referenceImageUrl: c.referenceImageUrl ? absoluteUrl(c.referenceImageUrl) : null }));
  });

  app.post('/admin/api/custom-orders/:id/status', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ status: z.enum(['new', 'in_review', 'quoted', 'accepted', 'declined', 'done']) })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid status' });
    await prisma.customOrderRequest.update({ where: { id }, data: { status: parsed.data.status } });
    return { ok: true };
  });

  // ---- Orders ------------------------------------------------------------
  app.get('/admin/api/orders', async () => {
    return prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
  });

  app.post('/admin/api/orders/:id/status', async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ status: z.enum(['pending', 'paid', 'shipped', 'cancelled']) })
      .safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid status' });
    await prisma.order.update({ where: { id }, data: { status: parsed.data.status } });
    return { ok: true };
  });
}
