<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { computed, ref, useId } from 'vue'

const props = defineProps<{
  label: string
  summary?: string
  warning?: string
  defaultOpen?: boolean
}>()
const open = ref(props.defaultOpen ?? false)
const contentId = useId()
const preview = computed(() => props.summary?.trim())
</script>

<template>
  <div class="inspector-list-item">
    <div class="inspector-item-header">
      <button type="button" class="inspector-item-toggle" :aria-expanded="open" :aria-controls="contentId"
        :title="preview || label" @click="open = !open">
        <ChevronDown :size="14" aria-hidden="true" />
        <span class="inspector-item-heading">
          <strong>{{ label }}</strong>
          <span v-if="warning" class="inspector-item-warning">{{ warning }}</span>
          <span v-if="preview" class="inspector-item-preview">{{ preview }}</span>
        </span>
      </button>
      <slot name="actions" />
    </div>
    <div v-show="open" :id="contentId" class="inspector-item-content">
      <slot />
    </div>
  </div>
</template>

<style>
.article-studio .inspector-list-item {
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
}
.article-studio .inspector-item-header { display: flex; align-items: center; gap: 3px; }
.article-studio .inspector-item-toggle {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  min-height: 30px;
  gap: 5px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  border-radius: 4px;
  text-align: start;
  color: var(--ink);
  font-size: 11px;
  line-height: 1.45;
}
.article-studio .inspector-item-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.article-studio .inspector-item-toggle:hover { color: var(--accent-dark); }
.article-studio .inspector-item-toggle svg { flex: none; }
.article-studio .inspector-item-toggle[aria-expanded="false"] svg { transform: rotate(-90deg); }
.article-studio .inspector-item-heading { min-width: 0; }
.article-studio .inspector-item-warning { margin-inline-start: 6px; color: var(--danger); }
.article-studio .inspector-item-preview {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--muted);
}
.article-studio .inspector-item-content { margin: 8px 0 3px; }
</style>
