'use strict';
/* smsoffice.ge, API v2. გასაღები POST-ის ტანში მიდის, რომ მისამართში არ ჩანდეს. */
const smsoffice = ({ key, sender, url = 'https://smsoffice.ge/api/v2/send/' }) => async (phone, content) => {
  const r = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({ key, sender, destination: '995' + phone, content, urgent: 'true' }),
    signal: AbortSignal.timeout(10000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.Success !== true) throw new Error(`smsoffice: HTTP ${r.status}, კოდი ${j.ErrorCode ?? '?'}, ${j.Message ?? ''}`);
};

/* მხოლოდ დეველოპმენტისთვის: SMS ტერმინალში იბეჭდება */
const terminal = async (phone, content) => console.log(`[SMS → ${phone}] ${content}`);

module.exports = { smsoffice, terminal };
