/** Vite compiles the module into a file of its own, which the page's policy lets an audio thread load. */
declare module '*?worker&url' { const src: string; export default src; }
