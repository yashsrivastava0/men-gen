/**
 * Words every screen needs and few books give: the way back and the second try (the finished screens in the skills use
 * them). Content only. A book with the same key keeps its own; a language that is not here gets its words by request.
 */
export const READY_WORDS: Record<string, Record<string, string>> = {
  'common.back': { en: 'Back', de: 'Zurück', fr: 'Retour', es: 'Atrás', pt: 'Voltar', it: 'Indietro', nl: 'Terug', hi: 'वापस', mr: 'मागे' },
  // the two buttons of a number that is stepped, before the name of what is counted
  'common.less': { en: 'Less', de: 'Weniger', fr: 'Moins', es: 'Menos', pt: 'Menos', it: 'Meno', nl: 'Minder', hi: 'कम', mr: 'कमी' },
  'common.more': { en: 'More', de: 'Mehr', fr: 'Plus', es: 'Más', pt: 'Mais', it: 'Più', nl: 'Meer', hi: 'ज़्यादा', mr: 'जास्त' },
  'common.try_again': { en: 'Try again', de: 'Erneut versuchen', fr: 'Réessayer', es: 'Intentar de nuevo', pt: 'Tentar de novo', it: 'Riprova', nl: 'Opnieuw proberen', hi: 'फिर से कोशिश करें', mr: 'पुन्हा प्रयत्न करा' },
};

/** What a touch that saves can end with, where the book gives no sentence: without one the button stays silent. */
export const READY_ENDS: Record<'failed' | 'answer_lost', Record<string, string>> = {
  failed: {
    en: 'Something went wrong. Nothing was saved. Try again.', de: 'Etwas ist schiefgegangen. Nichts wurde gespeichert. Bitte noch einmal versuchen.',
    fr: "Un problème est survenu. Rien n'a été enregistré. Réessayez.", es: 'Algo salió mal. No se guardó nada. Inténtalo de nuevo.',
    pt: 'Algo correu mal. Nada foi guardado. Tente de novo.', it: 'Qualcosa è andato storto. Nulla è stato salvato. Riprova.',
    nl: 'Er ging iets mis. Er is niets opgeslagen. Probeer het opnieuw.', hi: 'कुछ गलत हो गया। कुछ भी सेव नहीं हुआ। फिर से कोशिश करें।', mr: 'काहीतरी चुकले. काहीही सेव्ह झाले नाही. पुन्हा प्रयत्न करा.',
  },
  answer_lost: {
    en: 'We do not know yet whether this was saved. Look before you try again.', de: 'Wir wissen noch nicht, ob das gespeichert wurde. Bitte erst nachsehen, dann noch einmal versuchen.',
    fr: "Nous ne savons pas encore si c'est enregistré. Vérifiez avant de réessayer.", es: 'Aún no sabemos si se guardó. Compruébalo antes de intentarlo de nuevo.',
    pt: 'Ainda não sabemos se foi guardado. Verifique antes de tentar de novo.', it: 'Non sappiamo ancora se è stato salvato. Controlla prima di riprovare.',
    nl: 'We weten nog niet of dit is opgeslagen. Kijk eerst voordat u het opnieuw probeert.', hi: 'अभी पता नहीं कि यह सेव हुआ या नहीं। दोबारा कोशिश से पहले देख लें।', mr: 'हे सेव्ह झाले की नाही ते अजून माहीत नाही. पुन्हा प्रयत्न करण्यापूर्वी पाहा.',
  },
};
