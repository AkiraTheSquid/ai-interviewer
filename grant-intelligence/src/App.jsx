// Delta Drills Grant Intelligence: interactive frontend prototype. No backend, no model inference.
import { useEffect } from 'react';
import { StoreProvider, useStore } from './store.jsx';
import { Shell } from './Shell.jsx';
import { Toasts } from './ui.jsx';
import { ApplicantPage, Applications, EvaluatorOverview, Explorer, Impact, Opportunities, Reports } from './evaluator.jsx';
import { Frameworks } from './frameworks.jsx';
import { ApplicantGraph, ApplicantOverview, Interview, MyApplication, Roadmap } from './applicant.jsx';

const PAGES = {
  evaluator: { overview: EvaluatorOverview, opportunities: Opportunities, frameworks: Frameworks, applications: Applications, applicant: ApplicantPage, explorer: Explorer, reports: Reports, impact: Impact },
  applicant: { overview: ApplicantOverview, application: MyApplication, interview: Interview, graph: ApplicantGraph, roadmap: Roadmap },
};

function Router() {
  const { state } = useStore();
  const Page = PAGES[state.role][state.page] || PAGES[state.role].overview;
  useEffect(() => { window.scrollTo(0, 0); }, [state.role, state.page, state.demo.step]);
  return <div key={`${state.role}-${state.page}`} className="rise"><Page /></div>;
}

export default function App() {
  return (
    <StoreProvider>
      <Shell><Router /></Shell>
      <Toasts />
    </StoreProvider>
  );
}
