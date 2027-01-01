import { Suspense, lazy, useEffect } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import AuthLayout from './components/AuthLayout'
import ProtectedRoute from './components/ProtectedRoute'
import { initAnalytics } from './lib/analytics'

const Landing = lazy(() => import('./pages/Landing'))
const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Simulator = lazy(() => import('./pages/Simulator'))
const FamilyCanvas = lazy(() => import('./pages/FamilyCanvas'))
const FamilyTree = lazy(() => import('./pages/FamilyTree'))
const Patrimony = lazy(() => import('./pages/Patrimony'))
const Documents = lazy(() => import('./pages/Documents'))
const Checklist = lazy(() => import('./pages/Checklist'))
const ExportDossier = lazy(() => import('./pages/ExportDossier'))
const ChatHistory = lazy(() => import('./pages/ChatHistory'))
const Invitations = lazy(() => import('./pages/Invitations'))
const AdminPanel = lazy(() => import('./pages/AdminPanel'))
const Blog = lazy(() => import('./pages/Blog'))
const BlogArticle = lazy(() => import('./pages/BlogArticle'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Legal = lazy(() => import('./pages/Legal'))
const AccountSettings = lazy(() => import('./pages/AccountSettings'))
const SuccessionEnfant = lazy(() => import('./pages/scenarios/SuccessionEnfant'))
const DonationPetitEnfant = lazy(() => import('./pages/scenarios/DonationPetitEnfant'))
const DonFamilial790G = lazy(() => import('./pages/scenarios/DonFamilial790G'))
const AssuranceVie = lazy(() => import('./pages/scenarios/AssuranceVie'))
const FrereSoeur = lazy(() => import('./pages/scenarios/FrereSoeur'))
const Demembrement = lazy(() => import('./pages/scenarios/Demembrement'))
const DossierPartage = lazy(() => import('./pages/DossierPartage'))
const DossierPayer = lazy(() => import('./pages/DossierPayer'))
const PaidRoute = lazy(() => import('./components/PaidRoute'))
const Echeancier = lazy(() => import('./pages/Echeancier'))
const FriseTransmission = lazy(() => import('./pages/FriseTransmission'))
const Comparateur = lazy(() => import('./pages/Comparateur'))
const NotaryAppointment = lazy(() => import('./pages/NotaryAppointment'))

export default function App() {
  useEffect(() => {
    initAnalytics()
  }, [])

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-navy-500" role="status">Chargement…</div>}>
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/simulateur" element={<Simulator />} />
      <Route path="/comparateur" element={<Comparateur />} />
      <Route path="/scenarios/succession-enfant" element={<SuccessionEnfant />} />
      <Route path="/scenarios/donation-petit-enfant" element={<DonationPetitEnfant />} />
      <Route path="/scenarios/don-familial-790g" element={<DonFamilial790G />} />
      <Route path="/scenarios/assurance-vie" element={<AssuranceVie />} />
      <Route path="/scenarios/frere-soeur" element={<FrereSoeur />} />
      <Route path="/scenarios/demembrement" element={<Demembrement />} />
      <Route path="/blog" element={<Blog />} />
      <Route path="/blog/:slug" element={<BlogArticle />} />
      <Route path="/mentions-legales" element={<Legal />} />
      <Route path="/dossier-partage/:token" element={<DossierPartage />} />

      {/* Auth */}
      <Route element={<AuthLayout />}>
        <Route path="/connexion" element={<Login />} />
        <Route path="/inscription" element={<Signup />} />
        <Route path="/mot-de-passe-oublie" element={<ForgotPassword />} />
        <Route path="/reinitialiser-mot-de-passe" element={<ResetPassword />} />
      </Route>

      {/* App (authenticated) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/tableau-de-bord" element={<Dashboard />} />
          <Route path="/canvas-familial" element={<FamilyCanvas />} />
          <Route path="/arbre-familial" element={<FamilyTree />} />
          <Route path="/patrimoine" element={<Patrimony />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/checklist" element={<Checklist />} />
          <Route path="/assistant" element={<ChatHistory />} />
          <Route path="/invitations" element={<Invitations />} />
          <Route path="/dossier" element={<PaidRoute />}>
            <Route index element={<ExportDossier />} />
          </Route>
          <Route path="/dossier-payer" element={<DossierPayer />} />
          <Route path="/echeancier" element={<Echeancier />} />
          <Route path="/frise-transmission" element={<FriseTransmission />} />
          <Route path="/rendez-vous-notaire" element={<NotaryAppointment />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/compte" element={<AccountSettings />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  )
}
