<script setup lang="ts" generic="T">
import { ArrowUp, ArrowDown, Plus, Trash2 } from '@lucide/vue'
import { ref, watch } from 'vue'
import InspectorListItem from './InspectorListItem.vue'

const props = defineProps<{
  items: T[]
  label: string
  summary: (item: T) => string
  create: () => T
  minItems?: number
}>()
const emit = defineEmits<{ update: [items: T[]] }>()
defineSlots<{ default(scope: { item: T; index: number; replace: (value: T) => void }): unknown }>()

// Keep fold state with the row, even for identical paragraphs or nested lists without IDs.
const initialCount = props.items.length
let nextKey = initialCount
const keys = ref(props.items.map((_, index) => index))
watch(() => props.items.length, size => {
  while (keys.value.length < size) keys.value.push(nextKey++)
  keys.value.length = size
})

function move(index: number, delta: number) {
  const next = [...props.items]
  const target = index + delta
  if (target < 0 || target >= next.length) return
  next.splice(target, 0, next.splice(index, 1)[0]!)
  keys.value.splice(target, 0, keys.value.splice(index, 1)[0]!)
  emit('update', next)
}
function remove(index: number) {
  if (props.items.length <= (props.minItems ?? 0)) return
  keys.value.splice(index, 1)
  emit('update', props.items.filter((_, i) => i !== index))
}
function replace(index: number, item: T) {
  const next = [...props.items]
  next[index] = item
  emit('update', next)
}
</script>

<template>
  <div class="guide-list">
    <InspectorListItem v-for="(item, index) in items" :key="keys[index]" class="guide-list-item"
      :label="`${label} ${index + 1}`" :summary="summary(item)"
      :default-open="index === 0 || keys[index]! >= initialCount">
      <template #actions>
        <button class="action-button ghost" type="button" :disabled="index === 0"
          :aria-label="`上移${label} ${index + 1}`" title="上移" @click="move(index, -1)"><ArrowUp :size="13" /></button>
        <button class="action-button ghost" type="button" :disabled="index === items.length - 1"
          :aria-label="`下移${label} ${index + 1}`" title="下移" @click="move(index, 1)"><ArrowDown :size="13" /></button>
        <button class="action-button ghost" type="button" :aria-label="`删除${label} ${index + 1}`" title="删除"
          :disabled="items.length <= (minItems ?? 0)"
          @click="remove(index)"><Trash2 :size="13" /></button>
      </template>
      <slot :item="item" :index="index" :replace="(value: T) => replace(index, value)" />
    </InspectorListItem>
    <button class="action-button ghost guide-add" type="button" @click="emit('update', [...items, create()])">
      <Plus :size="14" />添加{{ label }}
    </button>
  </div>
</template>

<style>
.article-studio .guide-list { display: grid; gap: 8px; margin: 12px 0; min-width: 0; }
.article-studio .guide-list-item > .inspector-item-header > .action-button { min-height: 28px; padding: 4px; }
.article-studio .guide-add { justify-self: start; }
</style>
