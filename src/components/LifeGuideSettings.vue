<script setup lang="ts">
import {
  lifeGuideTestIssues,
  type LifeGuideAttrs,
  type LifeGuideData,
  type LifeGuideKind,
} from '../editor/life-guide'
import LifeGuideFields from './LifeGuideFields.vue'
import LifeGuideList from './LifeGuideList.vue'
import LifeGuideVisualSettings from './LifeGuideVisualSettings.vue'
import LifeGuideComparisonSettings from './LifeGuideComparisonSettings.vue'
import LifeGuideCopySettings from './LifeGuideCopySettings.vue'

const props = defineProps<{ guide: LifeGuideAttrs; readonly?: boolean; canUpload?: boolean; uploading?: boolean }>()
const emit = defineEmits<{ patch: [attrs: Record<string, unknown>]; upload: [files: File[]] }>()

function patchGuide(change: Record<string, unknown>) {
  if (props.readonly) return
  emit('patch', change)
}

function patchData(change: Partial<LifeGuideData[LifeGuideKind]>) {
  const invalidateReview = props.guide.kind === 'our_tests' && props.guide.data.verified && !('verified' in change)
  patchGuide({ data: { ...props.guide.data, ...change, ...(invalidateReview ? { verified: false } : {}) } })
}

function newGroup(): LifeGuideData['interactive_checklist']['groups'][number] {
  return { title: '', items: [] }
}
</script>

<template>
  <fieldset class="property-section guide-settings" :disabled="readonly" aria-label="生活指南属性">
    <h3>模块内容</h3>
    <LifeGuideFields :value="guide" :fields="[{ key: 'title', label: '模块标题' }, { key: 'intro', label: '场景说明', multiline: true }]"
      @patch="patchGuide" />
    <LifeGuideCopySettings :guide="guide" @update="patchGuide({ labels: $event })" />

    <template v-if="guide.kind === 'try_it_yourself'">
      <LifeGuideFields :value="guide.data" :fields="[{ key: 'question', label: '观察问题' }]" @patch="patchData" />
      <LifeGuideList :items="guide.data.options" label="观察选项" :create="() => ({ label: '', condition: '', nextStep: '', stop: '' })"
        @update="patchData({ options: $event })" v-slot="{ item, replace }">
        <LifeGuideFields :value="item" :fields="[
          { key: 'label', label: '观察到的现象' }, { key: 'condition', label: '需要核对的条件', multiline: true },
          { key: 'nextStep', label: '下一步', multiline: true }, { key: 'stop', label: '停止条件', multiline: true },
        ]" @patch="replace({ ...item, ...$event })" />
      </LifeGuideList>
      <LifeGuideFields :value="guide.data" :fields="[{ key: 'uncertain', label: '看不清或不确定时的提示', multiline: true }]" @patch="patchData" />
    </template>

    <LifeGuideVisualSettings v-else-if="guide.kind === 'visual_guide'" :data="guide.data" :readonly="readonly"
      :can-upload="canUpload" :uploading="uploading" @patch="patchData" @upload="emit('upload', $event)" />
    <LifeGuideComparisonSettings v-else-if="guide.kind === 'method_comparison'" :data="guide.data" @patch="patchData" />

    <template v-else-if="guide.kind === 'our_tests'">
      <LifeGuideFields :value="guide.data" :fields="[
        { key: 'baseline', label: '基线与对照', multiline: true }, { key: 'variable', label: '测试变量', multiline: true },
        { key: 'conditions', label: '操作条件', multiline: true }, { key: 'repetitions', label: '重复次数或不适用的原因' },
        { key: 'result', label: '实际观察与结果', multiline: true }, { key: 'limits', label: '适用范围与局限', multiline: true },
      ]" @patch="patchData" />
      <LifeGuideList :items="guide.data.records" label="原始记录" :create="() => ({ label: '', url: '' })"
        @update="patchData({ records: $event })" v-slot="{ item, replace }">
        <LifeGuideFields :value="item" :fields="[{ key: 'label', label: '记录说明' }, { key: 'url', label: '记录或附件地址', url: true }]"
          @patch="replace({ ...item, ...$event })" />
      </LifeGuideList>
      <LifeGuideList :items="guide.data.photos" label="实拍照片" :create="() => ({ alt: '', src: '' })"
        @update="patchData({ photos: $event })" v-slot="{ item, replace }">
        <LifeGuideFields :value="item" :fields="[{ key: 'src', label: '实拍图片地址', url: true }, { key: 'alt', label: '照片描述' }]"
          @patch="replace({ ...item, ...$event })" />
      </LifeGuideList>
      <label class="guide-attestation">
        <input type="checkbox" :checked="guide.data.verified" @change="patchData({ verified: ($event.target as HTMLInputElement).checked })" />
        已核实以上实测记录和照片
      </label>
      <div v-if="lifeGuideTestIssues(guide.data).length" class="guide-test-issues">
        <strong>发布前待补项</strong>
        <ul><li v-for="issue in lifeGuideTestIssues(guide.data)" :key="issue">{{ issue }}</li></ul>
      </div>
    </template>

    <template v-else-if="guide.kind === 'interactive_checklist'">
      <LifeGuideList :items="guide.data.groups" label="分组" :create="newGroup"
        @update="patchData({ groups: $event })" v-slot="{ item: group, replace: replaceGroup }">
        <LifeGuideFields :value="group" :fields="[{ key: 'title', label: '分组名称' }]" @patch="replaceGroup({ ...group, ...$event })" />
        <LifeGuideList :items="group.items" label="核对项" :create="() => ({ label: '', criterion: '', exception: '' })"
          @update="replaceGroup({ ...group, items: $event })" v-slot="{ item, replace }">
          <LifeGuideFields :value="item" :fields="[
            { key: 'label', label: '任务' }, { key: 'criterion', label: '完成判据', multiline: true }, { key: 'exception', label: '例外情况', multiline: true },
          ]" @patch="replace({ ...item, ...$event })" />
        </LifeGuideList>
      </LifeGuideList>
      <LifeGuideFields :value="guide.data" :fields="[{ key: 'stop', label: '停止或升级处理的条件', multiline: true }]" @patch="patchData" />
    </template>

    <LifeGuideList v-else-if="guide.kind === 'practical_tips'" :items="guide.data.tips" label="技巧"
      :create="() => ({ action: '', when: '', limit: '', steps: '', alternative: '' })"
      @update="patchData({ tips: $event })" v-slot="{ item, replace }">
      <LifeGuideFields :value="item" :fields="[
        { key: 'action', label: '具体动作' }, { key: 'when', label: '适用情形', multiline: true },
        { key: 'limit', label: '尝试前的限制', multiline: true }, { key: 'steps', label: '操作细节', multiline: true },
        { key: 'alternative', label: '替代方法', multiline: true },
      ]" @patch="replace({ ...item, ...$event })" />
    </LifeGuideList>

    <h3 class="guide-source-heading">数据与证据</h3>
    <LifeGuideList :items="guide.sources" label="来源" :create="() => ({ publisher: '', title: '', reference: '', supports: '' })"
      @update="patchGuide({ sources: $event })" v-slot="{ item, replace }">
      <LifeGuideFields :value="item" :fields="[
        { key: 'publisher', label: '机构或作者' }, { key: 'title', label: '资料名称' },
        { key: 'reference', label: '链接、附件地址或章节' }, { key: 'supports', label: '支持的判断、标注或条目', multiline: true },
      ]" @patch="replace({ ...item, ...$event })" />
    </LifeGuideList>
  </fieldset>
