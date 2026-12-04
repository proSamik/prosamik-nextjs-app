# Translation style guide

The goal is copy that reads as if Samik had written it in that language himself, not as a translation.
Readers should never be able to tell which language came first.

## Principles

1. **Transcreate, don't translate.** Keep the meaning, the facts and the structure, then write the sentence the way a native developer would say it. Replace English idioms and jokes with ones that land in the language, or drop them.
2. **Same voice in every language.** Samik writes in the first person: short sentences, plain words, honest, a bit playful, never corporate or salesy. Talk to the reader as a peer.
3. **Use the words people actually use.** Keep English tech terms where native developers keep them ("SaaS", "app", "MCP", "self-hosting", "deploy") and use the native word where that is what people say. When unsure, pick the term people would type into a search box.
4. **Short beats complete.** Headlines and buttons should be as short as the English, or shorter. The hero's rotating words should be at most about 10 Latin characters, or 5 CJK characters.
5. **Avoid machine-translation tells:** word-for-word idioms, a formal register where English is casual, chains of passive voice, repeated pronouns, nouns turned into long phrases, inconsistent terms for the same thing, English punctuation habits.
6. **Never change:** product, company, people and place names; URLs and link targets; code, commands and numbers inside code; dates, `order` and `related` in blog frontmatter.

## Per language

| Code | Register and conventions |
| --- | --- |
| `es` | `tú`, neutral Spanish that reads well in Spain and Latin America (no `vosotros`, no regional slang). `app`/`apps` is fine. |
| `fr` | `tu`. French spacing before `? ! : ;` (narrow no-break space). Prefer `appli` or `app` the way French devs say it; `outil`, `déployer`. |
| `de` | `du`. Avoid stacked compounds a human would split; common Denglisch is fine (`Apps`, `Tools`, `Deploy`). Sentence case in headlines. |
| `pt` | Brazilian Portuguese, `você`. `app`/`aplicativo`, `celular`, `ferramenta`. Avoid European Portuguese forms. |
| `ru` | `ты`. Natural word order, no English calques. Keep product names in Latin script. Correct plural forms. |
| `ja` | UI and blog in です/ます, headlines short and plain. Katakana only for loanwords Japanese developers actually use. Full-width `、。`. No spaces between Japanese words. |
| `zh` | Simplified Chinese, mainland usage. Concise; avoid overusing `被` and `的`. Full-width punctuation. No spaces between Chinese characters (keep one space next to Latin words). |
| `ko` | 해요체 for UI and blog. Natural spacing (띄어쓰기). Loanwords as Korean developers write them (앱, 서버). |
| `vi` | Author `mình`, reader `bạn`, friendly and casual. Full diacritics. Keep common English tech terms where Vietnamese devs do. |

## Checklist before shipping a translation

- Read it aloud: does it sound like a person talking?
- Do the headline and buttons fit (no longer than the English)?
- Same terms used for the same thing everywhere?
- Facts, numbers, names and links unchanged?
- `npm run test:blogs` passes (lengths, structure, FAQ).
