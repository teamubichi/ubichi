<script>
  import { onMount } from 'svelte';
  import Switch from '../node_modules/m3-svelte/package/forms/Switch.svelte';
  let { source, host } = $props();
  let checked = $state(source.checked);
  function change(event) {
    source.checked = event.currentTarget.checked;
    source.dispatchEvent(new Event('change'));
  }
  $effect(() => {
    if (source.checked !== checked) {
      source.checked = checked;
      source.dispatchEvent(new Event('change'));
    }
  });
  onMount(() => {
    const input = host.querySelector('input');
    const sync = () => { checked = input.checked; };
    input.addEventListener('ubichi:sync', sync);
    return () => input.removeEventListener('ubichi:sync', sync);
  });
</script>
<Switch bind:checked id={source.id} aria-labelledby={source.getAttribute('aria-labelledby') || undefined} disabled={source.disabled} icons="checked" onchange={change} />
