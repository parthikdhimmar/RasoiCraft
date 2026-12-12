const fs = require('fs');

['d:/RasoiCraft/frontend/public/js/passes-ui.js', 'd:/RasoiCraft/frontend/public/js/script.js', 'd:/RasoiCraft/frontend/public/js/api.js', 'd:/RasoiCraft/frontend/components/LegacyRecipeApp.jsx'].forEach(file => {
  const code = fs.readFileSync(file, 'utf8');
  // regex for onclick="..." or onclick='...'
  const regex = /on\w+\s*=\s*(["'])(.*?)\1/gi;
  let match;
  while ((match = regex.exec(code)) !== null) {
    const handler = match[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
    try {
      new Function(handler);
    } catch (e) {
      console.log('Broken handler in', file, ':\nHandler:', handler, '\nError:', e.message, '\n');
    }
  }
});

console.log('All inline handlers checked.');
