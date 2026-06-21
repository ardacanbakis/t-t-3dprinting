// Seeds the DB from the canonical seed arrays (mirrored from the frontend).
// Idempotent: upserts products/gallery by stable keys, preserving p1..p8 ids.
// Per-product reviews are seeded as APPROVED so ratings match the seed values.
import { prisma } from '../db.js';
import { seedProducts, seedGallery } from '../seed-data.js';

async function main() {
  console.log('Seeding products...');
  for (let i = 0; i < seedProducts.length; i++) {
    const p = seedProducts[i];
    const data = {
      cat: p.cat,
      price: p.price,
      rating: p.rating,
      reviewsN: p.reviewsN,
      material: p.material,
      colorsTr: p.colors.tr,
      colorsEn: p.colors.en,
      dims: p.dims,
      weight: p.weight,
      leadTr: p.lead.tr,
      leadEn: p.lead.en,
      nameTr: p.name.tr,
      nameEn: p.name.en,
      descTr: p.desc.tr,
      descEn: p.desc.en,
      featured: i < 4, // first four shown as featured on the home page
      active: true,
      order: i,
    };
    await prisma.product.upsert({ where: { id: p.id }, create: { id: p.id, ...data }, update: data });

    // Seed the per-product reviews once (skip if any already exist for it).
    const existing = await prisma.review.count({ where: { productId: p.id } });
    if (existing === 0) {
      for (const r of p.reviews) {
        await prisma.review.create({
          data: {
            productId: p.id,
            name: r.name,
            rating: r.rating,
            textTr: r.text.tr,
            textEn: r.text.en,
            approved: true,
          },
        });
      }
    }
  }

  console.log('Seeding gallery...');
  const galleryCount = await prisma.galleryItem.count();
  if (galleryCount === 0) {
    for (let i = 0; i < seedGallery.length; i++) {
      const g = seedGallery[i];
      await prisma.galleryItem.create({
        data: {
          tagTr: g.tag.tr,
          tagEn: g.tag.en,
          labelTr: g.label.tr,
          labelEn: g.label.en,
          ratio: g.ratio,
          imageUrl: '',
          order: i,
        },
      });
    }
  }

  // Optional: create the first admin from env vars if none exist yet.
  const adminCount = await prisma.admin.count();
  if (adminCount === 0 && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const { hashPassword } = await import('../lib/auth.js');
    await prisma.admin.create({
      data: {
        email: process.env.ADMIN_EMAIL.toLowerCase(),
        passwordHash: await hashPassword(process.env.ADMIN_PASSWORD),
        name: process.env.ADMIN_NAME || null,
      },
    });
    console.log(`Created first admin: ${process.env.ADMIN_EMAIL}`);
  }

  console.log('Seed complete.');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
