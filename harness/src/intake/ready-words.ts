/**
 * Words every screen needs and few books give: the way back and the second try (the finished screens in the skills use
 * them). Content only. A book with the same key keeps its own; a language that is not here gets its words by request.
 */
export const READY_WORDS: Record<string, Record<string, string>> = {
  'common.back': { en: 'Back', de: 'Zurück', fr: 'Retour', es: 'Atrás', pt: 'Voltar', it: 'Indietro', nl: 'Terug', hi: 'वापस', mr: 'मागे' },
  'common.try_again': { en: 'Try again', de: 'Erneut versuchen', fr: 'Réessayer', es: 'Intentar de nuevo', pt: 'Tentar de novo', it: 'Riprova', nl: 'Opnieuw proberen', hi: 'फिर से कोशिश करें', mr: 'पुन्हा प्रयत्न करा' },
};
