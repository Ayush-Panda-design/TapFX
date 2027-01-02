/**
 * Runs before first paint (inlined in <head>) so the saved theme never flashes the wrong colours. It also marks the page
 * as having JavaScript: only then may motion.css hide a section until it is reached.
 */
export const THEME_BOOT_SCRIPT = `document.documentElement.dataset.js="";try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
