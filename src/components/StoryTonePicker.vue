<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isStoryTone, storyTones, type StoryTone } from '../editor/story-block'

const props = defineProps<{ tone: StoryTone }>()
const emit = defineEmits<{ update: [tone: StoryTone] }>()
const hex = ref<HTMLInputElement>()
const tone = computed(() => isStoryTone(props.tone) ? props.tone : 'violet')
const preset = computed(() => tone.value.startsWith('#') ? 'custom' : tone.value as keyof typeof storyTones)
const color = computed(() => (preset.value === 'custom' ? tone.value : storyTones[preset.value].color).toUpperCase())
const draft = ref<string>()
watch(() => props.tone, () => { draft.value = undefined })

function choose(event: Event) {
  const key = (event.target as HTMLSelectElement).value
  if (key === 'custom') {
    if (isStoryTone(color.value)) emit('update', color.value)
    hex.value?.focus()
    hex.value?.select()
  } else if (isStoryTone(key)) emit('update', key)
}

function edit(event: Event) {
  const input = event.target as HTMLInputElement
  const text = input.value
  const next = '#' + text.trim().replace(/^#/, '').toUpperCase()
  if (!isStoryTone(next)) {
    draft.value = text
    return
  }
  if (input.type === 'text' && text !== next) {
    const caret = (input.selectionStart ?? text.length) + next.length - text.length
    input.value = next
    input.setSelectionRange(caret, caret)
  }
  draft.value = undefined
  if (next !== props.tone) emit('update', next)
}
</script>

<template>
  <div class="field-row story-tone">
    <label class="field-label">
      <span>预设配色</span>
      <select name="tone" :value="preset" @change="choose">
        <option v-for="(entry, key) in storyTones" :key="key" :value="key">{{ entry.name }}</option>
        <option value="custom">自定义</option>
      </select>
    </label>
    <div class="field-label">
      <span>自定义颜色</span>
      <div class="story-color-controls">
        <input type="color" name="color" aria-label="自定义颜色" :value="color" @input="edit" @change="edit" />
        <input ref="hex" type="text" name="hex" maxlength="7" :spellcheck="false" aria-label="十六进制色值"
          :value="draft ?? color" :aria-invalid="draft !== undefined || undefined"
          @input="edit" @blur="draft = undefined" @keydown.enter.prevent="hex?.blur()" @keydown.esc="hex?.blur()" />
      </div>
    </div>
    <small v-if="draft !== undefined" role="alert">输入六位色值，如 #5BD6BC</small>
  </div>
</template>

<style>
.article-studio .field-row.story-tone { grid-template-columns: minmax(0, 1fr) minmax(110px, 1.25fr); }
.article-studio .story-tone .story-color-controls { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 4px; }
.article-studio .story-tone .story-color-controls input { min-width: 0; padding: 0 5px; font: 11px monospace; }
.article-studio .story-tone .story-color-controls input[type="color"] { cursor: pointer; padding: 1px 4px; }
.article-studio .story-tone input[aria-invalid="true"] { border-color: #b44127; }
.article-studio .story-tone small[role="alert"] { grid-column: 1 / -1; color: #b44127; }
</style>
