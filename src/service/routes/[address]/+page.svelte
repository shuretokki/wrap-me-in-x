<script lang="ts">
  import PersonPage from "#service/PersonPage.svelte";

  let { data } = $props();
</script>

<PersonPage {...data} />
