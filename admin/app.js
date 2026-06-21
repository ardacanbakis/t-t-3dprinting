// T&T Printing admin CMS — vanilla JS single-page app.
// Every bilingual field is shown with TR and EN side by side (never tabbed).
'use strict';

const api = {
  async req(method, path, body, isForm) {
    const opts = { method, credentials: 'same-origin', headers: {} };
    if (body && !isForm) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (isForm) opts.body = body;
    const res = await fetch('/admin/api' + path, opts);
    if (res.status === 401) { showLogin(); throw new Error('unauth'); }
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    if (!res.ok) throw new Error((data && (data.error?.formErrors?.join(', ') || data.error)) || res.statusText);
    return data;
  },
  get(p) { return this.req('GET', p); },
  post(p, b) { return this.req('POST', p, b); },
  put(p, b) { return this.req('PUT', p, b); },
  del(p) { return this.req('DELETE', p); },
  form(p, fd) { return this.req('POST', p, fd, true); },
};

const $ = (sel, root = document) => root.querySelector(sel);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

// ---- Auth / shell ---------------------------------------------------------
function showLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); }
function showApp() { $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); }

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  $('#login-error').textContent = '';
  try {
    await api.post('/login', { email: fd.get('email'), password: fd.get('password') });
    await boot();
  } catch (err) { $('#login-error').textContent = err.message; }
});

$('#logout').addEventListener('click', async () => { await api.post('/logout'); showLogin(); });

$('#nav').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-view]'); if (!btn) return;
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('active', b === btn));
  views[btn.dataset.view]();
});

// ---- Bilingual field helper ----------------------------------------------
function biField(label, name, valTr, valEn, textarea) {
  const input = (lang, v) => textarea
    ? `<textarea name="${name}.${lang}">${esc(v)}</textarea>`
    : `<input type="text" name="${name}.${lang}" value="${esc(v)}" />`;
  return `<div class="field"><label>${esc(label)}</label><div class="bi">
    <div><div class="lang">🇹🇷 Türkçe</div>${input('tr', valTr)}</div>
    <div><div class="lang">🇬🇧 English</div>${input('en', valEn)}</div>
  </div></div>`;
}
function collectBi(form, name) {
  return { tr: form.querySelector(`[name="${name}.tr"]`).value, en: form.querySelector(`[name="${name}.en"]`).value };
}

// ============================ PRODUCTS ====================================
async function viewProducts() {
  const main = $('#main');
  main.innerHTML = `<h1>Ürünler / Products</h1>
    <p class="page-sub">Ürünleri ekleyin, düzenleyin, sürükleyerek sıralayın. / Add, edit and drag to reorder.</p>
    <button class="btn btn-primary" id="new-product">+ Yeni ürün / New product</button>
    <div class="card" style="margin-top:14px"><table><thead><tr>
      <th></th><th>Ürün / Product</th><th>Kategori</th><th>Fiyat</th><th>★</th><th>Öne çıkan</th><th>Aktif</th><th></th>
    </tr></thead><tbody id="prows"></tbody></table></div>`;

  $('#new-product').onclick = () => editProduct(null);
  const products = await api.get('/products');
  const tb = $('#prows');
  products.forEach((p) => tb.appendChild(productRow(p)));
  enableRowDrag(tb, async (ids) => { await api.post('/products/reorder', { ids }); toast('Sıralama kaydedildi'); });
}

function productRow(p) {
  const tr = el(`<tr class="dragrow" draggable="true" data-id="${p.id}">
    <td>⋮⋮</td>
    <td><strong>${esc(p.name.tr)}</strong><br><span class="muted">${esc(p.name.en)} · ${p.id}</span></td>
    <td>${esc(p.cat)}</td>
    <td>${p.price} ₺</td>
    <td>${p.rating} (${p.reviewsN})</td>
    <td>${p.featured ? '✓' : '—'}</td>
    <td>${p.active ? '<span class="badge accepted">Aktif</span>' : '<span class="badge pending">Pasif</span>'}</td>
    <td><div class="row-actions">
      <button class="btn btn-sm" data-edit>Düzenle</button>
      <button class="btn btn-sm btn-danger" data-del>Sil</button>
    </div></td></tr>`);
  $('[data-edit]', tr).onclick = () => editProduct(p.id);
  $('[data-del]', tr).onclick = async () => {
    if (!confirm(`"${p.name.tr}" silinsin mi? / Delete this product?`)) return;
    await api.del('/products/' + p.id); tr.remove(); toast('Silindi / Deleted');
  };
  return tr;
}

