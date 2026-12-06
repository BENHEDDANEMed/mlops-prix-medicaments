import { AnimatePresence, motion } from "framer-motion";
import { LoaderCircle, RotateCcw, Sparkles, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { expliquer, predire, versEntree } from "../api.js";
import { Carte, ChiffreAnime, EnTete, InfoBulle } from "../composants/ui.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre, nomVariable, signe } from "../format.js";

const VIDE = { dci: "", forme: "", statut: "G", dosage_valeur: "", dosage_unite: "", nb_unites: "", taux_remboursement: "" };

/** Barres d'une cascade : chaque contribution part du cumul precedent. */
export function cascade(explication) {
  if (!explication) return [];
  const tri = [...explication.contributions].sort((a, b) => Math.abs(b.effet_dh) - Math.abs(a.effet_dh));
  let cumul = explication.prix_moyen_dh;
  const lignes = [{ nom: "Prix moyen", debut: 0, fin: cumul, effet: cumul, type: "base" }];
  for (const c of tri) {
    const debut = cumul;
    cumul += c.effet_dh;
    lignes.push({ nom: nomVariable(c.variable), valeur: c.valeur, debut, fin: cumul, effet: c.effet_dh,
      type: c.effet_dh >= 0 ? "hausse" : "baisse" });
  }
  lignes.push({ nom: "Prix estimé", debut: 0, fin: explication.prix_estime_dh, effet: explication.prix_estime_dh, type: "total" });
  return lignes.map((l) => ({ ...l, plage: [Math.min(l.debut, l.fin), Math.max(l.debut, l.fin)] }));
}

const COULEURS = { base: "#d9ddd2", hausse: "#ff8a4c", baisse: "#8fbf12", total: "#111311" };

function Champ({ etiquette, children }) {
  return (
    <label className="grid gap-1.5 text-xs font-medium text-gris">
      {etiquette}
      {children}
    </label>
  );
}

export default function Prediction() {
  const { tableau } = useDonnees();
  const [params, setParams] = useSearchParams();
  const [saisie, setSaisie] = useState(VIDE);
  const [choisi, setChoisi] = useState(null);
  const [resultat, setResultat] = useState({ etat: "vide" });

  const options = useMemo(() => {
    const m = tableau?.medicaments ?? [];
    const uniques = (cle) => [...new Set(m.map((x) => x[cle]).filter(Boolean))].sort();
    return { dci: uniques("dci"), forme: uniques("forme"), unite: uniques("dosage_unite") };
  }, [tableau]);

  const lancer = useCallback(async (entree) => {
    setResultat({ etat: "calcul" });
    try {
      const corps = versEntree(entree);
      const [p, e] = await Promise.all([predire(corps), expliquer(corps)]);
      setResultat({ etat: "pret", prediction: p, explication: e });
    } catch (err) {
      setResultat({ etat: "erreur", message: err.message });
    }
  }, []);

  // Medicament choisi depuis l'URL (?code=) ou fil rouge par defaut
  useEffect(() => {
    if (!tableau) return;
    const code = params.get("code");
    const m = code ? tableau.medicaments.find((x) => String(x.code) === code) : null;
    const entree = m ?? { ...VIDE, ...tableau.fil_rouge };
    const s = Object.fromEntries(Object.keys(VIDE).map((k) => [k, entree[k] ?? ""]));
    setSaisie(s);
    setChoisi(m ?? null);
    lancer(s);
  }, [tableau, params, lancer]);

  const modifier = (cle) => (e) => { setSaisie((s) => ({ ...s, [cle]: e.target.value })); setChoisi(null); };
  const soumettre = (e) => { e.preventDefault(); lancer(saisie); };

  const estime = resultat.prediction?.prix_estime_dh;
  const reel = choisi?.ppv;
  const ecart = reel && estime ? reel / estime : null;
  const lignes = cascade(resultat.explication);
  const toutesNulles = resultat.explication?.contributions.every((c) => c.effet_dh === 0);

  return (
    <div className="grid gap-5 xl:grid-cols-[22rem_1fr]">
      {/* Saisie */}
      <Carte index={0} className="carte h-fit">
        <EnTete titre="Médicament" sousTitre="Choisissez dans le référentiel ou modifiez les 7 variables" />
        {choisi && (
          <div className="mb-4 rounded-2xl bg-fond p-3">
            <p className="text-sm font-semibold">{choisi.nom}</p>
            <p className="text-xs text-gris">Code {choisi.code}</p>
          </div>
        )}
        <form className="grid gap-3" onSubmit={soumettre}>
          <Champ etiquette="Molécule (DCI)">
            <input className="champ" list="liste-dci" value={saisie.dci} onChange={modifier("dci")} required />
            <datalist id="liste-dci">{options.dci.map((v) => <option key={v} value={v} />)}</datalist>
          </Champ>
          <Champ etiquette="Forme">
            <input className="champ" list="liste-forme" value={saisie.forme} onChange={modifier("forme")} required />
            <datalist id="liste-forme">{options.forme.map((v) => <option key={v} value={v} />)}</datalist>
          </Champ>
          <div className="grid grid-cols-2 gap-3">
            <Champ etiquette="Dosage">
              <input className="champ" type="number" min="0" step="any" value={saisie.dosage_valeur} onChange={modifier("dosage_valeur")} />
            </Champ>
            <Champ etiquette="Unité">
              <input className="champ" list="liste-unite" value={saisie.dosage_unite} onChange={modifier("dosage_unite")} />
              <datalist id="liste-unite">{options.unite.map((v) => <option key={v} value={v} />)}</datalist>
            </Champ>
            <Champ etiquette="Unités / boîte">
              <input className="champ" type="number" min="0" step="any" value={saisie.nb_unites} onChange={modifier("nb_unites")} />
            </Champ>
            <Champ etiquette="Remboursement %">
              <input className="champ" type="number" min="0" max="100" step="any" value={saisie.taux_remboursement} onChange={modifier("taux_remboursement")} />
            </Champ>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-fond p-1">
            {[["G", "Générique"], ["P", "Princeps"]].map(([v, nom]) => (
              <button type="button" key={v} onClick={() => { setSaisie((s) => ({ ...s, statut: v })); setChoisi(null); }}
                className={`relative rounded-full py-2 text-xs font-semibold ${saisie.statut === v ? "text-white" : "text-gris"}`}>
                {saisie.statut === v && <motion.span layoutId="statut" className="absolute inset-0 rounded-full bg-encre" />}
                <span className="relative">{nom}</span>
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-2">
            <button className="bouton bouton-citron flex-1" disabled={resultat.etat === "calcul"}>
              {resultat.etat === "calcul" ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              Estimer le prix
            </button>
            <button type="button" className="bouton bouton-clair" title="Revenir au fil rouge"
              onClick={() => setParams({})}><RotateCcw className="size-4" /></button>
          </div>
        </form>
      </Carte>

      {/* Resultat */}
      <div className="grid gap-5">
        <AnimatePresence mode="wait">
          {resultat.etat === "erreur" ? (
            <motion.div key="erreur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="carte flex items-start gap-3 p-5" role="alert">
              <TriangleAlert className="mt-0.5 size-5 text-corail" />
              <div>
                <p className="font-semibold">Estimation impossible</p>
                <p className="mt-1 text-sm text-gris">{resultat.message}</p>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="grid gap-5 md:grid-cols-3">
          <Carte index={1} className="carte">
            <p className="text-sm font-semibold">Prix réel (PPV)</p>
            <p className="mt-4 text-4xl font-semibold">{reel ? <ChiffreAnime valeur={reel} decimales={2} suffixe=" DH" /> : "–"}</p>
            <p className="mt-2 text-xs text-gris">{choisi ? "Référentiel CNOPS" : "Médicament saisi : pas de prix réel"}</p>
          </Carte>
          <Carte index={2} className="carte-citron">
            <p className="text-sm font-semibold">Prix estimé</p>
            <p className="mt-4 text-4xl font-semibold">
              {resultat.etat === "calcul" ? <LoaderCircle className="size-8 animate-spin" />
                : estime !== undefined ? <ChiffreAnime valeur={estime} decimales={2} suffixe=" DH" /> : "–"}
            </p>
            <p className="mt-2 text-xs text-encre/70">Modèle {resultat.prediction?.version ?? "–"} · API /predict</p>
          </Carte>
          <Carte index={3} className={ecart && (ecart > 2 || ecart < 0.5) ? "carte-orange" : "carte"}>
            <p className="text-sm font-semibold">Écart réel / estimé</p>
            <p className="mt-4 text-4xl font-semibold">{ecart ? <ChiffreAnime valeur={ecart} decimales={2} suffixe=" ×" /> : "–"}</p>
            <p className="mt-2 text-xs text-gris">
              {ecart ? (ecart > 2 || ecart < 0.5 ? "Écart fort : prix à vérifier" : "Prix cohérent avec le modèle") : "Choisissez un médicament du référentiel"}
            </p>
          </Carte>
        </div>

        <Carte index={4} className="carte">
          <EnTete titre="Pourquoi ce prix ?"
            sousTitre="Contributions SHAP en dirhams (API /explain) : prix moyen + somme des effets = prix estimé"
            droite={resultat.explication && <span className="puce">{dh(resultat.explication.prix_moyen_dh)} → {dh(resultat.explication.prix_estime_dh)}</span>} />
          {toutesNulles && (
            <p className="mb-3 rounded-2xl bg-fond px-4 py-2.5 text-xs text-gris">
              Le modèle factice renvoie des contributions nulles : les vraies apparaîtront avec le modèle @production (T21).
            </p>
          )}
          <div className="h-80">
            {lignes.length > 0 && (
              <ResponsiveContainer>
                <BarChart data={lignes} layout="vertical" margin={{ left: 24, right: 24 }}>
                  <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={(v) => nombre(v)} />
                  <YAxis type="category" dataKey="nom" axisLine={false} tickLine={false} width={110} />
                  <ReferenceLine x={0} stroke="#ecefe6" />
                  <Tooltip cursor={{ fill: "rgba(17,19,17,0.04)" }} content={<InfoBulle rendu={(l) => (
                    <><b>{l.nom}</b>{l.valeur !== undefined && <span className="text-gris"> = {String(l.valeur)}</span>}<br />
                      {l.type === "base" || l.type === "total" ? dh(l.effet) : `${signe(l.effet)} DH`}</>)} />} />
                  <Bar dataKey="plage" radius={8} animationDuration={900}>
                    {lignes.map((l, i) => <Cell key={i} fill={COULEURS[l.type]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-3 text-xs text-gris">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#8fbf12]" />baisse le prix</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-corail" />augmente le prix</span>
          </div>
        </Carte>
      </div>
    </div>
  );
}
