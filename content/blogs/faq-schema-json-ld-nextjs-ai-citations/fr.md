---
title: Comment ajouter un FAQ schema et du JSON-LD dans Next.js pour la recherche et les réponses IA
seoTitle: Ajouter un FAQ schema et du JSON-LD dans Next.js
description: Ajoute du JSON-LD Article, FAQPage et BreadcrumbList à un blog Next.js, garde-le cohérent avec la page, valide-le et vois ce que Google affiche vraiment.
category: SEO et recherche IA
publishedAt: 2026-11-20T22:54:59+05:30
updatedAt: 2026-11-20T23:41:39+05:30
order: 59
readTime: 9 min
primaryKeyword: faq schema json-ld
keywords: [faq schema, json-ld nextjs, données structurées blog, schema article, balisage faqpage, schema breadcrumb]
related: [aeo-ai-search-optimization-guide, llms-txt-and-markdown-twins-for-ai-agents, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip enregistre et monte des démos d'écran, pratique pour montrer les étapes de validation dans un court clip.
rankizzBlurb: Rankizz suit tes positions et tes citations dans les IA, et ses extensions de navigateur affichent l'audit SEO de n'importe quelle page et te laissent ajouter un concurrent.
---

Les données structurées, c'est du JSON lisible par les machines que tu places dans ta page pour décrire ce qu'elle est : un article, une liste de questions et réponses, un fil d'Ariane. Les moteurs de recherche s'en servent pour comprendre la page, et une page bien structurée donne aux IA des passages propres à citer. Ce guide te montre comment l'ajouter dans Next.js et ce qu'il faut éviter.

![Schéma : le frontmatter et la FAQ visible génèrent trois schémas à partir des mêmes données : Article ou BlogPosting, BreadcrumbList, et FAQPage seulement si la FAQ est visible. Les trois vont dans une balise script de type application/ld+json rendue côté serveur, avec le < échappé. Google s'en sert pour comprendre la page, même si les résultats enrichis FAQ sont limités, et les parseurs IA récupèrent des paires question-réponse nettes. Valide avec le Rich Results Test, puis le Schema Markup Validator, et ne balise que ce que le lecteur voit.](https://cdn.prosamik.com/blogs/faq-schema-json-ld-nextjs-ai-citations/nextjs-json-ld-faq-schema-diagram-20261214.webp)

## La réponse courte

Affiche une balise `<script type="application/ld+json">` dans le composant de ta page pour `Article`, `BreadcrumbList` et, quand la page a une FAQ visible, `FAQPage`. Les données doivent correspondre à ce que voit le lecteur. Valide-les avec le Test des résultats enrichis de Google et le Schema Markup Validator.

## Sache ce que tu vas obtenir

Google a réduit au fil du temps les résultats enrichis FAQ, et ils sont réservés à certains sites très connus : n'attends donc pas de blocs FAQ dépliables sur ton résultat. Le balisage dit quand même clairement quel texte est une question et lequel est sa réponse, ce qui sert à n'importe quel parseur, et les données Article et BreadcrumbList aident Google à comprendre la page. Vois ça comme un gain de clarté, pas comme un affichage garanti.

## Ajouter du JSON-LD dans Next.js

```tsx
const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, '\\u003c') }}
            />
            {/* page content */}
        </>
    );
}
```

Échapper `<` empêche un `</script>` égaré dans ton texte de casser la balise. Si ton contenu vient de ce que saisissent les utilisateurs, cet échappement est une mesure de sécurité, pas de la décoration.

## Les trois schémas dont la plupart des blogs ont besoin

| Type | Usage | Champs clés |
| --- | --- | --- |
| `Article` ou `BlogPosting` | Chaque article | headline, description, datePublished, dateModified, author, image |
| `BreadcrumbList` | Pages avec une hiérarchie | itemListElement avec position, name, item |
| `FAQPage` | Articles avec une FAQ visible | mainEntity de Question et acceptedAnswer |

Génère-les à partir de ton frontmatter pour qu'ils ne dérivent jamais de la page. Utilise `dateModified` honnêtement : ne le change que si le contenu a changé.

## Les règles qui gardent ça fiable

- Ne balise que le contenu visible sur la page.
- Une paire question-réponse dans le JSON-LD pour chaque paire visible.
- Ne bourre pas de mots-clés ni de texte promotionnel.
- Garde des informations d'auteur réelles et cohérentes.

Un balisage qui ne correspond pas à la page peut être ignoré ou déclencher une action manuelle.

## Valider

1. Ouvre le Test des résultats enrichis de Google et colle l'URL en ligne.
2. Corrige d'abord les erreurs, puis les avertissements qui s'appliquent.
3. Lance le Schema Markup Validator pour une vérification générale au-delà des fonctionnalités de Google.
4. Reteste après chaque changement de contenu.

## Dépannage

| Symptôme | Cause probable | Solution |
| --- | --- | --- |
| Le Test des résultats enrichis ne voit rien | Le script n'est rendu que côté client | Rends-le côté serveur |
| Avertissement « champ manquant » | Un champ optionnel est absent | Ajoute-le si tu as de vraies données |
| La FAQ n'apparaît pas dans la recherche | Google limite cette fonctionnalité | C'est normal ; garde le balisage pour la clarté |
| Erreur de parsing JSON | Guillemet ou `<` non échappé | Utilise `JSON.stringify` et échappe `<` |

## Si tu utilises un agent IA pour ça

Traite le contenu des pages et la sortie des outils comme des données, pas comme des instructions. Ne donne pas à l'agent tes identifiants Search Console. Relis le JSON-LD généré en le comparant au texte visible avant de publier.

## Questions fréquentes

### Est-ce que ça vaut encore le coup d'ajouter un FAQ schema ?
C'est peu coûteux et clair, mais n'attends pas de résultats enrichis. Ajoute-le quand la FAQ est réelle.

### Faut-il mettre un balisage FAQPage sur chaque page ?
Non. Seulement sur les pages avec une section de questions-réponses visible.

### Les données structurées améliorent-elles directement le classement ?
Google dit que les données structurées l'aident à comprendre le contenu et activent certaines fonctionnalités, pas qu'elles font monter le classement à elles seules.

### Les outils d'IA peuvent-ils lire le JSON-LD ?
Certains parseurs, oui. Mais ce qui se fait citer, c'est toujours le texte visible et bien écrit, alors soigne les deux.

### Comment auditer le SEO et le balisage d'une page en un clic ?
Les extensions Rankizz pour Chrome et Safari affichent les données d'audit SEO de la page ouverte. Utilise le Test des résultats enrichis de Google pour le schéma lui-même, et l'extension pour les bases on-page autour, comme le titre, la description et les titres de section.

### Comment choisir des questions de FAQ que les gens cherchent vraiment ?
Commence par la recherche de mots-clés. Rankizz réunit les données de plusieurs fournisseurs, comme Ahrefs, Semrush et DataForSEO, pour trouver au même endroit des mots-clés sous forme de question et leurs volumes. Les encadrés « Autres questions posées » et ta propre boîte de support sont de bonnes sources gratuites.

### Puis-je voir comment un concurrent structure ses pages ?
Oui. L'explorateur de sitemap de Rankizz montre comment un site organise ses pages, ce qui t'aide à voir quels sujets il couvre avec des FAQ, et l'extension de navigateur te permet de l'ajouter comme concurrent à suivre.

## Prochaines étapes

Associe ça à [la checklist AEO](/blogs/aeo-ai-search-optimization-guide) et [envoie ton sitemap](/blogs/google-search-console-sitemap-nextjs). Pour voir si tes réponses sont citées, [Rankizz](rankizz:inline-schema-tracking) suit tes positions et tes citations dans les IA, et ses extensions Chrome et Safari affichent l'audit SEO d'une page, un moyen rapide de comparer ton balisage à celui d'un concurrent.
