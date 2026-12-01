// Vercel serverless function: GET /api/weather
// Keeps the Indji key on the server, out of the browser.
// Set these in Vercel > Project > Settings > Environment Variables, then redeploy:
//   INDJI_API_KEY     the key from Indji
//   INDJI_ALERTS_URL  the Indji endpoint that lists active alerts for our area
// Until both are set this answers 501 and the site keeps showing its sample alerts.
// Answer shape the site expects:
//   { source:'indji', at, alerts:[{ name, area, until (ms), act, lat, lon, r (degrees), geo (GeoJSON geometry) }] }

module.exports = async (req, res) => {
  const key = process.env.INDJI_API_KEY, url = process.env.INDJI_ALERTS_URL;
  if (!key || !url) return res.status(501).json({ source: 'none', error: 'Indji is not set up yet' });
  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
  try {
    // TODO when the Indji docs arrive: confirm how the key is sent (header name) and map their fields in toAlerts.
    const r = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } });
    if (!r.ok) return res.status(502).json({ error: `Indji answered ${r.status}` });
    return res.status(200).json({ source: 'indji', at: Date.now(), alerts: toAlerts(await r.json()) });
  } catch (e) {
    return res.status(502).json({ error: 'Could not reach Indji' });
  }
};

// Accepts GeoJSON or a plain list and turns it into the site's alert shape.
function toAlerts(j) {
  const list = j && j.type === 'FeatureCollection' ? j.features : Array.isArray(j) ? j : (j && j.alerts) || [];
  return list.map(x => {
    const p = x.properties || x;
    return {
      name: p.name || p.event || p.title || 'Weather alert',
      area: p.area || p.areaDesc || '',
      until: Date.parse(p.until || p.expires || p.end) || null,
      act: p.act || p.instruction || '',
      lat: p.lat, lon: p.lon, r: p.r,
      geo: x.geometry || null
    };
  });
}
