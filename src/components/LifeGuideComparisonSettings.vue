<script setup lang="ts">
import { computed } from 'vue'
import type { LifeGuideData } from '../editor/life-guide'
import LifeGuideFields from './LifeGuideFields.vue'
import LifeGuideList from './LifeGuideList.vue'

type Comparison = LifeGuideData['method_comparison']
type Column = { label: string; values: string[] }
const props = defineProps<{ data: Comparison }>()
const emit = defineEmits<{ patch: [change: Partial<Comparison>] }>()
// Keep each value attached to its dimension when the editor reorders or removes columns.
const columns = computed(() => props.data.dimensions.map((label, index) => ({
  label, values: props.data.methods.map(method => method.values[index] ?? ''),
})))
function setColumns(updated: Column[]) {
  emit('patch', {
    dimensions: updated.map(column => column.label),
    methods: props.data.methods.map((method, index) => ({ ...method, values: updated.map(column => column.values[index] ?? '') })),
  })
}
function setValue(method: Comparison['methods'][number], index: number, event: Event) {
  const values = [...method.values]
  values[index] = (event.target as HTMLTextAreaElement).value
  return { ...method, values }
}
</script>

<template>
  <LifeGuideList :items="columns" label="维度" :summary="item => item.label"
    :create="() => ({ label: '', values: [] as string[] })" @update="setColumns" v-slot="{ item, replace }">
    <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '维度名称' }]" @patch="replace({ ...item, ...$event })" />
  </LifeGuideList>
  <LifeGuideList :items="data.methods" label="方案" :create="() => ({ name: '', values: data.dimensions.map(() => '') })"
    :summary="item => item.name"
    @update="emit('patch', { methods: $event })" v-slot="{ item, replace }">
    <LifeGuideFields :value="item" :fields="[{ key: 'name', label: '方案名称' }]" @patch="replace({ ...item, ...$event })" />
    <label v-for="(dimension, index) in data.dimensions" :key="index" class="field-label">
      <span>{{ dimension || `维度 ${index + 1}` }}</span>
      <textarea rows="2" :value="item.values[index] ?? ''" @change="replace(setValue(item, index, $event))" />
    </label>
  </LifeGuideList>
  <LifeGuideFields :value="data" :fields="[{ key: 'recommendation', label: '按条件选择的建议', multiline: true }]" @patch="emit('patch', $event)" />
</template>
