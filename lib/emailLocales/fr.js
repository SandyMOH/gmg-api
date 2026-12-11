/** French wording for the applicant emails. Same shape as en.js. */

const textFooter = `---
Graphene Manufacturing Group
5/848 Boundary Road, Richlands QLD 4077
Téléphone : +61 7 3063 6638
www.thermal-xr.com | sales@graphenemg.com`;

module.exports = {
  lang: 'fr',

  layout: {
    phone: 'Téléphone&nbsp;:',
    disclaimer: 'Vous recevez cet e-mail car vous avez suivi la formation GMG Spray Academy.',
    signOff: 'Cordialement,',
    team: 'L’équipe Spray Academy',
  },

  welcome: {
    subject: 'Bienvenue à la GMG Spray Academy',
    title: 'Bienvenue à la GMG Spray Academy',
    greeting: (name) => `Bienvenue, ${name}&nbsp;!`,
    intro: `Merci de vous être inscrit(e) à la GMG Spray Academy. Vous êtes en bonne voie pour
      obtenir votre certification d’applicateur THERMAL-XR&reg;.`,
    nextSteps: 'Voici les prochaines étapes pour obtenir votre certification&nbsp;:',
    elearning: {
      title: 'Étape 1 &mdash; Suivez la formation en ligne Spray Academy',
      description: 'Voici le lien vers la formation en ligne Spray Academy. Une fois la formation terminée, vous pourrez passer à l’étape suivante.',
      link: 'Accéder à la formation en ligne Spray Academy',
    },
    product: {
      title: 'Étape 2 &mdash; Achetez THERMAL-XR&reg;',
      description: 'Procurez-vous le produit THERMAL-XR&reg; afin d’être prêt(e) pour votre application pratique.',
      link: 'Acheter THERMAL-XR&reg;',
    },
    video: {
      title: 'Étape 3 &mdash; Regardez la vidéo de rappel sur l’application',
      description: 'Avant de pulvériser, regardez l’application de THERMAL-XR&reg; sur un vrai climatiseur résidentiel, du nettoyage PREP à la couche finale ENHANCE. C’est le meilleur moyen de visualiser chaque étape avant de réaliser votre propre application.',
      link: 'Regarder la vidéo de rappel',
    },
    submit: {
      title: 'Étape 4 &mdash; Envoyez votre photo et votre vidéo',
      description: 'À l’aide de votre lien personnel, téléversez une <strong>photo</strong> de votre application terminée sur une batterie (échangeur thermique), ainsi qu’une <strong>vidéo de 30 à 60 secondes</strong> montrant la préparation de la surface, le nettoyage et la pulvérisation.',
      link: 'Envoyer votre dossier',
    },
    documents: {
      title: 'Étape 5 &mdash; Documents de référence',
      description: 'Consultez ces documents avant de finaliser votre dossier&nbsp;:',
      jobSheet: 'Fiche d’intervention',
      cleaning: 'Fiche technique de nettoyage',
    },
    closing: `Après examen de votre photo et de votre vidéo, nous vous délivrerons votre certificat
      officiel et vous ajouterons à l’annuaire des applicateurs certifiés GMG.`,
    linkPlaceholders: {
      product: '[lien vers le produit]',
      apply: '[lien vers le dossier]',
      jobSheet: '[lien vers la fiche d’intervention]',
      cleaning: '[lien vers la fiche technique de nettoyage]',
    },
    text: (name, links) => `Bienvenue, ${name} !

Merci de vous être inscrit(e) à la GMG Spray Academy. Vous êtes en bonne voie
pour obtenir votre certification d’applicateur THERMAL-XR(R).

Voici les prochaines étapes pour obtenir votre certification :

ÉTAPE 1 - Suivez la formation en ligne Spray Academy
Voici le lien vers la formation en ligne Spray Academy. Une fois la formation
terminée, vous pourrez passer à l’étape suivante.
${links.elearning}

ÉTAPE 2 - Achetez THERMAL-XR(R)
Procurez-vous le produit THERMAL-XR(R) afin d’être prêt(e) pour votre
application pratique.
${links.product}

ÉTAPE 3 - Regardez la vidéo de rappel sur l’application
Avant de pulvériser, regardez l’application de THERMAL-XR(R) sur un vrai
climatiseur résidentiel, du nettoyage PREP à la couche finale ENHANCE. C’est le
meilleur moyen de visualiser chaque étape avant de réaliser votre propre
application.
${links.video}

ÉTAPE 4 - Envoyez votre photo et votre vidéo
À l’aide de votre lien personnel, téléversez une photo de votre application
terminée sur une batterie (échangeur thermique), ainsi qu’une vidéo de 30 à
60 secondes montrant la préparation de la surface, le nettoyage et la
pulvérisation.
${links.apply}

ÉTAPE 5 - Documents de référence
- Fiche d’intervention : ${links.jobSheet}
- Fiche technique de nettoyage : ${links.cleaning}

Après examen de votre photo et de votre vidéo, nous vous délivrerons votre
certificat officiel et vous ajouterons à l’annuaire des applicateurs certifiés
GMG.

Cordialement,
L’équipe Spray Academy

${textFooter}`,
  },

  fail: {
    subject: 'Votre résultat à l’examen de la GMG Spray Academy',
    title: 'Résultat de l’examen - GMG Spray Academy',
    greeting: (name) => `Bonjour ${name},`,
    intro: `Merci d’avoir passé l’examen de la GMG Spray Academy. Malheureusement, vous n’avez pas
      réussi cette tentative.`,
    outcome: `Vous ne pouvez donc pas poursuivre la formation pour le moment. Pour continuer, veuillez
      contacter directement notre équipe&nbsp;: nous sommes là pour vous aider à franchir la prochaine étape.`,
    contact: {
      title: 'Contactez-nous pour continuer',
      description: 'Prenez contact avec notre équipe afin que nous puissions examiner ensemble les options possibles et vous guider pour la suite.',
      link: 'Nous contacter',
    },
    closing: 'Nous vous remercions de vos efforts et serons heureux de vous accompagner.',
    text: (name) => `Bonjour ${name},

Merci d’avoir passé l’examen de la GMG Spray Academy. Malheureusement, vous
n’avez pas réussi cette tentative.

Vous ne pouvez donc pas poursuivre la formation pour le moment. Pour continuer,
veuillez contacter directement notre équipe : nous sommes là pour vous aider à
franchir la prochaine étape.

CONTACTEZ-NOUS POUR CONTINUER
Prenez contact avec notre équipe afin que nous puissions examiner ensemble les
options possibles et vous guider pour la suite : sales@graphenemg.com

Nous vous remercions de vos efforts et serons heureux de vous accompagner.

Cordialement,
L’équipe Spray Academy

${textFooter}`,
  },

  approve: {
    subject: 'Félicitations – Vous avez obtenu votre certification THERMAL-XR®',
    title: 'Dossier approuvé – GMG Spray Academy',
    greeting: (name) => `Félicitations, ${name}&nbsp;!`,
    intro: `Nous avons examiné votre dossier GMG Spray Academy et il a été approuvé. Vous avez désormais
      la certification d’applicateur THERMAL-XR&reg;.`,
    certification: {
      title: 'Votre certification',
      licenseNumber: 'Numéro de licence&nbsp;:',
      date: 'Date de certification&nbsp;:',
    },
    directory: {
      title: 'Retrouvez votre nom dans notre annuaire',
      description: 'Vous figurez désormais dans l’annuaire des applicateurs certifiés GMG, où les clients peuvent vous trouver.',
      link: 'Consulter l’annuaire',
    },
    closing: 'Merci d’avoir suivi la formation Spray Academy. Nous nous réjouissons de collaborer avec vous.',
    text: (name, { licenseNumber, date, directoryUrl }) => `Félicitations, ${name} !

Nous avons examiné votre dossier GMG Spray Academy et il a été approuvé. Vous
avez désormais la certification d’applicateur THERMAL-XR(R).

VOTRE CERTIFICATION
Numéro de licence : ${licenseNumber}
Date de certification : ${date}

${directoryUrl ? `RETROUVEZ VOTRE NOM DANS NOTRE ANNUAIRE
Vous figurez désormais dans l’annuaire des applicateurs certifiés GMG, où les
clients peuvent vous trouver.
${directoryUrl}

` : ''}Merci d’avoir suivi la formation Spray Academy. Nous nous réjouissons de
collaborer avec vous.

Cordialement,
L’équipe Spray Academy

${textFooter}`,
  },

  reject: {
    subject: 'Votre dossier GMG Spray Academy – Action requise',
    title: 'Suivi de votre dossier – GMG Spray Academy',
    greeting: (name) => `Bonjour ${name},`,
    intro: `Merci d’avoir envoyé votre dossier à la GMG Spray Academy. Nous l’avons examiné et avons
      quelques commentaires pour vous aider à préparer votre nouvel envoi.`,
    nextSteps: 'Voici les prochaines étapes pour obtenir votre certification&nbsp;:',
    feedbackTitle: (step) => `Étape ${step} &mdash; Commentaires de l’évaluateur`,
    submitTitle: (step) => `Étape ${step} &mdash; Envoyez votre photo et votre vidéo`,
    submitDescription: 'À l’aide de votre lien personnel, téléversez une <strong>photo</strong> de votre application terminée sur une batterie (échangeur thermique), ainsi qu’une <strong>vidéo de 30 à 60 secondes</strong> montrant la préparation de la surface, le nettoyage et la pulvérisation.',
    submitLink: 'Envoyer votre dossier',
    closing: `Après examen de votre nouvel envoi, nous vous contacterons pour vous indiquer les prochaines
      étapes vers votre certification.`,
    text: (name, reviewerNotes, applyLink) => `Bonjour ${name},

Merci d’avoir envoyé votre dossier à la GMG Spray Academy. Nous l’avons examiné
et avons quelques commentaires pour vous aider à préparer votre nouvel envoi.

Voici les prochaines étapes pour obtenir votre certification :

${reviewerNotes ? `ÉTAPE 1 - COMMENTAIRES DE L’ÉVALUATEUR\n${reviewerNotes}\n\n` : ''}ÉTAPE ${reviewerNotes ? 2 : 1} - ENVOYEZ VOTRE PHOTO ET VOTRE VIDÉO
À l’aide de votre lien personnel, téléversez une photo de votre application
terminée sur une batterie (échangeur thermique), ainsi qu’une vidéo de 30 à
60 secondes montrant la préparation de la surface, le nettoyage et la
pulvérisation.
${applyLink}

Après examen de votre nouvel envoi, nous vous contacterons pour vous indiquer
les prochaines étapes vers votre certification.

Cordialement,
L’équipe Spray Academy

${textFooter}`,
  },
};
