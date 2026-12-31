<script setup lang="ts">
import {
  AppWindow,
  Braces,
  Gamepad2,
  ChevronDown,
  CircleHelp,
  Image,
  MousePointerClick,
  Quote,
  Table2,
  ListChecks, ScanEye, Columns2, FlaskConical, ClipboardCheck, Lightbulb,
  Sparkles, AlignLeft, Users, ListOrdered, CircleCheck,
} from '@lucide/vue'
import { computed, ref, useId, type Component } from 'vue'
import type { EditorModule, ProseMirrorJSON } from '../editor/types'

const props = defineProps<{ modules: EditorModule[] }>()
const emit = defineEmits<{ insert: [node: ProseMirrorJSON] }>()
const expanded = ref({ basic: true, extension: true, lifeGuide: true, story: true })
const groupId = useId()
const groupDefinitions: { id: EditorModule['group']; title: string }[] = [
  { id: 'basic', title: '基础内容' },
  { id: 'extension', title: '扩展' },
  { id: 'lifeGuide', title: '生活指南' },
  { id: 'story', title: '剧情组件' },
]
const groups = computed(() => groupDefinitions.map(group => ({
  ...group,
  modules: props.modules.filter(module => module.group === group.id),
})).filter(group => group.modules.length > 0))

const icons: Record<string, Component> = {
  app: AppWindow,
  game: Gamepad2,
  image: Image,
  button: MousePointerClick,
  quote: Quote,
  code: Braces,
  table: Table2,
  question: CircleHelp,
  try_it_yourself: ClipboardCheck,
  visual_guide: ScanEye,
  method_comparison: Columns2,
  our_tests: FlaskConical,
  interactive_checklist: ListChecks,
  practical_tips: Lightbulb,
  story_highlights: Sparkles,
  story_analysis: AlignLeft,
  story_perspectives: Users,
  story_timeline: ListOrdered,
  story_choice: CircleCheck,
}

function startDrag(event: DragEvent, module: EditorModule) {
  if (!event.dataTransfer) return
  event.dataTransfer.effectAllowed = 'copy'
  event.dataTransfer.setData('application/x-article-node', JSON.stringify(module.create()))
}
</script>

<template>
  <aside class="sidebar library-panel">
    <div class="sidebar-heading">
      <span class="eyebrow">BUILD</span>
      <h2>内容模块</h2>
      <p>点击插入，或拖放到画布</p>
    </div>

    <section v-for="group in groups" :key="group.id" class="module-group" :data-module-group="group.id">
      <h3>
        <button
          class="module-group-toggle"
          type="button"
          :aria-expanded="expanded[group.id]"
          :aria-controls="`${groupId}-${group.id}`"
          @click="expanded[group.id] = !expanded[group.id]"
        >
          <span>{{ group.title }}</span>
          <ChevronDown :size="14" aria-hidden="true" />
        </button>
      </h3>
      <div v-show="expanded[group.id]" :id="`${groupId}-${group.id}`" class="module-grid">
        <div v-for="module in group.modules" :key="module.type" class="module-entry">
          <button
            class="module-card"
            type="button"
            draggable="true"
            @click="emit('insert', module.create())"
            @dragstart="startDrag($event, module)"
          >
            <span class="module-icon"><component :is="icons[module.icon]" :size="20" /></span>
            <span>
              <strong>{{ module.title }}</strong>
              <small>{{ module.description }}</small>
            </span>
          </button>
          <button v-if="module.createExample" class="module-example" type="button"
            :aria-label="'插入' + module.title + '示例'" :title="'插入' + module.title + '示例'"
            @click="emit('insert', module.createExample())">示例</button>
        </div>
      </div>
    </section>

    <div class="protocol-note">
      <span class="status-dot" />
      <div>
        <strong>Article Protocol v1</strong>
        <small>兼容 v1 · 支持资源问题与段落锚点</small>
      </div>
    </div>
  </aside>
</template>
