import { reviewPatch } from "./review.js";

const NOW = new Date("2026-11-03T12:00:00Z");
const BEFORE = new Date("2026-11-01T12:00:00Z");

describe("reviewPatch", () => {
  it("aprobar un pendiente fija revisor y fecha", () => {
    expect(reviewPatch({ status: "pending", reviewerId: null, reviewedAt: null }, "approved", "ok", "admin", NOW)).toEqual({
      status: "approved",
      reviewNote: "ok",
      reviewerId: "admin",
      reviewedAt: NOW,
    });
  });

  it("volver a pendiente limpia revisor y fecha", () => {
    expect(reviewPatch({ status: "approved", reviewerId: "a", reviewedAt: BEFORE }, "pending", null, "b", NOW)).toEqual({
      status: "pending",
      reviewNote: null,
      reviewerId: null,
      reviewedAt: null,
    });
  });

  it("sin cambio de estado se conservan revisor y fecha; solo cambia la nota", () => {
    expect(reviewPatch({ status: "rejected", reviewerId: "a", reviewedAt: BEFORE }, "rejected", "nueva", "b", NOW)).toEqual({
      status: "rejected",
      reviewNote: "nueva",
      reviewerId: "a",
      reviewedAt: BEFORE,
    });
  });

  it("pasar de rechazado a publicado cambia de revisor", () => {
    expect(reviewPatch({ status: "rejected", reviewerId: "a", reviewedAt: BEFORE }, "approved", null, "b", NOW)).toMatchObject({
      reviewerId: "b",
      reviewedAt: NOW,
    });
  });
});
