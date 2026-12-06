import { describe, expect, it } from "vitest";
import { parMolecule } from "./Analyse.jsx";
import { cascade } from "./Explications.jsx";
import { passeRegle } from "./Pipeline.jsx";

describe("Analyse", () => {
  it("regroupe par molecule avec min, mediane et max", () => {
    const g = parMolecule([
      { dci: "A", ppv: 10, statut: "G" }, { dci: "A", ppv: 30, statut: "P" }, { dci: "A", ppv: 20, statut: "G" },
      { dci: "B", ppv: 5, statut: "P" },
    ]);
    const a = g.find((x) => x.dci === "A");
    expect(a).toMatchObject({ n: 3, min: 10, max: 30, mediane: 20, generiques: 2 });
    expect(g.find((x) => x.dci === "B").mediane).toBe(5);
  });
});

describe("Explications", () => {
  it("la cascade SHAP finit sur le prix estime", () => {
    const pas = cascade({ prix_moyen_dh: 100, prix_estime_dh: 70,
      contributions: [{ variable: "dci", effet_dh: -40 }, { variable: "forme", effet_dh: 10 }] });
    expect(pas.map((p) => [p.debut, p.fin])).toEqual([[100, 60], [60, 70]]);
  });
});

describe("Pipeline", () => {
  const qualite = { r2_min: 0.6, battre_reference: true };
  const reference = { mae: 220, r2_log: 0.58 };
  it("applique la regle de promotion de params.yaml", () => {
    expect(passeRegle({ r2_log: 0.73, mae: 192 }, reference, qualite)).toBe(true);
    expect(passeRegle({ r2_log: 0.73, mae: 230 }, reference, qualite)).toBe(false);
    expect(passeRegle({ r2_log: 0.5, mae: 150 }, reference, qualite)).toBe(false);
    expect(passeRegle({ r2: 0.9, mae: 100 }, reference, qualite)).toBe(false);
  });
});
