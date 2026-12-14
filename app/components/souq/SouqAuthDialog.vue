<script setup lang="ts">
import type { SouqAuthMode } from '~/composables/souq/auth'
import { isSouqAuthDialogOpen, SouqAuthError, souqAuthMode, souqAuthSignUp, submitSouqAuth } from '~/composables/souq/auth'

/*
 * SUQ sign-in and sign-up form (ben, 2026-12-14), in the style of the sidebar
 * sign-up card: centred title, white pill button, fine print. Sign in takes a
 * username or an e-mail address; sign up takes a username, a password, a
 * mobile number and an e-mail address.
 */

const { t, te } = useI18n()

function translate(key: string, fallback: string): string {
  return te(key) ? t(key) : t(fallback)
}
const userSettings = useUserSettings()

const busy = ref(false)
const failure = ref<SouqAuthError | null>(null)
const showPassword = ref(false)

const form = reactive({
  login: '',
  username: '',
  email: '',
  phoneNumber: '',
  password: '',
})

const mode = computed({
  get: () => souqAuthMode.value,
  set: (value: SouqAuthMode) => {
    souqAuthMode.value = value
    failure.value = null
  },
})

const signUp = computed(() => mode.value === 'sign_up')

/** The messages of one field, translated from the server's codes. */
function fieldErrors(field: string): string[] {
  return (failure.value?.details?.[field] ?? []).map(code => translate(`souq.auth.errors.${field}.${code}`, 'souq.auth.errors.invalid'))
}

const generalError = computed(() => {
  const error = failure.value?.error
  if (!error || error === 'validation_failed')
    return failure.value?.details?.base?.length ? t('souq.auth.errors.invalid') : ''
  return translate(`souq.auth.errors.${error}`, 'souq.auth.errors.unavailable')
})

async function submit() {
  if (busy.value)
    return
  busy.value = true
  failure.value = null
  try {
    await submitSouqAuth(mode.value, signUp.value
      ? {
          username: form.username.trim(),
          email: form.email.trim(),
          phone_number: form.phoneNumber.trim(),
          password: form.password,
          locale: userSettings.value.language,
        }
      : { login: form.login.trim(), password: form.password })
  }
  catch (err) {
    failure.value = err instanceof SouqAuthError ? err : new SouqAuthError('unavailable')
    busy.value = false
  }
}

watch(isSouqAuthDialogOpen, (open) => {
  if (!open) {
    failure.value = null
    form.password = ''
  }
})
</script>

<template>
  <form flex="~ col gap-4" p-6 data-testid="souq-auth" @submit.prevent="submit">
    <div flex="~ items-center justify-center gap-2">
      <img src="/suq-wave-logo.svg" alt="" h-8 w-8 rounded-10px>
      <span text-xl font-bold tracking-wide>SUQ</span>
    </div>

    <p text-center text-base font-semibold>
      {{ signUp ? $t('souq.nav.signup.title') : $t('souq.auth.sign_in_title') }}
    </p>

    <div v-if="souqAuthSignUp" role="tablist" flex="~ gap-1" p-1 rounded-full border="~ base">
      <button
        v-for="tab in (['sign_in', 'sign_up'] as const)" :key="tab"
        type="button" role="tab" :aria-selected="mode === tab"
        flex-1 h-9 rounded-full text-sm font-semibold
        :class="mode === tab ? 'bg-white text-[#1a1a1b]' : 'text-secondary hover:text-base'"
        @click="mode = tab"
      >
        {{ $t(`souq.auth.${tab}`) }}
      </button>
    </div>

    <template v-if="!signUp">
      <label flex="~ col gap-1">
        <span text-sm font-medium>{{ $t('souq.auth.login') }}</span>
        <input v-model="form.login" class="souq-auth-input" name="login" autocomplete="username" required autocapitalize="none" spellcheck="false">
      </label>
    </template>

    <template v-else>
      <label flex="~ col gap-1">
        <span text-sm font-medium>{{ $t('souq.auth.username') }}</span>
        <input v-model="form.username" class="souq-auth-input" name="username" autocomplete="username" required autocapitalize="none" spellcheck="false" minlength="3" maxlength="30" pattern="[A-Za-z0-9_]+" dir="ltr">
        <span text-xs text-secondary>{{ $t('souq.auth.username_hint') }}</span>
        <span v-for="message in fieldErrors('username')" :key="message" text-xs text-red-500>{{ message }}</span>
      </label>
      <label flex="~ col gap-1">
        <span text-sm font-medium>{{ $t('souq.auth.email') }}</span>
        <input v-model="form.email" class="souq-auth-input" name="email" type="email" autocomplete="email" required dir="ltr">
        <span v-for="message in fieldErrors('email')" :key="message" text-xs text-red-500>{{ message }}</span>
      </label>
      <label flex="~ col gap-1">
        <span text-sm font-medium>{{ $t('souq.auth.phone_number') }}</span>
        <input v-model="form.phoneNumber" class="souq-auth-input" name="phone_number" type="tel" autocomplete="tel" required placeholder="+97455551234" dir="ltr">
        <span text-xs text-secondary>{{ $t('souq.auth.phone_number_hint') }}</span>
        <span v-for="message in fieldErrors('phone_number')" :key="message" text-xs text-red-500>{{ message }}</span>
      </label>
    </template>

    <label flex="~ col gap-1">
      <span text-sm font-medium>{{ $t('souq.auth.password') }}</span>
      <span relative flex>
        <input
          v-model="form.password" class="souq-auth-input" name="password" w-full pe-10
          :type="showPassword ? 'text' : 'password'"
          :autocomplete="signUp ? 'new-password' : 'current-password'"
          :minlength="signUp ? 8 : undefined" required
        >
        <button
          type="button" class="absolute inset-ie-2 top-1/2 -translate-y-1/2" flex p-1 text-secondary hover:text-base
          :aria-label="$t(showPassword ? 'souq.auth.hide_password' : 'souq.auth.show_password')"
          @click="showPassword = !showPassword"
        >
          <span block text-lg :class="showPassword ? 'i-ri:eye-off-line' : 'i-ri:eye-line'" aria-hidden="true" />
        </button>
      </span>
      <span v-if="signUp" text-xs text-secondary>{{ $t('souq.auth.password_hint') }}</span>
      <span v-for="message in fieldErrors('password')" :key="message" text-xs text-red-500>{{ message }}</span>
    </label>

    <p v-if="generalError" role="alert" text-sm text-red-500>
      {{ generalError }}
    </p>

    <button type="submit" class="souq-auth-submit" :disabled="busy">
      <span v-if="busy" aria-hidden="true" block animate animate-spin preserve-3d i-ri:loader-2-fill />
      {{ signUp ? $t('souq.auth.sign_up_submit') : $t('souq.auth.sign_in_submit') }}
    </button>

    <p text-11px leading-16px text-secondary>
      {{ $t('souq.nav.signup.fine') }}
    </p>
  </form>
</template>

<style scoped>
.souq-auth-input {
  --at-apply: h-11 rounded-3 border border-base bg-base px-3 text-sm outline-none focus:border-secondary;
}
.souq-auth-submit {
  --at-apply: flex h-11 items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-[#1a1a1b] select-none hover:brightness-95 disabled:op-60;
}
</style>
