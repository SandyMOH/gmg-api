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
    textFooter,
  },

  // Step cards of the welcome and "Next steps" emails
  steps: {
    label: (n, title) => `Étape ${n} &mdash; ${title}`,
    elearning: {
      title: 'Suivez la formation en ligne Spray Academy',
      description: 'Voici le lien vers la formation en ligne Spray Academy. Une fois la formation terminée, vous pourrez passer à l’étape suivante.',
      link: 'Accéder à la formation en ligne Spray Academy',
    },
    product: {
      title: 'Achetez THERMAL-XR&reg;',
      description: 'Procurez-vous le produit THERMAL-XR&reg; afin d’être prêt(e) pour votre application pratique.',
      link: 'Acheter THERMAL-XR&reg;',
    },
    video: {
      title: 'Regardez la vidéo de rappel sur l’application',
      description: 'Avant de pulvériser, regardez l’application de THERMAL-XR&reg; sur un vrai climatiseur résidentiel, du nettoyage PREP à la couche finale ENHANCE. C’est le meilleur moyen de visualiser chaque étape avant de réaliser votre propre application.',
      link: 'Regarder la vidéo de rappel',
    },
    submit: {
      title: 'Envoyez votre photo et votre vidéo',
      description: 'À l’aide de votre lien personnel, téléversez une <strong>photo</strong> de votre application terminée sur une batterie (échangeur thermique), ainsi qu’une <strong>vidéo de 30 à 60 secondes</strong> montrant la préparation de la surface, le nettoyage et la pulvérisation.',
      link: 'Envoyer votre dossier',
    },
    documents: {
      title: 'Documents de référence',
      description: 'Consultez ces documents avant de finaliser votre dossier&nbsp;:',
      jobSheet: 'Fiche d’intervention',
      cleaning: 'Fiche technique de nettoyage',
    },
    linkPlaceholders: {
      product: '[lien vers le produit]',
      apply: '[lien vers le dossier]',
      jobSheet: '[lien vers la fiche d’intervention]',
      cleaning: '[lien vers la fiche technique de nettoyage]',
    },
  },

  welcome: {
    subject: 'Bienvenue à la GMG Spray Academy',
    title: 'Bienvenue à la GMG Spray Academy',
    greeting: (name) => `Bienvenue, ${name}&nbsp;!`,
    intro: `Merci de vous être inscrit(e) à la GMG Spray Academy. Vous êtes en bonne voie pour
      obtenir votre certification d’applicateur THERMAL-XR&reg;.`,
    firstStep: 'Votre première étape est la formation en ligne Spray Academy&nbsp;:',
    nextSteps: 'Voici les prochaines étapes pour obtenir votre certification&nbsp;:',
    elearningDescription: 'Suivez la formation et <strong>réussissez tous les quiz</strong>. Vous devez tous les réussir avant de pouvoir continuer.',
    whatNext: {
      title: 'Et ensuite&nbsp;?',
      intro: 'Une fois la formation en ligne réussie, nous vous enverrons par e-mail les prochaines étapes&nbsp;:',
      items: [
        'Achat de THERMAL-XR&reg;',
        'Visionnage de la vidéo de rappel sur l’application',
        'Envoi de votre photo et de votre vidéo',
        'Examen de votre dossier par notre équipe',
        'Remise de votre certificat officiel et inscription dans l’annuaire des applicateurs certifiés GMG',
      ],
    },
    closing: `Après examen de votre photo et de votre vidéo, nous vous délivrerons votre certificat
      officiel et vous ajouterons à l’annuaire des applicateurs certifiés GMG.`,
  },

  // Sent once the eLearning is passed. Shares the wording above
  nextSteps: {
    subject: 'Formation réussie : prochaines étapes de votre certification THERMAL-XR®',
    title: 'Vos prochaines étapes – GMG Spray Academy',
    greeting: (name) => `Félicitations, ${name}&nbsp;! Vous avez réussi la formation en ligne Spray Academy.`,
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
    subject: 'Vous avez obtenu la certification d’applicateur THERMAL-XR®',
    title: 'Certification obtenue – GMG Spray Academy',
    greeting: (name) => `Félicitations, ${name}&nbsp;!`,
    intro: `Nous avons examiné votre dossier GMG Spray Academy et il a été approuvé. Vous avez désormais
      la certification d’applicateur THERMAL-XR&reg;.`,
    certification: {
      title: 'Votre certification',
      licenseNumber: 'Numéro de certificat&nbsp;:',
      date: 'Date de certification&nbsp;:',
      attached: 'Votre certificat officiel est joint à cet e-mail au format PDF.',
    },
    directory: {
      title: 'Retrouvez votre nom dans notre annuaire',
      description: 'Vous figurez désormais dans l’annuaire des applicateurs certifiés GMG, où les clients peuvent vous trouver.',
      link: 'Consulter l’annuaire',
    },
    closing: 'Merci d’avoir suivi la formation Spray Academy. Nous nous réjouissons de collaborer avec vous.',
    questions: (email) => `Des questions&nbsp;? Contactez-nous à l’adresse ${email}.`,
    text: (name, { licenseNumber, date, directoryUrl, contactEmail }) => `Félicitations, ${name} !

Nous avons examiné votre dossier GMG Spray Academy et il a été approuvé. Vous
avez désormais la certification d’applicateur THERMAL-XR(R).

VOTRE CERTIFICATION
Numéro de certificat : ${licenseNumber}
Date de certification : ${date}

Votre certificat officiel est joint à cet e-mail au format PDF.

${directoryUrl ? `RETROUVEZ VOTRE NOM DANS NOTRE ANNUAIRE
Vous figurez désormais dans l’annuaire des applicateurs certifiés GMG, où les
clients peuvent vous trouver.
${directoryUrl}

` : ''}Merci d’avoir suivi la formation Spray Academy. Nous nous réjouissons de
collaborer avec vous.

Des questions ? Contactez-nous à l’adresse ${contactEmail}.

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
