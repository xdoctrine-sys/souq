<script setup lang="ts">
import { useSouqRegion } from '~/composables/souq/region'

const { busy, oauth, singleInstanceServer } = useSignIn()
const { serverLabel, showSuggestion, suggestedCountryName, acceptSuggestion, dismissSuggestion } = useSouqRegion()
</script>

<template>
  <!-- SUQ: the Rivage sign-up card (bordered, centred title, three white pills, legal line).
       Google and Apple are not offered by Mastodon yet ("Coming soon"); the e-mail pill opens
       the existing sign-in. The country suggestion and the "public data" line stay. -->
  <div px-1 pb-2 lg:flex="~ col gap2" hidden>
    <div
      v-if="isHydrated && showSuggestion && suggestedCountryName"
      flex="~ col gap2" p3 bg-card border="~ base" rounded-3
      role="status"
    >
      <p text-sm>
        <i18n-t keypath="souq.region.title">
          <strong>{{ suggestedCountryName }}</strong>
        </i18n-t>
      </p>
      <div flex="~ row wrap gap2">
        <button btn-solid text-sm px3 py1 @click="acceptSuggestion()">
          {{ $t('souq.region.use', [suggestedCountryName]) }}
        </button>
        <button btn-text text-sm px3 py1 @click="dismissSuggestion()">
          {{ $t('souq.region.later') }}
        </button>
      </div>
    </div>

    <div rounded-16px border="~ base" bg-raised p-16px data-testid="nav-side-signup">
      <p text-center text-14px leading-20px font-semibold text-base>
        {{ $t('souq.nav.signup.title') }}
      </p>
      <div mt-12px flex="~ col gap-8px">
        <SouqSoon>
          <button type="button" class="nav-side-signup-pill" w-full>
            <span i-ri:checkbox-blank-circle-line text-13.333px aria-hidden="true" />
            {{ $t('souq.nav.signup.google') }}
          </button>
        </SouqSoon>
        <SouqSoon>
          <button type="button" class="nav-side-signup-pill" w-full>
            <span i-ri:checkbox-blank-circle-line text-13.333px aria-hidden="true" />
            {{ $t('souq.nav.signup.apple') }}
          </button>
        </SouqSoon>
        <button
          type="button" class="nav-side-signup-pill"
          :disabled="busy"
          @click="singleInstanceServer ? oauth() : openSigninDialog()"
        >
          <span v-if="busy" aria-hidden="true" block animate animate-spin preserve-3d i-ri:loader-2-fill />
          {{ $t('souq.nav.signup.email') }}
        </button>
      </div>
      <p mt-12px text-11px leading-16px text-secondary>
        {{ $t('souq.nav.signup.fine') }}
      </p>
      <p v-if="isHydrated" mt-8px text-11px leading-16px text-secondary>
        <i18n-t keypath="user.sign_in_notice_title">
          <strong>{{ serverLabel }}</strong>
        </i18n-t>
      </p>
    </div>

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
  </div>
</template>

<style scoped>
.nav-side-signup-pill {
  --at-apply: flex h-36px items-center justify-center gap-8px rounded-full border border-base bg-white text-12px font-semibold text-[#1a1a1b] select-none hover:brightness-95;
}
</style>
