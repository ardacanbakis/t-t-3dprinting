import { prisma } from '../db.js';

// Recompute a product's derived rating + reviewsN from APPROVED reviews.
export async function recomputeProductRating(productId: string) {
  const approved = await prisma.review.findMany({
    where: { productId, approved: true },
    select: { rating: true },
  });
  const reviewsN = approved.length;
  const rating =
    reviewsN === 0 ? 0 : approved.reduce((s, r) => s + r.rating, 0) / reviewsN;
  await prisma.product.update({
    where: { id: productId },
    // Round to 1 decimal to match the simple rating display.
    data: { reviewsN, rating: Math.round(rating * 10) / 10 },
  });
}
