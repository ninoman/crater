// Wrapped is hidden behind ?wrapped=1 until it ships (D44). Without the flag the page stays
// blank and loads nothing else: the story code is a separate chunk imported only past this check.
if (new URLSearchParams(location.search).get('wrapped') === '1') {
  void import('./mount').then(({ mount }) => mount());
}
