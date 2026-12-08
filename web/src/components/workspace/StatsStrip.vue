<script setup lang="ts">
defineProps<{
  items: {
    label: string;
    value: string | number;
    note?: string;
    tone?: string;
  }[];
}>();
</script>
<template>
  <div class="stats" :class="{ five: items.length === 5 }">
    <div v-for="item in items" :key="item.label" class="stat">
      <div class="stat-label">{{ item.label }}</div>
      <div class="stat-value" :class="item.tone">{{ item.value }}</div>
      <div class="stat-note">{{ item.note }}</div>
    </div>
  </div>
</template>
