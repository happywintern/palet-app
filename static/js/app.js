/* ===================================================
   PaletManager – Single Page App
   =================================================== */

// ── Utilities ──────────────────────────────────────
const $ = id => document.getElementById(id);
const content     = $('content');
const modalOverlay= $('modalOverlay');
const modalTitle  = $('modalTitle');
const modalBody   = $('modalBody');

function toast(msg, type='info'){
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icon = type==='success'?'fa-circle-check':type==='error'?'fa-circle-xmark':'fa-circle-info';
  el.innerHTML = `<i class="fa-solid ${icon}"></i> ${msg}`;
  $('toastContainer').appendChild(el);
  setTimeout(()=>el.remove(), 3200);
}

function openModal(title, html){
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalOverlay.classList.add('open');
}

function closeModal(){
  modalOverlay.classList.remove('open');
  modalBody.innerHTML = '';
}

$('modalClose').onclick = closeModal;
modalOverlay.addEventListener('click', e => { if(e.target===modalOverlay) closeModal(); });

async function api(method, url, body=null){
  const opts = { method, headers:{'Content-Type':'application/json'} };
  if(body) opts.body = JSON.stringify(body);
  const r = await fetch(url, opts);
  const json = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(json.error || `HTTP ${r.status}`);
  return json;
}

function statusBadge(s){
  const map = {
    tersedia:              ['badge-green',  'Tersedia'],
    tidak_tersedia:        ['badge-blue',   'Tidak Tersedia'],
    menunggu_pengiriman:   ['badge-gray',   'Menunggu Kirim'],
    dalam_pengiriman:      ['badge-blue',   'Dalam Pengiriman'],
    sebagian_dikembalikan: ['badge-orange', 'Sebagian Kembali'],
    selesai:               ['badge-green',  'Selesai'],
  };
  const [cls, label] = map[s] || ['badge-gray', s];
  return `<span class="badge ${cls}">${label}</span>`;
}

// ── Router ─────────────────────────────────────────
const pages = { dashboard, palet, customer, kurir, transaksi };
let currentPage = 'dashboard';

document.querySelectorAll('.nav-item').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    const page = a.dataset.page;
    document.querySelectorAll('.nav-item').forEach(x=>x.classList.remove('active'));
    a.classList.add('active');
    $('pageTitle').textContent = a.textContent.trim();
    currentPage = page;
    pages[page]();
    // close sidebar on mobile
    $('sidebar').classList.remove('open');
  });
});

$('menuToggle').onclick = () => $('sidebar').classList.toggle('open');

// ════════════════════════════════════════════════════
// DASHBOARD
// ════════════════════════════════════════════════════
async function dashboard(){
  content.innerHTML = `
  <div class="stat-grid" id="statGrid"><p>Memuat…</p></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:0" id="dashLower">
    <div class="card">
      <div class="card-header"><span class="card-title">Transaksi Terkini</span></div>
      <div class="table-wrapper" id="recentTable"><p style="padding:16px;color:var(--muted)">Memuat…</p></div>
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">Palet Di Luar per Customer</span></div>
      <div class="table-wrapper" id="outstandingTable"><p style="padding:16px;color:var(--muted)">Memuat…</p></div>
    </div>
  </div>`;

  const [ringkasan, transaksiList, paletRingkasan] = await Promise.all([
    api('GET','/api/transaksi/ringkasan'),
    api('GET','/api/transaksi?status='),
    api('GET','/api/customer/ringkasan_palet'),
  ]);

  $('statGrid').innerHTML = `
    ${statCard('fa-right-left','blue',  'Total Transaksi',   ringkasan.total)}
    ${statCard('fa-clock',     'gray',  'Menunggu Kirim',    ringkasan.menunggu_pengiriman)}
    ${statCard('fa-truck',     'blue',  'Dalam Pengiriman',  ringkasan.dalam_pengiriman)}
    ${statCard('fa-rotate-left','orange','Sebagian Kembali', ringkasan.sebagian_dikembalikan)}
    ${statCard('fa-circle-check','green','Selesai',          ringkasan.selesai)}
    ${statCard('fa-boxes-stacked','red','Palet Di Luar',     paletRingkasan.total_palet_diluar)}
  `;

  const rows = transaksiList.slice(0,10).map(t=>`
    <tr>
      <td><b>#${t.id}</b></td>
      <td>${t.customer_nama||'-'}</td>
      <td>${t.jenis==='pengiriman'?'<span class="badge badge-blue">Pengiriman</span>':'<span class="badge badge-green">Pengembalian</span>'}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${t.jumlah_kirim} / ${t.jumlah_kembali}</td>
      <td>${t.tgl_kirim||'-'}</td>
    </tr>`).join('') || `<tr class="empty-row"><td colspan="6">Belum ada transaksi</td></tr>`;

  $('recentTable').innerHTML = `<table>
    <thead><tr><th>#</th><th>Customer</th><th>Jenis</th><th>Status</th><th>Kirim/Kembali</th><th>Tgl Kirim</th></tr></thead>
    <tbody>${rows}</tbody></table>`;

  const oRows = paletRingkasan.customers.slice(0,8).map(c=>`
    <tr>
      <td><a href="#" onclick="showOutstandingDetail(${c.customer_id},'${esc(c.customer_nama)}');return false">${c.customer_nama}</a></td>
      <td style="text-align:center"><b>${c.total_sisa}</b></td>
      <td>
        <div style="display:flex;flex-wrap:wrap;gap:4px">
          ${c.detail.map(d=>`<span class="palet-chip kirim" style="font-size:.75rem">${d.kode} ×${d.qty_sisa}</span>`).join('')}
        </div>
      </td>
    </tr>`).join('') || `<tr class="empty-row"><td colspan="3">Semua palet sudah kembali</td></tr>`;

  $('outstandingTable').innerHTML = `<table>
    <thead><tr><th>Customer</th><th style="text-align:center">Total</th><th>Palet</th></tr></thead>
    <tbody>${oRows}</tbody></table>`;
}

