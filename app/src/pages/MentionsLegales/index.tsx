import { Link } from "react-router";

const MentionsLegales = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 text-sm text-gray-300 leading-relaxed">
      <h1 className="text-2xl font-black text-white">Mentions légales</h1>
      <p className="text-xs text-gray-500 mt-1">Dernière mise à jour : décembre 2026</p>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">1. Éditeur du site</h2>
        <p>
          Le site et l'application <strong className="text-white">Vinyls Addict</strong> sont
          édités par <strong className="text-white">Pierre Cahuzac</strong>, personne physique
          résidant en France.
        </p>
        <p className="mt-2">
          Conformément à l'article 1-1, II de la loi n° 2004-575 du 21 juin 2004 pour la
          confiance dans l'économie numérique, l'édition étant exercée à titre non
          professionnel, l'identité complète du directeur de la publication est communiquée
          à l'hébergeur, tenu au secret professionnel (article 226-13 du code pénal), et ne
          peut être divulguée que sur réquisition de l'autorité judiciaire.
        </p>
        <p className="mt-2">
          Contact :{" "}
          <a
            href="mailto:cahuzac.p@gmail.com"
            className="text-primary underline underline-offset-2"
          >
            cahuzac.p@gmail.com
          </a>
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">
          2. Directeur de la publication
        </h2>
        <p>Pierre Cahuzac, en qualité d'éditeur du site.</p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">3. Hébergement</h2>
        <p>
          L'application est hébergée par :{" "}
          <strong className="text-white">Sapinet SAS</strong> — 65 rue de la Croix, 92000
          Nanterre, France — tél. +33 7 83 04 93 05. Le serveur est situé à Paris, France.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">
          4. Propriété intellectuelle
        </h2>
        <p>
          L'ensemble des éléments composant Vinyls Addict (textes, logo, charte graphique,
          interface, code) est la propriété exclusive de son éditeur, sauf mention contraire
          (notamment les pochettes et métadonnées des disques, dont les droits appartiennent
          à leurs éditeurs respectifs).
        </p>
        <p className="mt-2">
          Toute reproduction, représentation ou exploitation, totale ou partielle, sans
          autorisation écrite préalable de l'éditeur est interdite.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">5. Données personnelles</h2>
        <p>
          <strong className="text-white">Responsable du traitement :</strong> Pierre Cahuzac —{" "}
          <a href="mailto:cahuzac.p@gmail.com" className="text-primary underline underline-offset-2">
            cahuzac.p@gmail.com
          </a>
        </p>
        <p className="mt-3">
          <strong className="text-white">Données collectées :</strong> lors de la création de
          ton compte, ton pseudo, ton adresse email, ton poste et ton niveau de jeu. Lorsque
          tu utilises l'application : le contenu de ta collection et de ta wishlist (albums,
          prix, états, notes, photos), tes statistiques, et les éventuels messages envoyés à
          la modération.
        </p>
        <p className="mt-3">
          <strong className="text-white">Finalités :</strong> fournir le service (compte,
          collection privée, catalogue communautaire, statistiques), assurer la modération du
          catalogue et la sécurité du service.
        </p>
        <p className="mt-3">
          <strong className="text-white">Base légale :</strong> l'exécution du contrat de
          service pour le compte et la collection, l'intérêt légitime pour la sécurité et la
          modération (RGPD, article 6).
        </p>
        <p className="mt-3">
          <strong className="text-white">Destinataires :</strong> l'éditeur et son
          hébergeur (situé en France). Les métadonnées des disques proviennent de l'API
          publique Discogs, interrogée pour la recherche de titres : aucune donnée personnelle
          n'y est transmise. Aucune donnée n'est vendue ni cédée à des tiers à des fins
          commerciales.
        </p>
        <p className="mt-3">
          <strong className="text-white">Conservation :</strong> les données sont conservées
          jusqu'à la suppression de ton compte, que tu peux déclencher toi-même depuis ton
          profil. La purge est effective à cette date.
        </p>
        <p className="mt-3">
          <strong className="text-white">Tes droits :</strong> tu peux à tout moment
          accéder à tes données, les faire corriger ou supprimer ton compte depuis ton
          profil, ou exercer tes droits (accès, rectification, effacement, limitation,
          opposition) en écrivant à l'adresse ci-dessus. Tu peux également introduire une
          réclamation auprès de la{" "}
          <a
            href="https://www.cnil.fr"
            target="_blank"
            rel="noreferrer"
            className="text-primary underline underline-offset-2"
          >
            CNIL
          </a>
          .
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">6. Cookies et traceurs</h2>
        <p>
          Vinyls Addict utilise uniquement des éléments strictement nécessaires au
          fonctionnement du service :
        </p>
        <ul className="mt-2 space-y-1 list-disc list-inside">
          <li>
            <strong className="text-white">Cookie de session</strong> : maintient ta
            connexion ouverte. Il est technique, n'est pas utilisé à des fins de suivi, et
            est exempté de consentement au titre de l'article 82 de la loi relative à la
            confiance dans l'économie numérique.
          </li>
          <li>
            <strong className="text-white">Préférence de thème</strong> (clair/sombre) :
            conservée localement dans ton navigateur, sans cookie et sans suivi.
          </li>
        </ul>
        <p className="mt-3">
          <strong className="text-white">
            Aucun cookie de mesure d'audience, aucune publicité, aucun traceur tiers
          </strong>{" "}
          n'est utilisé. Aucun bandeau de consentement n'est donc nécessaire : si des
          outils optionnels étaient ajoutés ultérieurement, un choix préalable te serait
          présenté.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold text-white mb-2">7. Contact</h2>
        <p>
          Pour toute question relative à ces mentions légales ou au site :{" "}
          <a href="mailto:cahuzac.p@gmail.com" className="text-primary underline underline-offset-2">
            cahuzac.p@gmail.com
          </a>
        </p>
      </section>

      <div className="mt-10 pt-6 border-t border-white/10">
        <Link
          to="/"
          className="text-gray-500 hover:text-white transition-colors font-bold"
        >
          ← Retour au catalogue
        </Link>
      </div>
    </div>
  );
};

export default MentionsLegales;
