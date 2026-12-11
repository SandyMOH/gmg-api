/** Italian wording for the applicant emails. Same shape as en.js. */

const textFooter = `---
Graphene Manufacturing Group
5/848 Boundary Road, Richlands QLD 4077
Telefono: +61 7 3063 6638
www.thermal-xr.com | sales@graphenemg.com`;

module.exports = {
  lang: 'it',

  layout: {
    phone: 'Telefono:',
    disclaimer: 'Ha ricevuto questa e-mail perché ha seguito il corso GMG Spray Academy.',
    signOff: 'Cordiali saluti,',
    team: 'Il team Spray Academy',
  },

  welcome: {
    subject: 'Benvenuti alla GMG Spray Academy',
    title: 'Benvenuti alla GMG Spray Academy',
    greeting: (name) => `Le diamo il benvenuto, ${name}!`,
    intro: `Grazie per l’iscrizione alla GMG Spray Academy. È sulla buona strada per ottenere
      la certificazione di applicatore THERMAL-XR&reg;.`,
    nextSteps: 'Ecco i prossimi passi per completare la certificazione:',
    elearning: {
      title: 'Passo 1 &mdash; Completi il corso eLearning Spray Academy',
      description: 'Ecco il link al corso eLearning Spray Academy. Una volta completato, potrà procedere al passo successivo.',
      link: 'Vai al corso eLearning Spray Academy',
    },
    product: {
      title: 'Passo 2 &mdash; Acquisti THERMAL-XR&reg;',
      description: 'Acquisti il prodotto THERMAL-XR&reg; per avere tutto il necessario per la Sua applicazione pratica.',
      link: 'Acquista THERMAL-XR&reg;',
    },
    video: {
      title: 'Passo 3 &mdash; Guardi il video di ripasso sull’applicazione',
      description: 'Prima di spruzzare, guardi come si applica THERMAL-XR&reg; su un vero climatizzatore domestico, dalla pulizia con PREP allo strato finale di ENHANCE. È il modo migliore per vedere ogni fase prima di eseguire la Sua applicazione.',
      link: 'Guarda il video di ripasso',
    },
    submit: {
      title: 'Passo 4 &mdash; Invii la foto e il video',
      description: 'Tramite il Suo link personale, carichi una <strong>foto</strong> dell’applicazione a spruzzo completata su una batteria di scambio termico e un <strong>video di 30&ndash;60 secondi</strong> che mostri la preparazione della superficie, la pulizia e l’applicazione a spruzzo.',
      link: 'Invia la richiesta di certificazione',
    },
    documents: {
      title: 'Passo 5 &mdash; Documenti di riferimento',
      description: 'Consulti questi documenti prima di completare la richiesta:',
      jobSheet: 'Scheda di lavoro',
      cleaning: 'Scheda tecnica di pulizia',
    },
    closing: `Dopo aver esaminato la foto e il video, Le rilasceremo il certificato ufficiale e
      aggiungeremo il Suo nominativo all’elenco degli applicatori certificati GMG.`,
    linkPlaceholders: {
      product: '[link al prodotto]',
      apply: '[link alla richiesta]',
      jobSheet: '[link alla scheda di lavoro]',
      cleaning: '[link alla scheda tecnica di pulizia]',
    },
    text: (name, links) => `Le diamo il benvenuto, ${name}!

Grazie per l’iscrizione alla GMG Spray Academy. È sulla buona strada per
ottenere la certificazione di applicatore THERMAL-XR(R).

Ecco i prossimi passi per completare la certificazione:

PASSO 1 - Completi il corso eLearning Spray Academy
Ecco il link al corso eLearning Spray Academy. Una volta completato, potrà
procedere al passo successivo.
${links.elearning}

PASSO 2 - Acquisti THERMAL-XR(R)
Acquisti il prodotto THERMAL-XR(R) per avere tutto il necessario per la Sua
applicazione pratica.
${links.product}

PASSO 3 - Guardi il video di ripasso sull’applicazione
Prima di spruzzare, guardi come si applica THERMAL-XR(R) su un vero
climatizzatore domestico, dalla pulizia con PREP allo strato finale di ENHANCE.
È il modo migliore per vedere ogni fase prima di eseguire la Sua applicazione.
${links.video}

PASSO 4 - Invii la foto e il video
Tramite il Suo link personale, carichi una foto dell’applicazione a spruzzo
completata su una batteria di scambio termico e un video di 30-60 secondi che
mostri la preparazione della superficie, la pulizia e l’applicazione a spruzzo.
${links.apply}

PASSO 5 - Documenti di riferimento
- Scheda di lavoro: ${links.jobSheet}
- Scheda tecnica di pulizia: ${links.cleaning}

Dopo aver esaminato la foto e il video, Le rilasceremo il certificato ufficiale
e aggiungeremo il Suo nominativo all’elenco degli applicatori certificati GMG.

Cordiali saluti,
Il team Spray Academy

${textFooter}`,
  },

  fail: {
    subject: 'Il risultato del Suo esame GMG Spray Academy',
    title: 'Risultato dell’esame - GMG Spray Academy',
    greeting: (name) => `Gentile ${name},`,
    intro: `Grazie per aver sostenuto l’esame della GMG Spray Academy. Purtroppo questo tentativo
      non ha avuto esito positivo.`,
    outcome: `Di conseguenza, al momento non può proseguire il corso. Per continuare, La invitiamo a
      contattare direttamente il nostro team: siamo qui per aiutarLa a compiere il prossimo passo.`,
    contact: {
      title: 'Ci contatti per continuare',
      description: 'Contatti il nostro team per valutare insieme le opzioni disponibili e ricevere indicazioni su come procedere.',
      link: 'Contattaci',
    },
    closing: 'La ringraziamo per l’impegno e saremo lieti di supportarLa.',
    text: (name) => `Gentile ${name},

Grazie per aver sostenuto l’esame della GMG Spray Academy. Purtroppo questo
tentativo non ha avuto esito positivo.

Di conseguenza, al momento non può proseguire il corso. Per continuare, La
invitiamo a contattare direttamente il nostro team: siamo qui per aiutarLa a
compiere il prossimo passo.

CI CONTATTI PER CONTINUARE
Contatti il nostro team per valutare insieme le opzioni disponibili e ricevere
indicazioni su come procedere: sales@graphenemg.com

La ringraziamo per l’impegno e saremo lieti di supportarLa.

Cordiali saluti,
Il team Spray Academy

${textFooter}`,
  },

  approve: {
    subject: 'Congratulazioni – Ha ottenuto la certificazione THERMAL-XR®',
    title: 'Richiesta approvata – GMG Spray Academy',
    greeting: (name) => `Congratulazioni, ${name}!`,
    intro: `Abbiamo esaminato la Sua richiesta di certificazione GMG Spray Academy e l’abbiamo approvata.
      Ora ha la certificazione di applicatore THERMAL-XR&reg;.`,
    certification: {
      title: 'La Sua certificazione',
      licenseNumber: 'Numero di licenza:',
      date: 'Data di certificazione:',
    },
    directory: {
      title: 'Trovi il Suo nome nel nostro elenco',
      description: 'Il Suo nominativo è stato aggiunto all’elenco degli applicatori certificati GMG, dove i clienti possono trovarLa.',
      link: 'Consulta l’elenco',
    },
    closing: 'Grazie per aver completato la Spray Academy. Saremo lieti di collaborare con Lei.',
    text: (name, { licenseNumber, date, directoryUrl }) => `Congratulazioni, ${name}!

Abbiamo esaminato la Sua richiesta di certificazione GMG Spray Academy e
l’abbiamo approvata. Ora ha la certificazione di applicatore THERMAL-XR(R).

LA SUA CERTIFICAZIONE
Numero di licenza: ${licenseNumber}
Data di certificazione: ${date}

${directoryUrl ? `TROVI IL SUO NOME NEL NOSTRO ELENCO
Il Suo nominativo è stato aggiunto all’elenco degli applicatori certificati GMG,
dove i clienti possono trovarLa.
${directoryUrl}

` : ''}Grazie per aver completato la Spray Academy. Saremo lieti di collaborare con Lei.

Cordiali saluti,
Il team Spray Academy

${textFooter}`,
  },

  reject: {
    subject: 'La Sua richiesta GMG Spray Academy – Azione richiesta',
    title: 'Aggiornamento sulla richiesta – GMG Spray Academy',
    greeting: (name) => `Gentile ${name},`,
    intro: `Grazie per aver inviato la Sua richiesta di certificazione alla GMG Spray Academy. L’abbiamo
      esaminata e abbiamo alcune osservazioni per aiutarLa a preparare il nuovo invio.`,
    nextSteps: 'Ecco i prossimi passi per completare la certificazione:',
    feedbackTitle: (step) => `Passo ${step} &mdash; Commenti del valutatore`,
    submitTitle: (step) => `Passo ${step} &mdash; Invii la foto e il video`,
    submitDescription: 'Tramite il Suo link personale, carichi una <strong>foto</strong> dell’applicazione a spruzzo completata su una batteria di scambio termico e un <strong>video di 30&ndash;60 secondi</strong> che mostri la preparazione della superficie, la pulizia e l’applicazione a spruzzo.',
    submitLink: 'Invia la richiesta di certificazione',
    closing: `Dopo aver esaminato il nuovo invio, La contatteremo per indicarLe i prossimi passi verso
      la certificazione.`,
    text: (name, reviewerNotes, applyLink) => `Gentile ${name},

Grazie per aver inviato la Sua richiesta di certificazione alla GMG Spray
Academy. L’abbiamo esaminata e abbiamo alcune osservazioni per aiutarLa a
preparare il nuovo invio.

Ecco i prossimi passi per completare la certificazione:

${reviewerNotes ? `PASSO 1 - COMMENTI DEL VALUTATORE\n${reviewerNotes}\n\n` : ''}PASSO ${reviewerNotes ? 2 : 1} - INVII LA FOTO E IL VIDEO
Tramite il Suo link personale, carichi una foto dell’applicazione a spruzzo
completata su una batteria di scambio termico e un video di 30-60 secondi che
mostri la preparazione della superficie, la pulizia e l’applicazione a spruzzo.
${applyLink}

Dopo aver esaminato il nuovo invio, La contatteremo per indicarLe i prossimi
passi verso la certificazione.

Cordiali saluti,
Il team Spray Academy

${textFooter}`,
  },
};
