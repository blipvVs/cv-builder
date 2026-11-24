;(function () {
  try {
    var stored =
      localStorage.getItem('cvbuilder.ui.v1') ||
      localStorage.getItem('dossier.ui.v1')
    var theme = stored ? JSON.parse(stored).state.theme : null
    var dark =
      theme === 'dark' ||
      (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)
    if (dark) document.documentElement.classList.add('dark')
  } catch (error) {
    /* private mode or malformed preference — keep the light default */
  }
})()
