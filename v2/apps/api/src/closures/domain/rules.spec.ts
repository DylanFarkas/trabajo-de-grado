import {
  applyAdminExtension,
  applyAdminResolution,
  checkCanVote,
  checkReportLimits,
  initialAdminState,
  initialCommunityState,
  recalc,
  reputationDeltas,
  type ClosureState,
  type VoteState,
} from "./rules.js";

const HOUR = 60 * 60 * 1000;
const T0 = new Date("2026-10-20T15:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60 * 1000);

function community(onSite: boolean, now = T0): ClosureState {
  return { reportedBy: "autor", resolvedBy: null, resolvedAt: null, onSiteReport: onSite, ...initialCommunityState(onSite, now) };
}

/** Aplica un voto como lo hace el servicio: upsert del voto y recálculo con extend = "sigue cerrada". */
function vote(closure: ClosureState, votes: VoteState[], next: VoteState, now: Date) {
  checkCanVote(closure, next.voterId, now);
  const merged = [...votes.filter((v) => v.voterId !== next.voterId), next];
  const patch = recalc(closure, merged, next.vote === "still_closed", now)!;
  const updated = { ...closure, ...patch } as ClosureState;
  return { closure: updated, votes: merged, reputation: reputationDeltas(closure, updated, merged) };
}

describe("alta de un reporte", () => {
  it("a distancia nace candidato con 1 punto y vence en 2 h", () => {
    expect(initialCommunityState(false, T0)).toMatchObject({
      status: "candidate",
      confirmScore: 1,
      expiresAt: new Date(T0.getTime() + 2 * HOUR),
    });
  });

  it("en el sitio nace provisional con 2 puntos y vence en 4 h", () => {
    expect(initialCommunityState(true, T0)).toMatchObject({
      status: "provisional",
      confirmScore: 2,
      expiresAt: new Date(T0.getTime() + 4 * HOUR),
    });
  });

  it("limita a 3 reportes abiertos y 5 por día", () => {
    expect(() => checkReportLimits(2, 4)).not.toThrow();
    expect(() => checkReportLimits(3, 0)).toThrow("Tienes 3 reportes activos. Espera a que se resuelvan.");
    expect(() => checkReportLimits(0, 5)).toThrow("Llegaste al límite de 5 reportes por día.");
  });

  it("un cierre del admin nace confirmado y dura máximo 90 días", () => {
    expect(initialAdminState(24, T0)).toMatchObject({ source: "admin", status: "confirmed", confirmedAt: T0 });
    expect(() => initialAdminState(90 * 24 + 1, T0)).toThrow("Un cierre dura como máximo 90 días.");
    expect(() => initialAdminState(0, T0)).toThrow("El cierre necesita una fecha de fin futura.");
  });
});

describe("escenario E19 → P9 de vias_cerradas.md", () => {
  it("en el sitio: 2 → 4 → 6 confirmado → dos 'ya está abierta' lo reabren", () => {
    let state = { closure: community(true), votes: [] as VoteState[], reputation: new Map<string, number>() };
    expect(state.closure).toMatchObject({ status: "provisional", confirmScore: 2 });

    state = vote(state.closure, state.votes, { voterId: "cuenta2", vote: "still_closed", onSite: true }, at(10));
    expect(state.closure).toMatchObject({ status: "provisional", confirmScore: 4, denyScore: 0 });
    expect(state.reputation.size).toBe(0);

    state = vote(state.closure, state.votes, { voterId: "admin", vote: "still_closed", onSite: true }, at(20));
    expect(state.closure).toMatchObject({ status: "confirmed", confirmScore: 6, confirmedAt: at(20) });
    expect(state.closure.expiresAt).toEqual(new Date(at(20).getTime() + 12 * HOUR));
    expect(Object.fromEntries(state.reputation)).toEqual({ autor: 2, cuenta2: 1, admin: 1 });

    state = vote(state.closure, state.votes, { voterId: "cuenta2", vote: "now_open", onSite: true }, at(30));
    expect(state.closure).toMatchObject({ status: "provisional", confirmScore: 4, denyScore: 2 });

    state = vote(state.closure, state.votes, { voterId: "admin", vote: "now_open", onSite: true }, at(40));
    expect(state.closure).toMatchObject({ status: "reopened", confirmScore: 2, denyScore: 4, resolvedAt: at(40) });
    // Se había confirmado antes: reabrirlo no castiga al autor.
    expect(state.reputation.size).toBe(0);
  });

  it("un reporte a distancia no se vuelve provisional sin un testigo en el sitio", () => {
    let state = { closure: community(false), votes: [] as VoteState[] };
    state = vote(state.closure, state.votes, { voterId: "b", vote: "still_closed", onSite: false }, at(5));
    state = vote(state.closure, state.votes, { voterId: "c", vote: "still_closed", onSite: false }, at(6));
    expect(state.closure).toMatchObject({ status: "candidate", confirmScore: 3 });

    state = vote(state.closure, state.votes, { voterId: "d", vote: "still_closed", onSite: true }, at(7));
    expect(state.closure).toMatchObject({ status: "provisional", confirmScore: 5 });
  });
});

describe("recálculo", () => {
  it("un confirmado se sostiene mientras el neto sea al menos 4", () => {
    let state = { closure: community(true), votes: [] as VoteState[] };
    state = vote(state.closure, state.votes, { voterId: "b", vote: "still_closed", onSite: true }, at(1));
    state = vote(state.closure, state.votes, { voterId: "c", vote: "still_closed", onSite: true }, at(2));
    state = vote(state.closure, state.votes, { voterId: "d", vote: "now_open", onSite: false }, at(3));
    expect(state.closure).toMatchObject({ status: "confirmed", confirmScore: 6, denyScore: 1 });
  });

  it("'sigue cerrada' extiende el vencimiento pero nunca lo acorta", () => {
    const closure = community(true);
    const long = { ...closure, expiresAt: new Date(T0.getTime() + 10 * HOUR) };
    const patch = recalc(long, [{ voterId: "b", vote: "still_closed", onSite: false }], true, at(30))!;
    expect(patch.expiresAt).toEqual(long.expiresAt);
    expect(patch.lastConfirmedAt).toEqual(at(30));

    const renewed = recalc(closure, [{ voterId: "b", vote: "still_closed", onSite: false }], true, at(180))!;
    expect(renewed.expiresAt).toEqual(new Date(at(180).getTime() + 4 * HOUR));
  });

  it("'ya está abierta' no renueva la ventana si el estado no cambia", () => {
    const closure = community(true);
    const patch = recalc(closure, [{ voterId: "b", vote: "now_open", onSite: false }], false, at(30))!;
    expect(patch.expiresAt).toEqual(closure.expiresAt);
    expect(patch.lastConfirmedAt).toEqual(closure.lastConfirmedAt);
  });

  it("un reporte confirmado por un admin no baja por puntaje; solo lo reabren votos en contra", () => {
    const confirmed = { ...community(false), ...applyAdminResolution(community(false), "confirmed", null, "admin", at(1)) } as ClosureState;
    let state = { closure: confirmed, votes: [] as VoteState[] };
    state = vote(state.closure, state.votes, { voterId: "b", vote: "now_open", onSite: false }, at(2));
    expect(state.closure.status).toBe("confirmed");
    state = vote(state.closure, state.votes, { voterId: "c", vote: "now_open", onSite: true }, at(3));
    expect(state.closure).toMatchObject({ status: "confirmed", denyScore: 3 });
    state = vote(state.closure, state.votes, { voterId: "d", vote: "now_open", onSite: false }, at(4));
    expect(state.closure).toMatchObject({ status: "reopened", denyScore: 4, confirmScore: 1 });
  });

  it("un cierre del admin no cambia de estado por votos, pero acumula votos en contra", () => {
    const admin: ClosureState = {
      reportedBy: "admin",
      resolvedBy: null,
      resolvedAt: null,
      onSiteReport: false,
      ...initialAdminState(24, T0),
    };
    const patch = recalc(admin, [
      { voterId: "b", vote: "now_open", onSite: true },
      { voterId: "c", vote: "now_open", onSite: true },
    ], false, at(5))!;
    expect(patch).toMatchObject({ status: "confirmed", denyScore: 4, confirmScore: 0, expiresAt: admin.expiresAt });
  });

  it("no recalcula un cierre que ya terminó", () => {
    expect(recalc({ ...community(true), status: "expired" }, [], true, at(1))).toBeNull();
  });
});

describe("guardas del voto", () => {
  it("nadie vota su propio reporte ni un cierre vencido o resuelto", () => {
    const closure = community(true);
    expect(() => checkCanVote(closure, "autor", at(1))).toThrow("No puedes validar tu propio reporte.");
    expect(() => checkCanVote(closure, "b", at(5 * 60))).toThrow("Este cierre ya terminó.");
    expect(() => checkCanVote({ ...closure, status: "rejected" }, "b", at(1))).toThrow("Este cierre ya terminó.");
    expect(() => checkCanVote(closure, "b", at(1))).not.toThrow();
  });
});

describe("acciones del admin", () => {
  it("confirmar a mano fija revisor, fecha y al menos 12 h de vida", () => {
    const closure = community(false);
    expect(applyAdminResolution(closure, "confirmed", "visto", "admin", at(10))).toEqual({
      reviewNote: "visto",
      status: "confirmed",
      resolvedBy: "admin",
      resolvedAt: at(10),
      confirmedAt: at(10),
      lastConfirmedAt: at(10),
      expiresAt: new Date(at(10).getTime() + 12 * HOUR),
    });
  });

  it("un cierre terminado solo admite cambiar la nota", () => {
    const closed = { ...community(false), status: "rejected" as const };
    expect(applyAdminResolution(closed, "rejected", "nota nueva", "admin", at(1))).toEqual({ reviewNote: "nota nueva" });
    expect(() => applyAdminResolution(closed, "confirmed", null, "admin", at(1))).toThrow("Este cierre ya terminó.");
    expect(() => applyAdminExtension(closed, 2, at(1))).toThrow("Este cierre ya terminó.");
  });

  it("extender fija la fecha desde ahora, con el tope de 90 días", () => {
    const closure = community(true);
    expect(applyAdminExtension(closure, 6, at(30))).toEqual({ expiresAt: new Date(at(30).getTime() + 6 * HOUR) });
    expect(() => applyAdminExtension(closure, 90 * 24 + 1, at(30))).toThrow("Un cierre dura como máximo 90 días.");
  });

  it("rechazar castiga al autor con −5; terminar un cierre no confirmado no lo castiga", () => {
    const closure = community(false);
    const rejected = { ...closure, ...applyAdminResolution(closure, "rejected", "falso", "admin", at(1)) } as ClosureState;
    expect(Object.fromEntries(reputationDeltas(closure, rejected, []))).toEqual({ autor: -5 });

    const reopened = { ...closure, ...applyAdminResolution(closure, "reopened", null, "admin", at(1)) } as ClosureState;
    expect(reputationDeltas(closure, reopened, []).size).toBe(0);
  });
});

describe("reputación al vencer o reabrir sin confirmar", () => {
  it("vence sin testigos: −2 al autor", () => {
    const closure = community(false);
    expect(Object.fromEntries(reputationDeltas(closure, { ...closure, status: "expired" }, []))).toEqual({ autor: -2 });
  });

  it("vence con testigo en el sitio o reportado en el sitio: sin castigo", () => {
    const remote = community(false);
    const witness: VoteState[] = [{ voterId: "b", vote: "still_closed", onSite: true }];
    expect(reputationDeltas(remote, { ...remote, status: "expired" }, witness).size).toBe(0);
    const onSite = community(true);
    expect(reputationDeltas(onSite, { ...onSite, status: "expired" }, []).size).toBe(0);
  });

  it("los votantes lo reabren antes de confirmarse: −2 al autor", () => {
    let state = { closure: community(false), votes: [] as VoteState[], reputation: new Map<string, number>() };
    state = vote(state.closure, state.votes, { voterId: "b", vote: "now_open", onSite: true }, at(1));
    state = vote(state.closure, state.votes, { voterId: "c", vote: "now_open", onSite: true }, at(2));
    expect(state.closure.status).toBe("reopened");
    expect(Object.fromEntries(state.reputation)).toEqual({ autor: -2 });
  });

  it("un cierre del admin nunca mueve reputación", () => {
    const admin: ClosureState = { reportedBy: "admin", resolvedBy: null, resolvedAt: null, onSiteReport: false, ...initialAdminState(2, T0) };
    expect(reputationDeltas(admin, { ...admin, status: "expired" }, []).size).toBe(0);
  });
});