function statCard(icon,color,label,val){
  return `<div class="stat-card">
    <div class="stat-icon ${color}"><i class="fa-solid ${icon}"></i></div>
    <div class="stat-info"><div class="label">${label}</div><div class="value">${val}</div></div>
  </div>`;
}

// ════════════════════════════════════════════════════
// PALET
// ════════════════════════════════════════════════════
async function palet(){
  content.innerHTML = `
  <div class="card">
    <div class="card-header">
      <span class="card-title">Data Palet</span>
      <button class="btn btn-primary" id="btnAddPalet"><i class="fa-solid fa-plus"></i> Tambah Palet</button>
    </div>
    <div class="toolbar">
      <div class="search-box"><i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" id="searchPalet" placeholder="Cari kode / nama…"></div>
    </div>
    <div class="table-wrapper" id="paletTable">Memuat…</div>
  </div>`;

  loadPaletTable();

  $('btnAddPalet').onclick = () => openPaletForm(null);
  $('searchPalet').oninput = debounce(loadPaletTable, 350);
}

async function loadPaletTable(){
  const q = $('searchPalet')?.value || '';
  const list = await api('GET', `/api/palet?q=${encodeURIComponent(q)}`);
  const rows = list.map(p=>`
    <tr>
      <td>${p.kode}</td><td>${p.nama}</td><td>${p.ukuran}</td>
      <td>${statusBadge(p.status)}</td>
      <td><div class="action-btns">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openPaletForm(${p.id})"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deletePalet(${p.id})"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('') || `<tr class="empty-row"><td colspan="5">Tidak ada data</td></tr>`;
  $('paletTable').innerHTML = `<table>
    <thead><tr><th>Kode</th><th>Nama/Jenis</th><th>Ukuran</th><th>Status</th><th>Aksi</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

async function openPaletForm(id){
  let p = {kode:'',nama:'',ukuran:'',status:'tersedia'};
  if(id) p = await api('GET',`/api/palet/${id}`);
  openModal(id?'Edit Palet':'Tambah Palet', `
    <form id="paletForm" class="form-grid">
      ${fg('Kode Palet','kode','text',p.kode,'required')}
      ${fg('Nama/Jenis','nama','text',p.nama,'required')}
      ${fg('Ukuran (mis. 120x80)','ukuran','text',p.ukuran,'required')}
      <div class="form-group">
        <label>Status</label>
        <select name="status">
          ${['tersedia','tidak_tersedia'].map(s=>`<option value="${s}"${p.status===s?' selected':''}>${s==='tersedia'?'Tersedia':'Tidak Tersedia'}</option>`).join('')}
        </select>
      </div>
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${id?'Simpan':'Tambah'}</button>
      </div>
    </form>`);
  $('paletForm').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try{
      id ? await api('PUT',`/api/palet/${id}`,fd) : await api('POST','/api/palet',fd);
      toast(id?'Palet diperbarui':'Palet ditambahkan','success');
      closeModal(); loadPaletTable();
    }catch(err){ toast(err.message,'error'); }
  };
}

async function deletePalet(id){
  if(!confirm('Hapus palet ini?')) return;
  try{ await api('DELETE',`/api/palet/${id}`); toast('Palet dihapus','success'); loadPaletTable(); }
  catch(e){ toast(e.message,'error'); }
}

async function showOutstandingDetail(custId, custNama){
  const list = await api('GET', `/api/customer/${custId}/palet_outstanding`);
  if(!list.length){
    openModal(`Palet – ${custNama}`, `<p style="padding:16px;color:var(--muted)">Semua palet sudah dikembalikan.</p>`);
    return;
  }
  const rows = list.map(p=>`
    <tr>
      <td><b>${p.kode}</b></td>
      <td>${p.nama}</td>
      <td>${p.ukuran}</td>
      <td style="text-align:center">${p.qty_kirim}</td>
      <td style="text-align:center">${p.qty_kembali}</td>
      <td style="text-align:center"><b style="color:var(--danger)">${p.qty_sisa}</b></td>
      <td>
        ${p.transaksi.map(t=>`<a href="#" onclick="closeModal();viewTrx(${t.transaksi_id});return false" style="font-size:.8rem">#${t.transaksi_id}${t.tgl_kirim?' ('+t.tgl_kirim+')':''} ×${t.qty_sisa}</a>`).join('<br>')}
      </td>
    </tr>`).join('');
  const total = list.reduce((s,p)=>s+p.qty_sisa, 0);
  openModal(`Palet Di Luar – ${custNama}`, `
    <p style="margin-bottom:12px;font-size:.88rem;color:var(--muted)">Total <b>${total}</b> palet belum dikembalikan.</p>
    <div class="table-wrapper"><table>
      <thead><tr><th>Kode</th><th>Jenis</th><th>Ukuran</th><th style="text-align:center">Dikirim</th><th style="text-align:center">Kembali</th><th style="text-align:center">Sisa</th><th>Transaksi</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`);
}

// ════════════════════════════════════════════════════
// CUSTOMER
// ════════════════════════════════════════════════════
async function customer(){
  content.innerHTML = `
  <div class="card">
    <div class="card-header">
      <span class="card-title">Data Customer</span>
      <button class="btn btn-primary" id="btnAddCust"><i class="fa-solid fa-plus"></i> Tambah Customer</button>
    </div>
    <div class="toolbar">
      <div class="search-box"><i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" id="searchCust" placeholder="Cari kode / nama…"></div>
    </div>
    <div class="table-wrapper" id="custTable">Memuat…</div>
  </div>`;

  loadCustTable();
  $('btnAddCust').onclick = () => openCustForm(null);
  $('searchCust').oninput = debounce(loadCustTable, 350);
}

async function loadCustTable(){
  const q = $('searchCust')?.value || '';
  const [list, ringkasan] = await Promise.all([
    api('GET',`/api/customer?q=${encodeURIComponent(q)}`),
    api('GET','/api/customer/ringkasan_palet'),
  ]);
  const outMap = {};
  for(const c of ringkasan.customers) outMap[c.customer_id] = c.total_sisa;

  const rows = list.map(c=>{
    const sisa = outMap[c.id] || 0;
    const sisaBadge = sisa > 0
      ? `<a href="#" onclick="showOutstandingDetail(${c.id},'${esc(c.nama)}');return false" class="badge badge-red" style="cursor:pointer">${sisa} palet</a>`
      : `<span class="badge badge-green">Lunas</span>`;
    return `<tr>
      <td>${c.kode}</td><td>${c.nama}</td><td>${c.telepon||'-'}</td><td>${c.email||'-'}</td>
      <td style="text-align:center">${sisaBadge}</td>
      <td><div class="action-btns">
        <button class="btn btn-ghost btn-sm" onclick="openAlamatManager(${c.id},'${esc(c.nama)}')"><i class="fa-solid fa-map-pin"></i> Alamat</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openCustForm(${c.id})"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deleteCust(${c.id})"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`;
  }).join('') || `<tr class="empty-row"><td colspan="6">Tidak ada data</td></tr>`;

  $('custTable').innerHTML = `<table>
    <thead><tr><th>Kode</th><th>Nama</th><th>Telepon</th><th>Email</th><th style="text-align:center">Palet Di Luar</th><th>Aksi</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

async function openCustForm(id){
  let c = {kode:'',nama:'',telepon:'',email:''};
  if(id){ const r = await api('GET',`/api/customer/${id}`); c=r; }
  openModal(id?'Edit Customer':'Tambah Customer', `
    <form id="custForm" class="form-grid">
      ${fg('Kode Customer','kode','text',c.kode,'required')}
      ${fg('Nama Customer','nama','text',c.nama,'required')}
      ${fg('Telepon','telepon','text',c.telepon||'')}
      ${fg('Email','email','email',c.email||'')}
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${id?'Simpan':'Tambah'}</button>
      </div>
    </form>`);
  $('custForm').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try{
      id ? await api('PUT',`/api/customer/${id}`,fd) : await api('POST','/api/customer',fd);
      toast(id?'Customer diperbarui':'Customer ditambahkan','success');
      closeModal(); loadCustTable();
    }catch(err){ toast(err.message,'error'); }
  };
}

async function deleteCust(id){
  if(!confirm('Hapus customer ini?')) return;
  try{ await api('DELETE',`/api/customer/${id}`); toast('Customer dihapus','success'); loadCustTable(); }
  catch(e){ toast(e.message,'error'); }
}

// ── Alamat ──
async function openAlamatManager(custId, custNama){
  const list = await api('GET',`/api/customer/${custId}/alamat`);
  const rows = list.map(a=>`
    <tr>
      <td>${a.nama}</td><td style="max-width:200px">${a.detail}</td>
      <td>${a.latitude||'-'}</td><td>${a.longitude||'-'}</td>
      <td><div class="action-btns">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openAlamatForm(${custId},${a.id})"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deleteAlamat(${custId},${a.id})"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('') || `<tr class="empty-row"><td colspan="5">Belum ada alamat</td></tr>`;

  openModal(`Alamat – ${custNama}`, `
    <div style="margin-bottom:12px;text-align:right">
      <button class="btn btn-primary btn-sm" onclick="openAlamatForm(${custId},null)"><i class="fa-solid fa-plus"></i> Tambah Alamat</button>
    </div>
    <div class="table-wrapper"><table>
      <thead><tr><th>Label</th><th>Detail</th><th>Lat</th><th>Long</th><th>Aksi</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`);
}

async function openAlamatForm(custId, alamatId){
  let a = {nama:'',detail:'',latitude:'',longitude:''};
  if(alamatId){ const r = await api('GET',`/api/customer/${custId}`); a = r.alamat.find(x=>x.id===alamatId)||a; }
  openModal(alamatId?'Edit Alamat':'Tambah Alamat', `
    <form id="alamatForm" class="form-grid">
      ${fg('Label Alamat','nama','text',a.nama,'required')}
      <div class="form-group full">${fgLabel('Detail Alamat')}<textarea name="detail" required>${a.detail}</textarea></div>
      ${fg('Latitude','latitude','number',a.latitude||'')}
      ${fg('Longitude','longitude','number',a.longitude||'')}
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${alamatId?'Simpan':'Tambah'}</button>
      </div>
    </form>`);
  $('alamatForm').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try{
      alamatId
        ? await api('PUT',`/api/customer/${custId}/alamat/${alamatId}`,fd)
        : await api('POST',`/api/customer/${custId}/alamat`,fd);
      toast('Alamat disimpan','success');
      closeModal(); openAlamatManager(custId, '…');
    }catch(err){ toast(err.message,'error'); }
  };
}

async function deleteAlamat(custId, aid){
  if(!confirm('Hapus alamat ini?')) return;
  try{ await api('DELETE',`/api/customer/${custId}/alamat/${aid}`); toast('Alamat dihapus','success'); openAlamatManager(custId,'…'); }
  catch(e){ toast(e.message,'error'); }
}

// ════════════════════════════════════════════════════
// KURIR
// ════════════════════════════════════════════════════
async function kurir(){
  content.innerHTML = `
  <div class="card">
    <div class="card-header">
      <span class="card-title">Data Kurir</span>
      <button class="btn btn-primary" id="btnAddKurir"><i class="fa-solid fa-plus"></i> Tambah Kurir</button>
    </div>
    <div class="toolbar">
      <div class="search-box"><i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" id="searchKurir" placeholder="Cari nama…"></div>
    </div>
    <div class="table-wrapper" id="kurirTable">Memuat…</div>
  </div>`;

  loadKurirTable();
  $('btnAddKurir').onclick = () => openKurirForm(null);
  $('searchKurir').oninput = debounce(loadKurirTable, 350);
}

async function loadKurirTable(){
  const q = $('searchKurir')?.value || '';
  const list = await api('GET',`/api/kurir?q=${encodeURIComponent(q)}`);
  const rows = list.map(k=>`
    <tr>
      <td>${k.nama}</td><td>${k.id_card||'-'}</td><td>${k.telepon||'-'}</td>
      <td><div class="action-btns">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="openKurirForm(${k.id})"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deleteKurir(${k.id})"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`).join('') || `<tr class="empty-row"><td colspan="4">Tidak ada data</td></tr>`;
  $('kurirTable').innerHTML = `<table>
    <thead><tr><th>Nama</th><th>ID/NIK</th><th>Telepon</th><th>Aksi</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

async function openKurirForm(id){
  let k = {nama:'',id_card:'',telepon:''};
  if(id) k = await api('GET',`/api/kurir/${id}`);
  openModal(id?'Edit Kurir':'Tambah Kurir', `
    <form id="kurirForm" class="form-grid">
      ${fg('Nama Kurir','nama','text',k.nama,'required')}
      ${fg('No. ID / NIK','id_card','text',k.id_card||'')}
      ${fg('Telepon','telepon','text',k.telepon||'')}
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${id?'Simpan':'Tambah'}</button>
      </div>
    </form>`);
  $('kurirForm').onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try{
      id ? await api('PUT',`/api/kurir/${id}`,fd) : await api('POST','/api/kurir',fd);
      toast(id?'Kurir diperbarui':'Kurir ditambahkan','success');
      closeModal(); loadKurirTable();
    }catch(err){ toast(err.message,'error'); }
  };
}

async function deleteKurir(id){
  if(!confirm('Hapus kurir ini?')) return;
  try{ await api('DELETE',`/api/kurir/${id}`); toast('Kurir dihapus','success'); loadKurirTable(); }
  catch(e){ toast(e.message,'error'); }
}

// ════════════════════════════════════════════════════
// TRANSAKSI
// ════════════════════════════════════════════════════
async function transaksi(){
  content.innerHTML = `
  <div class="card">
    <div class="card-header">
      <span class="card-title">Data Transaksi</span>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" id="btnAddTrx"><i class="fa-solid fa-truck"></i> Buat Pengiriman</button>
        <button class="btn btn-success" id="btnAddRetur"><i class="fa-solid fa-rotate-left"></i> Buat Pengembalian</button>
      </div>
    </div>
    <div class="toolbar">
      <div class="search-box" style="max-width:220px">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input type="text" id="searchTrx" placeholder="Filter customer…">
      </div>
      <select id="filterStatus" class="btn btn-ghost" style="padding:8px 12px">
        <option value="">Semua Status</option>
        <option value="menunggu_pengiriman">Menunggu Kirim</option>
        <option value="dalam_pengiriman">Dalam Pengiriman</option>
        <option value="sebagian_dikembalikan">Sebagian Kembali</option>
        <option value="selesai">Selesai</option>
      </select>
      <select id="filterJenis" class="btn btn-ghost" style="padding:8px 12px">
        <option value="">Semua Jenis</option>
        <option value="pengiriman">Pengiriman</option>
        <option value="pengembalian">Pengembalian</option>
      </select>
    </div>
    <div class="table-wrapper" id="trxTable">Memuat…</div>
  </div>`;

  loadTrxTable();
  $('btnAddTrx').onclick  = () => openPengirimanForm(null);
  $('btnAddRetur').onclick = () => openReturStep1();
  $('filterStatus').onchange = loadTrxTable;
  $('filterJenis').onchange  = loadTrxTable;
  $('searchTrx').oninput = debounce(loadTrxTable, 350);
}

const STATUS_OPTIONS = ['menunggu_pengiriman','dalam_pengiriman','sebagian_dikembalikan','selesai'];
const STATUS_LABELS  = {
  menunggu_pengiriman:   'Menunggu Kirim',
  dalam_pengiriman:      'Dalam Pengiriman',
  sebagian_dikembalikan: 'Sebagian Kembali',
  selesai:               'Selesai',
};

async function loadTrxTable(){
  const status = $('filterStatus')?.value || '';
  const jenis  = $('filterJenis')?.value  || '';
  const q      = $('searchTrx')?.value    || '';
  let url = '/api/transaksi?';
  if(status) url += `status=${status}&`;
  if(jenis)  url += `jenis=${jenis}&`;
  const list = await api('GET', url);
  const filtered = q
    ? list.filter(t=>(t.customer_nama||'').toLowerCase().includes(q.toLowerCase()))
    : list;

  const rows = filtered.map(t=>{
    // Status cell: inline select for all transactions
    const statusCell = `
      <select class="inline-status-select" data-id="${t.id}" data-draft="${t.is_draft}" onchange="inlineStatusChange(this)">
        ${STATUS_OPTIONS.map(s=>`<option value="${s}"${t.status===s?' selected':''}>${STATUS_LABELS[s]}</option>`).join('')}
      </select>`;

    // Draft badge for pengiriman
    const draftBadge = t.jenis === 'pengiriman' && t.is_draft
      ? `<span class="badge badge-orange" style="font-size:.72rem;margin-left:4px">Draft</span>` : '';

    // Edit button: only for draft pengiriman, or pengembalian
    const canEdit = t.jenis === 'pengembalian' || t.is_draft;
    const editBtn = canEdit
      ? `<button class="btn btn-ghost btn-sm btn-icon" title="Edit" onclick="${t.jenis==='pengiriman'?`openPengirimanForm(${t.id})`:`openReturForm(${t.id})`}"><i class="fa-solid fa-pen"></i></button>`
      : `<button class="btn btn-ghost btn-sm btn-icon" title="Terkunci" disabled style="opacity:.35"><i class="fa-solid fa-lock"></i></button>`;

    return `<tr>
      <td><b>#${t.id}</b>${draftBadge}</td>
      <td>${t.customer_nama||'-'}</td>
      <td>${t.alamat_nama||'-'}</td>
      <td>${t.jenis==='pengiriman'?'<span class="badge badge-blue">Pengiriman</span>':'<span class="badge badge-green">Pengembalian</span>'}</td>
      <td>${t.transaksi_ref_id ? `<a href="#" onclick="viewTrx(${t.transaksi_ref_id});return false">#${t.transaksi_ref_id}</a>` : '-'}</td>
      <td>${statusCell}</td>
      <td style="text-align:center">${t.jumlah_kirim}</td>
      <td style="text-align:center">${t.jumlah_kembali}</td>
      <td>${t.tgl_kirim||'-'}</td>
      <td><div class="action-btns">
        <button class="btn btn-ghost btn-sm btn-icon" title="Detail" onclick="viewTrx(${t.id})"><i class="fa-solid fa-eye"></i></button>
        ${editBtn}
        <button class="btn btn-danger btn-sm btn-icon" title="Hapus" onclick="deleteTrx(${t.id})"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`;
  }).join('') || `<tr class="empty-row"><td colspan="10">Tidak ada transaksi</td></tr>`;

  $('trxTable').innerHTML = `<table>
    <thead><tr>
      <th>#</th><th>Customer</th><th>Alamat</th><th>Jenis</th><th>Ref Kirim</th><th>Status</th>
      <th>Jml Kirim</th><th>Jml Kembali</th><th>Tgl Kirim</th><th>Aksi</th>
    </tr></thead>
    <tbody>${rows}</tbody></table>`;
}

async function inlineStatusChange(sel){
  const id = +sel.dataset.id;
  const newStatus = sel.value;
  try{
    await api('PATCH', `/api/transaksi/${id}/status`, { status: newStatus });
    toast('Status diperbarui','success');
    // Update draft badge if pengiriman just changed status (cosmetic refresh)
    loadTrxTable();
  }catch(e){
    toast(e.message,'error');
    // revert select visually by reloading
    loadTrxTable();
  }
}

async function viewTrx(id){
  const t = await api('GET',`/api/transaksi/${id}`);
  const paletKirim   = t.palet.filter(p=>p.aksi==='kirim');
  const paletKembali = t.palet.filter(p=>p.aksi==='kembali');
  const draftInfo = t.jenis === 'pengiriman'
    ? dr('Mode', t.is_draft ? '<span class="badge badge-orange">Draft</span>' : '<span class="badge badge-green">Submitted</span>')
    : '';
  openModal(`Detail Transaksi #${id}`, `
    <div class="detail-list">
      ${dr('Customer',          t.customer_nama||'-')}
      ${dr('Alamat Tujuan',     t.alamat_nama||'-')}
      ${dr('Jenis',             t.jenis==='pengiriman'?'<span class="badge badge-blue">Pengiriman</span>':'<span class="badge badge-green">Pengembalian</span>')}
      ${t.transaksi_ref_id ? dr('Referensi Pengiriman', `<a href="#" onclick="closeModal();viewTrx(${t.transaksi_ref_id})">#${t.transaksi_ref_id}</a>`) : ''}
      ${draftInfo}
      ${dr('Status',            statusBadge(t.status))}
      ${dr('Jumlah Kirim',      t.jumlah_kirim)}
      ${dr('Jumlah Kembali',    t.jumlah_kembali)}
      ${dr('Tgl Kirim',         t.tgl_kirim||'-')}
      ${dr('Tgl Kembali',       t.tgl_kembali||'-')}
      ${dr('Kurir Kirim',       t.kurir_kirim_nama||'-')}
      ${dr('Kurir Kembali',     t.kurir_kembali_nama||'-')}
      ${dr('Catatan',           t.catatan||'-')}
      ${dr('Dibuat',            t.dibuat_pada||'-')}
    </div>
    ${paletKirim.length?`<div style="margin-top:16px"><b style="font-size:.85rem">Palet Dikirim:</b>
      <div class="palet-chips" style="margin-top:8px">${paletKirim.map(p=>`<span class="palet-chip kirim">${p.kode} ×${p.qty}</span>`).join('')}</div></div>`:''}
    ${paletKembali.length?`<div style="margin-top:12px"><b style="font-size:.85rem">Palet Dikembalikan:</b>
      <div class="palet-chips" style="margin-top:8px">${paletKembali.map(p=>`<span class="palet-chip kembali">${p.kode} ×${p.qty}</span>`).join('')}</div></div>`:''}
  `);
}

// ── Pengiriman Form ─────────────────────────────────
async function openPengirimanForm(id){
  const [customers, kurirList, paletAll] = await Promise.all([
    api('GET','/api/customer'), api('GET','/api/kurir'), api('GET','/api/palet')
  ]);

  let t = {
    customer_id:'', alamat_id:'', status:'menunggu_pengiriman',
    tgl_kirim:'', kurir_kirim_id:'', catatan:'', palet_kirim:[], is_draft: true
  };
  let existingAlamat = [];
  if(id){
    const r = await api('GET',`/api/transaksi/${id}`);
    t = {...t, ...r};
    t.palet_kirim = r.palet.filter(p=>p.aksi==='kirim').map(p=>({palet_id:p.palet_id, qty:p.qty}));
    if(t.customer_id) existingAlamat = await api('GET',`/api/customer/${t.customer_id}/alamat`);
  }

  const custOpts   = customers.map(c=>`<option value="${c.id}"${t.customer_id==c.id?' selected':''}>${c.nama}</option>`).join('');
  const alamatOpts = existingAlamat.map(a=>`<option value="${a.id}"${t.alamat_id==a.id?' selected':''}>${a.nama}</option>`).join('') || '<option value="">— pilih customer dulu —</option>';
  const kurirOpts  = kurirList.map(c=>`<option value="${c.id}"${t.kurir_kirim_id==c.id?' selected':''}>${c.nama}</option>`).join('');
  const paletAvail = paletAll.filter(p=>p.status==='tersedia' || t.palet_kirim.some(x=>x.palet_id===p.id));

  const paletRows = paletAvail.map(p=>{
    const existing = t.palet_kirim.find(x=>x.palet_id===p.id);
    const qty = existing ? existing.qty : 0;
    return `<tr>
      <td><label style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input type="checkbox" name="palet_check" value="${p.id}" ${existing?'checked':''} onchange="togglePaletQty(this)">
        <span>${p.kode} – ${p.nama} <small style="color:var(--muted)">(${p.ukuran})</small></span>
      </label></td>
      <td style="width:90px">
        <input type="number" id="qty_${p.id}" min="1" value="${qty||1}" style="width:70px;padding:4px 6px;border:1px solid var(--border);border-radius:6px" ${existing?'':'disabled'}>
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="2" style="color:var(--muted);padding:8px">Tidak ada palet tersedia</td></tr>`;

  const draftNote = `<div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:10px 14px;font-size:.85rem;color:#92400e;margin-bottom:4px">
    <i class="fa-solid fa-circle-info" style="margin-right:6px"></i>
    <b>Draft</b> — data bisa diedit lagi. Klik <b>Submit</b> untuk mengunci transaksi dan mulai proses pengiriman.
  </div>`;

  openModal(id?'Edit Pengiriman':'Buat Pengiriman', `
    ${draftNote}
    <form id="trxForm" class="form-grid">
      <div class="form-group">
        <label>Customer *</label>
        <select name="customer_id" id="trxCust" required onchange="onCustChange(this.value)">
          <option value="">— pilih —</option>${custOpts}
        </select>
      </div>
      <div class="form-group">
        <label>Alamat Tujuan *</label>
        <select name="alamat_id" id="trxAlamat" required><option value="">— pilih —</option>${alamatOpts}</select>
      </div>
      <div class="form-group">
        <label>Status *</label>
        <select name="status">
          ${STATUS_OPTIONS.map(s=>`<option value="${s}"${t.status===s?' selected':''}>${STATUS_LABELS[s]}</option>`).join('')}
        </select>
      </div>
      ${fg('Tanggal & Waktu Kirim','tgl_kirim','datetime-local', t.tgl_kirim ? t.tgl_kirim.replace(' ','T'):'')}
      <div class="form-group">
        <label>Kurir Kirim</label>
        <select name="kurir_kirim_id"><option value="">— pilih —</option>${kurirOpts}</select>
      </div>
      <div class="form-group full">
        <label>Palet Dikirim</label>
        <table style="width:100%;border-collapse:collapse;font-size:.88rem">
          <thead><tr>
            <th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border)">Palet</th>
            <th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border)">Qty</th>
          </tr></thead>
          <tbody id="paletKirimRows">${paletRows}</tbody>
        </table>
      </div>
      <div class="form-group full"><label>Catatan</label><textarea name="catatan">${t.catatan||''}</textarea></div>
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" name="action" value="draft" class="btn btn-ghost" style="border-color:var(--warning);color:var(--warning)">
          <i class="fa-solid fa-floppy-disk"></i> Simpan Draft
        </button>
        <button type="submit" name="action" value="submit" class="btn btn-primary">
          <i class="fa-solid fa-paper-plane"></i> Submit
        </button>
      </div>
    </form>`);

  // Track which submit button was clicked
  let submitAction = 'draft';
  $('trxForm').querySelectorAll('[type=submit]').forEach(btn => {
    btn.addEventListener('click', () => { submitAction = btn.value; });
  });

  $('trxForm').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const checked = [...document.querySelectorAll('[name=palet_check]:checked')];
    const palet_kirim = checked.map(cb=>({
      palet_id: +cb.value,
      qty: +($(`qty_${cb.value}`)?.value || 1)
    }));
    const body = {
      customer_id:    +fd.get('customer_id'),
      alamat_id:      +fd.get('alamat_id'),
      jenis:          'pengiriman',
      status:          fd.get('status'),
      tgl_kirim:       fd.get('tgl_kirim') || null,
      kurir_kirim_id:  fd.get('kurir_kirim_id') ? +fd.get('kurir_kirim_id') : null,
      catatan:         fd.get('catatan'),
      palet_kirim,
      is_draft:        submitAction === 'draft',
    };
    try{
      id ? await api('PUT',`/api/transaksi/${id}`,body) : await api('POST','/api/transaksi',body);
      toast(submitAction==='draft' ? 'Draft disimpan' : 'Pengiriman disubmit','success');
      closeModal(); loadTrxTable();
    }catch(err){ toast(err.message,'error'); }
  };
}

function togglePaletQty(cb){
  const qtyInput = $(`qty_${cb.value}`);
  if(qtyInput) qtyInput.disabled = !cb.checked;
}

// ── Pengembalian Step 1: ask for pengiriman ID ──────
function openReturStep1(){
  openModal('Buat Pengembalian', `
    <div class="form-grid cols-1">
      <p style="color:var(--muted);font-size:.9rem;margin:0 0 8px">Masukkan ID transaksi pengiriman yang akan dikembalikan paletnya.</p>
      <div class="form-group">
        <label>ID Transaksi Pengiriman *</label>
        <input type="number" id="refTrxId" min="1" placeholder="contoh: 5" style="width:100%">
      </div>
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="button" class="btn btn-primary" onclick="loadReturForm()">Lanjut</button>
      </div>
    </div>`);
}

async function loadReturForm(){
  const refId = +($('refTrxId')?.value || 0);
  if(!refId){ toast('Masukkan ID transaksi','error'); return; }
  let refData;
  try{
    refData = await api('GET',`/api/transaksi/${refId}/palet_kirim`);
  }catch(e){
    toast(e.message,'error'); return;
  }
  if(!refData.palet || refData.palet.length === 0){
    toast('Transaksi tidak memiliki palet yang bisa dikembalikan','error'); return;
  }
  await openReturForm(null, refId, refData);
}

// ── Pengembalian Form ───────────────────────────────
async function openReturForm(id, refId, refData){
  const [customers, kurirList] = await Promise.all([
    api('GET','/api/customer'), api('GET','/api/kurir')
  ]);

  let t = {
    customer_id:'', alamat_id:'', status:'selesai',
    tgl_kembali:'', kurir_kembali_id:'', catatan:'',
    transaksi_ref_id: refId || '', palet_kembali:[]
  };
  let existingAlamat = [];
  let paletSumber = refData ? refData.palet : [];

  if(id){
    const r = await api('GET',`/api/transaksi/${id}`);
    t = {...t, ...r};
    t.palet_kembali = r.palet.filter(p=>p.aksi==='kembali').map(p=>({palet_id:p.palet_id, qty:p.qty}));
    if(t.customer_id) existingAlamat = await api('GET',`/api/customer/${t.customer_id}/alamat`);
    if(!paletSumber.length && t.transaksi_ref_id){
      try{
        const rd = await api('GET',`/api/transaksi/${t.transaksi_ref_id}/palet_kirim`);
        paletSumber = rd.palet;
        refData = rd;
      }catch(e){}
    }
  }

  // Auto-fill customer + alamat from referenced pengiriman if creating new
  if(!id && refData){
    // Fetch the original pengiriman to get its customer_id and alamat_id
    try{
      const srcTrx = await api('GET',`/api/transaksi/${refData.transaksi_id}`);
      if(!t.customer_id) t.customer_id = srcTrx.customer_id;
      if(!t.alamat_id)   t.alamat_id   = srcTrx.alamat_id;
      existingAlamat = await api('GET',`/api/customer/${t.customer_id}/alamat`);
    }catch(e){}
  }

  const custOpts   = customers.map(c=>`<option value="${c.id}"${t.customer_id==c.id?' selected':''}>${c.nama}</option>`).join('');
  const alamatOpts = existingAlamat.map(a=>`<option value="${a.id}"${t.alamat_id==a.id?' selected':''}>${a.nama}</option>`).join('') || '<option value="">— pilih customer dulu —</option>';
  const kurirOpts  = kurirList.map(c=>`<option value="${c.id}"${t.kurir_kembali_id==c.id?' selected':''}>${c.nama}</option>`).join('');

  const refInfo = refData ? `
    <div style="background:var(--surface-alt,#f8fafc);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:4px;font-size:.88rem">
      <b>Referensi Pengiriman #${refData.transaksi_id}</b>
      ${refData.customer_nama ? ` — ${refData.customer_nama}` : ''}
      ${refData.tgl_kirim ? ` &nbsp;|&nbsp; Dikirim: ${refData.tgl_kirim}` : ''}
    </div>` : '';

  const paletRows = paletSumber.map(p=>{
    const existing = t.palet_kembali.find(x=>x.palet_id===p.palet_id);
    const qty = existing ? existing.qty : (p.qty_sisa > 0 ? p.qty_sisa : 0);
    const maxQty = p.qty_sisa !== undefined ? p.qty_sisa : p.qty_kirim;
    return `<tr>
      <td><label style="display:flex;align-items:center;gap:8px;cursor:pointer">
        <input type="checkbox" name="palet_check_ret" value="${p.palet_id}" ${(existing||p.qty_sisa>0)?'checked':''} onchange="togglePaletQtyRet(this)">
        <span>${p.kode} – ${p.nama} <small style="color:var(--muted)">(${p.ukuran})</small></span>
      </label></td>
      <td style="color:var(--muted);font-size:.82rem;white-space:nowrap">
        Dikirim: ${p.qty_kirim||'-'}${p.qty_sudah_kembali ? ` &nbsp;|&nbsp; Sudah kembali: ${p.qty_sudah_kembali}` : ''}&nbsp;|&nbsp; Sisa: <b>${maxQty}</b>
      </td>
      <td style="width:90px">
        <input type="number" id="qtyret_${p.palet_id}" min="1" max="${maxQty}" value="${qty}" style="width:70px;padding:4px 6px;border:1px solid var(--border);border-radius:6px" ${(existing||p.qty_sisa>0)?'':'disabled'}>
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="3" style="color:var(--muted);padding:8px">Tidak ada palet dari pengiriman ini</td></tr>`;

  openModal(id?'Edit Pengembalian':'Buat Pengembalian', `
    <form id="returForm" class="form-grid">
      ${refInfo}
      <input type="hidden" name="transaksi_ref_id" value="${t.transaksi_ref_id}">
      <div class="form-group">
        <label>Customer *</label>
        <select name="customer_id" id="trxCust" required onchange="onCustChange(this.value)">
          <option value="">— pilih —</option>${custOpts}
        </select>
      </div>
      <div class="form-group">
        <label>Alamat Asal *</label>
        <select name="alamat_id" id="trxAlamat" required><option value="">— pilih —</option>${alamatOpts}</select>
      </div>
      <div class="form-group">
        <label>Status</label>
        <input type="hidden" name="status" value="selesai">
        <div style="padding:8px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;color:#166534;font-size:.88rem">
          <i class="fa-solid fa-circle-check" style="margin-right:6px"></i> Selesai (otomatis)
        </div>
      </div>
      ${fg('Tanggal & Waktu Kembali','tgl_kembali','datetime-local', t.tgl_kembali ? t.tgl_kembali.replace(' ','T'):'')}
      <div class="form-group">
        <label>Kurir Pengembalian</label>
        <select name="kurir_kembali_id"><option value="">— pilih —</option>${kurirOpts}</select>
      </div>
      <div class="form-group full">
        <label>Palet Dikembalikan</label>
        <table style="width:100%;border-collapse:collapse;font-size:.88rem">
          <thead><tr>
            <th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border)">Palet</th>
            <th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border)">Info</th>
            <th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border)">Qty Kembali</th>
          </tr></thead>
          <tbody>${paletRows}</tbody>
        </table>
      </div>
      <div class="form-group full"><label>Catatan</label><textarea name="catatan">${t.catatan||''}</textarea></div>
      <div class="form-actions full">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary"><i class="fa-solid fa-circle-check"></i> Catat Pengembalian</button>
      </div>
    </form>`);

  $('returForm').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const checked = [...document.querySelectorAll('[name=palet_check_ret]:checked')];
    const palet_kembali = checked.map(cb=>({
      palet_id: +cb.value,
      qty: +($(`qtyret_${cb.value}`)?.value || 1)
    }));
    const body = {
      customer_id:       +fd.get('customer_id'),
      alamat_id:         +fd.get('alamat_id'),
      jenis:             'pengembalian',
      status:            'selesai',
      tgl_kembali:        fd.get('tgl_kembali') || null,
      kurir_kembali_id:   fd.get('kurir_kembali_id') ? +fd.get('kurir_kembali_id') : null,
      transaksi_ref_id:   +fd.get('transaksi_ref_id') || null,
      catatan:            fd.get('catatan'),
      palet_kembali,
    };
    try{
      id ? await api('PUT',`/api/transaksi/${id}`,body) : await api('POST','/api/transaksi',body);
      toast(id?'Pengembalian diperbarui':'Pengembalian dicatat','success');
      closeModal(); loadTrxTable();
    }catch(err){ toast(err.message,'error'); }
  };
}

function togglePaletQtyRet(cb){
  const qtyInput = $(`qtyret_${cb.value}`);
  if(qtyInput) qtyInput.disabled = !cb.checked;
}

async function onCustChange(custId){
  const sel = $('trxAlamat');
  if(!custId){ sel.innerHTML='<option value="">— pilih —</option>'; return; }
  const list = await api('GET',`/api/customer/${custId}/alamat`);
  sel.innerHTML = list.map(a=>`<option value="${a.id}">${a.nama}</option>`).join('') || '<option value="">Tidak ada alamat</option>';
}

async function deleteTrx(id){
  if(!confirm('Hapus transaksi ini? Status palet akan dikembalikan ke tersedia.')) return;
  try{ await api('DELETE',`/api/transaksi/${id}`); toast('Transaksi dihapus','success'); loadTrxTable(); }
  catch(e){ toast(e.message,'error'); }
}

// ── Form Helpers ────────────────────────────────────
function fg(label, name, type, value='', attrs=''){
  return `<div class="form-group">
    <label>${label}</label>
    <input type="${type}" name="${name}" value="${esc(String(value??''))}" ${attrs}>
  </div>`;
}
function fgLabel(label){ return `<label>${label}</label>`; }
function dr(label, value){ return `<div class="detail-row"><span class="detail-label">${label}</span><span class="detail-value">${value}</span></div>`; }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;'); }
function debounce(fn, ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }

// ── Boot ────────────────────────────────────────────
dashboard();