</template>

<style>
.article-studio .guide-settings { min-width: 0; margin: 0; border: 0; border-bottom: 1px solid var(--line); padding-inline: 0; }
.article-studio .guide-settings .guide-source-heading { margin-top: 22px; }
.article-studio .guide-settings textarea {
  width: 100%; min-height: 48px; resize: vertical; padding: 7px 10px; border: 1px solid var(--line);
  border-radius: 8px; background: white; color: inherit; font: inherit; line-height: 1.45;
}
.article-studio .guide-settings textarea:focus { outline-color: var(--accent); }
.article-studio .guide-settings .guide-list { display: grid; gap: 8px; margin: 12px 0; min-width: 0; }
.article-studio .guide-settings .guide-list-item { min-width: 0; padding: 9px; border: 1px solid var(--line); border-radius: 8px; }
.article-studio .guide-settings .guide-row-tools { display: flex; align-items: center; gap: 3px; margin-bottom: 7px; }
.article-studio .guide-settings .guide-row-tools strong { flex: 1; font-size: 11px; }
.article-studio .guide-settings .guide-row-tools button { min-height: 28px; padding: 4px; }
.article-studio .guide-settings .guide-add { justify-self: start; }
.article-studio .guide-settings .guide-position-map { position: relative; margin: 12px 0; }
.article-studio .guide-settings .guide-position-map img { display: block; width: 100%; height: auto; }
.article-studio .guide-settings .guide-position-target { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; cursor: crosshair; }
.article-studio .guide-settings .guide-position-pin {
  position: absolute; transform: translate(-50%, -50%); padding: 0; min-width: 24px; height: 24px;
  background: #284969; color: white; border: 2px solid white; border-radius: 50%; font: bold 11px/1 sans-serif;
}
.article-studio .guide-settings .guide-position-pin[aria-pressed="true"] { outline: 2px solid var(--accent); }
.article-studio .guide-settings .guide-attestation { display: flex; gap: 6px; align-items: center; font-size: 12px; }
.article-studio .guide-settings .guide-test-issues { margin-top: 10px; font-size: 11px; line-height: 1.6; }
.article-studio .guide-settings .guide-test-issues ul { padding-inline-start: 16px; margin: 3px 0; }
</style>
