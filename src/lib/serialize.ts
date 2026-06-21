// Transform Prisma rows into the exact shapes the frontend expects
// (bilingual fields as { tr, en }), mirroring the seed arrays.
import { config } from '../config.js';

type ProductRow = any;
type GalleryRow = any;
type ReviewRow = any;

// Resolve a stored image URL (may be relative /uploads/.. ) to an absolute URL.
export function absoluteUrl(url: string): string {
  if (!url) return url;
  if (/^https?:\/\//i.test(url)) return url;
  return config.publicUrl + (url.startsWith('/') ? url : '/' + url);
}

export function serializeProduct(p: ProductRow, opts: { reviews?: boolean } = {}) {
  const out: any = {
    id: p.id,
    cat: p.cat,
    price: p.price,
    rating: p.rating,
    reviewsN: p.reviewsN,
    material: p.material,
    colors: { tr: p.colorsTr, en: p.colorsEn },
    dims: p.dims,
    weight: p.weight,
    lead: { tr: p.leadTr, en: p.leadEn },
    name: { tr: p.nameTr, en: p.nameEn },
    desc: { tr: p.descTr, en: p.descEn },
    featured: p.featured,
    active: p.active,
    images: (p.images || [])
      .slice()
      .sort((a: any, b: any) => a.order - b.order)
      .map((img: any) => ({ id: img.id, url: absoluteUrl(img.url), order: img.order })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
  if (opts.reviews) {
    out.reviews = (p.reviews || []).map(serializeReview);
  }
  return out;
}

export function serializeReview(r: ReviewRow) {
  return {
    id: r.id,
    name: r.name,
    rating: r.rating,
    text: { tr: r.textTr, en: r.textEn },
    approved: r.approved,
    createdAt: r.createdAt,
  };
}

export function serializeGallery(g: GalleryRow) {
  return {
    id: g.id,
    tag: { tr: g.tagTr, en: g.tagEn },
    label: { tr: g.labelTr, en: g.labelEn },
    image: { url: absoluteUrl(g.imageUrl) },
    ratio: g.ratio,
    order: g.order,
  };
}
