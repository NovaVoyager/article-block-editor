<script setup lang="ts" generic="T extends object">
// Each field edits one string in the snapshot passed by the inspector.
const props = defineProps<{
  value: T
  fields: ReadonlyArray<{ key: keyof T & string; label: string; multiline?: boolean; url?: boolean }>
}>()
const emit = defineEmits<{ patch: [change: Partial<T>] }>()

function edit(key: keyof T & string, event: Event) {
  const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value
  if (value !== props.value[key]) emit('patch', { [key]: value } as Partial<T>)
}
</script>

<template>
  <label v-for="field in fields" :key="field.key" class="field-label">
    <span>{{ field.label }}</span>
    <textarea v-if="field.multiline" :value="String(value[field.key] ?? '')" rows="2" @change="edit(field.key, $event)" />
    <input v-else :type="field.url ? 'url' : 'text'" :value="String(value[field.key] ?? '')" @change="edit(field.key, $event)" />
  </label>
</template>
