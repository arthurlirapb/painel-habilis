// cronograma-drive: recebe o PDF do cronograma feito no Painel e guarda no Google Drive de Arthur.
// Quem pede é conferido pelo banco (as_drive_preparar só aceita aluno da carteira do assessor; o teste só aceita Arthur).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!, SERV = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "Access-Control-Allow-Origin": "https://arthurlirapb.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const sai = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const rpc = async (fn: string, args: unknown, apikey: string, tok: string) => {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey, Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* vazio */ }
  if (!r.ok) throw new Error((j && j.message) || "acesso negado");
  return j;
};
const segredos = async () => {
  const r = await fetch(`${URL_SB}/rest/v1/habilis_segredos?select=k,v&k=in.(assessoria_drive_url,assessoria_drive_token)`, { headers: { apikey: SERV, Authorization: `Bearer ${SERV}` } });
  if (!r.ok) throw new Error("configuração do Drive indisponível");
  return Object.fromEntries((await r.json()).map((x: { k: string; v: string }) => [x.k, x.v]));
};
const drive = async (url: string, corpo: unknown) => {
  if (!/^https:\/\/script\.google\.com\//.test(url)) throw new Error("endereço do Drive inválido");
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), redirect: "follow", signal: AbortSignal.timeout(50000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error("o script do Google não respondeu como esperado: confira a implantação"); }
  if (!j.ok) throw new Error(j.erro || "o Google Drive recusou o arquivo");
  return j;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return sai({ ok: false, erro: "use POST" }, 405);
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok || tok === ANON) return sai({ ok: false, erro: "entre no Painel" }, 401);
  try {
    if (+(req.headers.get("content-length") || 0) > 6e6) return sai({ ok: false, erro: "arquivo grande demais" }, 413);
    const b = await req.json();
    if (b.teste) {
      await rpc("as_drive_config", { p_url: "" }, ANON, tok);
      const s = await segredos(); if (!s.assessoria_drive_url) return sai({ ok: false, erro: "o Drive ainda não foi ligado" }, 409);
      const j = await drive(s.assessoria_drive_url, { codigo: s.assessoria_drive_token, teste: true });
      return sai({ ok: true, pasta: j.pasta });
    }
    const id = Number(b.id), pdf = String(b.pdf || "");
    if (!Number.isInteger(id) || !pdf.startsWith("JVBER") || pdf.length > 5e6) return sai({ ok: false, erro: "PDF inválido" }, 400);
    const p = await rpc("as_drive_preparar", { p_id: id }, ANON, tok), s = await segredos();
    if (!s.assessoria_drive_url) return sai({ ok: false, pendente: true, erro: "o Drive ainda não foi ligado" }, 409);
    try {
      const j = await drive(s.assessoria_drive_url, { codigo: s.assessoria_drive_token, turma: p.turma, aluno: p.aluno, arquivo: p.arquivo, pdf });
      await rpc("as_drive_marcar", { p_id: id, p_ok: true, p_url: j.url || null, p_erro: null }, SERV, SERV);
      return sai({ ok: true, url: j.url });
    } catch (e) {
      await rpc("as_drive_marcar", { p_id: id, p_ok: false, p_url: null, p_erro: String((e as Error).message) }, SERV, SERV).catch(() => {});
      throw e;
    }
  } catch (e) { return sai({ ok: false, erro: String((e as Error).message || e) }, 400); }
});
