<script lang="ts">
  import PersonPage from "../../PersonPage.svelte";

  let { data } = $props();
</script>

<PersonPage {...data} />
