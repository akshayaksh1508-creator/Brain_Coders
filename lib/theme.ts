/** Runs before the first paint, so a refreshed board never flashes the start page. The app clears the mark once it has read the work. */
export const OPENING_SCRIPT = `try{var w=JSON.parse(sessionStorage.getItem("br.tab.1"));if(w&&w.screen==="board"&&w.board)document.documentElement.dataset.opening="board"}catch(e){}`;

/** Runs before the first paint, so a dark page never flashes white. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("br.theme")}catch(e){}document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"`;
