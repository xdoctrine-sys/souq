<script setup lang="ts">
import { openSouqAuthDialog } from '~/composables/souq/auth'
import { useSouqRegion } from '~/composables/souq/region'

const { busy, oauth, singleInstanceServer } = useSignIn()
// SUQ: the e-mail pill opens the SUQ sign-up form when the server has it.
async function useEmail() {
  if (await openSouqAuthDialog(publicServer.value, 'sign_up'))
    return
  if (singleInstanceServer)
    oauth()
  else
    openSigninDialog()
}

const { serverLabel, showSuggestion, suggestedCountryName, acceptSuggestion, dismissSuggestion } = useSouqRegion()
</script>

<template>
  <!-- SUQ: the Rivage sign-up card (bordered, centred title, three white pills, legal line).
       Google and Apple are not offered yet ("Coming soon"); the e-mail pill opens the SUQ
       sign-up form (SouqAuthDialog), or the Mastodon sign-in when the server has no SUQ forms. The country suggestion and the "public data" line stay. -->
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
          @click="useEmail()"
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

    <SouqRailAd />
  </div>
</template>

<style scoped>
.nav-side-signup-pill {
  --at-apply: flex h-36px items-center justify-center gap-8px rounded-full border border-base bg-white text-12px font-semibold text-[#1a1a1b] select-none hover:brightness-95;
}
</style>
