<script lang="ts">
  import { page } from "$app/state";
  import Button from "#studio/Button.svelte";
  import "#studio/theme.css";

  let { data } = $props();
</script>

<svelte:head>
  <title>Privacy · Wrap me in X</title>
  <meta
    name="description"
    content="What Wrap me in X keeps when you use Studio or visit a page."
  />
  <link rel="canonical" href={`${page.url.origin}/privacy`} />
</svelte:head>

<main class="studio">
  <header>
    <Button
      kind="quiet"
      href="/studio"
      rel="external"
      style="justify-self: start"
    >
      Back to studio
    </Button>
    <h1>Privacy</h1>
    <p>Wrap me in X runs Studio and hosts pages made with it.</p>
    {#if data.contact}
      <p>
        Contact us at
        <a href={`mailto:${data.contact}`}>{data.contact}</a>.
      </p>
    {:else}
      <p>A contact address comes before launch.</p>
    {/if}
  </header>

  <section>
    <h2>What we keep when you sign in</h2>
    <ul>
      <li>
        Your name, email address and profile picture address from GitHub
        identify your account. When you join, we also check how old your
        GitHub account is, and keep no record of it.
      </li>
      <li>
        An encrypted GitHub access token lets us read your GitHub data.
      </li>
      <li>
        Your IP address and browser details help us secure each sign-in.
        An unused sign-in expires after seven days. Daily cleanup
        removes expired sign-in records within a day. We count sign-in
        requests by IP address to stop abuse. Daily cleanup removes each
        count within about two days of its last request.
      </li>
      <li>
        Command line sign-ins keep a credential, account reference,
        creation and expiry dates, IP address and client details. Access
        ends after 30 days or when you revoke it in Account. We also
        keep short-lived approval codes, their status and timing, and
        link decided requests to your account. Daily cleanup removes
        expired records within a day.
      </li>
      <li>
        Only you can open an uploaded picture until your published page
        shows it. We ask browsers to store no copies. Visitors may still
        have copies they saved earlier.
      </li>
      <li>
        We keep pictures in your saved draft or on your published page.
        Once our daily check finds an unused picture, you have seven
        days to save it in a draft or upload it again. After that, we
        delete unused pictures and free up space. Save your edits before
        you leave Studio.
      </li>
      <li>
        We save a copy of your GitHub contribution calendar, public
        projects and public activity. We use it for your GitHub tab and
        to help you add projects as posts.
      </li>
    </ul>
    <p>We sell nothing.</p>
  </section>

  <section>
    <h2>When you report a page</h2>
    <p>
      To report somebody's page, add <code>/report</code> to its address.
      This opens our report form.
    </p>
    <p>
      We keep its address, its owner's account reference, your report
      category and details, and any name and email you share. We use
      this to review your report and reply. We also keep dates, our
      decision and any reason. We store no IP address with a report.
      Daily cleanup removes closed reports after 180 days.
    </p>
    <p>
      A publishing block keeps a GitHub account number, a reason and its
      date until we lift it. Deleting an account leaves its block in
      place.
    </p>
  </section>

  <section>
    <h2>What stays in your browser</h2>
    <p>
      One cookie keeps you signed in, and others last a few minutes
      while you sign in. Your browser keeps a draft and remembers your
      light or dark and movement choices.
    </p>
    <p>We run no ads.</p>
  </section>

  <section>
    <h2>What stays on your computer</h2>
    <p>
      Our command line tool keeps a credential in your private user
      configuration folder. Sign out from your terminal to revoke and
      remove it.
    </p>
  </section>

  <section>
    <h2>When you visit a published page</h2>
    <p>
      We count how often each page is opened per day, and show its owner
      that number. We look at your browser's name and which page led you
      here to skip bots and repeat clicks, and store neither. Counts
      hold nothing about you. Daily cleanup removes counts within a day
      after they leave our 30-day window.
    </p>
    <p>
      Players from YouTube, Vimeo, Spotify and SoundCloud only load when
      you tap Play. That service receives your IP address and may set
      cookies.
    </p>
  </section>

  <section>
    <h2>Who else handles data</h2>
    <p>
      Cloudflare runs our server, database and files. It handles IP
      addresses to deliver pages and block attacks. Read
      <a href="https://www.cloudflare.com/privacypolicy/" rel="external"
        >Cloudflare’s privacy policy</a
      >.
    </p>
    <p>
      GitHub handles sign-in. Read
      <a
        href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement"
        rel="external">GitHub’s privacy statement</a
      >.
    </p>
  </section>

  <section>
    <h2>AI training</h2>
    <p>
      Each published page has an <code>about.txt</code> file with your name,
      bio and page address. We allow AI training on that file only. We ask
      AI companies to leave everything else alone. They may ignore that request.
    </p>
  </section>

  <section>
    <h2>Your choices</h2>
    <p>
      Open <strong>Site</strong> in Studio. Use <strong>Account</strong>
      to download your site or delete your account. Use
      <strong>Address</strong> to take your page down.
    </p>
    <p>
      You can ask us for a copy of your data or ask us to correct or
      delete it. You can also complain to your data protection
      authority.
    </p>
  </section>

  <section>
    <h2>After you delete your account</h2>
    <p>
      Your account, page, draft, pictures and visit counts go from our
      site as soon as deletion finishes. If you had an address, we keep
      it and a date to block new claims for 30 days. Daily cleanup
      removes this hold within a day after it expires.
    </p>
    <p>
      Cloudflare keeps database backups for up to 30 days. We can’t turn
      those backups off. Visitors’ browsers can still keep pictures they
      already loaded.
    </p>
    <p>
      We ask GitHub to revoke our access. You can also remove our access
      in your
      <a href="https://github.com/settings/applications" rel="external"
        >GitHub settings</a
      >.
    </p>
  </section>
</main>

<style>
  main {
    display: grid;
    gap: var(--space-6);
    max-inline-size: var(--space-profile-width);
    margin-inline: auto;
    padding: var(--space-6) var(--space-4) var(--space-10);
    overflow-wrap: anywhere;
  }

  :is(header, section) {
    display: grid;
    gap: var(--space-3);
  }

  h1 {
    font-size: var(--text-display);
  }

  h2 {
    font-size: var(--text-heading);
  }

  ul {
    display: grid;
    gap: var(--space-2);
    padding-inline-start: var(--space-6);
    list-style: disc;
  }

  a {
    color: var(--color-accent);
  }
</style>
