<script lang="ts">
  import { resolve } from "$app/paths";
  import content from "virtual:site";
  import { CALENDAR_FILE } from "#lib/content/calendar.ts";
  import Preview from "#studio/Preview.svelte";

  const calendarPath = content.hasCalendar
    ? `${resolve("/")}${CALENDAR_FILE}`
    : undefined;
</script>

<Preview {calendarPath} />
