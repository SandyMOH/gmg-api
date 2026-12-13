/**
 * English wording for the applicant emails (also the base layout of staff emails).
 * fr.js and it.js have the same shape: a string added here must be added there too.
 */

const textFooter = `---
Graphene Manufacturing Group
5/848 Boundary Road, Richlands QLD 4077
Phone +61 7 3063 6638
www.thermal-xr.com | sales@graphenemg.com`;

module.exports = {
  lang: 'en',

  layout: {
    phone: 'Phone',
    disclaimer: 'You received this email because you completed the GMG Spray Academy course.',
    signOff: 'Kind regards,',
    team: 'The Spray Academy Team',
    textFooter,
  },

  // Step cards of the welcome and "Next steps" emails
  steps: {
    label: (n, title) => `Step ${n} &mdash; ${title}`,
    elearning: {
      title: 'Complete the Spray Academy eLearning',
      description: 'Here is the link to the Spray Academy eLearning. Once you&rsquo;ve finished, you can continue to the next step.',
      link: 'Go to Spray Academy eLearning',
    },
    product: {
      title: 'Purchase THERMAL-XR&reg;',
      description: 'Get your THERMAL-XR&reg; product so you&rsquo;re ready for your practical application.',
      link: 'Purchase THERMAL-XR&reg;',
    },
    video: {
      title: 'Watch the Application Refresher',
      description: 'Before you spray, watch THERMAL-XR&reg; applied on a real home air conditioner, from PREP clean to finished ENHANCE coat. It&rsquo;s the best way to see each step before you do your own application.',
      link: 'Watch the refresher video',
    },
    submit: {
      title: 'Submit Your Photo &amp; Video',
      description: 'Using your unique submission link, upload a <strong>photo</strong> of your finished spray application on a coil, and a <strong>30&ndash;60 second video</strong> showing your surface preparation, cleaning, and spray process.',
      link: 'Submit Your Application',
    },
    documents: {
      title: 'Reference Documents',
      description: 'Review these supporting documents before completing your application:',
      jobSheet: 'Job Sheet',
      cleaning: 'Cleaning Data Sheet',
    },
    linkPlaceholders: {
      product: '[product link]',
      apply: '[application link]',
      jobSheet: '[job sheet link]',
      cleaning: '[cleaning data sheet link]',
    },
  },

  welcome: {
    subject: 'Welcome to GMG Spray Academy',
    title: 'Welcome to GMG Spray Academy',
    greeting: (name) => `Welcome, ${name}!`,
    intro: `Thank you for signing up to the GMG Spray Academy. You&rsquo;re on your way
      to becoming a certified THERMAL-XR&reg; applicator.`,
    firstStep: 'Your first step is the Spray Academy eLearning:',
    nextSteps: 'Here are your next steps to complete your certification:',
    elearningDescription: 'Work through the course and <strong>pass every quiz</strong>. You need to pass them all before you can move on.',
    whatNext: {
      title: 'What Happens Next',
      intro: 'Once you&rsquo;ve passed the eLearning, we&rsquo;ll email you your next steps:',
      items: [
        'Purchase THERMAL-XR&reg;',
        'Watch the application refresher video',
        'Submit your photo and video',
        'We review your submission',
        'Receive your official certificate and join the GMG Certified Applicator directory',
      ],
    },
    closing: `Once we&rsquo;ve reviewed your photo and video submission, we&rsquo;ll issue your official
      certificate and add you to the GMG Certified Applicator directory.`,
  },

  // Sent once the eLearning is passed. Shares the wording above
  nextSteps: {
    subject: 'You’ve passed: next steps for your THERMAL-XR® certification',
    title: 'Your Next Steps – GMG Spray Academy',
    greeting: (name) => `Congratulations, ${name}! You&rsquo;ve passed the Spray Academy eLearning.`,
  },

  fail: {
    subject: 'Your GMG Spray Academy Exam Result',
    title: 'Exam Result - GMG Spray Academy',
    greeting: (name) => `Dear ${name},`,
    intro: `Thank you for completing the GMG Spray Academy exam. Unfortunately,
      you were not successful on this attempt.`,
    outcome: `As a result, you are unable to continue with the course at this time.
      To proceed, please contact our team directly &mdash; we're here to help you take the next step.`,
    contact: {
      title: 'Contact Us to Continue',
      description: 'Please reach out to our team so we can discuss your options and guide you on how to move forward.',
      link: 'Contact Us',
    },
    closing: 'We appreciate your effort and look forward to supporting you.',
    text: (name) => `Dear ${name},

Thank you for completing the GMG Spray Academy exam. Unfortunately, you were
not successful on this attempt.

As a result, you are unable to continue with the course at this time. To
proceed, please contact our team directly - we're here to help you take
the next step.

CONTACT US TO CONTINUE
Please reach out to our team so we can discuss your options and guide you
on how to move forward: sales@graphenemg.com

We appreciate your effort and look forward to supporting you.

Kind regards,
The Spray Academy Team

${textFooter}`,
  },

  approve: {
    subject: 'You’re a certified THERMAL-XR® applicator',
    title: 'You’re Certified – GMG Spray Academy',
    greeting: (name) => `Congratulations, ${name}!`,
    intro: `We&rsquo;ve reviewed your GMG Spray Academy application and it has been approved. You are now
      a certified THERMAL-XR&reg; applicator.`,
    certification: {
      title: 'Your Certification',
      licenseNumber: 'Certificate number:',
      date: 'Certification date:',
      attached: 'Your official certificate is attached to this email as a PDF.',
    },
    directory: {
      title: 'Find Your Name in Our Directory',
      description: 'You&rsquo;ve been added to the GMG Certified Applicator directory, where customers can find you.',
      link: 'View the directory',
    },
    closing: 'Thank you for completing the Spray Academy. We look forward to working with you.',
    questions: (email) => `Questions? Contact us at ${email}.`,
    text: (name, { licenseNumber, date, directoryUrl, contactEmail }) => `Congratulations, ${name}!

We've reviewed your GMG Spray Academy application and it has been approved. You
are now a certified THERMAL-XR(R) applicator.

YOUR CERTIFICATION
Certificate number: ${licenseNumber}
Certification date: ${date}

Your official certificate is attached to this email as a PDF.

${directoryUrl ? `FIND YOUR NAME IN OUR DIRECTORY
You've been added to the GMG Certified Applicator directory, where customers can
find you.
${directoryUrl}

` : ''}Thank you for completing the Spray Academy. We look forward to working with you.

Questions? Contact us at ${contactEmail}.

Kind regards,
The Spray Academy Team

${textFooter}`,
  },

  reject: {
    subject: 'Your GMG Spray Academy Application – Action Required',
    title: 'Application Update – GMG Spray Academy',
    greeting: (name) => `Dear ${name},`,
    intro: `Thank you for submitting your GMG Spray Academy application. We&rsquo;ve reviewed
      your submission and have some feedback to help you with your resubmission.`,
    nextSteps: 'Here are your next steps to complete your certification:',
    feedbackTitle: (step) => `Step ${step} &mdash; Reviewer Feedback`,
    submitTitle: (step) => `Step ${step} &mdash; Submit Your Photo &amp; Video`,
    submitDescription: 'Using your unique submission link, upload a <strong>photo</strong> of your finished spray application on a coil, and a <strong>30&ndash;60 second video</strong> showing your surface preparation, cleaning, and spray process.',
    submitLink: 'Submit Your Application',
    closing: `Once we&rsquo;ve reviewed your new submission, we&rsquo;ll be in touch with the next steps
      toward your certification.`,
    text: (name, reviewerNotes, applyLink) => `Dear ${name},

Thank you for submitting your GMG Spray Academy application. We've reviewed
your submission and have some feedback to help you with your resubmission.

Here are your next steps to complete your certification:

${reviewerNotes ? `STEP 1 - REVIEWER FEEDBACK\n${reviewerNotes}\n\n` : ''}STEP ${reviewerNotes ? 2 : 1} - SUBMIT YOUR PHOTO & VIDEO
Using your unique submission link, upload a photo of your finished spray
application on a coil, and a 30-60 second video showing your surface
preparation, cleaning, and spray process.
${applyLink}

Once we've reviewed your new submission, we'll be in touch with the next
steps toward your certification.

Kind regards,
The Spray Academy Team

${textFooter}`,
  },
};
