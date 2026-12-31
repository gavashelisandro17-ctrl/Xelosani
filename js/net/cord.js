'use strict';
/* WebSocket, რომელიც თავისით აღდგება.
   ტელეფონი გვერდს აჩერებს, როცა ადამიანი სხვა აპში გადადის (მაგალითად, მეგობარს კოდს უგზავნის). მერე კავშირი უკვე მკვდარია, ბრაუზერი კი მას ზოგჯერ ისევ ღიად თვლის,
   ახლად გახსნილიც შეიძლება „იხსნებოდეს“ დაუსრულებლად. ამიტომ: რაც დროზე არ დადასტურდა, იცვლება, ეკრანზე დაბრუნებისას კი ყველა კავშირი თავიდან იხსნება.
   on: open() · data(ტექსტი ან ბაიტები) · shut(ზედიზედ მერამდენე წარუმატებლობაა; 0: თვითონ ვცვლით) */
class Cord {
  static live = new Set(); static heard = new Set();
  constructor(url, proto, on) { Object.assign(this, { url, proto, on, ws: null, n: 0, t: 0, w: 0, dead: 0 }); Cord.live.add(this); this.go(); }
  go() {
    let me; try { me = this.ws = this.proto ? new WebSocket(this.url, this.proto) : new WebSocket(this.url); } catch { this.ws = null; this.t = setTimeout(() => this.miss(), 0); return; } me.binaryType = 'arraybuffer'; this.w = setTimeout(() => this.cut(me), Cord.FIRST);
    me.onopen = () => { if (me === this.ws) this.on.open(); }; me.onmessage = e => { if (me === this.ws) this.on.data(e.data); }; me.onclose = me.onerror = () => this.cut(me);
  }
  /* სერვერმა გვიპასუხა: კავშირი ნამდვილია */
  ok() { clearTimeout(this.w); this.n = 0; }
  send(d) { if (this.ws?.readyState === 1) this.ws.send(d); } get load() { return this.ws?.bufferedAmount || 0; }
  drop() { const me = this.ws; this.ws = null; clearTimeout(this.t); clearTimeout(this.w); if (me) try { me.close(); } catch { /* ჯერ არც იყო ღია */ } }
  miss() { if (this.dead) return; this.on.shut?.(++this.n); if (!this.dead && !this.ws) this.t = setTimeout(() => this.go(), Math.min(12000, 500 << Math.min(this.n, 5))); }
  /* ეს კავშირი აღარ ვარგა */
  cut(me = this.ws) { if (this.dead || !me || me !== this.ws) return; this.drop(); this.miss(); }
  wake() { if (this.dead) return; const was = this.ws; this.drop(); this.n = 0; if (was) this.on.shut?.(0); if (!this.dead) this.go(); }
  close() { this.dead = 1; Cord.live.delete(this); this.drop(); }

  /* ეკრანზე დავბრუნდით ან ქსელი შეიცვალა */
  static wake() { for (const c of [...Cord.live]) c.wake(); for (const f of [...Cord.heard]) f(); }
}
/* ამდენ ხანში სერვერი უნდა გამოგვეხმაუროს. AWAY: ამაზე მოკლე გასვლას ტელეფონი ვერ ამჩნევს */
Cord.FIRST = 7000; Cord.AWAY = 2500;
{ let at = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { at = Date.now(); return; } if (at && Date.now() - at > Cord.AWAY) Cord.wake(); at = 0; }); addEventListener('pageshow', e => { if (e.persisted) Cord.wake(); }); addEventListener('online', () => Cord.wake()); }
