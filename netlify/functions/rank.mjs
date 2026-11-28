import { getStore } from "@netlify/blobs";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const clean = (s, n) =>
  String(s || "").replace(/[^\p{L}\p{N} _.\-]/gu, "").trim().slice(0, n);

export const handler = async (event) => {
  const store = getStore("chainheroes");

  if (event.httpMethod === "GET") {
    const top = (await store.get("top", { type: "json" })) || [];
    return json(200, top);
  }
  if (event.httpMethod !== "POST") return json(405, { error: "método" });

  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "json inválido" }); }

  const name = clean(b.name, 16);
  if (name.length < 2) return json(400, { error: "nome muito curto" });

  const power = Number(b.power);
  const pl = Number(b.pl);
  const r = Number(b.stage && b.stage.r);
  const l = Number(b.stage && b.stage.l);
  if (!Number.isFinite(power) || power < 0) return json(400, { error: "poder inválido" });
  if (!Number.isInteger(pl) || pl < 1 || pl > 5000) return json(400, { error: "nível inválido" });
  if (!Number.isInteger(r) || r < 0 || r > 3 || !Number.isInteger(l) || l < 0 || l > 9)
    return json(400, { error: "fase inválida" });
  // Proteção básica contra trapaça: poder absurdo para o nível do jogador é recusado.
  if (power > 5000 * pl) return json(400, { error: "valor fora do esperado" });

  const heroes = Array.isArray(b.heroes)
    ? b.heroes.slice(0, 60).map((h) => ({
        n: clean(h.n, 30),
        lv: Math.max(1, Math.min(999, Math.floor(Number(h.lv) || 1))),
      }))
    : [];
  const team = Array.isArray(b.team) ? b.team.slice(0, 4).map((x) => clean(x, 30)) : [];

  const entry = {
    name,
    power: Math.round(power),
    pl,
    stage: { r, l, rn: clean(b.stage.rn, 30) },
    heroes,
    team,
    at: Date.now(),
  };

  let top = (await store.get("top", { type: "json" })) || [];
  const old = top.find((e) => e.name === name);
  // Cada nome guarda só o melhor resultado.
  if (!old || entry.power > old.power) {
    top = top.filter((e) => e.name !== name);
    top.push(entry);
  }
  top.sort((a, c) => c.power - a.power);
  top = top.slice(0, 10);
  await store.setJSON("top", top);
  return json(200, { ok: true, top });
};
    
