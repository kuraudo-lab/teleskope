<script setup lang="ts">
defineProps<{
  kind: string;
  title: string;
  subtitle?: string;
  tab?: string;
  tabs?: string[];
}>();
defineEmits<{ close: []; "update:tab": [value: string] }>();
</script>
<template>
  <aside
    class="inspector"
    :aria-label="`${kind} details`"
    @keydown.esc="$emit('close')"
  >
    <div class="inspector-head">
      <button
        class="close"
        aria-label="Close inspector"
        @click="$emit('close')"
      >
        ×
      </button>
      <div class="eyebrow">{{ kind }}</div>
      <h2>{{ title }}</h2>
      <p>{{ subtitle }}</p>
      <div class="status-row"><slot name="status" /></div>
    </div>
    <div
      v-if="tabs?.length"
      class="inspector-tabs"
      role="tablist"
      aria-label="Detail sections"
    >
      <button
        v-for="item in tabs"
        :key="item"
        role="tab"
        :aria-selected="tab === item"
        :class="{ active: tab === item }"
        @click="$emit('update:tab', item)"
      >
        {{ item }}
      </button>
    </div>
    <div class="inspector-content"><slot /></div>
    <div class="inspector-foot">
      <slot name="footer">Recorded evidence · read-only</slot>
    </div>
  </aside>
</template>
