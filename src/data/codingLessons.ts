export interface LessonScene {
  id: string;
  title: string;
  durationSec: number;
  narration: string;
  codeLines: string[];
  highlightLine: number;
  visualBoxes: Array<{label: string; value: string; active?: boolean}>;
  consolePreview: string;
}

export interface CodingLesson {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  youtubeQuery: string;
  targetMode: 'web' | 'js';
  starterHtml?: string;
  starterCss?: string;
  starterWebJs?: string;
  starterJs?: string;
  scenes: LessonScene[];
}

export const CODING_LESSONS: CodingLesson[] = [
  {
    id: 'variables',
    num: '01',
    title: 'Variables & Mémoire',
    subtitle: 'Comprendre comment un programme stocke des nombres et du texte.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'apprendre javascript variables debutant francais',
    targetMode: 'js',
    starterJs: `// Modifie ces variables et clique sur Exécuter !
let joueur = 'Kamil';
let score = 10;
score = score + 5;

console.log('Joueur :', joueur);
console.log('Score final :', score);

assertEgal(score, 15, 'Le score vaut 15');`,
    scenes: [
      {
        id: 'v1',
        title: '1. Créer une boîte mémoire',
        durationSec: 10,
        narration:
          'Une variable est comme une boîte avec une étiquette. Ici, on crée la boîte score et on met le nombre 10 dedans.',
        codeLines: ['let score = 10;', "let nom = 'Kamil';", 'console.log(score);'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'score', value: '10', active: true},
          {label: 'nom', value: '—'},
        ],
        consolePreview: '> Mémoire initialisée',
      },
      {
        id: 'v2',
        title: '2. Stocker du texte',
        durationSec: 10,
        narration:
          'Avec des guillemets, on garde du texte comme un prénom ou un message.',
        codeLines: ['let score = 10;', "let nom = 'Kamil';", 'console.log(nom);'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'score', value: '10'},
          {label: 'nom', value: '"Kamil"', active: true},
        ],
        consolePreview: '> Kamil',
      },
      {
        id: 'v3',
        title: '3. Modifier la valeur',
        durationSec: 10,
        narration:
          'Avec let, on peut mettre à jour le contenu de la boîte. Score devient 10 plus 5, soit 15.',
        codeLines: ['let score = 10;', 'score = score + 5;', 'console.log(score);'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'score', value: '15', active: true},
          {label: 'nom', value: '"Kamil"'},
        ],
        consolePreview: '> 15',
      },
      {
        id: 'v4',
        title: '4. Protéger avec const',
        durationSec: 10,
        narration:
          'Quand une valeur ne doit jamais changer, comme la vitesse maximale, utilise const au lieu de let.',
        codeLines: ['const VITESSE_MAX = 100;', 'let score = 15;', 'console.log(VITESSE_MAX, score);'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'const VITESSE_MAX', value: '100', active: true},
          {label: 'let score', value: '15'},
        ],
        consolePreview: '> 100 15',
      },
    ],
  },
  {
    id: 'conditions',
    num: '02',
    title: 'Conditions (if / else)',
    subtitle: 'Apprendre à ton code à prendre des décisions automatiques.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'javascript conditions if else cours francais debutant',
    targetMode: 'js',
    starterJs: `// Essaie différentes notes (ex: 8, 12, 18) !
let note = 16;
let mention = '';

if (note >= 15) {
  mention = 'Excellent';
} else if (note >= 10) {
  mention = 'Validé';
} else {
  mention = 'À revoir';
}

console.log('Résultat :', mention);
assertEgal(mention, 'Excellent', 'Note >= 15 donne Excellent');`,
    scenes: [
      {
        id: 'c1',
        title: '1. Tester une règle vraie ou fausse',
        durationSec: 10,
        narration:
          'Une condition vérifie une comparaison. Si vie vaut 0, la condition vie égale 0 est vraie.',
        codeLines: ['let vie = 0;', 'if (vie === 0) {', "  console.log('Game Over');", '}'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'vie', value: '0'},
          {label: 'vie === 0', value: 'VRAI', active: true},
        ],
        consolePreview: '> Game Over',
      },
      {
        id: 'c2',
        title: '2. Le chemin sinon (else)',
        durationSec: 10,
        narration:
          'Si le test est faux, le bloc else prend le relais automatiquement pour exécuter l’autre action.',
        codeLines: ['let age = 15;', 'if (age >= 18) {', "  console.log('Majeur');", '} else {', "  console.log('Mineur');", '}'],
        highlightLine: 3,
        visualBoxes: [
          {label: 'age', value: '15'},
          {label: 'age >= 18', value: 'FAUX -> else', active: true},
        ],
        consolePreview: '> Mineur',
      },
      {
        id: 'c3',
        title: '3. Enchaîner avec else if',
        durationSec: 10,
        narration:
          'Tu peux tester plusieurs paliers à la suite, par exemple pour attribuer une note ou une médaille.',
        codeLines: ['if (score > 80) { rang = "Or"; }', 'else if (score > 50) { rang = "Argent"; }', 'else { rang = "Bronze"; }'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'score', value: '65'},
          {label: 'rang', value: '"Argent"', active: true},
        ],
        consolePreview: '> Médaille : Argent',
      },
      {
        id: 'c4',
        title: '4. Combiner deux tests (&&)',
        durationSec: 10,
        narration:
          'L’opérateur double et commercial exige que les deux conditions soient vraies en même temps.',
        codeLines: ['let cle = true;', 'let porteProche = true;', 'if (cle && porteProche) {', "  console.log('Porte ouverte !');", '}'],
        highlightLine: 2,
        visualBoxes: [
          {label: 'cle && porteProche', value: 'VRAI + VRAI', active: true},
        ],
        consolePreview: '> Porte ouverte !',
      },
    ],
  },
  {
    id: 'boucles',
    num: '03',
    title: 'Boucles & Listes',
    subtitle: 'Répéter des tâches 10 ou 1000 fois en 3 lignes de code.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'javascript boucles for tableaux cours francais',
    targetMode: 'js',
    starterJs: `const nombres = [2, 4, 6, 8];
let total = 0;

for (let i = 0; i < nombres.length; i++) {
  total = total + nombres[i];
  console.log('Étape', i + 1, '-> total =', total);
}

assertEgal(total, 20, 'La somme vaut 20');`,
    scenes: [
      {
        id: 'b1',
        title: '1. Pourquoi utiliser une boucle',
        durationSec: 10,
        narration:
          'Au lieu d’écrire cent fois la même ligne, la boucle for répète un bloc tant qu’un compteur reste sous la limite.',
        codeLines: ['for (let i = 1; i <= 3; i++) {', '  console.log("Tour", i);', '}'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Compteur i', value: '1 -> 2 -> 3', active: true},
        ],
        consolePreview: '> Tour 1 · Tour 2 · Tour 3',
      },
      {
        id: 'b2',
        title: '2. Créer une liste (Tableau)',
        durationSec: 10,
        narration:
          'Un tableau entre crochets range plusieurs valeurs dans l’ordre. Attention : le premier élément est toujours à l’index 0.',
        codeLines: ["const fruits = ['Pomme', 'Kiwi', 'Mangue'];", 'console.log(fruits[0]);'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'index 0', value: 'Pomme', active: true},
          {label: 'index 1', value: 'Kiwi'},
          {label: 'index 2', value: 'Mangue'},
        ],
        consolePreview: '> Pomme',
      },
      {
        id: 'b3',
        title: '3. Parcourir chaque élément',
        durationSec: 10,
        narration:
          'En combinant une boucle for et la taille du tableau, on additionne ou affiche tous les éléments un par un.',
        codeLines: ['let total = 0;', 'for (const prix of [5, 10, 3]) {', '  total += prix;', '}'],
        highlightLine: 2,
        visualBoxes: [
          {label: 'prix lu', value: '5 -> 10 -> 3'},
          {label: 'total', value: '18', active: true},
        ],
        consolePreview: '> Total = 18',
      },
      {
        id: 'b4',
        title: '4. Filtrer facilement',
        durationSec: 10,
        narration:
          'La méthode filter permet de garder uniquement les éléments qui respectent ta règle en une seule ligne claire.',
        codeLines: ['const notes = [8, 15, 11, 19];', 'const admis = notes.filter(n => n >= 10);'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'admis', value: '[15, 11, 19]', active: true},
        ],
        consolePreview: '> [15, 11, 19]',
      },
    ],
  },
  {
    id: 'fonctions',
    num: '04',
    title: 'Fonctions Réutilisables',
    subtitle: 'Fabriquer tes propres commandes pour garder un code propre.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'javascript fonctions return debutant francais',
    targetMode: 'js',
    starterJs: `function calculerPrixTTC(prixHT, tva = 0.20) {
  return Math.round(prixHT * (1 + tva) * 100) / 100;
}

console.log('100 € HT ->', calculerPrixTTC(100), '€ TTC');
assertEgal(calculerPrixTTC(100), 120, '100 € + 20% = 120 €');`,
    scenes: [
      {
        id: 'f1',
        title: '1. Définir une fonction',
        durationSec: 10,
        narration:
          'Une fonction donne un nom à une recette d’instructions. Elle ne s’exécute pas tant qu’on ne l’appelle pas.',
        codeLines: ['function saluer(prenom) {', '  return "Bonjour " + prenom;', '}'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Paramètre', value: 'prenom', active: true},
          {label: 'Action', value: 'En attente'},
        ],
        consolePreview: '> Fonction prête',
      },
      {
        id: 'f2',
        title: '2. Envoyer des entrées et récupérer return',
        durationSec: 10,
        narration:
          'Quand on appelle saluer avec "Sara", la fonction renvoie le résultat grâce au mot-clé return.',
        codeLines: ['function saluer(prenom) {', '  return "Bonjour " + prenom;', '}', 'const msg = saluer("Sara");'],
        highlightLine: 3,
        visualBoxes: [
          {label: 'Entrée', value: '"Sara"'},
          {label: 'Sortie return', value: '"Bonjour Sara"', active: true},
        ],
        consolePreview: '> Bonjour Sara',
      },
      {
        id: 'f3',
        title: '3. Réutiliser avec d’autres valeurs',
        durationSec: 10,
        narration:
          'L’intérêt d’une fonction est de pouvoir l’appeler autant de fois que voulu avec des nombres différents.',
        codeLines: ['const carre = (n) => n * n;', 'console.log(carre(4), carre(9));'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'carre(4)', value: '16', active: true},
          {label: 'carre(9)', value: '81', active: true},
        ],
        consolePreview: '> 16 81',
      },
      {
        id: 'f4',
        title: '4. Tester sa fonction',
        durationSec: 10,
        narration:
          'Les développeurs vérifient toujours leurs fonctions avec des petits tests automatiques pour éviter les bugs.',
        codeLines: ['assertEgal(carre(5), 25, "5 au carré = 25");'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Résultat Test', value: 'PASS', active: true},
        ],
        consolePreview: '> PASS · 5 au carré = 25',
      },
    ],
  },
  {
    id: 'html_css',
    num: '05',
    title: 'HTML & CSS (Créer une Page)',
    subtitle: 'Bâtir la structure d’un site web et le styliser proprement.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'apprendre html css base complet debutant francais',
    targetMode: 'web',
    starterHtml: `<section class="profil">
  <h1>Mon Premier Site</h1>
  <p>J’apprends le HTML et le CSS dans Nexora.</p>
  <button class="btn">Découvrir</button>
</section>`,
    starterCss: `body {
  font-family: system-ui, sans-serif;
  display: grid;
  place-items: center;
  min-height: 100vh;
  margin: 0;
  background: #f1f5f9;
}
.profil {
  background: white;
  padding: 28px;
  border-radius: 16px;
  text-align: center;
  border: 1px solid #cbd5e1;
}
.btn {
  background: #0284c7;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}`,
    starterWebJs: `document.querySelector('.btn').onclick = () => {
  alert('Bravo ! HTML et CSS fonctionnent.');
};`,
    scenes: [
      {
        id: 'h1',
        title: '1. Les balises HTML (la structure)',
        durationSec: 10,
        narration:
          'Le HTML décrit ce qu’il y a sur la page avec des balises : h1 pour le grand titre, p pour le paragraphe, button pour un bouton.',
        codeLines: ['<h1>Bienvenue</h1>', '<p>Ma première page web</p>', '<button>Cliquer</button>'],
        highlightLine: 0,
        visualBoxes: [
          {label: '<h1>', value: 'Titre principal', active: true},
          {label: '<button>', value: 'Bouton'},
        ],
        consolePreview: '> Structure DOM créée',
      },
      {
        id: 'h2',
        title: '2. Le CSS (les couleurs et tailles)',
        durationSec: 10,
        narration:
          'Le CSS habille la page : couleur de fond, taille du texte, arrondis et espacement autour des éléments.',
        codeLines: ['button {', '  background: #2563eb;', '  color: white;', '  border-radius: 10px;', '}'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'background', value: '#2563eb (Bleu)', active: true},
          {label: 'radius', value: '10px'},
        ],
        consolePreview: '> Styles CSS appliqués',
      },
      {
        id: 'h3',
        title: '3. Aligner avec Flexbox ou Grid',
        durationSec: 10,
        narration:
          'Display flex et grid permettent de centrer parfaitement tes cartes et d’aligner tes colonnes sur ordinateur et téléphone.',
        codeLines: ['body {', '  display: grid;', '  place-items: center;', '}'],
        highlightLine: 1,
        visualBoxes: [
          {label: 'display: grid', value: 'Centrage parfait', active: true},
        ],
        consolePreview: '> Mise en page responsive active',
      },
      {
        id: 'h4',
        title: '4. Passer à la pratique',
        durationSec: 10,
        narration:
          'Clique sur le bouton pour charger ce modèle dans l’éditeur et change la couleur ou le titre en direct.',
        codeLines: ['<h1>Mon Premier Site</h1>', '.btn { background: #0284c7; }'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Prêt', value: 'Éditeur en direct', active: true},
        ],
        consolePreview: '> Prêt à tester !',
      },
    ],
  },
  {
    id: 'dom_js',
    num: '06',
    title: 'JavaScript Interactif (DOM)',
    subtitle: 'Réagir aux clics de l’utilisateur et modifier la page en direct.',
    durationLabel: '0:40 · 4 scènes',
    youtubeQuery: 'javascript dom evenements addEventListener francais',
    targetMode: 'web',
    starterHtml: `<div class="app">
  <h2 id="titre">Interrupteur Web</h2>
  <button id="toggle">Allumer / Éteindre</button>
</div>`,
    starterCss: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; transition: background 0.25s; background: #f8fafc; color: #0f172a; }
body.nuit { background: #0f172a; color: #f8fafc; }
.app { text-align: center; padding: 28px; border-radius: 16px; border: 1px solid #94a3b8; }
button { padding: 10px 20px; border-radius: 10px; border: none; background: #2563eb; color: white; font-weight: 700; cursor: pointer; }`,
    starterWebJs: `const btn = document.getElementById('toggle');
const titre = document.getElementById('titre');

btn.addEventListener('click', () => {
  const estNuit = document.body.classList.toggle('nuit');
  titre.textContent = estNuit ? 'Mode Nuit Actif' : 'Mode Jour Actif';
  console.log('État nuit :', estNuit);
});`,
    scenes: [
      {
        id: 'd1',
        title: '1. Cibler un élément de la page',
        durationSec: 10,
        narration:
          'Document querySelector ou getElementById permet à JavaScript d’attraper un bouton ou un titre précis sur la page.',
        codeLines: ["const btn = document.getElementById('toggle');", "const titre = document.getElementById('titre');"],
        highlightLine: 0,
        visualBoxes: [
          {label: 'btn', value: '<button#toggle>', active: true},
          {label: 'titre', value: '<h2#titre>'},
        ],
        consolePreview: '> Élément ciblé',
      },
      {
        id: 'd2',
        title: '2. Écouter un clic (addEventListener)',
        durationSec: 10,
        narration:
          'Avec addEventListener, ton code attend patiemment que l’utilisateur clique avant d’exécuter l’action.',
        codeLines: ["btn.addEventListener('click', () => {", "  console.log('Clic reçu !');", '});'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Écouteur', value: 'click -> actif', active: true},
        ],
        consolePreview: '> Clic reçu !',
      },
      {
        id: 'd3',
        title: '3. Modifier le texte et les classes CSS',
        durationSec: 10,
        narration:
          'On change ensuite textContent pour le texte, ou classList.toggle pour passer instantanément du mode jour au mode nuit.',
        codeLines: ["document.body.classList.toggle('nuit');", "titre.textContent = 'Mode Nuit Actif';"],
        highlightLine: 0,
        visualBoxes: [
          {label: 'body.class', value: 'nuit', active: true},
          {label: 'titre', value: 'Mode Nuit Actif'},
        ],
        consolePreview: '> Interface mise à jour',
      },
      {
        id: 'd4',
        title: '4. À toi de coder !',
        durationSec: 10,
        narration:
          'Charge ce mini-projet dans l’éditeur et essaie d’ajouter un compteur de clics ou une nouvelle couleur.',
        codeLines: ['btn.addEventListener("click", () => { ... });'],
        highlightLine: 0,
        visualBoxes: [
          {label: 'Mission', value: 'Tester en direct', active: true},
        ],
        consolePreview: '> Prêt à coder !',
      },
    ],
  },
];
