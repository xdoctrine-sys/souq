<template>
  <!-- SUQ: the advert slot under the card, same 280-wide format as the Rivage template,
       with a car showroom picture (ben, 2026-12-12); the button is not wired yet -->
  <div mt-8px rounded-16px overflow-hidden bg-sunken data-testid="nav-side-ad">
    <img src="/suq-ad-showroom.svg" :alt="$t('souq.nav.ad.alt')" block w-full>
    <div flex items-center gap-8px h-36px px-16px bg="[#0b1218]">
      <div flex-1 min-w-0>
        <p truncate text-15px leading-16px font-bold text="[#f2f5f7]">
          {{ $t('souq.nav.ad.title') }}
        </p>
        <p truncate text-10px leading-12px text="[#9fb0bb]">
          {{ $t('souq.nav.ad.tagline') }}
        </p>
      </div>
      <SouqSoon>
        <button type="button" h-20px min-w-70px px-12px rounded-full bg-primary text-10px font-bold text-on-primary hover:brightness-110>
          {{ $t('souq.nav.ad.action') }}
        </button>
      </SouqSoon>
    </div>
  </div>
</template>
