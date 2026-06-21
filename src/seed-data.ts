// Canonical seed data — mirrored EXACTLY from "T&T Printing.dc.html"
// (class Component: seedProducts / seedGallery). Keep shapes in sync with the
// API responses consumed by the frontend.

export interface SeedReview {
  name: string;
  rating: number;
  text: { tr: string; en: string };
}

export interface SeedProduct {
  id: string;
  cat: 'functional' | 'decor' | 'tabletop' | 'custom';
  price: number;
  rating: number;
  reviewsN: number;
  material: string;
  colors: { tr: string; en: string };
  dims: string;
  weight: string;
  lead: { tr: string; en: string };
  name: { tr: string; en: string };
  desc: { tr: string; en: string };
  reviews: SeedReview[];
}

export interface SeedGalleryItem {
  tag: { tr: string; en: string };
  label: { tr: string; en: string };
  ratio: string;
}

export const seedProducts: SeedProduct[] = [
  { id: 'p1', cat: 'functional', price: 220, rating: 5, reviewsN: 24, material: 'PETG', colors: { tr: 'Antrasit, Krem, Terracotta', en: 'Anthracite, Cream, Terracotta' }, dims: '180 × 60 × 22 mm', weight: '85 g', lead: { tr: '3–5 gün', en: '3–5 days' },
    name: { tr: 'Kablo Düzenleyici Set', en: 'Cable Organizer Set' }, desc: { tr: 'Masaüstü kablolarını toplu tutan, kaymaz tabanlı beşli set. Kalın şarj kablolarına ve ince kulaklık kablolarına uyumlu kanallar içerir.', en: 'A five-piece, non-slip set that keeps your desk cables tidy. Channels fit both thick charging cables and thin earphone wires.' },
    reviews: [ { name: 'Elif K.', rating: 5, text: { tr: 'Masam ilk defa bu kadar düzenli. Kablolar yerinden kaymıyor, kalitesi çok iyi.', en: 'My desk has never been this tidy. Cables stay put and the quality is great.' } }, { name: 'Burak T.', rating: 5, text: { tr: 'Beklediğimden çok daha sağlam. Renk seçeneği de tam istediğim gibiydi.', en: 'Much sturdier than I expected, and the colour option was exactly what I wanted.' } } ] },
  { id: 'p2', cat: 'decor', price: 340, rating: 4, reviewsN: 11, material: 'PLA', colors: { tr: 'Krem, Adaçayı, Kil', en: 'Cream, Sage, Clay' }, dims: '120 × 120 × 140 mm', weight: '190 g', lead: { tr: '4–6 gün', en: '4–6 days' },
    name: { tr: 'Geometrik Saksı', en: 'Geometric Planter' }, desc: { tr: 'Düşük poligonlu, modern bir saksı. Drenaj tepsisi dahildir; sukulentler ve küçük bitkiler için ideal.', en: 'A low-poly, modern planter. Includes a drainage tray; ideal for succulents and small plants.' },
    reviews: [ { name: 'Selin A.', rating: 4, text: { tr: 'Çok şık duruyor. Drenaj tepsisi düşünülmüş olması güzel.', en: 'Looks very chic. Nice touch that the drainage tray was thought through.' } } ] },
  { id: 'p3', cat: 'functional', price: 180, rating: 5, reviewsN: 17, material: 'PETG', colors: { tr: 'Antrasit, Beyaz', en: 'Anthracite, White' }, dims: '150 × 100 × 40 mm', weight: '70 g', lead: { tr: '2–4 gün', en: '2–4 days' },
    name: { tr: 'Altıgen Duvar Rafı', en: 'Hexagon Wall Shelf' }, desc: { tr: 'Vidalarla kolayca monte edilen altıgen mini raf. Baharatlık, küçük bitki veya dekoratif objeler için.', en: 'A hexagonal mini shelf that mounts easily with screws. For spices, small plants or decorative objects.' },
    reviews: [ { name: 'Mert D.', rating: 5, text: { tr: 'Montajı çok kolaydı, duvarda harika duruyor. İkincisini de aldım.', en: 'Super easy to mount and looks great on the wall. Already bought a second one.' } } ] },
  { id: 'p4', cat: 'tabletop', price: 420, rating: 5, reviewsN: 31, material: 'PLA', colors: { tr: 'Siyah, Ahşap dokulu', en: 'Black, Wood-tone' }, dims: '90 × 90 × 200 mm', weight: '240 g', lead: { tr: '5–7 gün', en: '5–7 days' },
    name: { tr: 'Zar Kulesi', en: 'Dice Tower' }, desc: { tr: 'Zarları adil şekilde karıştıran, içten basamaklı zar kulesi. Masa oyunu geceleri için şık bir aksesuar.', en: 'A dice tower with internal baffles for fair rolls. A stylish accessory for board game nights.' },
    reviews: [ { name: 'Can Y.', rating: 5, text: { tr: 'Oyun grubumuzun favorisi oldu. Zarlar gerçekten güzel karışıyor.', en: 'Became our gaming group favourite. The dice really do tumble nicely.' } }, { name: 'Deniz P.', rating: 5, text: { tr: 'Detaylar çok temiz, baskı izi neredeyse yok.', en: 'The detailing is very clean — barely any print lines.' } } ] },
  { id: 'p5', cat: 'functional', price: 150, rating: 4, reviewsN: 9, material: 'PLA', colors: { tr: 'Terracotta, Krem', en: 'Terracotta, Cream' }, dims: '90 × 90 × 95 mm', weight: '110 g', lead: { tr: '2–4 gün', en: '2–4 days' },
    name: { tr: 'Masaüstü Kalemlik', en: 'Desk Pen Holder' }, desc: { tr: 'Bölmeli, dengeli ağırlıklı kalemlik. Kalemler, makas ve küçük kırtasiye için ayrı gözler.', en: 'A weighted pen holder with compartments. Separate slots for pens, scissors and small stationery.' },
    reviews: [ { name: 'Aslı R.', rating: 4, text: { tr: 'Renk birebir fotoğraftaki gibi. Masamda çok sevimli duruyor.', en: 'Colour is exactly like the photo. Looks lovely on my desk.' } } ] },
  { id: 'p6', cat: 'decor', price: 280, rating: 5, reviewsN: 14, material: 'Resin', colors: { tr: 'Mat Beyaz, Antrasit', en: 'Matte White, Anthracite' }, dims: '80 × 80 × 60 mm', weight: '130 g', lead: { tr: '5–7 gün', en: '5–7 days' },
    name: { tr: 'Minimalist Mum Standı', en: 'Minimalist Candle Holder' }, desc: { tr: 'Reçine baskı ile pürüzsüz yüzeyli, dalga formlu mum standı. Standart çay mumlarına uygundur.', en: 'A wave-form candle holder with a smooth resin-printed surface. Fits standard tea lights.' },
    reviews: [ { name: 'Naz S.', rating: 5, text: { tr: 'Yüzeyi inanılmaz pürüzsüz, el yapımı olduğuna inanmak zor.', en: 'The surface is incredibly smooth — hard to believe it is handmade.' } } ] },
  { id: 'p7', cat: 'tabletop', price: 360, rating: 4, reviewsN: 8, material: 'PLA', colors: { tr: 'Karışık renk seti', en: 'Mixed colour set' }, dims: '25 × 25 × 18 mm (adet)', weight: '5 g (adet)', lead: { tr: '4–6 gün', en: '4–6 days' },
    name: { tr: 'Meeple & Token Seti', en: 'Meeple & Token Set' }, desc: { tr: 'Masa oyunlarınız için renkli meeple ve sayaç token seti. 24 parça, dört farklı renk.', en: 'A colourful meeple and counter-token set for your board games. 24 pieces in four colours.' },
    reviews: [ { name: 'Ozan K.', rating: 4, text: { tr: 'Renkler canlı, parçalar düzgün. Oyunumuza renk kattı.', en: 'Vivid colours and tidy pieces. Added some colour to our game.' } } ] },
  { id: 'p8', cat: 'functional', price: 160, rating: 5, reviewsN: 19, material: 'PETG', colors: { tr: 'Antrasit, Krem, Terracotta', en: 'Anthracite, Cream, Terracotta' }, dims: '110 × 80 × 70 mm', weight: '95 g', lead: { tr: '2–4 gün', en: '2–4 days' },
    name: { tr: 'Telefon Standı', en: 'Phone Stand' }, desc: { tr: 'Ayarlanabilir açılı, kaymaz tabanlı telefon standı. Tüm telefon boyutlarına ve kalınlıklarına uygun.', en: 'An adjustable-angle phone stand with a non-slip base. Fits all phone sizes and thicknesses.' },
    reviews: [ { name: 'Gizem L.', rating: 5, text: { tr: 'Video izlerken mükemmel açı. Sağlam ve şık.', en: 'Perfect angle for watching videos. Sturdy and stylish.' } } ] },
];

