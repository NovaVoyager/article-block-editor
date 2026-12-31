<script setup lang="ts">
import { ref } from 'vue'
import { storyIcons } from '../editor/story-icons'

defineProps<{ icon: string }>()
const emit = defineEmits<{ update: [icon: string] }>()
const hovered = ref('')
const focused = ref('')
</script>

<template>
  <div class="field-label story-icon-picker">
    <label class="field-label">
      <span>图标</span>
      <code aria-hidden="true">{{ hovered || focused }}</code>
      <input name="icon" type="text" placeholder="如 🔥、★、flame" :value="icon" :spellcheck="false"
        @change="emit('update', ($event.target as HTMLInputElement).value.trim())" />
    </label>
    <div class="story-icon-options" role="group" aria-label="内置图标">
      <button v-for="(glyph, name) in storyIcons" :key="name" type="button" :title="name"
        :aria-label="`选择图标 ${name}`" :aria-pressed="icon.trim() === name"
        @mouseenter="hovered = name" @mouseleave="hovered = ''"
        @focus="focused = name; hovered = ''" @blur="focused = ''"
        @click="emit('update', name)">
        <component :is="glyph" :size="16" aria-hidden="true" />
      </button>
      <button type="button" aria-label="清空图标" :disabled="!icon" @click="emit('update', '')">清空</button>
    </div>
    <small>悬停查看名称，点击选用。也可输入图标名、表情或符号，留空隐藏。</small>
  </div>
</template>

<style>
.article-studio .story-icon-picker { position: relative; }
.article-studio .story-icon-picker code {
  position: absolute;
  right: 0;
  top: 0;
  color: var(--accent-dark);
  font: 11px/1.35 'DM Mono', monospace;
}
.article-studio .story-icon-options { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
.article-studio .story-icon-options button {
  display: grid;
  place-items: center;
  min-width: 0;
  height: 32px;
  padding: 0;
  color: var(--ink);
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 10px;
}
.article-studio .story-icon-options button:enabled:hover { border-color: var(--accent); color: var(--accent-dark); }
.article-studio .story-icon-options button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.article-studio .story-icon-options button[aria-pressed="true"] {
  color: var(--accent-dark);
  border-color: var(--accent);
  background: var(--accent-soft);
}
.article-studio .story-icon-options button:disabled { opacity: .55; }
</style>
