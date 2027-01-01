// O que a turma toda joga: manda o resumo deste aparelho e busca os números somados.
import { perfil } from "./perfil.js";

/** Manda quantas vezes este aparelho abriu cada jogo e as notas. É sempre o total, então repetir não soma de novo. */
export async function sincroniza() {
  const p = perfil(), jogos = Object.fromEntries(Object.entries(p.jogos).map(([id, j]) => [id, [j.vezes, p.notas[id] || 0]]));
  try {
    await fetch("/comunidade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aparelho: p.aparelho, jogos }), keepalive: true });
  } catch { /* sem internet agora: vai na próxima */ }
}

let numeros = {};
/** { pessoas, vezes, nota, notas } de um jogo. Tudo zero quando ninguém jogou ainda. */
export const de = (id) => numeros[id] || { pessoas: 0, vezes: 0, nota: null, notas: 0 };

export async function busca() {
  try {
    const r = await fetch("/comunidade");
    if (r.ok) numeros = (await r.json()).jogos;
  } catch { /* fica com o que já tinha */ }
}

/** Mais gente primeiro; no empate, quem foi aberto mais vezes. */
export const maisJogados = (ids) => ids.filter((id) => de(id).pessoas).sort((a, b) => de(b).pessoas - de(a).pessoas || de(b).vezes - de(a).vezes);
