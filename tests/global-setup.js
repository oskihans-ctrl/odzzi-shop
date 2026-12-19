// Finds where the prototype is served: /prototype/ (project root served) or / (prototype folder served).
// Override with PROTO_BASE=/some/path/ . Workers inherit the env var set here.
module.exports = async (config) => {
  if (process.env.PROTO_BASE) return;
  const base = config.projects[0].use.baseURL;
  for (const candidate of ['/prototype/', '/']) {
    try {
      const r = await fetch(new URL(candidate + 'produkt.html', base));
      if (r.ok) { process.env.PROTO_BASE = candidate; return; }
    } catch { /* server down → tests will fail loudly */ }
  }
  throw new Error(`Nie znaleziono produkt.html pod ${base} (próbowano /prototype/ i /). Czy serwer statyczny działa?`);
};
