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

describe("Ecarts, statuts et objectifs", async () => {
  const { trancherEcarts } = await import("./Anomalies.jsx");
  const { courbesParStatut } = await import("./Analyse.jsx");
  const { construireObjectifs } = await import("./Pipeline.jsx");
  it("range chaque prix anormal dans une seule tranche d'ecart", () => {
    const t = trancherEcarts([{ ratio: 3 }, { ratio: 7 }, { ratio: 40 }, { ratio: 0.2 }, { ratio: 4 }]);
    expect(Object.fromEntries(t.map((x) => [x.nom, x.n]))).toEqual({ "× 2 à 5": 2, "× 5 à 10": 1, "× 10 et +": 1, "Trop bas": 1 });
  });
  it("compte princeps et generiques par tranche de prix", () => {
    const dist = [{ log10_min: 0 }, { log10_min: 1 }, { log10_min: 2 }];
    const c = courbesParStatut([{ ppv: 5, statut: "G" }, { ppv: 50, statut: "P" }, { ppv: 60, statut: "G" }, { ppv: 500, statut: "P" }], dist);
    expect(c.map((b) => [b.G, b.P])).toEqual([[1, 0], [1, 1], [0, 1]]);
  });
  it("objectifs : R2 log et MAE atteints, LIME a surveiller", () => {
    const o = construireObjectifs({ candidat: { r2_log: 0.73, mae: 192 }, reference: { mae: 220 } }, { r2_min: 0.6 },
      { variables: { a: {}, b: {}, c: {}, d: {} }, stables: ["a"], instables: ["b", "c", "d"] });
    expect(o.map((x) => x.ok)).toEqual([true, true, false]);
  });
});

describe("comptes de l'interface", () => {
  it("valide l'inscription avec les memes regles que l'API", async () => {
    const { verifierInscription } = await import("./Comptes.jsx");
    expect(verifierInscription({ nom: "Zineb", email: "z@demo.ma", motDePasse: "12345678" })).toEqual({});
    const e = verifierInscription({ nom: "Z", email: "pas-un-email", motDePasse: "court" });
    expect(Object.keys(e).sort()).toEqual(["email", "motDePasse", "nom"]);
    expect(verifierInscription({ nom: "Zineb", email: "z@demo.ma", motDePasse: "é".repeat(40) }).motDePasse).toMatch(/72/);
  });

  it("calcule les initiales de l'avatar", async () => {
    const { initiales } = await import("../auth.jsx");
    expect(initiales("Zineb Baqloul")).toBe("ZB");
    expect(initiales("  yassir  ")).toBe("Y");
    expect(initiales("")).toBe("?");
  });
});