async function editProduct(id) {
  const main = $('#main');
  const p = id ? await api.get('/products/' + id) : null;
  const cats = ['functional', 'decor', 'tabletop', 'custom'];
  main.innerHTML = `<h1>${id ? 'Ürünü düzenle / Edit product' : 'Yeni ürün / New product'}</h1>
  <form id="pform" class="card">
    ${!id ? `<div class="field"><label>Slug / ID (örn. p9)</label><input type="text" name="id" placeholder="p9" /></div>` : `<p class="muted">ID: ${p.id}</p>`}
    ${biField('İsim / Name', 'name', p?.name.tr || '', p?.name.en || '')}
    ${biField('Açıklama / Description', 'desc', p?.desc.tr || '', p?.desc.en || '', true)}
    <div class="grid2">
      <div class="field"><label>Kategori / Category</label><select name="cat">${cats.map((c) => `<option value="${c}" ${p?.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      <div class="field"><label>Fiyat / Price (₺)</label><input type="number" name="price" value="${p?.price ?? 0}" min="0" /></div>
    </div>
    <div class="grid2">
      <div class="field"><label>Malzeme / Material</label><input type="text" name="material" value="${esc(p?.material || '')}" /></div>
      <div class="field"><label>Ölçüler / Dimensions</label><input type="text" name="dims" value="${esc(p?.dims || '')}" /></div>
    </div>
    <div class="field"><label>Ağırlık / Weight</label><input type="text" name="weight" value="${esc(p?.weight || '')}" /></div>
    ${biField('Renkler / Colors', 'colors', p?.colors.tr || '', p?.colors.en || '')}
    ${biField('Hazırlık süresi / Lead time', 'lead', p?.lead.tr || '', p?.lead.en || '')}
    <div class="inline">
      <label class="checkbox"><input type="checkbox" name="featured" ${p?.featured ? 'checked' : ''}/> Öne çıkan / Featured</label>
      <label class="checkbox"><input type="checkbox" name="active" ${p?.active !== false ? 'checked' : ''}/> Aktif / Active</label>
    </div>
    <div class="row-actions" style="margin-top:16px">
      <button class="btn btn-primary" type="submit">Kaydet / Save</button>
      <button class="btn" type="button" id="cancel">Geri / Back</button>
    </div>
  </form>
  ${id ? `<div class="card"><h3 style="margin-top:0">Görseller / Images</h3>
    <div class="dropzone" id="dz">Görselleri buraya sürükleyin veya tıklayın / Drag images here or click<input type="file" id="file" accept="image/*" multiple hidden></div>
    <div class="imgs" id="imgs"></div></div>` : ''}`;

  $('#cancel').onclick = viewProducts;
  const form = $('#pform');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const payload = {
      cat: form.cat.value, price: Number(form.price.value), material: form.material.value,
      dims: form.dims.value, weight: form.weight.value,
      colors: collectBi(form, 'colors'), lead: collectBi(form, 'lead'),
      name: collectBi(form, 'name'), desc: collectBi(form, 'desc'),
      featured: form.featured.checked, active: form.active.checked,
    };
    try {
      if (id) await api.put('/products/' + id, payload);
      else { if (form.id.value) payload.id = form.id.value; const created = await api.post('/products', payload); toast('Oluşturuldu'); return editProduct(created.id); }
      toast('Kaydedildi / Saved'); viewProducts();
    } catch (err) { toast('Hata: ' + err.message); }
  };

  if (id) renderProductImages(p);
}

function renderProductImages(p) {
  const wrap = $('#imgs'); const dz = $('#dz'); const file = $('#file');
  const draw = (images) => {
    wrap.innerHTML = '';
    images.forEach((img) => {
      const t = el(`<div class="thumb" draggable="true" data-id="${img.id}">
        <img src="${esc(img.url)}"><span class="ord">${img.order + 1}</span>
        <button title="Sil">×</button></div>`);
      $('button', t).onclick = async () => { await api.del(`/products/${p.id}/images/${img.id}`); reload(); };
      wrap.appendChild(t);
    });
    enableThumbDrag(wrap, async (ids) => { await api.post(`/products/${p.id}/images/reorder`, { ids }); reload(); });
  };
  const reload = async () => { const fresh = await api.get('/products/' + p.id); draw(fresh.images); };
  draw(p.images);

  dz.onclick = () => file.click();
  file.onchange = () => upload(file.files);
  ['dragover', 'dragenter'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => upload(e.dataTransfer.files));
  async function upload(files) {
    if (!files || !files.length) return;
    const fd = new FormData();
    for (const f of files) fd.append('images', f);
    try { await api.form(`/products/${p.id}/images`, fd); toast('Yüklendi / Uploaded'); reload(); }
    catch (err) { toast('Hata: ' + err.message); }
  }
}

// ============================ GALLERY =====================================
async function viewGallery() {
  const main = $('#main');
  main.innerHTML = `<h1>Galeri / Gallery</h1>
    <p class="page-sub">Satışta olan ve olmayan işler. Sürükleyerek sıralayın. / Drag to reorder.</p>
    <button class="btn btn-primary" id="new-g">+ Yeni / New</button>
    <div class="card" style="margin-top:14px"><table><thead><tr>
      <th></th><th>Görsel</th><th>Etiket / Tag</th><th>Başlık / Label</th><th>Oran</th><th></th>
    </tr></thead><tbody id="grows"></tbody></table></div>`;
  $('#new-g').onclick = () => editGallery(null);
  const items = await api.get('/gallery');
  const tb = $('#grows');
  items.forEach((g) => tb.appendChild(galleryRow(g)));
  enableRowDrag(tb, async (ids) => { await api.post('/gallery/reorder', { ids }); toast('Sıralandı'); });
}

function galleryRow(g) {
  const tr = el(`<tr class="dragrow" draggable="true" data-id="${g.id}">
    <td>⋮⋮</td>
    <td>${g.image.url ? `<img src="${esc(g.image.url)}" style="width:54px;height:54px;object-fit:cover;border-radius:6px">` : '<span class="muted">—</span>'}</td>
    <td>${esc(g.tag.tr)}<br><span class="muted">${esc(g.tag.en)}</span></td>
    <td>${esc(g.label.tr)}<br><span class="muted">${esc(g.label.en)}</span></td>
    <td>${esc(g.ratio)}</td>
    <td><div class="row-actions"><button class="btn btn-sm" data-edit>Düzenle</button><button class="btn btn-sm btn-danger" data-del>Sil</button></div></td></tr>`);
  $('[data-edit]', tr).onclick = () => editGallery(g);
  $('[data-del]', tr).onclick = async () => { if (!confirm('Silinsin mi?')) return; await api.del('/gallery/' + g.id); tr.remove(); toast('Silindi'); };
  return tr;
}

async function editGallery(g) {
  const ratios = ['1/1', '3/4', '4/5', '16/9'];
  const main = $('#main');
  main.innerHTML = `<h1>${g ? 'Galeri ögesini düzenle' : 'Yeni galeri ögesi'}</h1>
  <form id="gform" class="card">
    ${biField('Etiket / Tag', 'tag', g?.tag.tr || '', g?.tag.en || '')}
    ${biField('Başlık / Label', 'label', g?.label.tr || '', g?.label.en || '')}
    <div class="field"><label>Oran / Ratio</label><select name="ratio">${ratios.map((r) => `<option ${g?.ratio === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
    <div class="field"><label>Görsel / Image</label>
      <div class="dropzone" id="gdz">Tıkla & yükle / Click to upload<input type="file" id="gfile" accept="image/*" hidden></div>
      <div class="imgs" id="gimg"></div>
    </div>
    <div class="row-actions" style="margin-top:8px">
      <button class="btn btn-primary" type="submit">Kaydet / Save</button>
      <button class="btn" type="button" id="gcancel">Geri / Back</button>
    </div>
  </form>`;
  $('#gcancel').onclick = viewGallery;
  let imageUrl = g?.image?.url || '';
  const drawImg = () => { $('#gimg').innerHTML = imageUrl ? `<div class="thumb"><img src="${esc(imageUrl)}"></div>` : ''; };
  drawImg();
  $('#gdz').onclick = () => $('#gfile').click();
  $('#gfile').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('image', f);
    const res = await api.form('/gallery/upload', fd); imageUrl = res.url; drawImg(); toast('Yüklendi');
  };
  $('#gform').onsubmit = async (e) => {
    e.preventDefault(); const form = e.target;
    const payload = { tag: collectBi(form, 'tag'), label: collectBi(form, 'label'), ratio: form.ratio.value, imageUrl };
    if (g) await api.put('/gallery/' + g.id, payload); else await api.post('/gallery', payload);
    toast('Kaydedildi'); viewGallery();
  };
}

// ============================ REVIEWS =====================================
async function viewReviews() {
  const main = $('#main');
  main.innerHTML = `<h1>Yorumlar / Reviews</h1>
    <p class="page-sub">Onay bekleyen yorumları onaylayın veya reddedin. / Approve or reject pending reviews.</p>
    <div class="inline" style="margin-bottom:12px">
      <label class="checkbox"><input type="radio" name="rf" value="pending" checked> Bekleyen / Pending</label>
      <label class="checkbox"><input type="radio" name="rf" value="approved"> Onaylı / Approved</label>
      <label class="checkbox"><input type="radio" name="rf" value="all"> Tümü / All</label>
    </div>
    <div class="card"><table><thead><tr><th>Ürün</th><th>İsim</th><th>★</th><th>Yorum</th><th>Durum</th><th></th></tr></thead><tbody id="rrows"></tbody></table></div>`;
  const load = async (status) => {
    const q = status === 'all' ? '' : '?status=' + status;
    const reviews = await api.get('/reviews' + q);
    const tb = $('#rrows'); tb.innerHTML = '';
    if (!reviews.length) tb.appendChild(el('<tr><td colspan="6" class="muted">Kayıt yok / None</td></tr>'));
    reviews.forEach((r) => {
      const tr = el(`<tr>
        <td>${esc(r.product.name.tr)}</td><td>${esc(r.name)}</td><td>${'★'.repeat(r.rating)}</td>
        <td>${esc(r.text.tr)}<br><span class="muted">${esc(r.text.en)}</span></td>
        <td>${r.approved ? '<span class="badge accepted">Onaylı</span>' : '<span class="badge in_review">Bekliyor</span>'}</td>
        <td><div class="row-actions">${r.approved ? '' : '<button class="btn btn-sm btn-primary" data-ok>Onayla</button>'}<button class="btn btn-sm btn-danger" data-no>Sil/Reddet</button></div></td></tr>`);
      $('[data-ok]', tr)?.addEventListener('click', async () => { await api.post(`/reviews/${r.id}/approve`); toast('Onaylandı'); load(currentFilter()); });
      $('[data-no]', tr).onclick = async () => { if (!confirm('Reddedilsin/silinsin mi?')) return; await api.post(`/reviews/${r.id}/reject`); toast('Reddedildi'); load(currentFilter()); };
      tb.appendChild(tr);
    });
  };
  const currentFilter = () => main.querySelector('input[name=rf]:checked').value;
  main.querySelectorAll('input[name=rf]').forEach((r) => r.addEventListener('change', () => load(currentFilter())));
  load('pending');
}

// ============================ CUSTOM ORDERS ===============================
const CUSTOM_STATUSES = ['new', 'in_review', 'quoted', 'accepted', 'declined', 'done'];
async function viewCustom() {
  const main = $('#main');
  main.innerHTML = `<h1>Özel Sipariş / Custom Orders</h1>
    <p class="page-sub">Gelen özel sipariş talepleri ve durumları. / Incoming custom-order requests.</p>
    <div class="card"><table><thead><tr><th>Tarih</th><th>Müşteri</th><th>Fikir / Idea</th><th>Adet</th><th>Görsel</th><th>Durum / Status</th></tr></thead><tbody id="crows"></tbody></table></div>`;
  const items = await api.get('/custom-orders');
  const tb = $('#crows');
  if (!items.length) tb.appendChild(el('<tr><td colspan="6" class="muted">Kayıt yok / None</td></tr>'));
  items.forEach((c) => {
    const tr = el(`<tr>
      <td>${new Date(c.createdAt).toLocaleDateString('tr-TR')}</td>
      <td>${esc(c.name)}<br><span class="muted">${esc(c.email)}</span></td>
      <td style="max-width:280px">${esc(c.ideaDescription)}<br><span class="muted">${c.deadline ? 'Teslim: ' + esc(c.deadline) + ' · ' : ''}${c.budget ? 'Bütçe: ' + esc(c.budget) : ''}</span></td>
      <td>${c.quantity}</td>
      <td>${c.referenceImageUrl ? `<a href="${esc(c.referenceImageUrl)}" target="_blank"><img src="${esc(c.referenceImageUrl)}" style="width:48px;height:48px;object-fit:cover;border-radius:6px"></a>` : '—'}</td>
      <td><select class="status-sel">${CUSTOM_STATUSES.map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`);
    $('.status-sel', tr).onchange = async (e) => { await api.post(`/custom-orders/${c.id}/status`, { status: e.target.value }); toast('Durum güncellendi'); };
    tb.appendChild(tr);
  });
}

// ============================ ORDERS ======================================
const ORDER_STATUSES = ['pending', 'paid', 'shipped', 'cancelled'];
async function viewOrders() {
  const main = $('#main');
  main.innerHTML = `<h1>Siparişler / Orders</h1>
    <p class="page-sub">Sipariş listesi ve iyzico ödeme durumu. / Orders and iyzico payment status.</p>
    <div class="card"><table><thead><tr><th>Tarih</th><th>ID</th><th>Ürünler</th><th>Tutar</th><th>Müşteri</th><th>Ödeme ref</th><th>Durum</th></tr></thead><tbody id="orows"></tbody></table></div>`;
  const orders = await api.get('/orders');
  const tb = $('#orows');
  if (!orders.length) tb.appendChild(el('<tr><td colspan="7" class="muted">Sipariş yok / None</td></tr>'));
  orders.forEach((o) => {
    const items = (o.lineItems || []).map((l) => `${esc(l.nameSnapshot)} ×${l.qty}`).join(', ');
    const tr = el(`<tr>
      <td>${new Date(o.createdAt).toLocaleString('tr-TR')}</td>
      <td><span class="muted">${o.id.slice(0, 8)}</span></td>
      <td style="max-width:260px">${items}</td>
      <td>${o.subtotal} ₺</td>
      <td>${esc(o.customerName || '—')}<br><span class="muted">${esc(o.customerEmail || '')}</span></td>
      <td><span class="muted">${esc(o.iyzicoPaymentId || o.iyzicoToken || '—')}</span></td>
      <td><select class="status-sel">${ORDER_STATUSES.map((s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`);
    $('.status-sel', tr).onchange = async (e) => { await api.post(`/orders/${o.id}/status`, { status: e.target.value }); toast('Durum güncellendi'); };
    tb.appendChild(tr);
  });
}

// ============================ ACCOUNT =====================================
async function viewAccount() {
  const main = $('#main');
  main.innerHTML = `<h1>Hesap / Account</h1>
    <div class="card" style="max-width:440px">
      <h3 style="margin-top:0">Şifre değiştir / Change password</h3>
      <form id="pw">
        <div class="field"><label>Mevcut şifre / Current</label><input type="password" name="currentPassword" required></div>
        <div class="field"><label>Yeni şifre / New (min 8)</label><input type="password" name="newPassword" minlength="8" required></div>
        <div id="pwmsg" class="muted"></div>
        <button class="btn btn-primary" type="submit">Güncelle / Update</button>
      </form>
    </div>`;
  $('#pw').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    try {
      await api.post('/change-password', { currentPassword: f.currentPassword.value, newPassword: f.newPassword.value });
      $('#pwmsg').style.color = 'var(--ok)'; $('#pwmsg').textContent = 'Şifre güncellendi / Password updated'; f.reset();
    } catch (err) { $('#pwmsg').style.color = 'var(--danger)'; $('#pwmsg').textContent = err.message; }
  };
}

const views = { products: viewProducts, gallery: viewGallery, reviews: viewReviews, custom: viewCustom, orders: viewOrders, account: viewAccount };

// ---- Drag-and-drop helpers ------------------------------------------------
function enableRowDrag(tbody, onReorder) {
  let dragEl = null;
  tbody.addEventListener('dragstart', (e) => { dragEl = e.target.closest('tr'); });
  tbody.addEventListener('dragover', (e) => {
    e.preventDefault();
    const over = e.target.closest('tr'); if (!over || over === dragEl) return;
    const rect = over.getBoundingClientRect();
    const after = (e.clientY - rect.top) / rect.height > 0.5;
    tbody.insertBefore(dragEl, after ? over.nextSibling : over);
  });
  tbody.addEventListener('drop', (e) => { e.preventDefault(); onReorder([...tbody.querySelectorAll('tr[data-id]')].map((r) => r.dataset.id)); });
}
function enableThumbDrag(wrap, onReorder) {
  let dragEl = null;
  wrap.addEventListener('dragstart', (e) => { dragEl = e.target.closest('.thumb'); });
  wrap.addEventListener('dragover', (e) => {
    e.preventDefault(); const over = e.target.closest('.thumb'); if (!over || over === dragEl) return;
    const rect = over.getBoundingClientRect();
    const after = (e.clientX - rect.left) / rect.width > 0.5;
    wrap.insertBefore(dragEl, after ? over.nextSibling : over);
  });
  wrap.addEventListener('drop', (e) => { e.preventDefault(); onReorder([...wrap.querySelectorAll('.thumb[data-id]')].map((t) => t.dataset.id)); });
}

// ---- Boot -----------------------------------------------------------------
async function boot() {
  try {
    const me = await api.get('/me');
    $('#who').textContent = me.email;
    showApp();
    viewProducts();
  } catch { showLogin(); }
}
boot();
