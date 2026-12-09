<script setup>
import DefaultTheme from 'vitepress/theme'
import HomePageGlobe from '../../components/mapping/HomePageGlobe.vue'
import Authors from "../../components/ui/Authors.vue"
import Comments from '../../components/ui/Comments.vue'
import { useWebMCP } from '../ai/webmcp';

useWebMCP();
</script>

<template>
  <DefaultTheme.Layout class="custom-calcite-overrides">
    <template #home-hero-image>
      <HomePageGlobe />
    </template>
    <template #doc-footer-before>
      <Authors />
    </template>
    <template #doc-after>
      <Comments />
    </template>
  </DefaultTheme.Layout>
</template>

<style>
.image-bg {
  display: none !important;
}
</style>
