<script setup lang="ts">
const router = useRouter()
const back = ref<any>('')

onMounted(() => {
  back.value = router.options.history.state.back
})
router.afterEach(() => {
  back.value = router.options.history.state.back
})
</script>

<template>
  <!-- SUQ: the mark and the name moved to the top bar (NavHeader); the back button stays -->
  <div flex justify-end sticky top-0 bg-base z-1 :class="back && back !== '/' ? 'py-2' : ''">
    <!-- SUQ: takes no room when there is nowhere to go back to, so the Rivage menu starts at the top -->
    <div hidden items-center me-6 gap-1 :class="back && back !== '/' ? 'xl:flex' : ''">
      <CommonTooltip :content="$t('nav.back')" :distance="0">
        <button
          type="button"
          :aria-label="$t('nav.back')"
          btn-text p-3 :class="{ 'pointer-events-none op0': !back || back === '/', 'xl:flex': $route.name !== 'tag' }"
          @click="$router.go(-1)"
        >
          <div text-xl i-ri:arrow-left-line class="rtl-flip" />
        </button>
      </CommonTooltip>
    </div>
  </div>
</template>
