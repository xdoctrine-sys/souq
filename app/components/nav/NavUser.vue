<script setup lang="ts">
const { header = false } = defineProps<{
  /** SUQ: in the Rivage top bar, at every width, as the template's orange "Se connecter" pill */
  header?: boolean
}>()

const { busy, oauth, singleInstanceServer } = useSignIn()
const signInClass = computed(() => header
  ? 'h-32px px-12px py-0 text-12px'
  : 'text-sm px-2 py-1 xl:hidden')
</script>

<template>
  <VDropdown v-if="isHydrated && currentUser" :class="header ? '' : 'sm:hidden'">
    <div style="-webkit-touch-callout: none;">
      <AccountAvatar
        :account="currentUser.account"
        :class="header ? 'h-32px w-32px' : 'h-8 w-8'"
        :draggable="false"
        square
      />
    </div>

    <template #popper="{ hide }">
      <UserSwitcher @click="hide()" />
    </template>
  </VDropdown>
  <template v-else>
    <button
      v-if="singleInstanceServer"
      flex="~ row"
      gap-x-1 items-center justify-center btn-solid :class="signInClass"
      :disabled="busy"
      @click="oauth()"
    >
      <span v-if="busy" aria-hidden="true" block animate animate-spin preserve-3d class="rtl-flip">
        <span block i-ri:loader-2-fill aria-hidden="true" />
      </span>
      <span v-else-if="!header" aria-hidden="true" block i-ri:login-circle-line class="rtl-flip" />
      <template v-if="header">
        {{ $t('action.sign_in') }}
      </template>
      <i18n-t v-else keypath="action.sign_in_to">
        <strong>{{ currentServer }}</strong>
      </i18n-t>
    </button>
    <button
      v-else
      flex="~ row"
      gap-x-1 items-center justify-center btn-solid :class="signInClass"
      @click="openSigninDialog()"
    >
      <span v-if="!header" aria-hidden="true" block i-ri:login-circle-line class="rtl-flip" />
      {{ $t('action.sign_in') }}
    </button>
  </template>
</template>
