import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Panel } from '../components/ui'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel>
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted [&_strong]:text-fg">{children}</div>
    </Panel>
  )
}

/** Politique de confidentialité : accessible sans compte (#/confidentialite). Aucun nom ni email réel ici (dépôt public). */
export default function Privacy() {
  const navigate = useNavigate()
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/', { replace: true }))

  return (
    <main className="min-h-full px-4 pb-safe pt-safe">
      <div className="mx-auto w-full max-w-2xl space-y-4 py-6 md:py-10">
        <header className="mb-2 flex items-start gap-3">
          <button type="button" onClick={back} aria-label="Retour" className="-ml-2 grid size-11 place-items-center rounded-full text-muted hover:bg-surface-2">
            <Icon name="left" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Confidentialité</h1>
            <p className="mt-1 text-muted">Quelles données l’app garde, pourquoi, et comment les effacer.</p>
          </div>
        </header>

        <Section title="Données collectées">
          <p>Avec un compte, l’app enregistre :</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>ton <strong>email</strong> (connexion et mot de passe oublié) ;</li>
            <li>ton <strong>prénom</strong>, ton <strong>pseudo</strong> et ta <strong>photo</strong> de profil si tu en ajoutes une ;</li>
            <li>ta <strong>progression</strong> : réponses aux cartes, leçons, examens blancs, brouillons MCS, badges, réglages et date d’examen ;</li>
            <li>ton <strong>abonnement aux rappels</strong> (notification push), seulement si tu les actives.</li>
          </ul>
          <p>Sans compte, tout reste sur ton appareil : rien n’est envoyé.</p>
        </Section>

        <Section title="À quoi elles servent">
          <p>
            Uniquement à <strong>réviser</strong> (répétition espacée, suivi de tes progrès, reprise sur un autre appareil) et à afficher le <strong>classement de ta classe</strong>. Pas de
            publicité, pas de revente, pas de pistage.
          </p>
        </Section>

        <Section title="Qui y a accès">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>L’administrateur de ta classe</strong> peut consulter les données dans la console Supabase pour faire fonctionner l’app.
            </li>
            <li>
              <strong>Tes camarades de classe</strong> ne voient que ton pseudo, ton prénom, ta photo et tes scores (XP, série, classement, badges). Jamais ton email.
            </li>
            <li>
              <strong>Ton mot de passe</strong> est chiffré de façon irréversible : personne ne peut le lire, pas même l’administrateur.
            </li>
          </ul>
        </Section>

        <Section title="Sous-traitants">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Supabase</strong> : base de données, comptes et photos, hébergés dans l’Union européenne (Irlande).
            </li>
            <li>
              <strong>Brevo</strong> : envoi des emails de mot de passe oublié.
            </li>
            <li>
              <strong>GitHub Pages</strong> : hébergement du site.
            </li>
          </ul>
        </Section>

        <Section title="Durée de conservation">
          <p>Tes données sont gardées jusqu’à la suppression de ton compte, puis effacées définitivement.</p>
        </Section>

        <Section title="Tes droits (RGPD)">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Accès</strong> : ta progression est visible dans l’app (Progrès, Profil).
            </li>
            <li>
              <strong>Rectification</strong> : prénom, pseudo, photo et objectif se modifient dans <strong>Profil</strong>.
            </li>
            <li>
              <strong>Suppression</strong> : bouton <strong>Supprimer mon compte</strong> en bas du Profil. Tout est effacé immédiatement : compte, progression, photo et place au classement.
            </li>
          </ul>
        </Section>

        <Section title="Contact">
          <p>Pour toute question sur tes données ou pour exercer un autre droit, adresse-toi à l’administrateur de ta classe.</p>
        </Section>
      </div>
    </main>
  )
}
