<template>
  <div class="home-globe">
    <svg
      ref="globe"
      viewBox="0 0 360 360"
      role="img"
      aria-label="Interactive globe. Use the arrow keys to rotate it."
      tabindex="0"
      @keydown.left.prevent="turn(-15, 0)"
      @keydown.right.prevent="turn(15, 0)"
      @keydown.up.prevent="turn(0, 15)"
      @keydown.down.prevent="turn(0, -15)"
    >
      <circle cx="180" cy="180" r="162" fill="none" stroke="currentColor" />
    </svg>
    <button type="button" @click="setAutoRotate(!autoRotate)">
      {{ autoRotate ? 'Pause globe rotation' : 'Start globe rotation' }}
    </button>
  </div>
</template>

<!-- Inspired by Michael Keith's (@_mkeith_) globe -->
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import * as d3 from 'd3';
import { useVisualization } from '../../.vitepress/ai/registry';
import worldData from '../../data/world.json';

const globe = ref(null);
const autoRotate = ref(false);
const projection = d3.geoOrthographic().scale(162).translate([180, 180]);
const path = d3.geoPath(projection);
let longitude = 0;
let latitude = 30;
let countries;
let animation;
let motionPreference;

function render() {
  projection.rotate([-longitude, -latitude]);
  countries.attr('d', path);
}

function wrapLongitude(value) {
  return ((value + 180) % 360 + 360) % 360 - 180;
}

function setAutoRotate(enabled) {
  if (autoRotate.value === enabled) return;
  autoRotate.value = enabled;
  animation?.stop();
  if (!enabled) return;

  let lastFrame = 0;
  animation = d3.timer(elapsed => {
    const seconds = Math.min(elapsed - lastFrame, 100) / 1000;
    lastFrame = elapsed;
    longitude = wrapLongitude(longitude + 25 * seconds);
    render();
  });
}

function turn(longitudeDelta, latitudeDelta) {
  setAutoRotate(false);
  longitude = wrapLongitude(longitude + longitudeDelta);
  latitude = Math.max(-90, Math.min(90, latitude + latitudeDelta));
  render();
}

function respectReducedMotion(event) {
  if (event.matches) setAutoRotate(false);
}

useVisualization({
  id: 'homepage-globe',
  description: 'Explore the homepage globe and compare locations and hemispheres. Centering the globe pauses rotation unless autoRotate is explicitly enabled.',
  controls: {
    longitude: { type: 'number', minimum: -180, maximum: 180, description: 'Longitude at the center in degrees. Positive is east.' },
    latitude: { type: 'number', minimum: -90, maximum: 90, description: 'Latitude at the center in degrees. Positive is north.' },
    autoRotate: { type: 'boolean', description: 'Whether the globe automatically rotates. Set false to hold a location in view.' },
  },
  ready: () => Boolean(countries),
  read: () => ({ longitude, latitude, autoRotate: autoRotate.value }),
  update(changes) {
    const centerChanged = changes.longitude !== undefined || changes.latitude !== undefined;
    longitude = changes.longitude ?? longitude;
    latitude = changes.latitude ?? latitude;
    if (centerChanged) render();
    setAutoRotate(changes.autoRotate ?? (!centerChanged && autoRotate.value));
  },
});

onMounted(() => {
  const svg = d3.select(globe.value);
  countries = svg.append('g').selectAll('path')
    .data(worldData.features)
    .join('path')
    .attr('fill', 'none')
    .attr('stroke', 'currentColor')
    .attr('stroke-width', 0.8)
    .attr('opacity', 0.8);
  render();
  const degreesPerPixel = 75 / projection.scale();
  svg.call(d3.drag().on('drag', event => turn(-event.dx * degreesPerPixel, event.dy * degreesPerPixel)));

  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  setAutoRotate(!motionPreference.matches);
  motionPreference.addEventListener('change', respectReducedMotion);
});

onBeforeUnmount(() => {
  animation?.stop();
  motionPreference?.removeEventListener('change', respectReducedMotion);
});
</script>

<style scoped>
.home-globe {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  justify-items: center;
  inline-size: 100%;
  block-size: 100%;
}

.home-globe svg {
  inline-size: 100%;
  block-size: 100%;
  color: var(--vp-c-brand-1);
  cursor: grab;
}

.home-globe svg:active {
  cursor: grabbing;
}

.home-globe button {
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 0.875rem;
  cursor: pointer;
}
</style>
