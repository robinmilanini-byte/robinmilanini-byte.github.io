/* Applies the saved theme before the first paint to avoid a flash of the wrong
   theme, and falls back to the OS preference on a first visit. It lives in its
   own file rather than inline in each page: that keeps the Content Security
   Policy on a strict "script-src 'self'". */
(function () {
  try {
    var saved = localStorage.getItem("theme");
    var theme = saved === "dark" || saved === "light"
      ? saved
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
