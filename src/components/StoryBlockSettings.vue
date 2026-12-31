<script setup lang="ts">
import { createStoryBlockAttrs, createStoryOptionId, type StoryBlockAttrs } from '../editor/story-block'
import LifeGuideFields from './LifeGuideFields.vue'
import LifeGuideList from './LifeGuideList.vue'
import StoryIconPicker from './StoryIconPicker.vue'
import StoryTonePicker from './StoryTonePicker.vue'

const props = defineProps<{ story: StoryBlockAttrs; readonly?: boolean }>()
const emit = defineEmits<{ patch: [change: Record<string, unknown>] }>()

function patch(change: Record<string, unknown>) {
  if (!props.readonly) emit('patch', change)
}
</script>

<template>
  <fieldset class="property-section guide-settings story-settings" :disabled="readonly" aria-label="剧情组件属性">
    <h3>模块内容</h3>
    <label v-if="story.kind !== 'story_highlights'" class="field-label">
      <span>模块标题</span>
      <input name="title" type="text" placeholder="留空不显示标题" :value="story.title ?? ''"
        @change="patch({ title: ($event.target as HTMLInputElement).value })" />
    </label>

    <LifeGuideList v-if="story.kind === 'story_highlights'" :items="story.items" label="亮点" :min-items="1"
      :summary="item => item.title || item.label || item.description"
      :create="() => createStoryBlockAttrs('story_highlights').items[0]!"
      @update="patch({ items: $event })" v-slot="{ item, replace }">
      <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '标签文字' }]"
        @patch="replace({ ...item, ...$event })" />
      <StoryIconPicker :icon="item.icon" @update="replace({ ...item, icon: $event })" />
      <StoryTonePicker :tone="item.tone" @update="replace({ ...item, tone: $event })" />
      <LifeGuideFields :value="item" :fields="[
        { key: 'title', label: '亮点标题' }, { key: 'description', label: '亮点摘要', multiline: true },
      ]" @patch="replace({ ...item, ...$event })" />
    </LifeGuideList>

    <LifeGuideList v-else-if="story.kind === 'story_analysis'" :items="story.paragraphs" label="段落"
      :summary="paragraph => paragraph"
      :min-items="1" :create="() => ''" @update="patch({ paragraphs: $event })" v-slot="{ item, replace }">
      <label class="field-label">
        <span>正文</span>
        <textarea rows="6" :value="item" @change="replace(($event.target as HTMLTextAreaElement).value)" />
      </label>
    </LifeGuideList>

    <LifeGuideList v-else-if="story.kind === 'story_perspectives'" :items="story.items" label="视角" :min-items="1"
      :summary="item => item.label || item.description"
      :create="() => createStoryBlockAttrs('story_perspectives').items[0]!"
      @update="patch({ items: $event })" v-slot="{ item, replace }">
      <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '人物标签' }]"
        @patch="replace({ ...item, ...$event })" />
      <StoryTonePicker :tone="item.tone" @update="replace({ ...item, tone: $event })" />
      <LifeGuideFields :value="item" :fields="[{ key: 'description', label: '人物观点', multiline: true }]"
        @patch="replace({ ...item, ...$event })" />
    </LifeGuideList>

    <LifeGuideList v-else-if="story.kind === 'story_timeline'" :items="story.items" label="节点" :min-items="1"
      :summary="item => item.title || item.description"
      :create="() => createStoryBlockAttrs('story_timeline').items[0]!"
      @update="patch({ items: $event })" v-slot="{ item, replace }">
      <LifeGuideFields :value="item" :fields="[
        { key: 'title', label: '节点标题' }, { key: 'description', label: '节点说明', multiline: true },
      ]" @patch="replace({ ...item, ...$event })" />
    </LifeGuideList>

    <template v-else-if="story.kind === 'story_choice'">
      <label class="field-label">
        <span>题干（可选）</span>
        <textarea name="question" rows="2" :value="story.question ?? ''"
          @change="patch({ question: ($event.target as HTMLTextAreaElement).value })" />
      </label>
      <small class="story-id">问题 ID · {{ story.id }}</small>
      <LifeGuideList :items="story.options" label="选项" :min-items="2"
        :summary="item => item.label"
        :create="() => ({ id: createStoryOptionId(), label: '' })"
        @update="patch({ options: $event })" v-slot="{ item, replace }">
        <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '选项文字', multiline: true }]"
          @patch="replace({ ...item, ...$event })" />
        <small class="story-id">选项 ID · {{ item.id }}</small>
      </LifeGuideList>
    </template>
  </fieldset>
</template>

<style>
.article-studio .story-settings small { color: #726e65; font-size: 10px; line-height: 1.5; }
.article-studio .story-settings .story-id { display: block; margin-top: 5px; overflow-wrap: anywhere; user-select: all; }
</style>
