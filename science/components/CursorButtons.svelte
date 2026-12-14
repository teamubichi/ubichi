<script>
  import { onMount } from 'svelte';
  import ConnectedButtons from '../node_modules/m3-svelte/package/buttons/ConnectedButtons.svelte';
  let { sources, host } = $props();
  onMount(() => {
    const buttons = [...host.querySelectorAll('button')];
    const observer = new MutationObserver(() => {
      sources.forEach((source, index) => buttons[index].setAttribute('aria-pressed', source.getAttribute('aria-pressed')));
    });
    for (const source of sources) observer.observe(source, { attributes: true, attributeFilter: ['aria-pressed'] });
    return () => observer.disconnect();
  });
</script>
<ConnectedButtons>
  {#each sources as source}
    <button type="button" aria-pressed={source.getAttribute('aria-pressed')} data-cursor-size={source.dataset.cursorSize} data-cursor-color={source.dataset.cursorColor} onclick={() => source.click()}>{source.textContent}</button>
  {/each}
</ConnectedButtons>