export const seedGallery: SeedGalleryItem[] = [
  { tag: { tr: 'Satışta', en: 'For sale' }, label: { tr: 'Geometrik saksı serisi', en: 'Geometric planter series' }, ratio: '1/1' },
  { tag: { tr: 'Özel iş', en: 'Commission' }, label: { tr: 'Kişiye özel isim plakası', en: 'Custom name plate' }, ratio: '3/4' },
  { tag: { tr: 'Satışta değil', en: 'Not for sale' }, label: { tr: 'Mekanik dişli denemesi', en: 'Mechanical gear study' }, ratio: '1/1' },
  { tag: { tr: 'Satışta', en: 'For sale' }, label: { tr: 'Altıgen duvar rafları', en: 'Hexagon wall shelves' }, ratio: '4/5' },
  { tag: { tr: 'Özel iş', en: 'Commission' }, label: { tr: 'Masa oyunu organizatörü', en: 'Board game organizer' }, ratio: '1/1' },
  { tag: { tr: 'Satışta değil', en: 'Not for sale' }, label: { tr: 'Topografik harita maketi', en: 'Topographic map model' }, ratio: '3/4' },
  { tag: { tr: 'Satışta', en: 'For sale' }, label: { tr: 'Mum standı koleksiyonu', en: 'Candle holder collection' }, ratio: '1/1' },
  { tag: { tr: 'Özel iş', en: 'Commission' }, label: { tr: 'Vazo + kuru çiçek standı', en: 'Vase + dried flower stand' }, ratio: '4/5' },
];
