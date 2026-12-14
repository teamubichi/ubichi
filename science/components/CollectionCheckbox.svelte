<script>
  import Checkbox from '../node_modules/m3-svelte/package/forms/Checkbox.svelte';
  let { source } = $props();
  function change(event) {
    source.checked = event.currentTarget.checked;
    source.dispatchEvent(new Event('change'));
  }
</script>
<Checkbox>
  <input type="checkbox" checked={source.checked} disabled={source.disabled} aria-label={source.getAttribute('aria-label') || undefined} onchange={change} />
</Checkbox>
