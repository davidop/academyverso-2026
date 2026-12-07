<script setup>
import Space from './space.vue'
</script>

<template>
  <Space><slot /></Space>
</template>

<style>
.av-space .demo-intro { margin-top: 21px; max-width: 1030px; font-size: 24px; color: var(--av-cream); opacity: 1; }
.demo-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 30px; margin-top: 49px; }
.demo-grid-two { grid-template-columns: repeat(2,minmax(0,1fr)); }
.demo-grid section { border-top: 2px solid var(--av-lime); padding-top: 12px; }
.av-space .demo-grid h2 { font-size: 26px; font-weight: 800; margin: 0 0 10px; }
.av-space .demo-grid p { font-size: 22px; color: var(--av-cream); margin-bottom: 7px; }
.av-space .demo-note { margin-top: 24px; font-size: 19px; color: var(--av-cream); opacity: 1; }
.demo-links { display: flex; flex-wrap: wrap; align-items: center; gap: 28px; margin-top: 23px; }
.av-space .demo-links a:not(.action-link), .av-space .demo-grid a { text-decoration: underline; text-underline-offset: .18em; }
.demo-route { display: grid; grid-template-columns: 1fr 1fr 1fr; position: relative; margin: 35px auto 30px; width: min(810px,100%); text-align: center; }
.demo-route::before { content: ''; position: absolute; top: 49px; left: 17%; right: 17%; height: 2px; background: var(--av-lav-deep); }
.demo-route > div { z-index: 1; display: grid; justify-items: center; gap: 12px; }
.demo-planet, .demo-gate { display: block; width: 100px; height: 100px; border-radius: 50%; border: 2px solid var(--av-lav); background: var(--av-teal-ink); }
.demo-planet-dest { background: var(--av-green-2); }
.demo-gate { border: 6px double var(--av-lime); background: var(--av-navy); }
.av-space .demo-quote { border-left: 5px solid var(--av-orange); padding: 22px 26px; margin: 44px 0 30px; color: var(--av-cream); font-size: 31px; font-weight: 800; background: var(--av-green); }
</style>
