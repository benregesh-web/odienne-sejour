import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Politique de remboursement et d’annulation — Odienné Séjour' };

export default function RemboursementPage() {
  return (
    <LegalPage title="Politique de remboursement et d’annulation" updated="décembre 2026">
      <h2>Hôtels et résidences (réservations)</h2>
      <ul>
        <li>Annulation plus de 48 heures avant l’arrivée : remboursement de 100 % des sommes payées en ligne.</li>
        <li>Annulation entre 24 et 48 heures avant l’arrivée : remboursement de 50 %.</li>
        <li>Annulation moins de 24 heures avant l’arrivée, ou non-présentation : pas de remboursement.</li>
        <li>Si l’établissement ne peut pas vous accueillir, vous êtes remboursé intégralement.</li>
      </ul>

      <h2>Commandes de repas et courses livrées</h2>
      <ul>
        <li>Annulation avant que l’établissement commence la préparation : remboursement intégral.</li>
        <li>Après le début de la préparation : pas de remboursement, sauf erreur ou produit non conforme de notre part.</li>
        <li>Commande non livrée ou article manquant de notre fait : remboursement de la somme concernée.</li>
      </ul>

      <h2>Envoi de colis (course de livraison)</h2>
      <ul>
        <li>Annulation avant qu’un livreur accepte la course : remboursement intégral.</li>
        <li>Après l’acceptation par un livreur : pas de remboursement, sauf colis non livré de notre fait.</li>
      </ul>

      <h2>Comment demander un remboursement ?</h2>
      <p>
        Contactez-nous par WhatsApp, téléphone ou e-mail (coordonnées en bas de page) en indiquant la référence de votre
        réservation, commande ou course. Nous répondons rapidement.
      </p>

      <h2>Délai</h2>
      <p>
        Un remboursement accepté est effectué sur le moyen de paiement utilisé (Mobile Money ou carte) dans un délai de 3 à 7
        jours ouvrés selon l’opérateur.
      </p>
    </LegalPage>
  );
}
