// Starting words for the film. Whatever is saved in the editor (config.js) wins over these.
(() => {
  const D = {
    te: { film1a: 'శ్రీరస్తు  శుభమస్తు', film1b: 'అవిఘ్నమస్తు', film2a: 'మా ముంగిట ముగ్గులో', film2b: 'మీ పేరు', film3a: 'శ్రీ నిలయంలో', film3b: 'తొలి దీపం', film4a: 'మీ ఆశీస్సులతో', film4b: 'గృహప్రవేశం', film5a: 'తలుపులు తెరిచాం', film5b: 'సుస్వాగతం', filmInvite: 'సకుటుంబ సమేతంగా విచ్చేసి ఆశీర్వదించగలరు', filmLeft: 'రోజుల్లో', filmSound: 'సంగీతం', filmSkip: 'వివరాలు' },
    en: { film1a: 'With the blessings of the elders', film1b: 'Shubham', film2a: 'In the muggu at our door', film2b: 'Your name', film3a: 'At Sri Nilayam', film3b: 'The first lamp', film4a: 'With your blessings', film4b: 'Griha Pravesh', film5a: 'Our doors are open', film5b: 'Welcome', filmInvite: 'Please come with your family and bless our new home.', filmLeft: 'days to go', filmSound: 'Music', filmSkip: 'Details' },
  };
  const t = window.GP_CONFIG.text = window.GP_CONFIG.text || {};
  for (const l of ['te', 'en']) t[l] = Object.assign({}, D[l], t[l]);
})();
