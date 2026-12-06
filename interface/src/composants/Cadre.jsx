import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3, Bell, Home, Lightbulb, LogOut, Plus, Search, Settings, TrendingUp, TriangleAlert, Workflow,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { sante } from "../api.js";
import { initiales, useAuth } from "../auth.jsx";
import { useDonnees } from "../donnees.jsx";
import { dh, nombre } from "../format.js";
import { ChiffreAnime } from "./ui.jsx";

// Barre laterale en sections, comme la video (STORE / SHOP / TEAM)
const SECTIONS = [
  { titre: "Tableau de bord", liens: [
    { vers: "/", nom: "Vue d'ensemble", icone: Home },
    { vers: "/analyse", nom: "Analyse de prix", icone: BarChart3 },
  ] },
  { titre: "Modèle", liens: [
    { vers: "/prediction", nom: "Prédiction", icone: TrendingUp },
    { vers: "/anomalies", nom: "Prix anormaux", icone: TriangleAlert, compteur: "anomalies" },
    { vers: "/explications", nom: "Explications", icone: Lightbulb },
  ] },
  { titre: "MLOps", liens: [
    { vers: "/pipeline", nom: "Pipeline", icone: Workflow },
    { vers: "/parametres", nom: "Paramètres", icone: Settings },
  ] },
];

export function Logo({ clair = true }) {
  const { tableau } = useDonnees();
  const n = tableau?.statistiques?.resume?.n;
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-9 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="10" fill="#c6f432" />
        <path d="M9 20.5 20.5 9a4.6 4.6 0 0 1 6.5 6.5L15.5 27A4.6 4.6 0 0 1 9 20.5Z" fill="#111311" />
        <path d="m14.8 14.8 6.4 6.4" stroke="#c6f432" strokeWidth="2" />
      </svg>
      <div className="leading-tight">
        <p className={`text-[0.95rem] font-semibold tracking-tight ${clair ? "text-white" : ""}`}>prix·med</p>
        <p className={`text-[0.68rem] ${clair ? "text-white/45" : "text-gris"}`}>CNOPS{n ? ` · ${nombre(n)} médicaments` : ""}</p>
      </div>
    </div>
  );
}

