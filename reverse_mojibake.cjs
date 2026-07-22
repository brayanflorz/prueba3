const fs = require('fs');
const file = 'C:/Users/useru/OneDrive/Documents/app prestamos/src/components/AdminDashboard.tsx';
let content = fs.readFileSync(file, 'utf-8');

// Reverse manual passes first (since they were done last)
content = content.replace(/é/g, 'Ac');
content = content.replace(/ó/g, 'A3');
content = content.replace(/ía/g, 'A-a'); // Wait, I did replace(/A-a/g, 'ía'). Let's just do 'ía' -> 'A-a'

const replacements = {
    // Emojis and Symbols
    'dY"?': '??',
    'dY"Z': '??',
    'dY",': '?',
    'dYY': '??',
    'o': '?',
    '?': '•',
    'NA': 'N°',
    
    // Uppercase
    'CA"DIGO': 'CÓDIGO',
    'AsNICO': 'ÚNICO',
    'CRA%DITO': 'CRÉDITO',
    'OPERACIA"N': 'OPERACIÓN',
    
    // Words and suffixes
    'AFelicidades': '¡Felicidades',
    'mAxima': 'máxima',
    'estAn': 'están',
    'AmazonAa': 'Amazonía',
    
    // A3 -> ó
    'ciA3n': 'ción',
    'siA3n': 'sión',
    'A3n': 'ón', // fallback
    'depA3sito': 'depósito',
    'CA3digo': 'Código',
    
    // Ac -> é
    'crAcdito': 'crédito',
    'CrAcdito': 'Crédito',
    'comitAc': 'comité',
    'interAcs': 'interés',
    'prAcstamo': 'préstamo',
    'PrAcstamo': 'Préstamo',
    
    // A- / Aa / At -> í
    'lAnea': 'línea',
    'polAticas': 'políticas',
    'tesorerAa': 'tesorería',
    'PerA-odo': 'Período',
    'MensajerA-a': 'Mensajería',
    'AuditorA-a': 'Auditoría',
    'dAsas': 'días',
    
    // Others
    'A': 'á', 
};

// Reverse in EXACT opposite order
const entries = Object.entries(replacements).reverse();
for (const [bad, good] of entries) {
    content = content.split(good).join(bad);
}

fs.writeFileSync(file, content);
console.log("Reversed!");
