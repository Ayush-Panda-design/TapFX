/**
 * The print file uses the standard PDF fonts, which have the letters of English and other Western European languages
 * only (WinAnsi). A name in Hindi, Odia or another script has to be refused before it is ordered or printed: it used
 * to come out as "?????" on the card.
 */
const NOT_IN_FONT = /[^\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/u;

export const printable = (text: string) => !NOT_IN_FONT.test(text);
