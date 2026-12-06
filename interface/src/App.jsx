import { Route, Routes } from "react-router-dom";
import Cadre from "./composants/Cadre.jsx";
import { FournisseurDonnees } from "./donnees.jsx";
import Anomalies from "./pages/Anomalies.jsx";
import Analyse from "./pages/Analyse.jsx";
import Explications from "./pages/Explications.jsx";
import Pipeline from "./pages/Pipeline.jsx";
import Parametres from "./pages/Parametres.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Prediction from "./pages/Prediction.jsx";

export default function App() {
  return (
    <FournisseurDonnees>
      <Cadre>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/prediction" element={<Prediction />} />
          <Route path="/anomalies" element={<Anomalies />} />
          <Route path="/analyse" element={<Analyse />} />
          <Route path="/explications" element={<Explications />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/parametres" element={<Parametres />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Cadre>
    </FournisseurDonnees>
  );
}
