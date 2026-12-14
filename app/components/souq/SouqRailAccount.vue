<script setup lang="ts">
/**
 * SUQ: the Rivage template's account card, in the place of the sign-up card once
 * signed in: the avatar and name, then "Sign out". Switching accounts and the
 * settings stay in the avatar menu of the top bar.
 */
</script>

<template>
  <div v-if="currentUser" rounded-16px border="~ base" bg-raised p-16px flex="~ col gap-8px" data-testid="nav-side-account">
    <NuxtLink
      :to="getAccountRoute(currentUser.account)"
      flex items-center justify-center gap-8px min-w-0 text-14px leading-20px font-semibold text-base hover:underline
    >
      <AccountAvatar :account="currentUser.account" h-24px w-24px shrink-0 rounded-full />
      <AccountDisplayName :account="currentUser.account" truncate />
    </NuxtLink>
    <button
      type="button"
      flex h-36px w-full items-center justify-center rounded-full bg-chip text-12px font-semibold text-base hover:bg-active
      @click="signOut()"
    >
      {{ $t('souq.nav.sign_out') }}
    </button>
  </div>
</template>