function Navigation() {
  const { tableau } = useDonnees();
  const r2 = tableau?.metriques?.candidat?.r2_log;
  // Seuil lu dans les parametres exportes (qualite.r2_min), jamais ecrit en dur.
  const seuil = tableau?.qualite?.r2_min ?? tableau?.parametres?.qualite?.r2_min;
  const compteurs = { anomalies: tableau?.anomalies?.total };
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 py-5 pr-3 pl-4 text-white lg:flex">
      <Logo />
      <nav className="defile-sombre flex flex-1 flex-col gap-5 overflow-y-auto" aria-label="Navigation principale">
        {SECTIONS.map(({ titre, liens }) => (
          <div key={titre}>
            <p className="mb-1.5 px-3 text-[0.62rem] font-semibold tracking-[0.16em] text-white/35 uppercase">{titre}</p>
            <div className="flex flex-col gap-0.5">
              {liens.map(({ vers, nom, icone: Icone, compteur }) => (
                <NavLink key={vers} to={vers} end={vers === "/"}
                  className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.84rem] transition-colors ${
                    isActive ? "font-semibold text-encre" : "text-white/60 hover:bg-white/[0.06] hover:text-white"}`}>
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span layoutId="nav-actif"
                          className="absolute inset-0 rounded-xl bg-citron shadow-[0_8px_24px_-8px_rgba(198,244,50,.55)]"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }} />
                      )}
                      <Icone className="relative size-4" />
                      <span className="relative flex-1">{nom}</span>
                      {compteur && compteurs[compteur] !== undefined && (
                        <span className={`relative grid min-w-5 place-items-center rounded-full px-1.5 text-[0.62rem] font-bold ${
                          isActive ? "bg-encre text-citron" : "bg-white/10 text-white/70"}`}>
                          {compteurs[compteur]}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.04] p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-white/55">Qualité du modèle</p>
          <span className="rounded-full bg-citron/15 px-2 py-0.5 text-[0.62rem] font-bold text-citron">@production</span>
        </div>
        <p className="mt-2 text-3xl font-semibold">
          {r2 !== undefined ? <ChiffreAnime valeur={r2 * 100} decimales={0} /> : "–"}
          <span className="ml-1 text-xs font-medium text-white/50">% R² log</span>
        </p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-citron" initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, (r2 ?? 0) * 100)}%` }} transition={{ duration: 1, delay: 0.4 }} />
        </div>
        {seuil !== undefined && (
          <p className="mt-2 text-[0.68rem] text-white/40">Seuil de promotion : {Math.round(seuil * 100)} % (params.yaml)</p>
        )}
      </div>
      <NavLink to="/prediction" className="bouton bouton-citron py-3">
        <Plus className="size-4" /> Nouvelle prédiction
      </NavLink>
    </aside>
  );
}

export function EtatApi() {
  const [etat, setEtat] = useState({ ok: null, version: null });
  useEffect(() => {
    let actif = true;
    const verifier = () => sante()
      .then((s) => actif && setEtat({ ok: true, version: s.version }))
      .catch(() => actif && setEtat({ ok: false, version: null }));
    verifier();
    const id = setInterval(verifier, 15000);
    return () => { actif = false; clearInterval(id); };
  }, []);
  const couleur = etat.ok === null ? "bg-gris/50" : etat.ok ? "bg-citron-fonce" : "bg-corail";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.68rem] font-semibold tracking-[0.08em] uppercase ${
      etat.ok ? "text-citron-fonce" : etat.ok === false ? "text-[#b4520f]" : "text-gris"}`} title="État de l'API /health">
      <span className="relative flex size-2">
        {etat.ok && <span className={`absolute inline-flex size-full animate-ping rounded-full ${couleur} opacity-60`} />}
        <span className={`relative inline-flex size-2 rounded-full ${couleur}`} />
      </span>
      {etat.ok === null ? "API…" : etat.ok ? `API en ligne · modèle ${etat.version}` : "API hors ligne"}
    </span>
  );
}

function Recherche() {
  const { tableau } = useDonnees();
  const [texte, setTexte] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const naviguer = useNavigate();
  const boite = useRef(null);
  const champ = useRef(null);
  const resultats = useMemo(() => {
    const t = texte.trim().toUpperCase();
    if (t.length < 2 || !tableau) return [];
    return tableau.medicaments.filter((m) => m.nom.includes(t) || m.dci.includes(t)).slice(0, 7);
  }, [texte, tableau]);
  useEffect(() => {
    const fermer = (e) => boite.current && !boite.current.contains(e.target) && setOuvert(false);
    const raccourci = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); champ.current?.focus(); } };
    document.addEventListener("mousedown", fermer);
    document.addEventListener("keydown", raccourci);
    return () => { document.removeEventListener("mousedown", fermer); document.removeEventListener("keydown", raccourci); };
  }, []);
  const choisir = (m) => { setOuvert(false); setTexte(""); naviguer(`/prediction?code=${m.code}`); };
  return (
    <div ref={boite} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-white/45" />
      <input ref={champ}
        className="champ champ-sombre py-2.5 pr-14 pl-11"
        placeholder="Rechercher un médicament, une molécule…"
        value={texte}
        onChange={(e) => { setTexte(e.target.value); setOuvert(true); }}
        onKeyDown={(e) => e.key === "Enter" && resultats[0] && choisir(resultats[0])}
        aria-label="Rechercher un médicament"
      />
      <kbd className="touche pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2">Ctrl K</kbd>
      <AnimatePresence>
        {ouvert && resultats.length > 0 && (
          <motion.ul
            initial={{ opacity: 0, y: -4, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-white/10 bg-[#171a15]/95 p-1.5 text-white shadow-2xl backdrop-blur-xl"
          >
            {resultats.map((m) => (
              <li key={m.code}>
                <button onClick={() => choisir(m)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-white/[0.07]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{m.nom}</span>
                    <span className="block truncate text-xs text-white/50">{m.dci} · {m.forme}</span>
                  </span>
                  <span className="ml-3 shrink-0 text-xs font-semibold text-citron">{dh(m.ppv)}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Utilisateur connecte (compte de l'interface) et deconnexion. */
function Profil() {
  const { utilisateur, deconnexion } = useAuth();
  const navigate = useNavigate();
  if (!utilisateur) return null;
  return (
    <div className="ml-2 flex items-center gap-2.5">
      <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-[#ffd29c] to-[#ff9150] text-xs font-bold text-encre"
        aria-hidden>{initiales(utilisateur.nom)}</span>
      <div className="hidden max-w-40 leading-tight xl:block">
        <p className="truncate text-sm font-semibold text-white">{utilisateur.nom}</p>
        <p className="truncate text-[0.68rem] text-white/45">{utilisateur.email}</p>
      </div>
      <button type="button" className="rond" aria-label="Se déconnecter" title="Se déconnecter"
        onClick={() => { deconnexion(); navigate("/connexion", { replace: true }); }}>
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

function BarreHaut() {
  return (
    <header className="flex items-center gap-3 py-4">
      <div className="lg:hidden"><Logo /></div>
      <Recherche />
      <div className="ml-auto flex items-center gap-2">
        <a className="rond" href="https://github.com/BENHEDDANEMed/mlops-prix-medicaments" target="_blank" rel="noreferrer"
          aria-label="Dépôt GitHub du projet"><Workflow className="size-4" /></a>
        <NavLink to="/anomalies" className="rond relative" aria-label="Prix anormaux">
          <Bell className="size-4" />
          <span className="absolute top-2 right-2.5 size-2 rounded-full bg-corail ring-2 ring-coque" />
        </NavLink>
        <NavLink to="/prediction" className="grid size-10 place-items-center rounded-full bg-citron text-encre shadow-[0_8px_20px_-8px_rgba(198,244,50,.6)] transition-transform hover:-translate-y-0.5"
          aria-label="Nouvelle prédiction"><Plus className="size-4" /></NavLink>
        <Profil />
      </div>
    </header>
  );
}

// En-tete de page dans le panneau (petite ligne d'etat, grand titre, sous-titre), comme « Good afternoon, Noor »
const PAGES = {
  "/analyse": ["Analyse", "Analyse de prix", "Comment le prix varie selon la forme, le statut et la molécule."],
  "/prediction": ["Modèle", "Prédiction", "Estimez le prix public d'un médicament à partir de ses 7 variables."],
  "/anomalies": ["Modèle", "Prix anormaux", "Prix éloignés de leurs équivalents ou de la prédiction du modèle."],
  "/explications": ["Modèle", "Explications", "Ce qui pèse dans la prédiction : SHAP et LIME."],
  "/pipeline": ["MLOps", "Pipeline", "De la donnée DVC au modèle servi par l'API."],
  "/parametres": ["MLOps", "Paramètres", "Seuils et réglages lus dans params.yaml."],
};

function EnTetePage() {
  const { pathname } = useLocation();
  const { tableau } = useDonnees();
  const date = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const page = PAGES[pathname];
  const salut = new Date().getHours() < 18 ? "Bonjour" : "Bonsoir";
  const { utilisateur } = useAuth();
  const prenom = utilisateur?.nom?.trim().split(/\s+/)[0];
  const r = tableau?.statistiques?.resume;
  return (
    <motion.div key={pathname} initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="mb-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.68rem] font-semibold tracking-[0.08em] text-gris uppercase">
        {page ? <span>Accueil <span className="mx-1 text-gris/50">/</span> {page[0]}</span> : <span className="capitalize">{date}</span>}
        <EtatApi />
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[2.2rem] leading-tight font-semibold tracking-tight">
          {page ? page[1] : <>{salut}{prenom && <>, <span className="text-citron-fonce">{prenom}</span></>}</>}
        </h1>
        <div id="action-page" className="flex items-center gap-2" />
      </div>
      <p className="mt-1 text-sm text-gris">
        {page ? page[2] : r ? (
          <><b className="font-semibold text-citron-fonce">{nombre(tableau.anomalies?.total)} prix anormaux</b> à vérifier,{" "}
            <b className="font-semibold text-encre">{nombre(r.n)} médicaments</b> et{" "}
            <b className="font-semibold text-encre">{nombre(r.n_molecules)} molécules</b> dans le référentiel.</>
        ) : "Prédiction et contrôle des prix des médicaments au Maroc."}
      </p>
    </motion.div>
  );
}

export default function Cadre({ children }) {
  const { pathname } = useLocation();
  const reduit = useReducedMotion();
  return (
    <div className="flex min-h-screen">
      <Navigation />
      <div className="flex min-w-0 flex-1 flex-col px-3 pb-3 lg:pr-4 lg:pl-1">
        <BarreHaut />
        <main className="panneau defile flex-1 p-5 sm:p-7">
          <EnTetePage />
          <AnimatePresence mode="wait">
            <motion.div key={pathname}
              initial={reduit ? false : { opacity: 0, filter: "blur(8px)" }}
              animate={{ opacity: 1, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
              exit={reduit ? undefined : { opacity: 0, filter: "blur(8px)", transition: { duration: 0.18 } }}
              transition={{ duration: 0.3 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
