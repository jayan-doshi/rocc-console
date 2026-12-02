// Vercel serverless function: GET /api/weather
// Calls Indji with the key and secret kept on the server, out of the browser.
//
// Set in Vercel > Project > Settings > Environment Variables (Production and Preview), then redeploy:
//   INDJI_API_KEY      key from Indji
//   INDJI_API_SECRET   secret from Indji
//   INDJI_ALERTS_URL   the Indji address that lists active alerts (ask Indji support: "the API endpoint for active alerts")
//   INDJI_AUTH         optional, how Indji wants the key sent:
//                        basic   (default) key and secret as a username and password
//                        bearer  "Authorization: Bearer <key>"
//                        headers X-API-Key and X-API-Secret headers
//                        query   ?api_key=...&api_secret=... on the address
// Until INDJI_ALERTS_URL is set this answers 501 and the site uses the National Weather Service instead.
// Open /api/weather in a browser to see whether Indji answered; it shows the status, never the key.
// Answer shape the site expects:
//   { source:'indji', at, alerts:[{ name, area, until (ms), act, lat, lon, r (degrees), geo (GeoJSON geometry) }] }

module.exports = async (req, res) => {
  const key = process.env.INDJI_API_KEY, secret = process.env.INDJI_API_SECRET || '', url = process.env.INDJI_ALERTS_URL;
  if (!key || !url) return res.status(501).json({ source: 'none', error: 'Indji is not set up yet: INDJI_API_KEY and INDJI_ALERTS_URL are needed' });
  const mode = (process.env.INDJI_AUTH || 'basic').toLowerCase();
  const headers = { Accept: 'application/json' };
  let target = url;
  if (mode === 'bearer') headers.Authorization = `Bearer ${key}`;
  else if (mode === 'headers') { headers['X-API-Key'] = key; if (secret) headers['X-API-Secret'] = secret; }
  else if (mode === 'query') { const u = new URL(url); u.searchParams.set('api_key', key); if (secret) u.searchParams.set('api_secret', secret); target = u.toString(); }
  else headers.Authorization = 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
  try {
    const r = await fetch(target, { headers });
    if (!r.ok) return res.status(502).json({ source: 'none', error: `Indji answered ${r.status} ${r.statusText}`, auth: mode });
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json({ source: 'indji', at: Date.now(), alerts: toAlerts(await r.json()) });
  } catch (e) {
    return res.status(502).json({ source: 'none', error: 'Could not reach Indji or read its answer', auth: mode });
  }
};

// Accepts GeoJSON or a plain list and turns it into the site's alert shape. Adjust field names here if Indji uses others.
function toAlerts(j) {
  const list = j && j.type === 'FeatureCollection' ? j.features : Array.isArray(j) ? j : (j && (j.alerts || j.data || j.items)) || [];
  return list.map(x => {
    const p = x.properties || x;
    return {
      name: p.name || p.event || p.title || p.type || 'Weather alert',
      area: p.area || p.areaDesc || p.region || '',
      until: Date.parse(p.until || p.expires || p.end || p.endTime) || null,
      act: p.act || p.instruction || p.description || '',
      lat: p.lat ?? p.latitude, lon: p.lon ?? p.longitude, r: p.r,
      geo: x.geometry || p.geometry || null
    };
  });
}
