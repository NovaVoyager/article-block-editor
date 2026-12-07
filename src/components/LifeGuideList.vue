<script setup lang="ts" generic="T">
import { ArrowUp, ArrowDown, Plus, Trash2 } from '@lucide/vue'

const props = defineProps<{ items: T[]; label: string; create: () => T }>()
const emit = defineEmits<{ update: [items: T[]] }>()
defineSlots<{ default(scope: { item: T; index: number; replace: (value: T) => void }): unknown }>()

function move(index: number, delta: number) {
  const next = [...props.items]
  const target = index + delta
  if (target < 0 || target >= next.length) return
  next.splice(target, 0, next.splice(index, 1)[0]!)
  emit('update', next)
}
function replace(index: number, item: T) {
  const next = [...props.items]
  next[index] = item
  emit('update', next)
}
</script>

<template>
  <div class="guide-list">
    <div v-for="(item, index) in items" :key="index" class="guide-list-item">
      <div class="guide-row-tools">
        <strong>{{ label }} {{ index + 1 }}</strong>
        <button class="action-button ghost" type="button" :disabled="index === 0"
          :aria-label="`上移${label} ${index + 1}`" title="上移" @click="move(index, -1)"><ArrowUp :size="13" /></button>
        <button class="action-button ghost" type="button" :disabled="index === items.length - 1"
          :aria-label="`下移${label} ${index + 1}`" title="下移" @click="move(index, 1)"><ArrowDown :size="13" /></button>
        <button class="action-button ghost" type="button" :aria-label="`删除${label} ${index + 1}`" title="删除"
          @click="emit('update', items.filter((_, i) => i !== index))"><Trash2 :size="13" /></button>
      </div>
      <slot :item="item" :index="index" :replace="(value: T) => replace(index, value)" />
    </div>
    <button class="action-button ghost guide-add" type="button" @click="emit('update', [...items, create()])">
      <Plus :size="14" />添加{{ label }}
    </button>
  </div>
</template>
