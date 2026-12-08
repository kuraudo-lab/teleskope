<script setup lang="ts">
defineProps<{ items: (string | number | boolean | null | undefined)[][] }>();
</script>
<template>
  <dl class="detail-grid">
    <div v-for="[label, value] in items" :key="String(label)">
      <dt>{{ label }}</dt>
      <dd>{{ value ?? "Not collected" }}</dd>
    </div>
  </dl>
</template>
