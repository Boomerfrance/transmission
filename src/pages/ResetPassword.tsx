import AuthRedirect from '../components/AuthRedirect'

export default function ResetPassword() {
  return (
    <AuthRedirect
      title="Réinitialiser votre mot de passe"
      pendingMessage="Redirection vers la page de connexion sécurisée…"
      redirectAuthenticated={false}
    />
  )
}
