import LegalPage from '@/components/LegalPage';

export const metadata = { title: 'Conditions générales — Odienné Séjour' };

export default function ConditionsPage() {
  return (
    <LegalPage title="Conditions générales d’utilisation et de vente" updated="décembre 2026">
      <h2>1. Qui sommes-nous ?</h2>
      <p>
        Odienné Séjour est une plateforme en ligne basée à Odienné (Côte d’Ivoire). Elle permet de réserver des hôtels et
        résidences, de commander auprès de restaurants, pressings et supermarchés, de demander la livraison d’un colis et de
        consulter des annonces immobilières et de services.
      </p>

      <h2>2. Notre rôle</h2>
      <p>
        Odienné Séjour est l’intermédiaire entre le client et les établissements partenaires. Chaque établissement reste
        responsable de sa prestation (chambre, repas, service). Odienné Séjour assure la réservation, l’encaissement en ligne
        et, pour la livraison, l’organisation par des livreurs partenaires.
      </p>

      <h2>3. Prix et paiement</h2>
      <ul>
        <li>Les prix sont indiqués en francs CFA (F CFA), toutes taxes comprises.</li>
        <li>
          Le paiement se fait en ligne par Mobile Money (Orange Money, MTN, Moov, Wave) ou par carte bancaire, via notre
          prestataire de paiement sécurisé Paystack. Nous ne conservons pas vos données de carte ni vos codes secrets.
        </li>
        <li>Certains services peuvent aussi se régler en espèces sur place, lorsque c’est indiqué.</li>
        <li>
          Pour les commandes de repas livrées, le client paie 50 % ou 100 % en ligne ; le solde éventuel est réglé à la
          livraison.
        </li>
        <li>Les promotions affichées s’appliquent automatiquement pendant leur durée de validité.</li>
      </ul>

      <h2>4. Réservations</h2>
      <p>
        Une réservation est confirmée lorsque le paiement demandé est reçu. Une réservation non payée libère les dates après
        un court délai. Le client doit fournir des informations exactes (nom, téléphone) pour être joint par l’établissement.
      </p>

      <h2>5. Livraison</h2>
      <ul>
        <li>Les frais de livraison dépendent de la distance ou du quartier, et du poids du colis ; ils sont affichés avant le paiement.</li>
        <li>Le client indique son quartier et une précision d’adresse (repère) et reste joignable au téléphone indiqué.</li>
        <li>Les délais sont donnés à titre indicatif.</li>
      </ul>

      <h2>6. Annulation et remboursement</h2>
      <p>Les règles sont détaillées dans notre page « Politique de remboursement et d’annulation ».</p>

      <h2>7. Responsabilité</h2>
      <p>
        Nous faisons le maximum pour que les informations affichées soient exactes. Odienné Séjour ne peut être tenue
        responsable d’un retard ou d’un manquement causé par un événement indépendant de sa volonté (coupure de réseau,
        intempéries, force majeure) ni de la qualité de la prestation fournie par un établissement partenaire, mais s’engage à
        faciliter la résolution de tout litige.
      </p>

      <h2>8. Données personnelles</h2>
      <p>Voir notre page « Politique de confidentialité ».</p>

      <h2>9. Contact et réclamations</h2>
      <p>
        Pour toute question ou réclamation, contactez-nous par WhatsApp, téléphone ou e-mail aux coordonnées indiquées en bas
        de chaque page, en précisant votre référence de réservation ou de commande.
      </p>

      <h2>10. Droit applicable</h2>
      <p>Les présentes conditions sont soumises au droit ivoirien.</p>
    </LegalPage>
  );
}
