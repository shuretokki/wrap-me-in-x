<script lang="ts">
  import content from "virtual:site";
  import { resolve } from "$app/paths";
  import { CALENDAR_FILE } from "../../../lib/content/calendar";
  import Preview from "../../Preview.svelte";

  const calendarPath = content.hasCalendar
    ? `${resolve("/")}${CALENDAR_FILE}`
    : undefined;
</script>

<Preview {calendarPath} />
