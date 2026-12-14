<script>
  import MaterialButton from './MaterialButton.svelte';
  const icons = '../assets/symbols.svg#';
</script>
<a class="science-home" href="./" aria-label="Home" title="Home"><svg aria-hidden="true"><use href={icons + 'home'} /></svg></a>
<MaterialButton variant="text" size="s" iconType="full" type="button" id="science-back" aria-label="Back" title="Back"><svg aria-hidden="true"><use href={icons + 'arrow_back'} /></svg></MaterialButton>
<MaterialButton variant="text" size="s" iconType="full" type="button" id="science-forward" aria-label="Forward" title="Forward"><svg class="science-forward-icon" aria-hidden="true"><use href={icons + 'arrow_back'} /></svg></MaterialButton>
<MaterialButton variant="text" size="s" iconType="full" type="button" id="science-reload" aria-label="Reload" title="Reload"><svg aria-hidden="true"><use href={icons + 'refresh'} /></svg></MaterialButton>
<form id="science-search" role="search">
  <label class="sr-only" for="science-address">Search</label>
  <input id="science-address" placeholder="Search" autocomplete="off" spellcheck="false" required />
  <MaterialButton variant="text" size="s" iconType="full" type="submit" aria-label="Search" title="Search"><svg aria-hidden="true"><use href={icons + 'search'} /></svg></MaterialButton>
</form>
<MaterialButton variant="text" size="s" iconType="full" type="button" id="science-blocker" aria-label="Content blocker" title="Content blocker" aria-controls="science-blocker-panel" aria-expanded="false"><img src="ublock/img/icon_64.png" width="22" height="22" alt="" /></MaterialButton>
<MaterialButton variant="text" size="s" iconType="full" type="button" id="science-tools" aria-label="Page tools" title="Page tools" aria-controls="science-tools-panel" aria-expanded="false"><svg aria-hidden="true"><use href={icons + 'more_horiz'} /></svg></MaterialButton>
<section id="science-tools-panel" class="science-tools-panel" popover="auto" aria-label="Page tools">
    <button id="science-find" class="science-tool-row" type="button" aria-controls="science-find-form" aria-expanded="false" disabled><svg aria-hidden="true"><use href={icons + 'search'} /></svg><span>Find a word</span></button>
    <form id="science-find-form" class="science-find-form" role="search" hidden>
      <label class="sr-only" for="science-find-word">Find a word on this page</label>
      <input id="science-find-word" type="search" placeholder="Find a word" autocomplete="off" maxlength="100" required />
      <button type="button" id="science-find-previous" aria-label="Previous match" title="Previous match"><svg aria-hidden="true"><use href={icons + 'arrow_back'} /></svg></button>
      <button type="submit" aria-label="Next match" title="Next match"><svg class="science-forward-icon" aria-hidden="true"><use href={icons + 'arrow_back'} /></svg></button>
    </form>
    <button id="science-pause-videos" class="science-tool-row" type="button" disabled><svg aria-hidden="true"><use href={icons + 'pause'} /></svg><span>Pause videos</span></button>
    <div class="science-zoom-row"><span>Zoom</span><div role="group" aria-label="Page zoom"><button id="science-zoom-out" type="button" aria-label="Zoom out" disabled>−</button><button id="science-zoom-reset" type="button" aria-label="Reset zoom" disabled>100%</button><button id="science-zoom-in" type="button" aria-label="Zoom in" disabled>+</button></div></div>
</section>
<section id="science-blocker-panel" popover="auto" aria-label="uBlock Origin">
  <iframe title="uBlock Origin" id="ublock-popup" />
  <div hidden>
    <span id="blocker-status"></span><input id="blocker-enabled" type="checkbox" /><input id="blocker-site" type="checkbox" />
    <span id="blocker-count"></span><textarea id="blocker-rules"></textarea><button id="blocker-save" type="button">Save</button><ol id="blocker-log"></ol>
  </div>
</section>
