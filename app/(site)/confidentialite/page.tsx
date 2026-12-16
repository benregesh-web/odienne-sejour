import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Politique de confidentialité — Odienné Séjour' };

export default function ConfidentialitePage() {
  return (
    <LegalPage title="Politique de confidentialité" updated="décembre 2026">
      <h2>Données collectées</h2>
      <ul>
        <li>Votre nom et votre numéro de téléphone, pour traiter et suivre vos réservations, commandes et courses.</li>
        <li>Pour une livraison : votre quartier, votre adresse et, si vous le choisissez, un point sur la carte ou votre position.</li>
        <li>Pour les livreurs partenaires : leurs documents d’identité et du véhicule, conservés de façon privée pour vérification.</li>
        <li>Si vous l’acceptez : un abonnement aux notifications pour recevoir les promotions.</li>
      </ul>

      <h2>Paiements</h2>
      <p>
        Les paiements sont traités par notre prestataire Paystack. Nous ne recevons ni ne conservons vos numéros de carte ni vos
        codes secrets ; nous recevons seulement la confirmation du paiement.
      </p>

      <h2>Utilisation et partage</h2>
      <p>
        Vos informations servent uniquement à fournir le service. Elles sont partagées avec l’établissement ou le livreur
        concerné par votre réservation ou commande, dans la mesure nécessaire. Nous ne vendons pas vos données.
      </p>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez demander l’accès, la correction ou la suppression de vos données en nous contactant aux coordonnées en bas de
        page.
      </p>
    </LegalPage>
  );
}
