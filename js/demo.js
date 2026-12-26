/* საჩვენებელი რეჟიმი სერვერის გარეშე: SMS არ იგზავნება, პაროლი არსად ინახება.
   ნამდვილ საიტზე ეს ფაილი არ იტვირთება (server/server.js მას არ გასცემს). */
window.demoApi = (() => {
  const KEY = 'ga-lift-demo';
  let d = { user: null, users: [], orders: [] }, code = '';
  try { d = { ...d, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };
  const norm = v => { const n = String(v).replace(/\D/g, '').replace(/^995(?=5\d{8}$)/, ''); if (!/^5\d{8}$/.test(n)) throw new Error('ჩაწერეთ ქართული მობილურის ნომერი: 9 ციფრი, იწყება 5-ით.'); return n; };
  const find = p => d.users.find(u => u.phone === p);
  const me = () => { const u = find(d.user); return u ? { ...u, admin: true } : null; };
  const api = {
    me: () => ({ user: me() }),
    code: b => { norm(b.phone); code = String(Math.floor(Math.random() * 1e6)).padStart(6, '0'); },
    confirm: b => {
      const phone = norm(b.phone), u = find(phone);
      if (!code || b.code !== code) throw new Error('კოდი არასწორია.');
      code = '';
      if (b.mode === 'reset' && !u) throw new Error('ამ ნომრით ანგარიში არ არსებობს. დარეგისტრირდით.');
      if (b.mode !== 'reset' && u) throw new Error('ეს ნომერი უკვე რეგისტრირებულია. შედით ან აღადგინეთ პაროლი.');
      if (!u) { d.users.push({ name: b.name, phone, at: Date.now() }); d.orders.forEach(o => { if (!o.account && o.phone === phone) o.account = phone; }); }
      d.user = phone; return { user: me() };
    },
    login: b => { const p = norm(b.phone); if (!find(p)) throw new Error('ამ ნომრით ანგარიში არ არსებობს. ჯერ დარეგისტრირდით.'); d.user = p; return { user: me() }; },
    logout: () => { d.user = null; },
    orders: b => {
      if (!b) return { orders: d.orders.filter(o => o.account === d.user).reverse() };
      let phone = b.phone; try { phone = norm(phone); } catch {}
      const id = d.orders.length + 1;
      d.orders.push({ id, ...b, phone, account: d.user, status: 'new', price: null, reply: '', at: Date.now() });
      return { id };
    },
    'admin/orders': () => ({ orders: [...d.orders].reverse() }),
    'admin/users': () => ({ users: d.users.map(u => { const o = d.orders.filter(x => x.account === u.phone); return { ...u, orders: o.length, paid: o.reduce((s, x) => s + (x.price || 0), 0) }; }) }),
    'admin/order': b => { if (b.price && !/^\d+$/.test(b.price)) throw new Error('თანხა ჩაწერეთ მთელი რიცხვით, ლარებში.'); Object.assign(d.orders.find(o => o.id === b.id), { status: b.status, price: b.price ? +b.price : null, reply: b.reply }); },
  };
  const call = async (path, body) => { const r = api[path](body); save(); return structuredClone(r ?? {}); };
  call.code = () => code;
  return call;
})();
